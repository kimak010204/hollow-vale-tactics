// Game state and turn flow: campaign progression, selection, moving,
// attacking, abilities, undo, win/lose checks and battle effects queues.

import { MAPS } from './maps.js';
import { makeUnit, classOf, resetIds } from './units.js';
import { movementRange, threatTiles, pathTo, key, manhattan, terrainAt } from './board.js';
import { previewAttack, resolveStrike, tickStatus, attackBlockReason } from './combat.js';
import { sfx } from './audio.js';

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newCampaign(seed = (Date.now() % 100000)) {
  return {
    screen: 'title', mapIndex: 0, totalStars: 0, seed,
    rng: mulberry(seed), grid: [], units: [], round: 1, phase: 'player',
    selected: null, hover: null, mode: 'move', moveMap: null, threatMap: null,
    preview: null, log: [], floaters: [], particles: [], projectiles: [],
    delayed: [], shake: 0, banner: null, undo: null, busy: false,
    kills: 0, losses: 0, stars: 0, message: '', time: 0, demo: false,
    enemyQueue: [], enemyTimer: 0,
  };
}

export function loadMap(state, index) {
  const map = MAPS[index];
  state.mapIndex = index;
  state.grid = map.grid.map(row => row.split(''));
  resetIds();
  state.units = [
    ...map.player.map(([cls, name, x, y]) => makeUnit(cls, name, 'player', x, y)),
    ...map.enemy.map(([cls, name, x, y]) => makeUnit(cls, name, 'enemy', x, y)),
  ];
  state.round = 1; state.phase = 'player'; state.selected = null;
  state.mode = 'move'; state.moveMap = null; state.threatMap = null;
  state.preview = null; state.undo = null; state.kills = 0; state.losses = 0;
  state.log = [];
  log(state, map.name, 'head');
  log(state, map.intro);
  log(state, `Objective: ${map.objective}`);
  state.banner = { text: map.name, sub: map.objective, t: 0, dur: 2.6 };
  state.screen = 'battle';
}

export function log(state, text, cls = '') {
  state.log.push({ text, cls });
  if (state.log.length > 80) state.log.shift();
}

export const living = (state, side) => state.units.filter(u => u.alive && u.side === side);
export const canAct = u => u.alive && !u.acted && !u.status.stun;

/** Initiative order for the turn bar: speed, then side, then name. */
export function initiative(state) {
  return [...state.units].filter(u => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.name.localeCompare(b.name) : a.side === 'player' ? -1 : 1));
}

export function select(state, unit) {
  state.selected = unit;
  state.preview = null;
  state.undo = null;
  if (unit && canAct(unit) && unit.side === 'player' && state.phase === 'player') {
    state.mode = unit.moved ? 'attack' : 'move';
    state.moveMap = unit.moved ? new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, prev: null }]])
      : movementRange(state, unit);
    state.threatMap = threatTiles(state, unit, state.moveMap);
  } else {
    state.mode = 'move'; state.moveMap = null; state.threatMap = null;
  }
}

export function refreshRanges(state) {
  const u = state.selected;
  if (!u) return;
  if (!u.moved && canAct(u)) {
    state.moveMap = movementRange(state, u);
    state.threatMap = threatTiles(state, u, state.moveMap);
  }
}

/** Move the selected unit along its Dijkstra path (animated by the renderer). */
export function doMove(state, unit, node) {
  state.undo = { unit, x: unit.x, y: unit.y, moved: unit.moved };
  const path = pathTo(node);
  unit.path = path.slice(1);
  unit.x = node.x; unit.y = node.y; unit.moved = true;
  if (path.length > 1) {
    const prev = path[path.length - 2];
    unit.facing = node.x >= prev.x ? 1 : -1;
  }
  const terr = terrainAt(state, unit.x, unit.y);
  log(state, `${unit.name} moves to ${terr.name.toLowerCase()}${terr.def ? ` (+${terr.def} DEF cover)` : ''}.`);
  sfx.move();
  state.mode = 'attack';
  state.moveMap = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, prev: null }]]);
  state.threatMap = threatTiles(state, unit, state.moveMap);
}

export function undoMove(state) {
  const u = state.undo;
  if (!u || u.unit.acted) return false;
  u.unit.x = u.x; u.unit.y = u.y; u.unit.vx = u.x; u.unit.vy = u.y;
  u.unit.moved = u.moved; u.unit.path = [];
  state.undo = null;
  log(state, `${u.unit.name} steps back (move undone).`);
  select(state, u.unit);
  return true;
}

export function addFloater(state, x, y, text, color = '#fff', big = false) {
  state.floaters.push({ x, y, text, color, t: 0, dur: big ? 1.6 : 1.15, big });
}
export function burst(state, x, y, color, n = 14, speed = 2.4) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * speed;
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2, t: 0, dur: 0.5 + Math.random() * 0.5, color, r: 2 + Math.random() * 3 });
  }
}

function strikeFx(state, ev) {
  const d = ev.defender, a = ev.attacker;
  a.lunge = 1; a.lungeDir = [Math.sign(d.x - a.x), Math.sign(d.y - a.y)];
  const ranged = manhattan(a, d) > 1;
  if (ranged) {
    state.projectiles.push({ x0: a.vx, y0: a.vy, x1: d.vx, y1: d.vy, t: 0, dur: 0.32, kind: a.cls === 'mage' || a.cls === 'cultist' ? 'magic' : 'arrow' });
    if (a.cls === 'mage' || a.cls === 'cultist') sfx.fire(); else sfx.bow();
  } else sfx.swing();
  const apply = () => {
    if (!ev.hit) {
      addFloater(state, d.x, d.y, 'MISS', '#cbd5e1');
      log(state, `${a.name} attacks ${d.name}: ${ev.reason} (${ev.preview.hit}% to hit)`, 'miss');
      sfx.miss();
      return;
    }
    addFloater(state, d.x, d.y, (ev.crit ? 'CRIT ' : '') + '-' + ev.dmg, ev.crit ? '#fbbf24' : '#f87171', ev.crit);
    burst(state, d.x + 0.5, d.y + 0.5, ev.crit ? '#fbbf24' : '#ef4444', ev.crit ? 22 : 13);
    state.shake = Math.max(state.shake, ev.crit ? 7 : 3.5);
    if (ev.crit) sfx.crit(); else sfx.hit();
    log(state, `${a.name} hits ${d.name} for ${ev.dmg}${ev.crit ? ' — CRITICAL!' : ''}${ev.reason ? ' (' + ev.reason + ')' : ''}${ev.stunned ? ' Stunned!' : ''}`, ev.crit ? 'crit' : 'hit');
    if (ev.died) {
      burst(state, d.x + 0.5, d.y + 0.5, '#e2e8f0', 26, 3.2);
      addFloater(state, d.x, d.y, 'FALLEN', '#f8fafc', true);
      log(state, `${d.name} has fallen!`, 'death');
      sfx.death();
      if (d.side === 'enemy') state.kills++; else state.losses++;
    }
  };
  if (ranged) state.delayed.push({ t: 0.3, fn: apply }); else state.delayed.push({ t: 0.14, fn: apply });
}

/** Basic attack + counterattack. Ends the attacker's activation. */
export function doAttack(state, attacker, defender, opts = {}) {
  const blocked = attackBlockReason(state, attacker, defender);
  if (blocked && !opts.piercing) { state.message = blocked; return false; }
  attacker.acted = true; attacker.moved = true;
  state.undo = null; state.preview = null;
  const ev = resolveStrike(state, attacker, defender, opts);
  strikeFx(state, ev);
  // Counterattack if the defender survives and can reach back.
  if (ev.preview.counter && defender.alive && !opts.noCounter) {
    state.delayed.push({ t: 0.75, fn: () => {
      if (!attacker.alive || !defender.alive) return;
      log(state, `${defender.name} counterattacks${defender.status.brace ? ' (Braced!)' : ''}!`);
      const cev = resolveStrike(state, defender, attacker, {});
      strikeFx(state, cev);
      checkEnd(state);
    }});
  }
  state.delayed.push({ t: 0.5, fn: () => checkEnd(state) });
  return true;
}

/** Class ability. kind: self / shot / aoe (target tile) / heal (ally). */
export function doAbility(state, unit, target) {
  const ab = classOf(unit).ability;
  if (unit.cd > 0 || unit.mp < ab.mp) { state.message = `${ab.name} is not ready.`; return false; }
  unit.mp -= ab.mp; unit.cd = ab.cd; unit.acted = true; unit.moved = true;
  state.undo = null; state.preview = null;
  if (ab.id === 'shieldwall') {
    unit.status.shield = 1;
    addFloater(state, unit.x, unit.y, 'SHIELD WALL', '#93c5fd', true);
    burst(state, unit.x + 0.5, unit.y + 0.5, '#60a5fa', 18);
    log(state, `${unit.name} raises Shield Wall — +6 DEF, absorbs one hit.`, 'buff');
    sfx.shield();
  } else if (ab.id === 'brace') {
    unit.status.brace = 1;
    addFloater(state, unit.x, unit.y, 'BRACED', '#7dd3fc', true);
    log(state, `${unit.name} braces the pike — counters deal +60%.`, 'buff');
    sfx.shield();
  } else if (ab.id === 'heal') {
    const amount = Math.min(14, target.maxHp - target.hp);
    target.hp += amount;
    delete target.status.poison; delete target.status.burn;
    addFloater(state, target.x, target.y, '+' + amount + ' HP', '#4ade80', true);
    burst(state, target.x + 0.5, target.y + 0.5, '#4ade80', 16, 1.6);
    log(state, `${unit.name} mends ${target.name} for ${amount} HP and cleanses afflictions.`, 'heal');
    sfx.heal();
  } else if (ab.id === 'fireball') {
    const { x, y } = target;
    state.projectiles.push({ x0: unit.vx, y0: unit.vy, x1: x, y1: y, t: 0, dur: 0.4, kind: 'fireball' });
    sfx.fire();
    state.delayed.push({ t: 0.4, fn: () => {
      state.shake = 9;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
        burst(state, x + dx + 0.5, y + dy + 0.5, dx === 0 && dy === 0 ? '#fbbf24' : '#f97316', 10, 3);
      const caught = state.units.filter(u => u.alive && Math.abs(u.x - x) <= 1 && Math.abs(u.y - y) <= 1);
      for (const victim of caught) {
        const ev = resolveStrike(state, unit, victim, { bonusAtk: 3, burn: true, noCounter: true, alwaysHit: true });
        addFloater(state, victim.x, victim.y, '-' + ev.dmg + ' BURN', '#fb923c', true);
        log(state, `Fireball engulfs ${victim.name} for ${ev.dmg} and sets them burning!`, 'hit');
        if (ev.died) { log(state, `${victim.name} has fallen!`, 'death'); if (victim.side === 'enemy') state.kills++; else state.losses++; }
      }
      if (!caught.length) log(state, 'The fireball scorches empty ground.');
      checkEnd(state);
    }});
  } else if (ab.id === 'piercing') {
    log(state, `${unit.name} looses a Piercing Shot at ${target.name}!`, 'buff');
    unit.acted = false; // doAttack marks it; restore so counters/logic stay uniform
    doAttack(state, unit, target, { piercing: true, bonusAtk: 4 });
  } else if (ab.id === 'venom') {
    log(state, `${unit.name} strikes with Venom Edge!`, 'buff');
    unit.acted = false;
    doAttack(state, unit, target, { alwaysHit: true, poison: true });
  } else if (ab.id === 'slam') {
    log(state, `${unit.name} brings the maul down on ${target.name}!`, 'buff');
    unit.acted = false;
    doAttack(state, unit, target, { bonusAtk: 3, stun: true });
  }
  state.delayed.push({ t: 0.6, fn: () => checkEnd(state) });
  return true;
}

export function doWait(state, unit) {
  unit.acted = true; unit.moved = true;
  log(state, `${unit.name} holds position.`);
  state.undo = null;
}

export function checkEnd(state) {
  if (state.screen !== 'battle') return;
  const foes = living(state, 'enemy').length;
  const heroes = living(state, 'player').length;
  if (foes === 0) {
    const map = MAPS[state.mapIndex];
    state.stars = 1 + (state.losses === 0 ? 1 : 0) + (state.round <= map.par ? 1 : 0);
    state.totalStars += state.stars;
    state.screen = 'victory';
    log(state, `Victory in ${state.round} rounds — ${'★'.repeat(state.stars)}${'☆'.repeat(3 - state.stars)}`, 'head');
    sfx.victory();
  } else if (heroes === 0) {
    state.screen = 'defeat';
    log(state, 'The vale falls silent…', 'head');
    sfx.defeat();
  }
}

/** Start a fresh round: status ticks, cooldowns, MP regen, reset activations. */
export function startRound(state) {
  state.round++;
  state.phase = 'player';
  for (const u of state.units) {
    if (!u.alive) continue;
    for (const line of tickStatus(state, u)) log(state, line, 'status');
    if (u.cd > 0) u.cd--;
    u.mp = Math.min(u.maxMp, u.mp + 3);
    u.moved = false;
    u.acted = !!u.status.stun;
    if (u.status.stun) { log(state, `${u.name} is stunned and loses the turn!`, 'status'); delete u.status.stun; }
    delete u.status.brace;
  }
  state.banner = { text: `Round ${state.round}`, sub: 'Your move, commander', t: 0, dur: 1.6 };
  log(state, `— Round ${state.round}: your move —`, 'head');
  sfx.turn();
  checkEnd(state);
  const first = living(state, 'player').find(canAct);
  if (first) select(state, first);
}

export function previewFor(state, attacker, defender) {
  return previewAttack(state, attacker, defender);
}
