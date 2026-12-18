// cards.js — the Emberfall card pool: four elements, creatures and spells.
export const ELEMENTS = {
  ember: { name: 'Ember', glyph: '▲', color: '#ff7a33', deep: '#7a2408' },
  tide:  { name: 'Tide',  glyph: '●', color: '#38b6ff', deep: '#0a3d66' },
  thorn: { name: 'Thorn', glyph: '✦', color: '#7ee06a', deep: '#1e4d14' },
  void:  { name: 'Void',  glyph: '◆', color: '#c07bff', deep: '#3d145e' },
};

// kw: guard | rush | drain | ward | venom | grow | blast:N | echo
export const POOL = [
  { id:'cinder-imp',   name:'Cinder Imp',    el:'ember', kind:'creature', cost:1, atk:2, hp:1, kw:['rush'],        text:'Rush. It arrives already swinging.', art:'imp' },
  { id:'ash-squire',   name:'Ash Squire',    el:'ember', kind:'creature', cost:1, atk:1, hp:3, kw:['guard'],       text:'Guard. Enemies must strike it first.', art:'shield' },
  { id:'ember-lance',  name:'Ember Lance',   el:'ember', kind:'spell',    cost:2, dmg:3,                 text:'Deal 3 damage to any target.', art:'lance' },
  { id:'pyre-knight',  name:'Pyre Knight',   el:'ember', kind:'creature', cost:3, atk:3, hp:3, kw:['blast:1'],     text:'Blast 1: on arrival, sear a random foe for 1.', art:'knight' },
  { id:'magma-brute',  name:'Magma Brute',   el:'ember', kind:'creature', cost:5, atk:6, hp:5, kw:[],              text:'No tricks. Just the mountain, walking.', art:'brute' },
  { id:'tidecaller',   name:'Tidecaller',    el:'tide',  kind:'creature', cost:2, atk:2, hp:3, kw:['echo'],        text:'Echo: draw a card when played.', art:'wave' },
  { id:'mist-warden',  name:'Mist Warden',   el:'tide',  kind:'creature', cost:3, atk:2, hp:5, kw:['guard','ward'],text:'Guard. Ward: shrugs off the first hit.', art:'mist' },
  { id:'deep-leviathan',name:'Deep Leviathan',el:'tide', kind:'creature', cost:7, atk:7, hp:8, kw:['guard'],       text:'Guard. The harbour bells ring themselves.', art:'leviathan' },
  { id:'tide-blessing',name:'Tide Blessing', el:'tide',  kind:'spell',    cost:3, heal:6,                text:'Restore 6 life to your hero and draw a card.', art:'blessing' },
  { id:'thorn-sprite', name:'Thorn Sprite',  el:'thorn', kind:'creature', cost:1, atk:1, hp:2, kw:['venom'],       text:'Venom: any creature it wounds dies.', art:'sprite' },
  { id:'briar-beast',  name:'Briar Beast',   el:'thorn', kind:'creature', cost:3, atk:3, hp:4, kw:['grow'],        text:'Grow: +1/+1 at the end of your turn.', art:'beast' },
  { id:'grove-elder',  name:'Grove Elder',   el:'thorn', kind:'creature', cost:6, atk:5, hp:7, kw:['drain'],       text:'Drain: its damage heals your hero.', art:'elder' },
  { id:'snare-of-roots',name:'Snare of Roots',el:'thorn',kind:'spell',    cost:4, dmg:5,                 text:'Deal 5 damage to a creature. Roots keep the rest.', art:'roots' },
  { id:'gloom-stalker',name:'Gloom Stalker', el:'void',  kind:'creature', cost:2, atk:3, hp:2, kw:['ward'],        text:'Ward: shrugs off the first hit.', art:'stalker' },
  { id:'soul-drinker', name:'Soul Drinker',  el:'void',  kind:'creature', cost:4, atk:4, hp:4, kw:['drain'],       text:'Drain: its damage heals your hero.', art:'drinker' },
  { id:'void-reaper',  name:'Void Reaper',   el:'void',  kind:'creature', cost:6, atk:6, hp:4, kw:['rush','drain'],text:'Rush. Drain. It collects in person.', art:'reaper' },
  { id:'starfall',     name:'Starfall',      el:'void',  kind:'spell',    cost:5, aoe:3,                 text:'Deal 3 damage to ALL enemy creatures.', art:'starfall' },
  { id:'ashen-warden', name:'The Ashen Warden',el:'void',kind:'creature', cost:8, atk:8, hp:8, kw:['guard','blast:2'],text:'Guard. Blast 2. The court rises for no one else.', art:'warden' },
];

export const byId = (id) => POOL.find((c) => c.id === id);

// Two 24-card decks with different temperaments.
export const PLAYER_DECK = [
  'cinder-imp','cinder-imp','ash-squire','ash-squire','thorn-sprite','tidecaller','tidecaller',
  'ember-lance','ember-lance','gloom-stalker','pyre-knight','pyre-knight','briar-beast','briar-beast',
  'mist-warden','tide-blessing','soul-drinker','soul-drinker','magma-brute','snare-of-roots',
  'grove-elder','void-reaper','starfall','deep-leviathan',
];
export const WARDEN_DECK = [
  'ash-squire','cinder-imp','thorn-sprite','thorn-sprite','gloom-stalker','gloom-stalker',
  'tidecaller','ember-lance','pyre-knight','briar-beast','mist-warden','mist-warden',
  'soul-drinker','tide-blessing','magma-brute','magma-brute','snare-of-roots','grove-elder',
  'void-reaper','starfall','deep-leviathan','ashen-warden','ember-lance','pyre-knight',
];

export function kwLabel(kw) {
  if (kw.startsWith('blast:')) return 'Blast ' + kw.split(':')[1];
  return kw[0].toUpperCase() + kw.slice(1);
}
