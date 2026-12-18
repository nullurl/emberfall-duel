// main.js — Emberfall Duel controller: input (mouse + keyboard), the
// Warden's animated turn, event effects, and screenshot scenes.
import { byId } from './cards.js';
import { makeRng, seedFromUrl } from './rng.js';
import {
  newGame, startTurn, endTurn, playCard, attack, legalTargets, stageScene, canPlay,
} from './state.js';
import { planNext } from './ai.js';
import { render, renderTitleFan, renderEnd } from './render.js';
import { sfx, toggleMute, isMuted } from './sound.js';
import { floaterAt, burst, centerOf } from './fx.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let difficulty = 'warden';
let g = null;
const ui = {
  busy: false, selectedCard: null, selectedAttacker: null,
  targets: null, kbFocus: null, hint: '', justPlayed: null,
};

function draw() { render(g, ui); }
function setHint(text) { ui.hint = text; }
function clearSelection() {
  ui.selectedCard = null;
  ui.selectedAttacker = null;
  ui.targets = null;
}

function nodeFor(who, uid) {
  return document.querySelector(`.card[data-uid="${uid}"]`);
}
function heroNode(who) {
  return document.getElementById(who === 'foe' ? 'foe-bar' : 'player-bar');
}

// Turn state-rule events into sound, floaters and sparks.
async function playEvents(events) {
  for (const ev of events || []) {
    if (ev.fx === 'play') sfx.play();
    if (ev.fx === 'attack') {
      sfx.attack();
      const node = nodeFor(ev.who, ev.uid);
      if (node) node.classList.add(ev.who === 'player' ? 'lunge-up' : 'lunge-down');
      await wait(240);
    }
    if (ev.fx === 'hit') {
      sfx.hit();
      const node = nodeFor(ev.who, ev.uid);
      if (node) { node.classList.add('shake'); floaterAt(node, `−${ev.amount}`); }
      await wait(200);
    }
    if (ev.fx === 'heroHit') {
      sfx.hit();
      const node = heroNode(ev.who);
      floaterAt(node, `−${ev.amount}♥`);
      const c = centerOf(node);
      burst(c.x, c.y, ev.who === 'foe' ? '#ffb287' : '#ff8a7a', 16);
      await wait(220);
    }
    if (ev.fx === 'heal' && ev.amount > 0) {
      sfx.heal();
      floaterAt(heroNode(ev.who), `+${ev.amount}♥`, 'heal');
      await wait(180);
    }
    if (ev.fx === 'ward') {
      floaterAt(nodeFor(ev.who, ev.uid), 'WARD', 'ward');
      await wait(180);
    }
    if (ev.fx === 'death') {
      sfx.death();
      const node = nodeFor(ev.who, ev.uid);
      if (node) { const c = centerOf(node); burst(c.x, c.y, '#e8b64c', 26); }
      await wait(200);
    }
  }
}

async function afterAction(events) {
  draw();
  await playEvents(events);
  draw();
  if (g.phase === 'over') {
    ui.busy = true;
    clearSelection();
    draw();
    await wait(650);
    if (g.winner === 'player') {
      sfx.win();
      for (let i = 0; i < 5; i++) {
        burst(innerWidth * (0.2 + i * 0.15), innerHeight * 0.35, ['#ffb287', '#e8b64c', '#c07bff'][i % 3], 30);
        await wait(140);
      }
    } else sfx.lose();
    renderEnd(g);
    return true;
  }
  return false;
}

function defaultHint() {
  const ready = g.player.board.filter((c) => c.ready && !c.sick).length;
  const playable = g.player.hand.some((_, i) => canPlay(g, 'player', i));
  if (ready && playable) return 'Play a card, or click a glowing creature to attack. Guard must fall first.';
  if (ready) return 'Your creatures glow ready — click one, then its target.';
  if (playable) return 'Play a card from your hand (keys 1–8 work too).';
  return 'Nothing left to do — end your turn (Space).';
}

async function humanPlay(handIdx, target = null) {
  const def = byId(g.player.hand[handIdx]);
  if (def.kind === 'spell' && (def.dmg) && !target) {
    // Damage spells ask for a target: any creature, or the Warden himself
    // (Snare of Roots only bites creatures).
    ui.selectedCard = handIdx;
    ui.selectedAttacker = null;
    ui.targets = [
      ...g.foe.board.map((c) => ({ type: 'creature', who: 'foe', uid: c.uid })),
      ...g.player.board.map((c) => ({ type: 'creature', who: 'player', uid: c.uid })),
      ...(def.id === 'ember-lance' ? [{ type: 'hero', who: 'foe' }] : []),
    ];
    setHint(`${def.name}: choose a target (Esc cancels).`);
    sfx.click();
    draw();
    return;
  }
  ui.busy = true;
  clearSelection();
  const before = new Set(g.player.board.map((c) => c.uid));
  const res = playCard(g, 'player', handIdx, target);
  const fresh = g.player.board.find((c) => !before.has(c.uid));
  ui.justPlayed = fresh ? fresh.uid : null;
  if (def.kind === 'spell') sfx.spell();
  const over = await afterAction(res.events);
  ui.justPlayed = null;
  ui.busy = false;
  if (!over) { setHint(defaultHint()); draw(); }
}

async function humanAttack(attackerUid, target) {
  ui.busy = true;
  clearSelection();
  const res = attack(g, 'player', attackerUid, target);
  const over = await afterAction(res.events);
  ui.busy = false;
  if (!over) { setHint(defaultHint()); draw(); }
}

async function wardenTurn() {
  ui.busy = true;
  clearSelection();
  endTurn(g, 'player');
  startTurn(g, 'foe');
  sfx.turn();
  setHint('The Ashen Warden considers his court…');
  draw();
  await wait(750);
  for (let step = 0; step < 24 && g.phase === 'battle'; step++) {
    const action = planNext(g, 'foe');
    if (action.type === 'pass') break;
    if (action.type === 'play') {
      const def = byId(g.foe.hand[action.handIdx]);
      const before = new Set(g.foe.board.map((c) => c.uid));
      const res = playCard(g, 'foe', action.handIdx, action.target);
      const fresh = g.foe.board.find((c) => !before.has(c.uid));
      ui.justPlayed = fresh ? fresh.uid : null;
      if (def.kind === 'spell') sfx.spell();
      setHint(`The Warden plays ${def.name}.`);
      if (await afterAction(res.events)) return;
      ui.justPlayed = null;
    } else if (action.type === 'attack') {
      const attacker = g.foe.board.find((c) => c.uid === action.uid);
      setHint(attacker ? `${attacker.name} attacks!` : 'The Warden attacks!');
      draw();
      await wait(320);
      const res = attack(g, 'foe', action.uid, action.target);
      if (await afterAction(res.events)) return;
    }
    draw();
    await wait(420);
  }
  if (g.phase !== 'battle') return;
  endTurn(g, 'foe');
  startTurn(g, 'player');
  sfx.draw();
  ui.busy = false;
  setHint(defaultHint());
  draw();
}

function startDuel() {
  g = newGame(makeRng(seedFromUrl()), difficulty);
  g.phase = 'battle';
  clearSelection();
  ui.busy = false;
  startTurn(g, 'player');
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('end-screen').classList.add('hidden');
  setHint('Your move. Play a card, then end your turn when spent.');
  sfx.turn();
  draw();
}

// ---------- mouse ----------
document.getElementById('hand').addEventListener('click', (e) => {
  const node = e.target.closest('.card');
  if (!node || ui.busy || g.phase !== 'battle' || g.active !== 'player') return;
  const idx = +node.dataset.handIdx;
  if (canPlay(g, 'player', idx)) humanPlay(idx);
  else { sfx.click(); setHint('Not enough mana — or your court is full (5).'); draw(); }
});

document.getElementById('table').addEventListener('click', (e) => {
  if (ui.busy || g.phase !== 'battle' || g.active !== 'player') return;
  const cardNode = e.target.closest('.card[data-uid]');
  const heroBar = e.target.closest('.hero-bar');

  // Resolve a pending target choice first.
  if (ui.targets) {
    let target = null;
    if (cardNode) {
      target = ui.targets.find((t) => t.type === 'creature' && t.uid === +cardNode.dataset.uid);
    } else if (heroBar) {
      target = ui.targets.find((t) => t.type === 'hero' && t.who === heroBar.dataset.hero);
    }
    if (target) {
      if (ui.selectedAttacker != null) humanAttack(ui.selectedAttacker, target);
      else if (ui.selectedCard != null) humanPlay(ui.selectedCard, target);
      return;
    }
  }
  // Pick an attacker from your own board.
  if (cardNode && cardNode.dataset.who === 'player') {
    const c = g.player.board.find((x) => x.uid === +cardNode.dataset.uid);
    if (c && c.ready && !c.sick) {
      ui.selectedAttacker = c.uid;
      ui.selectedCard = null;
      ui.targets = legalTargets(g, 'player');
      const guard = g.foe.board.some((x) => x.kw.includes('guard'));
      setHint(guard
        ? `${c.name} must break the Guard first — pick a red-outlined target.`
        : `${c.name} (${c.atk}⚔) — strike a creature or the Warden himself.`);
      sfx.click();
      draw();
    } else if (c) {
      setHint(c.sick ? `${c.name} just arrived — it attacks next turn (Rush aside).` : `${c.name} has already attacked.`);
      draw();
    }
  }
});

document.getElementById('end-turn').addEventListener('click', () => {
  if (!ui.busy && g.phase === 'battle' && g.active === 'player') wardenTurn();
});

// ---------- keyboard ----------
let kbAttackerIdx = -1;
document.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') { updateMuteBtn(toggleMute()); return; }
  if (e.key === 'h' || e.key === 'H') {
    document.getElementById('help-screen').classList.toggle('hidden');
    return;
  }
  if (g.phase === 'title') {
    if (e.key === 'Enter' || e.key === ' ') startDuel();
    return;
  }
  if (ui.busy || g.phase !== 'battle' || g.active !== 'player') return;
  if (e.key >= '1' && e.key <= '8') {
    const idx = +e.key - 1;
    if (idx < g.player.hand.length && canPlay(g, 'player', idx)) humanPlay(idx);
  } else if (e.key === ' ') {
    e.preventDefault();
    wardenTurn();
  } else if (e.key === 'Escape') {
    clearSelection();
    setHint(defaultHint());
    draw();
  } else if (e.key === 'Tab') {
    e.preventDefault();
    const ready = g.player.board.filter((c) => c.ready && !c.sick);
    if (!ready.length) { setHint('No creature is ready to attack.'); draw(); return; }
    kbAttackerIdx = (kbAttackerIdx + 1) % ready.length;
    const c = ready[kbAttackerIdx];
    ui.selectedAttacker = c.uid;
    ui.selectedCard = null;
    ui.targets = legalTargets(g, 'player');
    ui.kbTargetIdx = 0;
    setHint(`${c.name} selected — ←→ choose target, Enter strikes.`);
    sfx.click();
    draw();
  } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && ui.targets?.length) {
    e.preventDefault();
    const d = e.key === 'ArrowRight' ? 1 : -1;
    ui.kbTargetIdx = ((ui.kbTargetIdx || 0) + d + ui.targets.length) % ui.targets.length;
    const t = ui.targets[ui.kbTargetIdx];
    const name = t.type === 'hero' ? 'the Warden' : g[t.who].board.find((c) => c.uid === t.uid)?.name;
    setHint(`Target: ${name} — Enter to confirm.`);
    draw();
  } else if (e.key === 'Enter' && ui.targets?.length) {
    const t = ui.targets[ui.kbTargetIdx || 0];
    if (ui.selectedAttacker != null) humanAttack(ui.selectedAttacker, t);
    else if (ui.selectedCard != null) humanPlay(ui.selectedCard, t);
  }
});

// ---------- chrome buttons ----------
function updateMuteBtn(muted) {
  document.getElementById('mute-btn').textContent = `Sound: ${muted ? 'off' : 'on'}`;
}
document.getElementById('mute-btn').addEventListener('click', () => updateMuteBtn(toggleMute()));
document.getElementById('help-btn').addEventListener('click', () =>
  document.getElementById('help-screen').classList.remove('hidden'));
document.getElementById('help-close').addEventListener('click', () =>
  document.getElementById('help-screen').classList.add('hidden'));
document.getElementById('restart-btn').addEventListener('click', startDuel);
document.getElementById('again-btn').addEventListener('click', startDuel);
document.getElementById('play-btn').addEventListener('click', startDuel);
document.querySelectorAll('.difficulty button').forEach((b) => {
  b.addEventListener('click', () => {
    difficulty = b.dataset.diff;
    document.querySelectorAll('.difficulty button').forEach((x) =>
      x.classList.toggle('picked', x === b));
    sfx.click();
  });
});

// ---------- boot / screenshot scenes ----------
const shot = new URLSearchParams(location.search).get('shot');
renderTitleFan();
g = newGame(makeRng(seedFromUrl()), difficulty);
if (shot === 'table' || shot === 'win' || shot === 'loss') {
  stageScene(g, shot);
  document.getElementById('title-screen').classList.add('hidden');
  setHint('Pyre Knight and Briar Beast glow ready — but Mist Warden guards the way. Ember Lance (2◆) could clear her.');
  draw();
  if (shot !== 'table') renderEnd(g);
} else {
  setHint('Welcome to the Ashen Court.');
  draw();
}
