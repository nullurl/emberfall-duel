// ai.js — the Ashen Warden's brain: readable, counterable, not random mush.
// It plans one action at a time so the renderer can animate each step.
import { byId } from './cards.js';
import { side, other, legalTargets, BOARD_MAX } from './state.js';

function creatureValue(c) {
  let v = c.atk * 1.15 + c.hp;
  if (c.kw.includes('guard')) v += 1.2;
  if (c.kw.includes('drain')) v += 1;
  if (c.kw.includes('venom')) v += 1.4;
  if (c.kw.includes('ward') && c.wardUp) v += 1;
  if (c.kw.includes('grow')) v += 0.8;
  return v;
}

function spellPlan(g, who, def) {
  const foeSide = side(g, other(who));
  const me = side(g, who);
  if (def.aoe) {
    const kills = foeSide.board.filter((c) => c.hp <= def.aoe && !c.wardUp).length;
    const total = foeSide.board.length;
    if (kills >= 2 || (total >= 3 && kills >= 1)) return { target: null, score: 4 + kills * 2 };
    return null;
  }
  if (def.heal) {
    if (me.life <= me.maxLife - 5 || me.hand.length <= 2) return { target: null, score: 3 };
    return null;
  }
  if (def.dmg) {
    // Lethal to the hero beats everything.
    if (foeSide.life <= def.dmg) return { target: { type: 'hero', who: other(who) }, score: 99 };
    // Best creature it cleanly removes (snare only hits creatures).
    let best = null;
    for (const c of foeSide.board) {
      if (!c.wardUp && c.hp <= def.dmg) {
        const score = creatureValue(c) + (c.kw.includes('guard') ? 1.5 : 0);
        if (!best || score > best.score) best = { target: { type: 'creature', who: other(who), uid: c.uid }, score };
      }
    }
    if (best && best.score >= 4) return best;
    if (def.id === 'ember-lance' && foeSide.life <= 9) {
      return { target: { type: 'hero', who: other(who) }, score: 2.5 };
    }
  }
  return null;
}

// Returns the next action: {type:'play',handIdx,target} | {type:'attack',uid,target} | {type:'pass'}
export function planNext(g, who = 'foe') {
  const me = side(g, who);
  const foeSide = side(g, other(who));
  const sloppy = g.difficulty === 'casual';

  // 1) Play cards: highest value per mana first, spells when they pay off.
  let bestPlay = null;
  me.hand.forEach((id, i) => {
    const def = byId(id);
    if (def.cost > me.mana) return;
    if (def.kind === 'creature') {
      if (me.board.length >= BOARD_MAX) return;
      let score = def.atk * 1.15 + def.hp + def.kw.length * 0.9 - def.cost * 0.4;
      if (def.kw.includes('rush') && foeSide.life <= def.atk) score += 50;
      if (!bestPlay || score > bestPlay.score) bestPlay = { type: 'play', handIdx: i, target: null, score };
    } else {
      const plan = spellPlan(g, who, def);
      if (plan && (!bestPlay || plan.score > bestPlay.score)) {
        bestPlay = { type: 'play', handIdx: i, target: plan.target, score: plan.score };
      }
    }
  });
  const ready = me.board.filter((c) => c.ready && !c.sick);
  // Play first unless a ready creature has lethal right now.
  const faceDamage = ready.reduce((n, c) => n + c.atk, 0);
  const guardUp = foeSide.board.some((c) => c.kw.includes('guard'));
  if (bestPlay && !(ready.length && !guardUp && faceDamage >= foeSide.life)) {
    if (!sloppy || g.rng.next() > 0.25) return bestPlay;
  }

  // 2) Attacks: lethal, then favourable trades, then face.
  for (const c of ready) {
    const targets = legalTargets(g, who);
    const hero = targets.find((t) => t.type === 'hero');
    if (hero && c.atk >= foeSide.life) return { type: 'attack', uid: c.uid, target: hero };
    let bestTrade = null;
    for (const t of targets) {
      if (t.type !== 'creature') continue;
      const def = foeSide.board.find((x) => x.uid === t.uid);
      const kills = c.kw.includes('venom') || (!def.wardUp && c.atk >= def.hp);
      const survives = def.atk < c.hp || c.wardUp;
      let score = -Infinity;
      if (kills && survives) score = creatureValue(def) + 2;
      else if (kills && creatureValue(def) > creatureValue(c) + 0.5) score = creatureValue(def);
      else if (def.kw.includes('guard') && kills) score = creatureValue(def) + 1;
      if (score > -Infinity && (!bestTrade || score > bestTrade.score)) {
        bestTrade = { type: 'attack', uid: c.uid, target: t, score };
      }
    }
    if (bestTrade && (!sloppy || g.rng.next() > 0.3)) return bestTrade;
    if (hero) {
      // Hold back a big drain/grow body only when badly behind on board.
      const behind = foeSide.board.length >= me.board.length + 2 && c.hp >= 5;
      if (!behind) return { type: 'attack', uid: c.uid, target: hero };
    }
    // Guard in the way and no good trade: chip the guard with the smallest attacker.
    const guardTargets = targets.filter((t) => t.type === 'creature');
    if (guardTargets.length && c === ready.reduce((a, b) => (a.atk <= b.atk ? a : b))) {
      return { type: 'attack', uid: c.uid, target: guardTargets[0] };
    }
  }
  if (bestPlay) return bestPlay;
  return { type: 'pass' };
}
