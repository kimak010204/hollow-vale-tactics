// Enemy AI planner. For each enemy unit it searches every reachable tile
// and every target it could strike from there, scoring expected damage,
// kill potential, cover, height, backstab angles and self-preservation.
// Healers mend wounded allies; casters look for clustered targets.

import { movementRange, pathTo, manhattan, terrainAt, unitAt } from './board.js';
import { previewAttack, attackBlockReason } from './combat.js';
import { classOf } from './units.js';

function tileScore(state, unit, x, y) {
  const t = terrainAt(state, x, y);
  let s = t.def * 2.2 + t.eva * 0.12 + t.height * 2;
  // Prefer standing near allies (focus fire / healer cover), avoid isolation.
  const allies = state.units.filter(u => u.alive && u.side === unit.side && u !== unit);
  if (allies.length) {
    const nearest = Math.min(...allies.map(u => Math.abs(u.x - x) + Math.abs(u.y - y)));
    s += Math.max(0, 4 - nearest) * 0.5;
  }
  return s;
}

function attackScore(state, unit, target, fromX, fromY) {
  const ghost = { ...unit, x: fromX, y: fromY };
  if (attackBlockReason(state, ghost, target)) return -Infinity;
  const p = previewAttack(state, ghost, target);
  let s = (p.hit / 100) * p.dmg * 3;
  if (p.kill) s += 60;                                   // finish them
  s += (1 - target.hp / target.maxHp) * 14;              // focus the wounded
  s += Math.min(12, state.round * 1.5);                  // press harder as rounds pass
  if (target.cls === 'cleric' || target.cls === 'mage') s += 9; // kill support first
  if (p.angle === 'back') s += 10;
  if (p.counter) s -= (p.counter.hit / 100) * p.counter.dmg * 1.6;
  if (p.counter && p.counter.dmg >= unit.hp) s -= 45;    // don't suicide
  return s;
}

/**
 * Plan one enemy activation.
 * Returns {moveNode|null, action: 'attack'|'ability'|'wait', target}
 * where target is a unit, or {x,y} for area abilities.
 */
export function planEnemy(state, unit) {
  const heroes = state.units.filter(u => u.alive && u.side === 'player');
  const allies = state.units.filter(u => u.alive && u.side === 'enemy');
  const moveMap = movementRange(state, unit);
  const ab = classOf(unit).ability;
  const abilityReady = unit.cd <= 0 && unit.mp >= ab.mp;

  // 1) Healer: mend the most wounded ally in reach (including self).
  if (ab.kind === 'heal' && abilityReady) {
    const wounded = allies.filter(u => u.hp <= u.maxHp - 8)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    for (const patient of wounded) {
      for (const node of moveMap.values()) {
        if (Math.abs(node.x - patient.x) + Math.abs(node.y - patient.y) <= 3) {
          return { moveNode: node, action: 'ability', target: patient };
        }
      }
    }
  }

  // 2) Caster: fireball a cluster of 2+ heroes (never fry own side for fun).
  if (ab.kind === 'aoe' && abilityReady) {
    let best = null;
    for (const node of moveMap.values()) {
      for (const hero of heroes) {
        if (Math.abs(node.x - hero.x) + Math.abs(node.y - hero.y) > 3) continue;
        const caughtHeroes = heroes.filter(h => Math.abs(h.x - hero.x) <= 1 && Math.abs(h.y - hero.y) <= 1).length;
        const caughtAllies = allies.filter(a => Math.abs(a.x - hero.x) <= 1 && Math.abs(a.y - hero.y) <= 1).length;
        const score = caughtHeroes * 30 - caughtAllies * 35 + tileScore(state, unit, node.x, node.y);
        if (caughtHeroes >= 2 && (!best || score > best.score)) {
          best = { moveNode: node, action: 'ability', target: { x: hero.x, y: hero.y }, score };
        }
      }
    }
    if (best) return best;
  }

  // 3) Best attack from any reachable tile (ability shot when it clearly wins).
  let best = null;
  for (const node of moveMap.values()) {
    const base = tileScore(state, unit, node.x, node.y);
    for (const hero of heroes) {
      let s = attackScore(state, unit, hero, node.x, node.y);
      if (s === -Infinity) continue;
      s += base;
      let action = 'attack';
      if (abilityReady && ab.kind === 'shot') {
        const ghost = { ...unit, x: node.x, y: node.y };
        const opts = ab.id === 'piercing' ? { piercing: true, bonusAtk: 4 }
          : ab.id === 'venom' ? { alwaysHit: true } : { bonusAtk: 3 };
        const p = previewAttack(state, ghost, hero, opts);
        const abilityScore = (p.hit / 100) * p.dmg * 3 + (p.kill ? 60 : 0) + base + 6;
        if (abilityScore > s + 8) { s = abilityScore; action = 'ability'; }
      }
      if (!best || s > best.score) best = { moveNode: node, action, target: hero, score: s };
    }
  }
  if (best && best.score > -20) return best;

  // 4) No attack available: advance toward the nearest hero, ending on
  //    the best cover tile that still closes the distance. Self-buff if close.
  let advance = null;
  for (const node of moveMap.values()) {
    const dist = Math.min(...heroes.map(h => Math.abs(h.x - node.x) + Math.abs(h.y - node.y)));
    const score = -dist * 6 + tileScore(state, unit, node.x, node.y);
    if (!advance || score > advance.score) advance = { moveNode: node, score, dist };
  }
  if (advance) {
    if (abilityReady && ab.kind === 'self' && advance.dist <= 4) {
      return { moveNode: advance.moveNode, action: 'ability', target: unit };
    }
    return { moveNode: advance.moveNode, action: 'wait', target: null };
  }
  return { moveNode: null, action: 'wait', target: null };
}

export { pathTo, unitAt, manhattan };
