// render.js — turns game state into the table you see. Full re-render on
// every change; animation classes and floaters carry the motion.
import { byId, ELEMENTS, kwLabel } from './cards.js';
import { canPlay, legalTargets } from './state.js';

const ART = {
  imp: '♨', shield: '⛨', lance: '➶', knight: '♞', brute: '▲', wave: '≋',
  mist: '☁', leviathan: '♆', blessing: '✚', sprite: '✿', beast: '♣',
  elder: '♧', roots: '⚘', stalker: '☾', drinker: '♱', reaper: '☠',
  starfall: '✵', warden: '♜',
};

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export function cardEl(def, opts = {}) {
  const c = el('div', `card el-${def.el}`);
  c.dataset.id = def.id;
  if (opts.uid) c.dataset.uid = opts.uid;
  c.appendChild(el('div', 'cost', String(def.cost)));
  c.appendChild(el('div', 'el-glyph', ELEMENTS[def.el].glyph));
  c.appendChild(el('div', 'cname', def.name));
  c.appendChild(el('div', 'art', ART[def.art] || ELEMENTS[def.el].glyph));
  const body = el('div', 'ctext', def.text);
  c.appendChild(body);
  if (def.kw && def.kw.length) {
    const row = el('div', 'kw-row');
    for (const kw of def.kw) row.appendChild(el('span', 'kw', kwLabel(kw)));
    c.appendChild(row);
  }
  const stats = el('div', 'stats');
  if (def.kind === 'creature') {
    stats.appendChild(el('div', 'atk', String(opts.atk ?? def.atk)));
    const hp = el('div', 'hp' + ((opts.hp ?? def.hp) < def.hp ? ' hurt' : ''), String(opts.hp ?? def.hp));
    stats.appendChild(hp);
  } else {
    stats.appendChild(el('div', 'spell-tag', '✦ SPELL'));
    const power = def.dmg ? `−${def.dmg}♥` : def.heal ? `+${def.heal}♥` : def.aoe ? `−${def.aoe}✸` : '';
    stats.appendChild(el('div', 'spell-tag', power));
  }
  c.appendChild(stats);
  return c;
}

function heroBar(g, who, ui) {
  const s = g[who];
  const bar = document.getElementById(who === 'foe' ? 'foe-bar' : 'player-bar');
  bar.innerHTML = '';
  bar.classList.toggle('targetable', !!ui.targets?.some((t) => t.type === 'hero' && t.who === who));
  bar.dataset.hero = who;
  bar.appendChild(el('div', 'portrait', who === 'foe' ? '♜' : '⚔'));
  const meta = el('div', 'hero-meta');
  meta.appendChild(el('div', 'hero-name', who === 'foe' ? 'The Ashen Warden' : 'You, the Challenger'));
  meta.appendChild(el('div', 'hero-sub',
    who === 'foe' ? 'KEEPER OF THE ASHEN COURT' : 'CHALLENGER FOR THE THRONE OF ASH'));
  bar.appendChild(meta);

  const life = el('div', 'life-wrap');
  life.appendChild(el('div', 'life-num', `${Math.max(0, s.life)}♥`));
  const track = el('div', 'life-bar');
  const fill = el('div', 'life-fill');
  fill.style.width = `${Math.max(0, Math.min(100, (s.life / s.maxLife) * 100))}%`;
  track.appendChild(fill);
  life.appendChild(track);
  bar.appendChild(life);

  const mana = el('div', 'mana');
  for (let i = 0; i < s.manaMax; i++) mana.appendChild(el('div', 'crystal' + (i < s.mana ? ' full' : '')));
  mana.appendChild(el('span', 'mana-num', `${s.mana}/${s.manaMax}◆`));
  bar.appendChild(mana);

  if (who === 'foe') {
    const backs = el('div', 'hand-backs');
    for (let i = 0; i < s.hand.length; i++) backs.appendChild(el('div', 'card-back', '◆'));
    bar.appendChild(backs);
  }
  const deck = el('div', 'pile');
  deck.appendChild(el('b', '', String(s.deck.length)));
  deck.appendChild(el('span', '', 'DECK'));
  bar.appendChild(deck);
  const grave = el('div', 'pile');
  grave.appendChild(el('b', '', String(s.grave)));
  grave.appendChild(el('span', '', 'ASHES'));
  bar.appendChild(grave);
}

function boardRow(g, who, ui) {
  const row = document.getElementById(who === 'foe' ? 'foe-board' : 'player-board');
  row.innerHTML = '';
  const board = g[who].board;
  if (!board.length) {
    row.appendChild(el('div', 'board-empty',
      who === 'foe' ? '— the Warden\'s court stands empty —' : '— your court awaits its first champion —'));
    return;
  }
  for (const c of board) {
    const node = cardEl(byId(c.id), { uid: c.uid, atk: c.atk, hp: c.hp });
    node.dataset.who = who;
    if (c.wardUp) node.classList.add('warded');
    if (who === 'player' && g.active === 'player' && g.phase === 'battle' && c.ready && !c.sick) {
      node.classList.add('ready');
    }
    if (c.sick) node.classList.add('sick');
    if (ui.selectedAttacker === c.uid) node.classList.add('selected');
    if (ui.targets?.some((t) => t.type === 'creature' && t.uid === c.uid)) {
      node.classList.add('targetable');
    }
    if (ui.justPlayed === c.uid) node.classList.add('dealt');
    row.appendChild(node);
  }
}

function handRow(g, ui) {
  const hand = document.getElementById('hand');
  hand.innerHTML = '';
  const n = g.player.hand.length;
  g.player.hand.forEach((id, i) => {
    const def = byId(id);
    const node = cardEl(def);
    node.dataset.handIdx = i;
    const playable = g.phase === 'battle' && g.active === 'player' && !ui.busy && canPlay(g, 'player', i);
    node.classList.add(playable ? 'playable' : 'unplayable');
    if (ui.selectedCard === i) node.classList.add('selected');
    if (ui.kbFocus === i) node.classList.add('kb-focus');
    const tilt = n > 1 ? (i - (n - 1) / 2) * 3.2 : 0;
    const lift = n > 1 ? Math.abs(i - (n - 1) / 2) * 4 : 0;
    node.style.transform = `rotate(${tilt}deg) translateY(${lift}px)`;
    node.appendChild(el('div', 'key-hint', String(i + 1)));
    hand.appendChild(node);
  });
  if (!n) hand.appendChild(el('div', 'board-empty', '— your hand is empty; the deck will provide —'));
}

export function render(g, ui) {
  heroBar(g, 'foe', ui);
  heroBar(g, 'player', ui);
  boardRow(g, 'foe', ui);
  boardRow(g, 'player', ui);
  handRow(g, ui);

  const banner = document.getElementById('turn-banner');
  banner.textContent = g.phase === 'over'
    ? (g.winner === 'player' ? '✦ THE THRONE IS YOURS ✦' : 'THE COURT KEEPS ITS WARDEN')
    : g.active === 'player' ? `YOUR TURN · ${g.turn}` : `WARDEN'S TURN · ${g.turn}`;
  document.getElementById('hint').textContent = ui.hint || '';
  document.getElementById('end-turn').disabled =
    !(g.phase === 'battle' && g.active === 'player' && !ui.busy);

  const logEl = document.getElementById('log');
  logEl.innerHTML = '';
  for (const entry of g.log.slice(-28)) {
    logEl.appendChild(el('li', entry.tone, entry.text));
  }
  logEl.scrollTop = logEl.scrollHeight;
}

export function renderTitleFan() {
  const fan = document.getElementById('title-fan');
  fan.innerHTML = '';
  const picks = ['ashen-warden', 'void-reaper', 'deep-leviathan', 'grove-elder', 'magma-brute'];
  picks.forEach((id, i) => {
    const node = cardEl(byId(id));
    node.style.transform = `rotate(${(i - 2) * 7}deg) translateY(${Math.abs(i - 2) * 12}px)`;
    fan.appendChild(node);
  });
}

export function renderEnd(g) {
  const won = g.winner === 'player';
  document.getElementById('end-kicker').textContent = won ? 'THE ASHEN COURT BOWS' : 'THE COURT KEEPS ITS WARDEN';
  document.getElementById('end-title').textContent = won ? '✦ Victory ✦' : 'Defeat';
  document.getElementById('end-line').textContent = won
    ? `The Warden's crown rolls across the stones. ${g.player.life}♥ to spare — the throne of ash is yours.`
    : 'Ash settles over your court. The Warden reshuffles, patient as winter. Duel again?';
  const stats = document.getElementById('end-stats');
  stats.innerHTML = '';
  const rows = [
    [g.stats.turns, 'TURNS'], [g.stats.played, 'CARDS PLAYED'],
    [g.stats.dealt, 'DAMAGE DEALT'], [g.stats.taken, 'DAMAGE TAKEN'],
    [Math.max(0, g.player.life) + '♥', 'LIFE LEFT'],
  ];
  for (const [v, label] of rows) {
    const s = el('div', 'stat');
    s.appendChild(el('b', '', String(v)));
    s.appendChild(el('span', '', label));
    stats.appendChild(s);
  }
  document.getElementById('end-screen').classList.remove('hidden');
}

export { legalTargets };
