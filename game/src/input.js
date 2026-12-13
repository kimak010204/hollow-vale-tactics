// Mouse and keyboard input: selection, movement, targeting modes,
// hover damage previews, Tab cycling and phase shortcuts.

import { TILE, key, unitAt, pathTo, manhattan } from './board.js';
import { select, doMove, doAttack, doAbility, doWait, undoMove, canAct, living } from './state.js';
import { previewAttack, attackBlockReason, abilityReady } from './combat.js';
import { classOf } from './units.js';
import { sfx } from './audio.js';

/** Which enemies the selected unit could strike right now (for reticles). */
export function computeTargetable(state) {
  const set = new Set();
  const u = state.selected;
  if (!u || u.acted || u.side !== 'player') return set;
  for (const foe of living(state, 'enemy')) {
    if (!attackBlockReason(state, u, foe)) set.add(foe.id);
  }
  return set;
}

function afterAction(state, hooks) {
  state.targetable = computeTargetable(state);
  hooks.refresh();
  // Auto-advance to the next ready hero so the phase flows.
  if (state.phase === 'player' && state.screen === 'battle') {
    const cur = state.selected;
    if (!cur || cur.acted || !cur.alive) {
      const next = living(state, 'player').find(canAct);
      if (next) select(state, next);
      state.targetable = computeTargetable(state);
    }
  }
}

export function attachInput(canvas, state, hooks) {
  const tileFromEvent = e => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / rect.width * canvas.width / TILE);
    const y = Math.floor((e.clientY - rect.top) / rect.height * canvas.height / TILE);
    return { x, y };
  };

  canvas.addEventListener('mousemove', e => {
    const t = tileFromEvent(e);
    state.hover = t;
    state.hoverPath = null;
    state.message = '';
    const u = state.selected;
    if (!u || state.phase !== 'player' || state.screen !== 'battle') { state.preview = null; return; }

    if (state.mode === 'move' && state.moveMap) {
      const node = state.moveMap.get(key(t.x, t.y));
      if (node) state.hoverPath = pathTo(node);
    }
    // Damage preview when hovering a strikeable enemy.
    const foe = unitAt(state, t.x, t.y);
    if (foe && foe.side === 'enemy' && !u.acted &&
        (state.mode === 'attack' || state.mode === 'ability' || state.mode === 'move')) {
      const ab = classOf(u).ability;
      const opts = state.mode === 'ability'
        ? (ab.id === 'piercing' ? { piercing: true, bonusAtk: 4 }
          : ab.id === 'venom' ? { alwaysHit: true } : {})
        : {};
      const blocked = attackBlockReason(state, u, foe);
      if (!blocked || opts.piercing) {
        state.preview = { attacker: u, defender: foe, p: previewAttack(state, u, foe, opts) };
        return;
      }
      state.message = `${foe.name}: ${blocked}. Move into the red zone first.`;
    }
    state.preview = null;
  });

  canvas.addEventListener('mouseleave', () => {
    state.hover = null; state.hoverPath = null; state.preview = null;
  });

  // Right-click cancels targeting / deselects, like Esc.
  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (state.mode === 'aoe' || state.mode === 'heal' || state.mode === 'ability') {
      state.mode = state.selected && state.selected.moved ? 'attack' : 'move';
    } else select(state, null);
    state.preview = null;
    hooks.refresh();
  });

  canvas.addEventListener('click', e => {
    if (state.screen !== 'battle' || state.phase !== 'player' || state.busy) return;
    const t = tileFromEvent(e);
    const clicked = unitAt(state, t.x, t.y);
    const u = state.selected;
    state.message = '';

    // --- targeting modes first ---
    if (u && !u.acted && state.mode === 'aoe') {
      if (manhattan(u, t) <= 3) { doAbility(state, u, t); afterAction(state, hooks); }
      else state.message = 'Fireball range is 3 — pick a closer tile.';
      return;
    }
    if (u && !u.acted && state.mode === 'heal') {
      if (clicked && clicked.side === 'player' && manhattan(u, clicked) <= 3) {
        doAbility(state, u, clicked); afterAction(state, hooks);
      } else state.message = 'Mend needs an ally within range 3.';
      return;
    }
    if (u && !u.acted && clicked && clicked.side === 'enemy' &&
        (state.mode === 'attack' || state.mode === 'ability' || state.mode === 'move')) {
      if (state.mode === 'ability') {
        const ab = classOf(u).ability;
        if (ab.kind === 'shot') {
          const blocked = attackBlockReason(state, u, clicked);
          if (!blocked || ab.id === 'piercing') { doAbility(state, u, clicked); afterAction(state, hooks); return; }
          state.message = blocked; return;
        }
      }
      const blocked = attackBlockReason(state, u, clicked);
      if (!blocked) { doAttack(state, u, clicked); afterAction(state, hooks); return; }
      state.message = `${clicked.name}: ${blocked}.`;
      select(state, clicked); // inspect the enemy instead
      state.targetable = computeTargetable(state);
      hooks.refresh();
      return;
    }

    // --- movement ---
    if (u && u.side === 'player' && !u.acted && !u.moved && state.mode === 'move' && state.moveMap) {
      const node = state.moveMap.get(key(t.x, t.y));
      if (node && (node.x !== u.x || node.y !== u.y)) {
        doMove(state, u, node);
        state.targetable = computeTargetable(state);
        hooks.refresh();
        return;
      }
    }

    // --- selection ---
    if (clicked) {
      select(state, clicked);
      sfx.select();
      state.targetable = computeTargetable(state);
      hooks.refresh();
    }
  });

  window.addEventListener('keydown', e => {
    if (state.screen !== 'battle') return;
    const u = state.selected;
    if (e.code === 'Space') { e.preventDefault(); hooks.endTurn(); }
    else if (e.key === 'Tab') {
      e.preventDefault();
      const ready = living(state, 'player').filter(canAct);
      if (!ready.length) return;
      const i = ready.indexOf(u);
      select(state, ready[(i + 1) % ready.length]);
      state.targetable = computeTargetable(state);
      sfx.select(); hooks.refresh();
    }
    else if (e.key === 'Escape') {
      if (state.mode === 'aoe' || state.mode === 'heal' || state.mode === 'ability') {
        state.mode = u && u.moved ? 'attack' : 'move';
      } else select(state, null);
      state.preview = null; hooks.refresh();
    }
    else if (e.key === 'z' || e.key === 'Z') { if (undoMove(state)) { state.targetable = computeTargetable(state); hooks.refresh(); } }
    else if (e.key === 'a' || e.key === 'A') hooks.ability();
    else if (e.key === 'w' || e.key === 'W') hooks.wait();
    else if (e.key === 'm' || e.key === 'M') hooks.mute();
  });
}

/** Enter ability targeting (or fire a self ability immediately). */
export function startAbility(state, hooks) {
  const u = state.selected;
  if (!u || u.side !== 'player' || u.acted || state.phase !== 'player') return;
  if (!abilityReady(u)) { state.message = `${classOf(u).ability.name} is not ready yet.`; hooks.refresh(); return; }
  const ab = classOf(u).ability;
  sfx.click();
  if (ab.kind === 'self') { doAbility(state, u, u); afterAction(state, hooks); }
  else if (ab.kind === 'aoe') { state.mode = 'aoe'; state.message = 'Choose the fireball blast center (range 3).'; hooks.refresh(); }
  else if (ab.kind === 'heal') { state.mode = 'heal'; state.message = 'Choose an ally to mend (range 3).'; hooks.refresh(); }
  else { state.mode = 'ability'; state.message = `${ab.name}: click a target in range.`; hooks.refresh(); }
}

export function waitSelected(state, hooks) {
  const u = state.selected;
  if (!u || u.side !== 'player' || u.acted || state.phase !== 'player') return;
  doWait(state, u);
  afterAction(state, hooks);
}
