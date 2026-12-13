// Grid math: terrain lookup, Dijkstra movement ranges, path reconstruction,
// attack-range diamonds and line-of-sight. Pure functions over the state.

import { TERRAIN, MAP_W, MAP_H } from './maps.js';

export const TILE = 58;
export const BOARD_W = MAP_W * TILE;
export const BOARD_H = MAP_H * TILE;

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(state, x, y) {
  if (!inBounds(x, y)) return TERRAIN['.'];
  return TERRAIN[state.grid[y][x]] || TERRAIN['.'];
}
export function terrainChar(state, x, y) { return inBounds(x, y) ? state.grid[y][x] : '.'; }

export function unitAt(state, x, y) {
  return state.units.find(u => u.alive && u.x === x && u.y === y) || null;
}

/** Effective weapon range, including the archer high-ground bonus. */
export function rangeOf(state, unit) {
  let [lo, hi] = unit.rng;
  const t = terrainAt(state, unit.x, unit.y);
  if ((unit.cls === 'archer' || unit.cls === 'crossbow') && t.height >= 1) hi += 1;
  return [lo, hi];
}

/**
 * Dijkstra flood from a unit: every tile it can reach this turn.
 * Enemies block passage; allies can be passed through but not stopped on.
 * Returns a Map key -> {x, y, cost, prev}.
 */
export function movementRange(state, unit) {
  const budget = unit.mov;
  const seen = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  seen.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(state, nx, ny).cost;
      if (!isFinite(step)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // enemies block
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (seen.has(k) && seen.get(k).cost <= cost) continue;
      const node = { x: nx, y: ny, cost, prev: cur };
      seen.set(k, node);
      queue.push(node);
    }
  }
  // Cannot end on an occupied tile (except own start).
  for (const [k, node] of [...seen]) {
    const occ = unitAt(state, node.x, node.y);
    if (occ && occ !== unit) seen.delete(k);
  }
  return seen;
}

/** Reconstruct the tile path to a movement node (inclusive of both ends). */
export function pathTo(node) {
  const path = [];
  for (let n = node; n; n = n.prev) path.unshift({ x: n.x, y: n.y });
  return path;
}

/** All tiles inside a unit's weapon range from a (possibly hypothetical) position. */
export function attackTiles(state, unit, fromX = unit.x, fromY = unit.y) {
  const [lo, hi] = rangeOf(state, { ...unit, x: fromX, y: fromY });
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= lo && d <= hi) tiles.push({ x, y });
  }
  return tiles;
}

/** Union of attack tiles from every reachable move tile (the red danger zone). */
export function threatTiles(state, unit, moveMap) {
  const set = new Map();
  for (const node of moveMap.values()) {
    for (const t of attackTiles(state, unit, node.x, node.y)) set.set(key(t.x, t.y), t);
  }
  return set;
}

/**
 * Bresenham line of sight: forest and mountains block ranged shots,
 * unless the shooter stands on high ground and fires over the trees.
 */
export function hasLineOfSight(state, a, b) {
  const shooterHeight = terrainAt(state, a.x, a.y).height;
  let x0 = a.x, y0 = a.y;
  const dx = Math.abs(b.x - x0), dy = Math.abs(b.y - y0);
  const sx = x0 < b.x ? 1 : -1, sy = y0 < b.y ? 1 : -1;
  let err = dx - dy;
  while (!(x0 === b.x && y0 === b.y)) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 === b.x && y0 === b.y) break;
    const ch = terrainChar(state, x0, y0);
    if (ch === 'M') return false;
    if (ch === 'F' && shooterHeight < 1) return false;
  }
  return true;
}

/** Deterministic per-tile hash so procedural terrain looks identical every frame. */
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
