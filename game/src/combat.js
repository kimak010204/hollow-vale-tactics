// Combat resolution: hit chance with explained modifiers, damage,
// backstab geometry, counterattacks, status effects and the damage preview
// the player sees before committing to a shot. Every miss has a reason.

import { terrainAt, rangeOf, manhattan, hasLineOfSight } from './board.js';
import { classOf } from './units.js';

/** Which side of the defender the attacker strikes from: back / flank / front. */
export function attackAngle(attacker, defender) {
  const dx = attacker.x - defender.x;
  if (dx === 0) return 'flank';
  // Defender faces east (1) or west (-1); striking from behind means
  // standing on the opposite side of where they face.
  return Math.sign(dx) === -defender.facing ? 'back' : 'front';
}

/**
 * Full preview of an attack: hit %, damage range, crit, counter preview,
 * and the list of modifiers so the UI can explain every number.
 */
export function previewAttack(state, attacker, defender, opts = {}) {
  const aTerr = terrainAt(state, attacker.x, attacker.y);
  const dTerr = terrainAt(state, defender.x, defender.y);
  const mods = [];
  let hit = 88;
  if (dTerr.eva) { hit -= dTerr.eva; mods.push(`${dTerr.name} cover -${dTerr.eva} hit`); }
  if (aTerr.height > dTerr.height) { hit += 10; mods.push('High ground +10 hit'); }
  if (aTerr.height < dTerr.height) { hit -= 10; mods.push('Shooting uphill -10 hit'); }
  const dist = manhattan(attacker, defender);
  if (dist >= 4) { hit -= 8; mods.push('Long shot -8 hit'); }
  const flankAngle = attackAngle(attacker, defender);
  if (flankAngle === 'back') { hit += 10; mods.push('Striking from behind +10 hit'); }
  else if (flankAngle === 'flank') { hit += 5; mods.push('Flank angle +5 hit'); }
  if (opts.piercing) { hit = Math.max(hit, 92); mods.push('Piercing: ignores cover'); }
  if (opts.alwaysHit) hit = 100;
  hit = Math.max(25, Math.min(100, hit));

  let atk = attacker.atk + (opts.bonusAtk || 0);
  const angle = attackAngle(attacker, defender);
  let backstab = 0;
  if ((attacker.cls === 'rogue' || attacker.cls === 'assassin') && dist === 1) {
    if (angle === 'back') { backstab = 7; mods.push('BACKSTAB +7 damage'); }
    else if (angle === 'flank') { backstab = 3; mods.push('Flank strike +3 damage'); }
  }
  if (attacker.cls === 'cleric' && (defender.cls === 'cultist' || defender.cls === 'shaman')) {
    atk += 5; mods.push('Dawnlight smite +5');
  }
  if ((attacker.cls === 'mage' || attacker.cls === 'cultist') && defender.status.burn) {
    atk += 3; mods.push('Kindling +3 vs burning');
  }
  const armor = opts.piercing ? 0 : defender.def + dTerr.def + (defender.status.shield ? 6 : 0);
  if (dTerr.def && !opts.piercing) mods.push(`${dTerr.name} +${dTerr.def} DEF`);
  if (defender.status.shield && !opts.piercing) mods.push('Shield Wall +6 DEF');
  // Knight Bulwark: adjacent allied knight softens the blow.
  const bulwark = state.units.some(u => u.alive && u !== defender && u.side === defender.side &&
    (u.cls === 'knight') && manhattan(u, defender) === 1);
  const dmg = Math.max(1, atk + backstab - armor - (bulwark ? 2 : 0));
  if (bulwark) mods.push('Bulwark aura -2 damage');

  const crit = angle === 'back' ? 30 : 12;
  // Counterattack preview: defender strikes back if attacker is in its range.
  let counter = null;
  const [lo, hi] = rangeOf(state, defender);
  if (defender.alive && dist >= lo && dist <= hi && !defender.status.stun && !opts.noCounter) {
    const braceMul = defender.status.brace ? 1.6 : 1;
    const cDmg = Math.max(1, Math.round((defender.atk - attacker.def - aTerr.def) * braceMul));
    counter = { dmg: cDmg, hit: Math.max(25, Math.min(100, 85 - aTerr.eva)), brace: !!defender.status.brace };
  }
  return { hit, dmg, crit, counter, mods, angle, dist, kill: dmg >= defender.hp };
}

/** Can this unit legally attack that target right now? Returns reason or null. */
export function attackBlockReason(state, attacker, defender) {
  const [lo, hi] = rangeOf(state, attacker);
  const d = manhattan(attacker, defender);
  if (d < lo) return 'Too close for this weapon';
  if (d > hi) return 'Out of range';
  if (d > 1 && !hasLineOfSight(state, attacker, defender)) return 'Line of sight blocked by forest/mountain';
  return null;
}

/**
 * Resolve one strike. Mutates HP/status, returns an event describing what
 * happened (hit/miss + why, damage, crit, death) for animation and the log.
 */
export function resolveStrike(state, attacker, defender, opts = {}) {
  const p = previewAttack(state, attacker, defender, opts);
  const roll = state.rng() * 100;
  const ev = { attacker, defender, preview: p, hit: roll < p.hit, crit: false, dmg: 0, died: false, reason: '' };
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  if (!ev.hit) {
    const dTerr = terrainAt(state, defender.x, defender.y);
    ev.reason = dTerr.eva >= 15 ? `Missed — ${dTerr.name.toLowerCase()} cover!`
      : p.dist >= 4 ? 'Missed — the long shot sails wide!'
      : 'Missed — the defender twists away!';
    return ev;
  }
  ev.crit = state.rng() * 100 < p.crit;
  ev.dmg = ev.crit ? Math.round(p.dmg * 1.6) : p.dmg;
  if (defender.status.shield && !opts.piercing) {
    ev.dmg = Math.max(1, ev.dmg - 4);
    ev.reason = 'Shield absorbs the blow';
    delete defender.status.shield;
  }
  defender.hp -= ev.dmg;
  defender.flash = 1;
  if (opts.poison) defender.status.poison = 3;
  if (opts.burn) defender.status.burn = 2;
  if (opts.stun && state.rng() < 0.45) { defender.status.stun = 1; ev.stunned = true; }
  if (defender.hp <= 0) { defender.hp = 0; defender.alive = false; ev.died = true; }
  return ev;
}

/** Apply start-of-round status ticks to one unit; returns log lines. */
export function tickStatus(state, unit) {
  const lines = [];
  if (!unit.alive) return lines;
  if (unit.status.poison) {
    unit.hp -= 4; unit.status.poison--;
    if (!unit.status.poison) delete unit.status.poison;
    lines.push(`${unit.name} suffers 4 poison damage.`);
  }
  if (unit.status.burn) {
    unit.hp -= 5; unit.status.burn--;
    if (!unit.status.burn) delete unit.status.burn;
    lines.push(`${unit.name} burns for 5 damage.`);
  }
  if (terrainAt(state, unit.x, unit.y).name === 'Village' && unit.hp > 0) {
    const healed = Math.min(4, unit.maxHp - unit.hp);
    if (healed > 0) { unit.hp += healed; lines.push(`${unit.name} rests in the village (+${healed} HP).`); }
  }
  if (unit.hp <= 0) { unit.hp = 0; unit.alive = false; lines.push(`${unit.name} succumbs!`); }
  return lines;
}

export function statusLabel(unit) {
  const s = unit.status, out = [];
  if (s.poison) out.push(`Poison ${s.poison} rounds`);
  if (s.burn) out.push(`Burning ${s.burn} rounds`);
  if (s.stun) out.push('Stunned');
  if (s.shield) out.push('Shield Wall');
  if (s.brace) out.push('Braced');
  return out;
}

export function abilityReady(unit) {
  const ab = classOf(unit).ability;
  return unit.cd <= 0 && unit.mp >= ab.mp;
}
