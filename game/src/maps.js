// The three campaign maps of Hollow Vale and the terrain legend.
// Terrain is data: movement cost, defensive cover, evasion and height,
// so positioning decisions come straight from these numbers.

export const TERRAIN = {
  '.': { name: 'Grassland', cost: 1, def: 0, eva: 0, height: 0, desc: 'Open ground. No cover.' },
  'F': { name: 'Forest', cost: 2, def: 2, eva: 20, height: 0, desc: '+2 DEF, +20 evade. Slow to cross.' },
  'M': { name: 'Mountain', cost: 3, def: 2, eva: 10, height: 2, desc: '+2 DEF. Archers gain +1 range here.' },
  'H': { name: 'Hill', cost: 2, def: 1, eva: 10, height: 1, desc: '+1 DEF, +10 evade, height bonus.' },
  'R': { name: 'River', cost: Infinity, def: 0, eva: 0, height: -1, desc: 'Impassable. Use the bridge.' },
  'B': { name: 'Bridge', cost: 1, def: 0, eva: 0, height: 0, desc: 'The only way across the river.' },
  'U': { name: 'Ruins', cost: 2, def: 3, eva: 15, height: 0, desc: 'Broken walls: +3 DEF, +15 evade.' },
  'V': { name: 'Village', cost: 1, def: 2, eva: 10, height: 0, desc: '+2 DEF. Heal 4 HP at round start.' },
};

export const MAPS = [
  {
    id: 'ford',
    name: 'Map 1 — The Broken Ford',
    objective: 'Defeat every raider holding the ford.',
    intro: 'Raiders have seized the river crossing. Hold the bridge with your knight, shoot from the hill, and break them.',
    par: 6,
    grid: [
      '....FF..R..F..',
      '..F.....R..M..',
      '....UU..R.....',
      '.F......B..F..',
      '.....H..R..U..',
      '..V.....R.....',
      '....F...R..F..',
      '.M......B.....',
      '....FF..R..H..',
      '..F.....R.....',
    ],
    player: [
      ['knight', 'Ser Alden', 2, 4], ['spearman', 'Bram', 2, 5],
      ['archer', 'Wren', 1, 3], ['mage', 'Isolde', 1, 6],
      ['cleric', 'Sister Mae', 2, 6], ['rogue', 'Fenn', 3, 3],
    ],
    enemy: [
      ['pikeman', 'Ford Pike', 9, 3], ['crossbow', 'Boltman', 11, 2],
      ['brute', 'Ghor the Gate', 10, 4], ['assassin', 'Sable', 9, 6],
      ['cultist', 'Hexer Vane', 12, 5], ['pikeman', 'Bridge Pike', 8, 7],
      ['shaman', 'Old Tusk', 12, 7],
    ],
  },
  {
    id: 'ruins',
    name: 'Map 2 — Ruins of the Hollow King',
    objective: 'Rout the cult guarding the ruined court.',
    intro: 'The cult holds the old court. Ruins give heavy cover — flank through the trees instead of charging the gate.',
    par: 7,
    grid: [
      '..F..UUUU..F..',
      '....U....U.M..',
      '.F..U.F..U....',
      '....U....UU.F.',
      '..H....V......',
      '.....FF...H...',
      '.M....U....F..',
      '....F.U..UU...',
      '..F...U.......',
      '.....H....F...',
    ],
    player: [
      ['knight', 'Ser Alden', 2, 8], ['spearman', 'Bram', 3, 8],
      ['archer', 'Wren', 1, 9], ['mage', 'Isolde', 2, 9],
      ['cleric', 'Sister Mae', 4, 9], ['rogue', 'Fenn', 5, 8],
    ],
    enemy: [
      ['cultist', 'Hexer Vane', 7, 1], ['cultist', 'Sister Ash', 5, 1],
      ['brute', 'Court Brute', 6, 3], ['pikeman', 'Gate Pike', 4, 4],
      ['crossbow', 'Roof Bolt', 11, 1], ['assassin', 'Sable', 10, 5],
      ['shaman', 'Old Tusk', 8, 2], ['pikeman', 'Court Pike', 9, 4],
    ],
  },
  {
    id: 'vale',
    name: 'Map 3 — The Hollow Vale',
    objective: 'Defeat Warlord Malach and end the raid.',
    intro: 'Malach makes his stand between the river and the village. Every tile of cover counts now.',
    par: 8,
    grid: [
      '.M...F.R..F...',
      '...UU..R...M..',
      '..F....B..U...',
      '....H..R......',
      '.V.....R..F...',
      '....F..B...V..',
      '..U....R......',
      '.....M.R..H...',
      '.F.....B..F...',
      '....H..R......',
    ],
    player: [
      ['knight', 'Ser Alden', 2, 4], ['spearman', 'Bram', 2, 5],
      ['archer', 'Wren', 1, 3], ['mage', 'Isolde', 1, 6],
      ['cleric', 'Sister Mae', 2, 7], ['rogue', 'Fenn', 3, 6],
    ],
    enemy: [
      ['brute', 'Warlord Malach', 11, 4], ['pikeman', 'Vale Pike', 9, 3],
      ['pikeman', 'Vale Pike', 9, 6], ['crossbow', 'Boltman', 12, 2],
      ['cultist', 'Sister Ash', 12, 6], ['assassin', 'Sable', 10, 8],
      ['shaman', 'Old Tusk', 13, 5], ['crossbow', 'Roof Bolt', 11, 8],
    ],
  },
];

export const MAP_W = 14;
export const MAP_H = 10;
