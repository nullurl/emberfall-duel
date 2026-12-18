// state.js — pure game rules for Emberfall Duel. No DOM in here:
// the renderer reads state, the AI plans against it, tests can drive it.
import { byId, PLAYER_DECK, WARDEN_DECK } from './cards.js';

let uid = 1;
export const BOARD_MAX = 5;
export const HAND_MAX = 8;

export function newGame(rng, difficulty = 'warden') {
  const life = { casual: 18, warden: 22, nightmare: 26 }[difficulty] || 22;
  const mk = (name, deckIds, heroLife) => ({
    name, life: heroLife, maxLife: heroLife,
    mana: 0, manaMax: 0, fatigue: 0,
    deck: rng.shuffle(deckIds), hand: [], board: [], grave: 0,
  });
  const g = {
    rng, difficulty, turn: 0, active: 'player', phase: 'title',
    player: mk('You, the Challenger', PLAYER_DECK, 24),
    foe: mk('The Ashen Warden', WARDEN_DECK, life),
    log: [], stats: { played: 0, dealt: 0, taken: 0, turns: 0 },
    winner: null,
  };
  for (let i = 0; i < 4; i++) drawCard(g, 'player', true);
  for (let i = 0; i < 4; i++) drawCard(g, 'foe', true);
  return g;
}

export const side = (g, who) => g[who];
export const other = (who) => (who === 'player' ? 'foe' : 'player');
export function log(g, text, tone = '') {
  g.log.push({ text, tone });
  if (g.log.length > 60) g.log.shift();
}

export function drawCard(g, who, silent = false) {
  const s = side(g, who);
  if (s.deck.length === 0) {
    s.fatigue += 1;
    s.life -= s.fatigue;
    if (!silent) log(g, `${s.name} draws ash — fatigue ${s.fatigue}.`, 'hurt');
    checkEnd(g);
    return null;
  }
  const id = s.deck.pop();
  if (s.hand.length >= HAND_MAX) {
    s.grave += 1;
    if (!silent) log(g, `${s.name}'s hand is full — ${byId(id).name} burns.`, 'hurt');
    return null;
  }
  s.hand.push(id);
  return id;
}

export function startTurn(g, who) {
  const s = side(g, who);
  g.active = who;
  if (who === 'player') { g.turn += 1; g.stats.turns = g.turn; }
  s.manaMax = Math.min(10, s.manaMax + 1);
  s.mana = s.manaMax;
  for (const c of s.board) { c.ready = true; c.sick = false; }
  drawCard(g, who);
  log(g, `— ${who === 'player' ? 'Your turn' : "The Warden's turn"} ${g.turn} · ${s.mana} mana —`, 'turn');
}

export function canPlay(g, who, handIdx) {
  const s = side(g, who);
  const def = byId(s.hand[handIdx]);
  if (!def || def.cost > s.mana) return false;
  if (def.kind === 'creature' && s.board.length >= BOARD_MAX) return false;
  return true;
}

// target: {type:'hero',who} | {type:'creature',who,uid} | null
export function playCard(g, who, handIdx, target = null) {
  const s = side(g, who);
  const def = byId(s.hand[handIdx]);
  if (!canPlay(g, who, handIdx)) return { ok: false };
  s.hand.splice(handIdx, 1);
  s.mana -= def.cost;
  if (who === 'player') g.stats.played += 1;
  const events = [{ fx: 'play', who, name: def.name }];
  log(g, `${s.name} plays ${def.name} (${def.cost}).`, who === 'player' ? 'good' : 'bad');

  if (def.kind === 'creature') {
    const c = {
      uid: uid++, id: def.id, name: def.name, el: def.el,
      atk: def.atk, hp: def.hp, maxHp: def.hp,
      kw: def.kw.slice(), sick: !def.kw.includes('rush'),
      ready: def.kw.includes('rush'), wardUp: def.kw.includes('ward'),
    };
    s.board.push(c);
    for (const kw of def.kw) {
      if (kw.startsWith('blast:')) {
        const n = +kw.split(':')[1];
        const foes = side(g, other(who)).board;
        if (foes.length) {
          const victim = g.rng.pick(foes);
          events.push(...damageCreature(g, other(who), victim, n, def.name));
        } else {
          events.push(...damageHero(g, other(who), n, def.name));
        }
      }
      if (kw === 'echo') { drawCard(g, who); log(g, `${def.name}'s echo draws a card.`); }
    }
  } else {
    s.grave += 1;
    if (def.dmg) {
      if (target && target.type === 'creature') {
        const victim = side(g, target.who).board.find((c) => c.uid === target.uid);
        if (victim) events.push(...damageCreature(g, target.who, victim, def.dmg, def.name));
      } else if (target && target.type === 'hero') {
        events.push(...damageHero(g, target.who, def.dmg, def.name));
      }
    }
    if (def.heal) {
      const healed = Math.min(def.heal, s.maxLife - s.life);
      s.life += healed;
      drawCard(g, who);
      log(g, `${def.name} restores ${healed} life and draws.`, 'good');
      events.push({ fx: 'heal', who, amount: healed });
    }
    if (def.aoe) {
      for (const c of side(g, other(who)).board.slice()) {
        events.push(...damageCreature(g, other(who), c, def.aoe, def.name));
      }
    }
  }
  sweepDead(g, events);
  checkEnd(g);
  return { ok: true, events };
}

export function legalTargets(g, who) {
  // What `who`'s creatures may attack: Guard creatures first, else anything.
  const foeSide = side(g, other(who));
  const guards = foeSide.board.filter((c) => c.kw.includes('guard'));
  if (guards.length) return guards.map((c) => ({ type: 'creature', who: other(who), uid: c.uid }));
  return [
    ...foeSide.board.map((c) => ({ type: 'creature', who: other(who), uid: c.uid })),
    { type: 'hero', who: other(who) },
  ];
}

export function attack(g, who, attackerUid, target) {
  const s = side(g, who);
  const atk = s.board.find((c) => c.uid === attackerUid);
  if (!atk || !atk.ready || atk.sick) return { ok: false };
  const legal = legalTargets(g, who);
  const okTarget = legal.some((t) => t.type === target.type && t.who === target.who && t.uid === target.uid);
  if (!okTarget) return { ok: false };
  atk.ready = false;
  const events = [{ fx: 'attack', who, uid: atk.uid, target }];
  if (target.type === 'hero') {
    log(g, `${atk.name} strikes ${side(g, target.who).name} for ${atk.atk}.`, who === 'player' ? 'good' : 'bad');
    events.push(...damageHero(g, target.who, atk.atk, atk.name));
    if (atk.kw.includes('drain')) drainHeal(g, who, atk.atk, events);
  } else {
    const def = side(g, target.who).board.find((c) => c.uid === target.uid);
    log(g, `${atk.name} (${atk.atk}/${atk.hp}) crashes into ${def.name} (${def.atk}/${def.hp}).`);
    events.push(...damageCreature(g, target.who, def, atk.atk, atk.name, atk));
    events.push(...damageCreature(g, who, atk, def.atk, def.name, def));
    if (atk.kw.includes('drain')) drainHeal(g, who, atk.atk, events);
  }
  sweepDead(g, events);
  checkEnd(g);
  return { ok: true, events };
}

function drainHeal(g, who, amount, events) {
  const s = side(g, who);
  const healed = Math.min(amount, s.maxLife - s.life);
  if (healed > 0) {
    s.life += healed;
    log(g, `Drain restores ${healed} life to ${s.name}.`, 'good');
    events.push({ fx: 'heal', who, amount: healed });
  }
}

export function damageHero(g, who, amount, source) {
  const s = side(g, who);
  s.life -= amount;
  if (who === 'foe') g.stats.dealt += amount; else g.stats.taken += amount;
  log(g, `${source} deals ${amount} to ${s.name} — ${Math.max(0, s.life)} life left.`, who === 'player' ? 'hurt' : 'good');
  return [{ fx: 'heroHit', who, amount }];
}

export function damageCreature(g, who, creature, amount, source, attacker = null) {
  if (amount <= 0) return [];
  if (creature.wardUp) {
    creature.wardUp = false;
    log(g, `${creature.name}'s Ward shrugs off ${source}.`);
    return [{ fx: 'ward', who, uid: creature.uid }];
  }
  creature.hp -= amount;
  const events = [{ fx: 'hit', who, uid: creature.uid, amount }];
  if (attacker && attacker.kw.includes('venom') && creature.hp > 0) {
    creature.hp = 0;
    log(g, `Venom — ${creature.name} withers where it stands.`, 'hurt');
  }
  return events;
}

export function sweepDead(g, events = []) {
  for (const who of ['player', 'foe']) {
    const s = side(g, who);
    const dead = s.board.filter((c) => c.hp <= 0);
    for (const c of dead) {
      log(g, `${c.name} falls.`, who === 'player' ? 'hurt' : 'good');
      events.push({ fx: 'death', who, uid: c.uid, name: c.name });
    }
    s.board = s.board.filter((c) => c.hp > 0);
    s.grave += dead.length;
  }
  return events;
}

export function endTurn(g, who) {
  const s = side(g, who);
  for (const c of s.board) {
    if (c.kw.includes('grow')) { c.atk += 1; c.hp += 1; c.maxHp += 1; log(g, `${c.name} grows to ${c.atk}/${c.hp}.`); }
  }
}

export function checkEnd(g) {
  if (g.winner) return g.winner;
  if (g.foe.life <= 0 && g.player.life > 0) g.winner = 'player';
  else if (g.player.life <= 0) g.winner = 'foe';
  if (g.winner) g.phase = 'over';
  return g.winner;
}

// A staged mid-game for screenshot scenes: real state, real renderer.
export function stageScene(g, scene) {
  const put = (who, id, hp, ready) => {
    const def = byId(id);
    side(g, who).board.push({
      uid: uid++, id, name: def.name, el: def.el, atk: def.atk,
      hp: hp ?? def.hp, maxHp: def.hp, kw: def.kw.slice(),
      sick: false, ready: !!ready, wardUp: def.kw.includes('ward'),
    });
  };
  g.phase = 'battle';
  g.turn = 6; g.stats.turns = 6; g.stats.played = 9; g.stats.dealt = 13; g.stats.taken = 8;
  g.player.life = 16; g.player.mana = 5; g.player.manaMax = 6;
  g.foe.life = 13; g.foe.mana = 0; g.foe.manaMax = 6;
  g.player.hand = ['ember-lance', 'void-reaper', 'tidecaller', 'starfall'];
  g.foe.hand = ['magma-brute', 'snare-of-roots', 'cinder-imp'];
  g.player.deck = g.player.deck.slice(0, 11);
  g.foe.deck = g.foe.deck.slice(0, 12);
  put('foe', 'mist-warden', 3, false);
  put('foe', 'soul-drinker', 4, false);
  put('foe', 'thorn-sprite', 2, false);
  put('player', 'pyre-knight', 2, true);
  put('player', 'briar-beast', 4, true);
  put('player', 'ash-squire', 3, false);
  g.log = [
    { text: "— The Warden's turn 6 · 6 mana —", tone: 'turn' },
    { text: 'The Ashen Warden plays Soul Drinker (4).', tone: 'bad' },
    { text: 'Soul Drinker strikes You, the Challenger for 4.', tone: 'bad' },
    { text: 'Drain restores 2 life to The Ashen Warden.', tone: 'good' },
    { text: '— Your turn 6 · 6 mana —', tone: 'turn' },
    { text: 'Pyre Knight is ready. Mist Warden guards the way.', tone: '' },
  ];
  if (scene === 'win') { g.foe.life = 0; g.winner = 'player'; g.phase = 'over'; }
  if (scene === 'loss') { g.player.life = 0; g.winner = 'foe'; g.phase = 'over'; }
  return g;
}
