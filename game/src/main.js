// Bootstrap and game loop: wires state, input, AI, renderer and HUD,
// runs animations/effects, drives the enemy phase, and provides the
// deterministic ?shot= demo setups used for screenshots.

import { BOARD_W, BOARD_H, key } from './board.js';
import {
  newCampaign, loadMap, select, doMove, doAttack, doAbility, doWait,
  startRound, checkEnd, log, living, addFloater, burst, mulberry, undoMove,
} from './state.js';
import { planEnemy } from './ai.js';
import { previewAttack } from './combat.js';
import { render } from './render.js';
import { buildUI, updateUI } from './ui.js';
import { attachInput, computeTargetable, startAbility, waitSelected } from './input.js';
import { sfx, toggleMute } from './audio.js';
import { MAPS } from './maps.js';

const canvas = document.getElementById('board');
canvas.width = BOARD_W; canvas.height = BOARD_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const state = newCampaign(params.has('seed') ? Number(params.get('seed')) : 20261213);
loadMap(state, 0);
state.screen = 'title';
state.banner = null;
select(state, living(state, 'player')[0]);
state.targetable = computeTargetable(state);

const hooks = {
  refresh() { updateUI(state); },
  endTurn, undo, ability, wait, mute, start, next, retry, again,
};

function start() {
  sfx.turn();
  const fresh = newCampaign(state.seed);
  Object.assign(state, fresh);
  loadMap(state, 0);
  select(state, living(state, 'player')[0]);
  state.targetable = computeTargetable(state);
  updateUI(state);
}
function next() {
  sfx.turn();
  if (state.mapIndex >= MAPS.length - 1) { start(); return; }
  loadMap(state, state.mapIndex + 1);
  select(state, living(state, 'player')[0]);
  state.targetable = computeTargetable(state);
  updateUI(state);
}
function retry() {
  loadMap(state, state.mapIndex);
  select(state, living(state, 'player')[0]);
  state.targetable = computeTargetable(state);
  updateUI(state);
}
function again() { start(); }
function undo() {
  if (undoMove(state)) { state.targetable = computeTargetable(state); updateUI(state); }
}
function ability() { startAbility(state, hooks); }
function wait() { waitSelected(state, hooks); }
function mute() { toggleMute(); updateUI(state); }

function endTurn() {
  if (state.screen !== 'battle' || state.phase !== 'player' || state.busy) return;
  state.phase = 'enemy';
  state.preview = null; state.hoverPath = null;
  state.banner = { text: 'Enemy Phase', sub: 'The raiders strike back…', t: 0, dur: 1.7 };
  log(state, '— Enemy phase —', 'head');
  sfx.turn();
  updateUI(state);

  const queue = living(state, 'enemy').sort((a, b) => b.spd - a.spd);
  let delay = 1.0;
  for (const enemy of queue) {
    state.delayed.push({ t: delay, fn: () => enemyAct(enemy) });
    delay += 1.25;
  }
  state.delayed.push({ t: delay + 0.4, fn: () => {
    if (state.screen === 'battle') startRound(state);
    state.targetable = computeTargetable(state);
    updateUI(state);
  }});
}

function enemyAct(enemy) {
  if (state.screen !== 'battle' || !enemy.alive) return;
  if (enemy.status.stun) {
    log(state, `${enemy.name} is stunned and cannot act!`, 'status');
    delete enemy.status.stun;
    updateUI(state);
    return;
  }
  select(state, enemy);
  const plan = planEnemy(state, enemy);
  if (plan.moveNode && (plan.moveNode.x !== enemy.x || plan.moveNode.y !== enemy.y)) {
    doMove(state, enemy, plan.moveNode);
  } else {
    enemy.moved = true;
  }
  state.delayed.push({ t: 0.55, fn: () => {
    if (state.screen !== 'battle' || !enemy.alive) return;
    if (plan.action === 'attack' && plan.target?.alive) doAttack(state, enemy, plan.target);
    else if (plan.action === 'ability' && plan.target) doAbility(state, enemy, plan.target);
    else doWait(state, enemy);
    checkEnd(state);
    updateUI(state);
  }});
  updateUI(state);
}

// ---------------------------------------------------------------- demo shots
function place(name, x, y, hp) {
  const u = state.units.find(v => v.name === name);
  if (!u) return null;
  u.x = x; u.y = y; u.vx = x; u.vy = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

function setupShot(shot) {
  state.demo = true;
  state.rng = mulberry(777);
  loadMap(state, shot === 'victory' ? 0 : 0);
  state.banner = null;
  state.round = 3;

  if (shot === 'cover' || shot === 'demo') {
    // Mid-battle at the ford: knight holds the bridge under Shield Wall,
    // archer on the hill lines up a shot, rogue poisoned in the forest.
    place('Ser Alden', 8, 3, 27).status.shield = 1;
    place('Bram', 7, 4, 21);
    const wren = place('Wren', 5, 4, 18);
    place('Isolde', 4, 6, 20);
    place('Sister Mae', 6, 5, 24);
    const fenn = place('Fenn', 4, 3, 15); fenn.status.poison = 2;
    const brute = place('Ghor the Gate', 9, 4, 26);
    place('Ford Pike', 9, 3, 19);
    place('Boltman', 11, 2, 21);
    place('Sable', 9, 6, 22);
    place('Hexer Vane', 12, 5, 14).status.burn = 1;
    place('Bridge Pike', 8, 7, 27);
    place('Old Tusk', 12, 7, 23);
    state.log = [];
    log(state, 'Map 1 — The Broken Ford', 'head');
    log(state, 'Ser Alden raises Shield Wall on the bridge — +6 DEF, absorbs one hit.', 'buff');
    log(state, 'Boltman hits Fenn for 6 — poisoned by a venom bolt!', 'hit');
    log(state, 'Isolde hits Hexer Vane for 9 — CRITICAL! Vane is burning.', 'crit');
    log(state, 'Sable attacks Bram: Missed — forest cover! (68% to hit)', 'miss');
    log(state, 'Sister Mae mends Ser Alden for 7 HP.', 'heal');
    log(state, '— Round 3: your move —', 'head');
    select(state, wren);
    state.hover = { x: brute.x, y: brute.y };
    state.preview = { attacker: wren, defender: brute, p: previewAttack(state, wren, brute) };
    state.targetable = computeTargetable(state);
  } else if (shot === 'ability') {
    place('Ser Alden', 6, 4, 30);
    place('Bram', 6, 5, 25);
    place('Wren', 4, 3, 22);
    const isolde = place('Isolde', 7, 5, 17);
    place('Sister Mae', 5, 7, 24);
    place('Fenn', 7, 6, 19);
    place('Ghor the Gate', 9, 5, 31);
    place('Ford Pike', 9, 4, 24);
    place('Sable', 10, 5, 22);
    place('Hexer Vane', 10, 6, 20);
    place('Boltman', 11, 2, 21);
    place('Bridge Pike', 8, 7, 27);
    place('Old Tusk', 12, 7, 23);
    state.log = [];
    log(state, 'Map 1 — The Broken Ford', 'head');
    log(state, 'The raiders bunch up east of the bridge — a perfect fireball target.', 'buff');
    log(state, 'Fenn slips behind Bridge Pike: BACKSTAB +7 damage!', 'crit');
    log(state, '— Round 3: your move —', 'head');
    select(state, isolde);
    state.mode = 'aoe';
    state.hover = { x: 9, y: 5 };
    state.message = 'Choose the fireball blast center (range 3).';
    state.targetable = computeTargetable(state);
  } else if (shot === 'enemy') {
    const alden = place('Ser Alden', 8, 3, 19); alden.status.burn = 1;
    place('Bram', 7, 4, 14);
    place('Wren', 5, 4, 12).status.poison = 2;
    place('Isolde', 4, 6, 20);
    place('Sister Mae', 6, 5, 24);
    place('Fenn', 9, 6, 9);
    const brute = place('Ghor the Gate', 9, 3, 26);
    place('Ford Pike', 10, 4, 19);
    place('Boltman', 11, 2, 21);
    place('Sable', 10, 6, 22);
    place('Hexer Vane', 12, 5, 14);
    place('Bridge Pike', 8, 7, 27);
    place('Old Tusk', 12, 7, 18);
    state.phase = 'enemy';
    state.banner = { text: 'Enemy Phase', sub: 'The raiders strike back…', t: 15, dur: 99 };
    state.log = [];
    log(state, '— Enemy phase —', 'head');
    log(state, 'Hexer Vane unleashes Hexfire on Ser Alden!', 'buff');
    log(state, 'Fireball engulfs Ser Alden for 8 and sets them burning!', 'hit');
    log(state, 'Sable strikes Wren with Venom Edge — poisoned!', 'hit');
    log(state, 'Old Tusk mends Ghor the Gate for 9 HP.', 'heal');
    log(state, 'Ghor the Gate brings the maul down on Ser Alden!', 'buff');
    select(state, brute);
    addFloater(state, alden.x, alden.y, '-8 BURN', '#fb923c', true);
    addFloater(state, 5, 4, 'POISONED', '#a3e635');
    burst(state, alden.x + 0.5, alden.y + 0.5, '#f97316', 20, 3);
    state.projectiles.push({ x0: 12, y0: 5, x1: 8.6, y1: 3.2, t: 0.1, dur: 0.4, kind: 'fireball' });
    state.targetable = new Set();
  } else if (shot === 'victory') {
    place('Ser Alden', 9, 4, 24);
    place('Bram', 9, 5, 20);
    place('Wren', 7, 3, 18);
    place('Isolde', 7, 6, 20);
    place('Sister Mae', 8, 6, 24);
    place('Fenn', 10, 6, 15);
    for (const foe of living(state, 'enemy')) { foe.alive = false; foe.hp = 0; }
    state.round = 5; state.losses = 0; state.kills = 7;
    state.stars = 3; state.totalStars = 3;
    state.screen = 'victory';
    state.log = [];
    log(state, 'The raiders are broken — the ford is yours!', 'death');
    log(state, 'Victory in 5 rounds — ★★★', 'head');
    select(state, living(state, 'player')[0]);
    state.targetable = new Set();
  }
  updateUI(state);
}

// ---------------------------------------------------------------- loop
let last = performance.now();
let uiTimer = 0;

function update(dt) {
  state.time += dt;
  for (const u of state.units) {
    if (u.path && u.path.length) {
      const target = u.path[0];
      const dx = target.x - u.vx, dy = target.y - u.vy;
      const dist = Math.hypot(dx, dy);
      const step = dt * 6.5;
      if (dist <= step) { u.vx = target.x; u.vy = target.y; u.path.shift(); }
      else { u.vx += dx / dist * step; u.vy += dy / dist * step; }
    } else {
      u.vx += (u.x - u.vx) * Math.min(1, dt * 10);
      u.vy += (u.y - u.vy) * Math.min(1, dt * 10);
    }
    u.flash = Math.max(0, u.flash - dt * 3.2);
    u.lunge = Math.max(0, u.lunge - dt * 4.5);
  }
  state.floaters = state.floaters.filter(f => (f.t += dt) < f.dur);
  state.particles = state.particles.filter(p => {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 4.5 * dt;
    return p.t < p.dur;
  });
  state.projectiles = state.projectiles.filter(p => (p.t += dt) < p.dur);
  const due = [];
  state.delayed = state.delayed.filter(d => {
    d.t -= dt;
    if (d.t <= 0) { due.push(d.fn); return false; }
    return true;
  });
  for (const fn of due) fn();
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t >= state.banner.dur) state.banner = null;
  }
  state.shake = Math.max(0, state.shake - dt * 26);
  uiTimer += dt;
  if (uiTimer > 0.15) { uiTimer = 0; updateUI(state); }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}

buildUI(hooks);
attachInput(canvas, state, hooks);

const shot = params.get('shot') || (params.has('demo') ? 'cover' : null);
if (shot) setupShot(shot);
updateUI(state);
requestAnimationFrame(frame);

// Exposed for automated smoke tests / debugging.
window.__hollowVale = { state, endTurn, start, setupShot, key };
