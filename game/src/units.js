// Unit classes, stats and ability definitions for Hollow Vale Tactics.
// Every class has a distinct silhouette (drawn in render.js), a weapon,
// one active ability on a cooldown, and a passive trait that rewards positioning.

export const CLASSES = {
  knight: {
    name: 'Knight', role: 'Frontline wall', hp: 34, mp: 10, atk: 11, def: 7, mov: 4, rng: [1, 1], spd: 5,
    weapon: 'Oathblade', color: '#4f8ff7', accent: '#dbeafe',
    ability: { id: 'shieldwall', name: 'Shield Wall', mp: 4, cd: 3, kind: 'self',
      desc: 'Gain Shield (+6 DEF, blocks one hit) and taunt nearby foes.' },
    passive: 'Bulwark: adjacent allies take -2 damage.',
  },
  spearman: {
    name: 'Spearman', role: 'Reach & brace', hp: 28, mp: 8, atk: 10, def: 5, mov: 5, rng: [1, 2], spd: 7,
    weapon: 'Vale Pike', color: '#38bdf8', accent: '#e0f2fe',
    ability: { id: 'brace', name: 'Brace', mp: 3, cd: 2, kind: 'self',
      desc: 'Brace the pike: counterattacks deal +60% this round.' },
    passive: 'Long reach: strikes and counters at range 1-2.',
  },
  archer: {
    name: 'Archer', role: 'Long-range picker', hp: 22, mp: 10, atk: 11, def: 3, mov: 5, rng: [2, 4], spd: 9,
    weapon: 'Yew Longbow', color: '#34d399', accent: '#d1fae5',
    ability: { id: 'piercing', name: 'Piercing Shot', mp: 4, cd: 3, kind: 'shot',
      desc: 'A shot that ignores cover and armor, +4 damage.' },
    passive: 'High ground: +1 range and +15 hit from mountains/hills.',
  },
  mage: {
    name: 'Mage', role: 'Area damage', hp: 20, mp: 16, atk: 13, def: 2, mov: 4, rng: [1, 3], spd: 6,
    weapon: 'Ember Staff', color: '#a78bfa', accent: '#ede9fe',
    ability: { id: 'fireball', name: 'Fireball', mp: 6, cd: 3, kind: 'aoe', radius: 1,
      desc: 'Blast a 3x3 area: heavy damage and Burn on everyone caught.' },
    passive: 'Kindling: burned foes take +3 from your spells.',
  },
  cleric: {
    name: 'Cleric', role: 'Healer & smiter', hp: 24, mp: 16, atk: 9, def: 4, mov: 4, rng: [1, 2], spd: 6,
    weapon: 'Dawn Mace', color: '#fbbf24', accent: '#fef3c7',
    ability: { id: 'heal', name: 'Mend', mp: 5, cd: 1, kind: 'heal',
      desc: 'Restore 14 HP to an ally in range 3 and cleanse poison/burn.' },
    passive: 'Dawnlight: Smite deals +5 to cultists and the undead-touched.',
  },
  rogue: {
    name: 'Rogue', role: 'Flank assassin', hp: 23, mp: 10, atk: 12, def: 3, mov: 6, rng: [1, 1], spd: 11,
    weapon: 'Twin Fangs', color: '#f472b6', accent: '#fce7f3',
    ability: { id: 'venom', name: 'Venom Edge', mp: 4, cd: 3, kind: 'shot',
      desc: 'Strike that always hits and Poisons for 3 rounds.' },
    passive: 'Backstab: +7 damage from behind, +3 from the side.',
  },
  // --- enemy classes (same silhouettes, hostile palette) ---
  brute: {
    name: 'Brute', role: 'Crusher', hp: 40, mp: 6, atk: 13, def: 5, mov: 4, rng: [1, 1], spd: 4,
    weapon: 'Gate Maul', color: '#ef4444', accent: '#fee2e2', enemy: true, shape: 'knight',
    ability: { id: 'slam', name: 'Slam', mp: 3, cd: 3, kind: 'shot', desc: 'Heavy blow that can Stun.' },
    passive: 'Thick hide.',
  },
  pikeman: {
    name: 'Pikeman', role: 'Reach guard', hp: 27, mp: 6, atk: 10, def: 5, mov: 5, rng: [1, 2], spd: 6,
    weapon: 'Iron Pike', color: '#f87171', accent: '#fee2e2', enemy: true, shape: 'spearman',
    ability: { id: 'brace', name: 'Brace', mp: 3, cd: 2, kind: 'self', desc: 'Stronger counters.' },
    passive: 'Long reach.',
  },
  crossbow: {
    name: 'Crossbowman', role: 'Bolt sniper', hp: 21, mp: 6, atk: 11, def: 3, mov: 4, rng: [2, 4], spd: 7,
    weapon: 'Arbalest', color: '#fb923c', accent: '#ffedd5', enemy: true, shape: 'archer',
    ability: { id: 'piercing', name: 'Piercing Shot', mp: 4, cd: 3, kind: 'shot', desc: 'Ignores cover.' },
    passive: 'High ground bonus.',
  },
  cultist: {
    name: 'Cultist', role: 'Hex caster', hp: 20, mp: 14, atk: 12, def: 2, mov: 4, rng: [1, 3], spd: 6,
    weapon: 'Hex Rod', color: '#c084fc', accent: '#f3e8ff', enemy: true, shape: 'mage',
    ability: { id: 'fireball', name: 'Hexfire', mp: 6, cd: 3, kind: 'aoe', radius: 1, desc: 'Burning blast.' },
    passive: 'Kindling.',
  },
  shaman: {
    name: 'Shaman', role: 'War healer', hp: 23, mp: 16, atk: 8, def: 3, mov: 4, rng: [1, 2], spd: 6,
    weapon: 'Bone Totem', color: '#facc15', accent: '#fef9c3', enemy: true, shape: 'cleric',
    ability: { id: 'heal', name: 'Mend', mp: 5, cd: 1, kind: 'heal', desc: 'Heals an ally.' },
    passive: 'Dawnlight.',
  },
  assassin: {
    name: 'Assassin', role: 'Shadow blade', hp: 22, mp: 8, atk: 12, def: 3, mov: 6, rng: [1, 1], spd: 11,
    weapon: 'Shadow Fang', color: '#e879f9', accent: '#fae8ff', enemy: true, shape: 'rogue',
    ability: { id: 'venom', name: 'Venom Edge', mp: 4, cd: 3, kind: 'shot', desc: 'Poisoning strike.' },
    passive: 'Backstab.',
  },
};

let nextId = 1;

/** Create a live unit instance from a class id. */
export function makeUnit(cls, name, side, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, x, y,
    vx: x, vy: y, // visual position (tiles, lerped by the renderer)
    hp: c.hp, maxHp: c.hp, mp: c.mp, maxMp: c.mp,
    atk: c.atk, def: c.def, mov: c.mov, rng: [...c.rng], spd: c.spd,
    facing: side === 'player' ? 1 : -1, // 1 = east, -1 = west (for backstab)
    moved: false, acted: false, alive: true,
    cd: 0, status: {}, // status: {poison:n, burn:n, stun:n, shield:n, brace:n}
    bob: Math.random() * Math.PI * 2,
    flash: 0, lunge: 0, lungeDir: [0, 0],
  };
}

/** Crest letter shown on turn-order chips and the unit panel. */
export const CRESTS = { knight: 'K', spearman: 'S', archer: 'A', mage: 'M', cleric: 'C', rogue: 'R',
  brute: 'B', pikeman: 'P', crossbow: 'X', cultist: 'H', shaman: 'W', assassin: 'D' };

export function classOf(unit) { return CLASSES[unit.cls]; }
export function shapeOf(unit) { return CLASSES[unit.cls].shape || unit.cls; }
export function resetIds() { nextId = 1; }
