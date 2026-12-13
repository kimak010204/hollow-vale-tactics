// Canvas renderer: procedural textured terrain, distinct unit silhouettes
// per class, translucent range overlays that never hide the board,
// projectiles, particles, damage numbers and phase banners.

import { TILE, BOARD_W, BOARD_H, key, tileHash, terrainChar } from './board.js';
import { classOf, shapeOf } from './units.js';
import { MAP_W, MAP_H } from './maps.js';

const px = v => v * TILE;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------- terrain
function drawTerrain(ctx, state, time) {
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const ch = terrainChar(state, x, y);
    const X = px(x), Y = px(y), h = tileHash(x, y);
    // base grass with two-tone checker + variation
    const g = (x + y) % 2 === 0 ? 0 : 7;
    ctx.fillStyle = `rgb(${82 + g + h * 16},${134 + g + h * 18},${62 + h * 12})`;
    ctx.fillRect(X, Y, TILE, TILE);
    // soft meadow patches so open ground never reads as flat color
    ctx.fillStyle = h > 0.5 ? 'rgba(190,220,120,0.16)' : 'rgba(40,80,40,0.16)';
    ctx.beginPath();
    ctx.ellipse(X + 14 + h * 30, Y + 16 + tileHash(x, y, 7) * 28, 16 + h * 12, 8 + h * 6, h * 3, 0, 7);
    ctx.fill();
    // grass speckles & blades
    ctx.strokeStyle = 'rgba(46,84,38,0.55)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      const sx = X + 6 + tileHash(x, y, i + 1) * (TILE - 12);
      const sy = Y + 10 + tileHash(x, y, i + 11) * (TILE - 16);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 2, sy - 6); ctx.moveTo(sx + 3, sy); ctx.lineTo(sx + 5, sy - 7); ctx.stroke();
    }
    if (h > 0.82) { // wildflowers
      ctx.fillStyle = h > 0.92 ? '#f9a8d4' : '#fde68a';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(X + 10 + tileHash(x, y, 30 + i) * 38, Y + 10 + tileHash(x, y, 40 + i) * 38, 2.2, 0, 7);
        ctx.fill();
      }
    }

    if (ch === 'R' || ch === 'B') {
      const grad = ctx.createLinearGradient(X, Y, X + TILE, Y);
      grad.addColorStop(0, '#1d6fb8'); grad.addColorStop(0.5, '#2b93d8'); grad.addColorStop(1, '#1d6fb8');
      ctx.fillStyle = grad; ctx.fillRect(X, Y, TILE, TILE);
      ctx.strokeStyle = 'rgba(191,231,255,0.7)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const wy = Y + 12 + i * 18 + Math.sin(time * 2 + x + i * 2) * 2;
        const off = ((time * 18 + tileHash(x, y, i) * 36) % 26) - 13;
        const startX = X + 10 + tileHash(x, y, i + 20) * 14 + off * 0.4;
        ctx.beginPath();
        ctx.moveTo(startX, wy);
        ctx.quadraticCurveTo(startX + 11, wy - 5, startX + 22, wy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(220,245,255,0.5)';
      ctx.fillRect(X, Y, 2.5, TILE); ctx.fillRect(X + TILE - 2.5, Y, 2.5, TILE); // foam edges
    }
    if (ch === 'B') {
      ctx.fillStyle = '#8a5a33'; ctx.fillRect(X + 2, Y + 8, TILE - 4, TILE - 16);
      ctx.fillStyle = '#a06a3c';
      for (let i = 0; i < 5; i++) ctx.fillRect(X + 4 + i * 11, Y + 8, 8, TILE - 16);
      ctx.strokeStyle = '#5d3c1e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(X + 2, Y + 9); ctx.lineTo(X + TILE - 2, Y + 9);
      ctx.moveTo(X + 2, Y + TILE - 9); ctx.lineTo(X + TILE - 2, Y + TILE - 9); ctx.stroke();
    }
    if (ch === 'F') {
      ctx.fillStyle = 'rgba(24,72,36,0.42)'; ctx.fillRect(X, Y, TILE, TILE);
      const trees = [[18, 20, 1.15], [40, 16, 0.95], [29, 38, 1.25], [12, 42, 0.8], [46, 42, 0.85]];
      for (const [tx, ty, s] of trees) {
        const sway = Math.sin(time * 1.3 + x * 2 + tx) * 1.2;
        ctx.fillStyle = '#5d4023'; ctx.fillRect(X + tx - 2, Y + ty + 8 * s, 4, 8 * s);
        for (let layer = 0; layer < 3; layer++) {
          const w = (22 - layer * 5) * s, top = Y + ty - 16 * s + layer * 9 * s;
          ctx.fillStyle = ['#14532d', '#1d6b3c', '#2b8a4e'][layer];
          ctx.beginPath();
          ctx.moveTo(X + tx + sway, top);
          ctx.lineTo(X + tx - w / 2, top + 16 * s);
          ctx.lineTo(X + tx + w / 2, top + 16 * s);
          ctx.closePath(); ctx.fill();
        }
      }
    }
    if (ch === 'M' || ch === 'H') {
      const big = ch === 'M';
      ctx.fillStyle = big ? 'rgba(90,84,80,0.35)' : 'rgba(120,140,70,0.4)';
      ctx.fillRect(X, Y, TILE, TILE);
      const peaks = big ? [[29, 8, 26], [14, 22, 17], [45, 24, 15]] : [[29, 18, 20]];
      for (const [cx, top, half] of peaks) {
        const grad = ctx.createLinearGradient(X + cx - half, Y, X + cx + half, Y);
        grad.addColorStop(0, big ? '#6b7280' : '#7d9b4e');
        grad.addColorStop(0.55, big ? '#9ca3af' : '#93b25e');
        grad.addColorStop(1, big ? '#4b5563' : '#688544');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(X + cx, Y + top);
        ctx.lineTo(X + cx + half, Y + TILE - 6);
        ctx.lineTo(X + cx - half, Y + TILE - 6);
        ctx.closePath(); ctx.fill();
        if (big) { // snow cap
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(X + cx, Y + top);
          ctx.lineTo(X + cx + half * 0.38, Y + top + 13);
          ctx.lineTo(X + cx + half * 0.12, Y + top + 9);
          ctx.lineTo(X + cx - half * 0.14, Y + top + 14);
          ctx.lineTo(X + cx - half * 0.38, Y + top + 13);
          ctx.closePath(); ctx.fill();
        }
      }
    }
    if (ch === 'U') {
      ctx.fillStyle = 'rgba(160,152,138,0.5)'; ctx.fillRect(X + 3, Y + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = '#b8b0a0';
      const cols = [[10, 14, 26], [26, 8, 36], [42, 18, 20]];
      for (const [cx, top, hgt] of cols) {
        ctx.fillRect(X + cx, Y + top, 8, hgt);
        ctx.fillStyle = '#98907e'; ctx.fillRect(X + cx - 1, Y + top, 10, 4);
        ctx.fillStyle = '#b8b0a0';
      }
      ctx.fillStyle = '#a39a86';
      ctx.save(); ctx.translate(X + 30, Y + 48); ctx.rotate(0.5); ctx.fillRect(-14, -3, 28, 7); ctx.restore();
      ctx.strokeStyle = 'rgba(70,64,52,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X + 6, Y + 50); ctx.lineTo(X + 24, Y + 44); ctx.lineTo(X + 40, Y + 52); ctx.stroke();
    }
    if (ch === 'V') {
      ctx.fillStyle = 'rgba(194,164,110,0.45)'; ctx.fillRect(X, Y, TILE, TILE);
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(X + 14, Y + 26, 30, 22); // walls
      ctx.fillStyle = '#b4532a'; // roof
      ctx.beginPath();
      ctx.moveTo(X + 10, Y + 27); ctx.lineTo(X + 29, Y + 12); ctx.lineTo(X + 48, Y + 27);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6b4423'; ctx.fillRect(X + 25, Y + 36, 8, 12); // door
      ctx.fillStyle = '#fde68a'; ctx.fillRect(X + 17, Y + 32, 6, 6); ctx.fillRect(X + 36, Y + 32, 6, 6);
      ctx.fillStyle = '#8a8f98'; ctx.fillRect(X + 38, Y + 14, 6, 10); // chimney
    }
  }
  // grid lines
  ctx.strokeStyle = 'rgba(20,40,24,0.28)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= MAP_W; x++) { ctx.moveTo(px(x) + 0.5, 0); ctx.lineTo(px(x) + 0.5, BOARD_H); }
  for (let y = 0; y <= MAP_H; y++) { ctx.moveTo(0, px(y) + 0.5); ctx.lineTo(BOARD_W, px(y) + 0.5); }
  ctx.stroke();
}

// ---------------------------------------------------------------- overlays
function drawOverlays(ctx, state, time) {
  const sel = state.selected;
  if (sel && sel.alive && state.phase === 'player' && state.screen === 'battle') {
    // attack threat zone (red, translucent — board stays readable);
    // hidden while targeting an ability so the blast preview stays clear
    if (state.threatMap && (state.mode === 'move' || state.mode === 'attack')) {
      for (const t of state.threatMap.values()) {
        if (state.moveMap && state.moveMap.has(key(t.x, t.y))) continue;
        ctx.fillStyle = 'rgba(239,68,68,0.34)';
        ctx.fillRect(px(t.x) + 1, px(t.y) + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = 'rgba(248,113,113,0.55)'; ctx.lineWidth = 1.2;
        ctx.strokeRect(px(t.x) + 2.5, px(t.y) + 2.5, TILE - 5, TILE - 5);
      }
    }
    // movement zone (blue)
    if (state.moveMap && state.mode === 'move') {
      for (const node of state.moveMap.values()) {
        if (node.x === sel.x && node.y === sel.y) continue;
        ctx.fillStyle = 'rgba(59,130,246,0.30)';
        rr(ctx, px(node.x) + 4, px(node.y) + 4, TILE - 8, TILE - 8, 9); ctx.fill();
        ctx.strokeStyle = 'rgba(147,197,253,0.9)'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.arc(px(node.x) + TILE / 2, px(node.y) + TILE / 2, 3, 0, 7); ctx.fill();
      }
    }
    // path preview to hovered move tile
    if (state.hoverPath && state.hoverPath.length > 1) {
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.setLineDash([2, 9]);
      ctx.beginPath();
      state.hoverPath.forEach((p, i) => {
        const cx = px(p.x) + TILE / 2, cy = px(p.y) + TILE / 2;
        i === 0 ? ctx.moveTo(cx, cy) : ctx.lineTo(cx, cy);
      });
      ctx.stroke(); ctx.setLineDash([]);
    }
    // AoE targeting preview
    if (state.mode === 'aoe' && state.hover) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = state.hover.x + dx, y = state.hover.y + dy;
        ctx.fillStyle = dx === 0 && dy === 0 ? 'rgba(249,115,22,0.68)' : 'rgba(249,115,22,0.48)';
        ctx.fillRect(px(x) + 1, px(y) + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = '#fdba74'; ctx.lineWidth = 2.6;
        ctx.strokeRect(px(x) + 2, px(y) + 2, TILE - 4, TILE - 4);
        ctx.fillStyle = 'rgba(254,215,170,0.95)';
        ctx.beginPath(); ctx.arc(px(x) + TILE / 2, px(y) + TILE - 9, 3.2, 0, 7); ctx.fill();
      }
    }
    // targetable enemies get a pulsing reticle
    if ((state.mode === 'attack' || state.mode === 'ability') && !sel.acted) {
      for (const u of state.units) {
        if (!u.alive || u.side !== 'enemy') continue;
        if (!state.targetable || !state.targetable.has(u.id)) continue;
        const pulse = 3 + Math.sin(time * 6) * 2;
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3;
        const X = px(u.x), Y = px(u.y);
        for (const [cx, cy, sx, sy] of [[X + 4, Y + 4, 1, 1], [X + TILE - 4, Y + 4, -1, 1], [X + 4, Y + TILE - 4, 1, -1], [X + TILE - 4, Y + TILE - 4, -1, -1]]) {
          ctx.beginPath();
          ctx.moveTo(cx + sx * (10 + pulse), cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * (10 + pulse));
          ctx.stroke();
        }
      }
    }
  }
  // hover tile
  if (state.hover && state.screen === 'battle') {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2.5;
    rr(ctx, px(state.hover.x) + 2, px(state.hover.y) + 2, TILE - 4, TILE - 4, 7); ctx.stroke();
  }
}

// ---------------------------------------------------------------- units
function drawUnit(ctx, state, u, time) {
  const c = classOf(u), shape = shapeOf(u);
  const bob = Math.sin(time * 2.4 + u.bob) * 1.6;
  let cx = px(u.vx) + TILE / 2, cy = px(u.vy) + TILE / 2 + bob;
  if (u.lunge > 0) { cx += u.lungeDir[0] * u.lunge * 13; cy += u.lungeDir[1] * u.lunge * 13; }
  const f = u.facing;
  const dim = u.acted && u.side === 'player' && state.phase === 'player';

  // shadow + faction ring
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(px(u.vx) + TILE / 2, px(u.vy) + TILE - 9, 17, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#38bdf8' : '#ef4444';
  ctx.lineWidth = state.selected === u ? 3.5 : 2.2;
  if (state.selected === u) {
    ctx.strokeStyle = '#fde68a';
    ctx.beginPath(); ctx.ellipse(px(u.vx) + TILE / 2, px(u.vy) + TILE - 9, 21 + Math.sin(time * 5) * 2, 8, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
  }
  ctx.beginPath(); ctx.ellipse(px(u.vx) + TILE / 2, px(u.vy) + TILE - 9, 18, 7, 0, 0, 7); ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(f * 1.14, 1.14);
  // boots below every robe so silhouettes read as people, not bells
  ctx.fillStyle = '#3f2d1d';
  rr(ctx, -11, 18, 8, 6, 2); ctx.fill();
  rr(ctx, 3, 18, 8, 6, 2); ctx.fill();
  if (dim) ctx.globalAlpha = 0.55;
  const body = c.color, accent = c.accent;
  const skin = u.side === 'player' ? '#f2c99a' : '#d9a06b';

  const robe = (color, w = 15) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w, 20); ctx.quadraticCurveTo(-w + 2, -4, -7, -10);
    ctx.lineTo(7, -10); ctx.quadraticCurveTo(w - 2, -4, w, 20);
    ctx.closePath(); ctx.fill();
  };
  const head = (y = -16) => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, y, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#26221f';
    ctx.beginPath(); ctx.arc(3, y - 1, 1.7, 0, 7); ctx.fill();
  };

  if (shape === 'knight') {
    robe('#64748b', 15);
    ctx.fillStyle = body; rr(ctx, -11, -12, 22, 24, 6); ctx.fill(); // armor
    ctx.fillStyle = accent; ctx.fillRect(-11, -2, 22, 4); // belt stripe
    head(-19);
    ctx.fillStyle = '#94a3b8'; // helmet
    ctx.beginPath(); ctx.arc(0, -20, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9.5, -21, 19, 4);
    ctx.fillStyle = body; // plume
    ctx.beginPath(); ctx.moveTo(-2, -29); ctx.quadraticCurveTo(-14, -34, -16, -22); ctx.quadraticCurveTo(-8, -24, -2, -24); ctx.closePath(); ctx.fill();
    // tower shield
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(9, -12); ctx.lineTo(22, -12); ctx.lineTo(22, 8);
    ctx.quadraticCurveTo(22, 19, 15.5, 23); ctx.quadraticCurveTo(9, 19, 9, 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = accent; ctx.fillRect(14, -8, 3, 22); ctx.fillRect(11, -1, 9, 3);
    // sword
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-22, -14); ctx.stroke();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-9, 5); ctx.lineTo(-13, 0); ctx.stroke();
  } else if (shape === 'spearman') {
    robe(body, 13);
    ctx.fillStyle = accent; ctx.fillRect(-10, -4, 20, 4);
    head(-17);
    ctx.fillStyle = '#78716c'; // cap helmet
    ctx.beginPath(); ctx.arc(0, -19, 9, Math.PI, 0); ctx.fill(); ctx.fillRect(-10, -20, 20, 3.4);
    // long pike, diagonal
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, 20); ctx.lineTo(20, -30); ctx.stroke();
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.moveTo(20, -30); ctx.lineTo(26, -38); ctx.lineTo(15, -27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = body; // pennant
    ctx.beginPath(); ctx.moveTo(17, -25); ctx.lineTo(5, -20); ctx.lineTo(15, -17); ctx.closePath(); ctx.fill();
    // round shield
    ctx.fillStyle = '#a8a29e';
    ctx.beginPath(); ctx.arc(-13, 4, 10, 0, 7); ctx.fill();
    ctx.strokeStyle = body; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(-13, 4, 3.4, 0, 7); ctx.fill();
  } else if (shape === 'archer') {
    robe(body, 10);
    ctx.fillStyle = '#78350f'; ctx.fillRect(-10, 4, 20, 4); // belt
    head(-16);
    ctx.fillStyle = u.side === 'player' ? '#166534' : '#7c2d12'; // hood, face visible
    ctx.beginPath();
    ctx.moveTo(-10, -13); ctx.quadraticCurveTo(-12, -28, 0, -29);
    ctx.quadraticCurveTo(11, -28, 10, -16); ctx.quadraticCurveTo(4, -21, -2, -21);
    ctx.quadraticCurveTo(-8, -20, -10, -13);
    ctx.closePath(); ctx.fill();
    // bow
    ctx.strokeStyle = '#7c4a21'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(14, -4, 19, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2;
    const bx = 14 + Math.cos(1.25) * 19, by = Math.sin(1.25) * 19;
    ctx.beginPath(); ctx.moveTo(bx, -4 - by); ctx.lineTo(bx, -4 + by); ctx.stroke();
    // nocked arrow
    ctx.strokeStyle = '#d6b48a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(30, -4); ctx.stroke();
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.moveTo(30, -4); ctx.lineTo(24, -7); ctx.lineTo(24, -1); ctx.closePath(); ctx.fill();
    // quiver
    ctx.fillStyle = '#92400e'; rr(ctx, -16, -8, 7, 18, 3); ctx.fill();
  } else if (shape === 'mage') {
    robe(body, 15);
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(-4, -10); ctx.lineTo(0, 12); ctx.lineTo(4, -10); ctx.closePath(); ctx.fill();
    head(-16);
    ctx.fillStyle = '#e7e5e4'; // beard
    ctx.beginPath(); ctx.moveTo(-6, -11); ctx.quadraticCurveTo(0, 4, 6, -11); ctx.quadraticCurveTo(0, -7, -6, -11); ctx.fill();
    // pointed hat
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-13, -21); ctx.quadraticCurveTo(-2, -24, 3, -42);
    ctx.quadraticCurveTo(9, -26, 13, -21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-12, -23, 24, 3.4);
    // staff with glowing orb
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(16, 20); ctx.lineTo(19, -24); ctx.stroke();
    const glow = 0.65 + Math.sin(time * 4 + u.bob) * 0.35;
    ctx.fillStyle = `rgba(251,146,60,${0.35 * glow})`;
    ctx.beginPath(); ctx.arc(19, -28, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath(); ctx.arc(19, -28, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffedd5';
    ctx.beginPath(); ctx.arc(17.5, -30, 2, 0, 7); ctx.fill();
  } else if (shape === 'cleric') {
    robe('#f5f0e1', 14);
    ctx.fillStyle = body; ctx.fillRect(-14, 12, 28, 5);
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-3, -10); ctx.lineTo(3, -10); ctx.lineTo(3, 10); ctx.lineTo(-3, 10); ctx.closePath(); ctx.fill();
    head(-17);
    // halo
    ctx.strokeStyle = `rgba(251,191,36,${0.75 + Math.sin(time * 3 + u.bob) * 0.25})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -29, 9, 3.4, 0, 0, 7); ctx.stroke();
    // mace
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(13, 8); ctx.lineTo(20, -12); ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(21, -16, 6.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath(); ctx.arc(19, -18, 2.2, 0, 7); ctx.fill();
    // holy symbol shield
    ctx.fillStyle = body; rr(ctx, -21, -6, 13, 18, 5); ctx.fill();
    ctx.fillStyle = '#fff7ed'; ctx.fillRect(-16, -2, 3, 11); ctx.fillRect(-19, 1, 9, 3);
  } else if (shape === 'rogue') {
    // crouched, low silhouette
    robe('#334155', 13);
    ctx.fillStyle = body; ctx.fillRect(-11, 2, 22, 4);
    head(-13);
    ctx.fillStyle = '#1e293b'; // deep hood + mask
    ctx.beginPath();
    ctx.moveTo(-11, -8); ctx.quadraticCurveTo(-12, -24, 2, -25);
    ctx.quadraticCurveTo(13, -23, 10, -9); ctx.quadraticCurveTo(0, -14, -11, -8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1e293b'; ctx.fillRect(-2, -12, 11, 5);
    // twin daggers
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(12, 2); ctx.lineTo(24, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(-23, -2); ctx.stroke();
    ctx.fillStyle = body; // scarf tail
    ctx.beginPath(); ctx.moveTo(-6, -8); ctx.quadraticCurveTo(-20, -4, -22, 6); ctx.quadraticCurveTo(-13, 2, -5, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // hit flash
  if (u.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${u.flash * 0.65})`;
    ctx.beginPath(); ctx.ellipse(cx, cy, 20, 26, 0, 0, 7); ctx.fill();
  }
  // shield bubble
  if (u.status.shield) {
    ctx.strokeStyle = 'rgba(96,165,250,0.9)'; ctx.lineWidth = 2.6;
    ctx.fillStyle = 'rgba(96,165,250,0.14)';
    ctx.beginPath(); ctx.ellipse(cx, cy - 4, 25, 30, 0, 0, 7); ctx.fill(); ctx.stroke();
  }

  // HP bar + name plate
  const bx = px(u.vx) + 5, by = px(u.vy) + 2, bw = TILE - 10;
  ctx.fillStyle = 'rgba(10,14,20,0.78)'; rr(ctx, bx - 2, by - 2, bw + 4, 15, 4); ctx.fill();
  ctx.fillStyle = '#3f3f46'; ctx.fillRect(bx, by + 7, bw, 4.5);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.55 ? '#4ade80' : frac > 0.28 ? '#facc15' : '#ef4444';
  ctx.fillRect(bx, by + 7, bw * frac, 4.5);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 8.5px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = `${u.name.split(' ').pop()} ${u.hp}`;
  ctx.fillText(label, px(u.vx) + TILE / 2, by + 3.4);

  // status badges: letter chips (render in every font, unlike emoji)
  const badges = [];
  if (u.status.poison) badges.push(['P', '#65a30d']);
  if (u.status.burn) badges.push(['B', '#ea580c']);
  if (u.status.stun) badges.push(['S', '#ca8a04']);
  if (u.status.brace) badges.push(['!', '#0284c7']);
  badges.forEach(([letter, color], i) => {
    const bx2 = px(u.vx) + TILE - 10 - i * 15, by2 = px(u.vy) + 24;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(bx2, by2, 7, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 9px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(letter, bx2, by2 + 0.5);
  });
  // ready marker
  if (u.side === 'player' && !u.acted && state.phase === 'player' && state.screen === 'battle') {
    ctx.fillStyle = '#fde68a';
    const yy = px(u.vy) + 16 + Math.sin(time * 5 + u.bob) * 2;
    ctx.beginPath();
    ctx.moveTo(px(u.vx) + 8, yy); ctx.lineTo(px(u.vx) + 15, yy); ctx.lineTo(px(u.vx) + 11.5, yy + 7);
    ctx.closePath(); ctx.fill();
  }
}

// ---------------------------------------------------------------- effects
function drawEffects(ctx, state) {
  for (const p of state.projectiles) {
    const t = Math.min(1, p.t / p.dur);
    const x = px(p.x0 + (p.x1 - p.x0) * t) + TILE / 2;
    const y = px(p.y0 + (p.y1 - p.y0) * t) + TILE / 2 - Math.sin(t * Math.PI) * 42;
    if (p.kind === 'arrow') {
      const ang = Math.atan2((p.y1 - p.y0), (p.x1 - p.x0));
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#d6b48a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(10, 0); ctx.stroke();
      ctx.fillStyle = '#e5e7eb';
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(9, -3.4); ctx.lineTo(9, 3.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f87171';
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-18, -4); ctx.lineTo(-16, 0); ctx.lineTo(-18, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      const r = p.kind === 'fireball' ? 11 : 7;
      ctx.fillStyle = 'rgba(249,115,22,0.35)';
      ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, 7); ctx.fill();
      ctx.fillStyle = p.kind === 'fireball' ? '#f97316' : '#c084fc';
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath(); ctx.arc(x - 2, y - 2, r * 0.42, 0, 7); ctx.fill();
    }
  }
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.dur);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px(p.x), px(p.y), p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    const t = f.t / f.dur;
    const y = px(f.y) + 14 - t * 40;
    ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    ctx.font = `900 ${f.big ? 21 : 16}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,10,16,0.85)';
    ctx.strokeText(f.text, px(f.x) + TILE / 2, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, px(f.x) + TILE / 2, y);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b) return;
  const t = b.t / b.dur;
  const alpha = t < 0.15 ? t / 0.15 : t > 0.78 ? (1 - t) / 0.22 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  const y = BOARD_H / 2 - 64;
  const grad = ctx.createLinearGradient(0, y, BOARD_W, y);
  grad.addColorStop(0, 'rgba(12,16,28,0)');
  grad.addColorStop(0.22, 'rgba(12,16,28,0.88)');
  grad.addColorStop(0.78, 'rgba(12,16,28,0.88)');
  grad.addColorStop(1, 'rgba(12,16,28,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, y, BOARD_W, 96);
  ctx.fillStyle = '#fbbf24'; ctx.fillRect(BOARD_W / 2 - 150, y + 12, 300, 2);
  ctx.fillRect(BOARD_W / 2 - 150, y + 82, 300, 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef3c7';
  ctx.font = '900 34px Georgia, serif';
  ctx.fillText(b.text, BOARD_W / 2, y + 50);
  ctx.fillStyle = '#cbd5e1'; ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(b.sub || '', BOARD_W / 2, y + 72);
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const s = 7, w = MAP_W * s, h = MAP_H * s;
  const x0 = BOARD_W - w - 10, y0 = BOARD_H - h - 10;
  ctx.fillStyle = 'rgba(10,14,22,0.78)'; rr(ctx, x0 - 5, y0 - 5, w + 10, h + 10, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(251,191,36,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  const colors = { '.': '#4d7a3c', F: '#1e5c33', M: '#8b939e', H: '#7d9b4e', R: '#2b93d8', B: '#a06a3c', U: '#b8b0a0', V: '#e8dcc0' };
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    ctx.fillStyle = colors[terrainChar(state, x, y)] || '#4d7a3c';
    ctx.fillRect(x0 + x * s, y0 + y * s, s - 0.6, s - 0.6);
  }
  for (const u of state.units) {
    if (!u.alive) continue;
    ctx.fillStyle = u.side === 'player' ? '#38bdf8' : '#ef4444';
    ctx.beginPath(); ctx.arc(x0 + u.x * s + s / 2, y0 + u.y * s + s / 2, 2.8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; ctx.stroke();
  }
}

export function render(ctx, state) {
  const time = state.time;
  ctx.save();
  if (state.shake > 0.1) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  // warm day gradient behind board edges
  const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
  bg.addColorStop(0, '#87b7d9'); bg.addColorStop(0.18, '#5d8a52'); bg.addColorStop(1, '#3d6136');
  ctx.fillStyle = bg; ctx.fillRect(-12, -12, BOARD_W + 24, BOARD_H + 24);

  drawTerrain(ctx, state, time);
  drawOverlays(ctx, state, time);
  // units sorted by row for overlap depth
  const units = [...state.units].filter(u => u.alive).sort((a, b) => a.vy - b.vy);
  for (const u of units) drawUnit(ctx, state, u, time);
  drawEffects(ctx, state);
  drawMinimap(ctx, state);

  // vignette
  const vg = ctx.createRadialGradient(BOARD_W / 2, BOARD_H / 2, BOARD_H * 0.42, BOARD_W / 2, BOARD_H / 2, BOARD_H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,12,20,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, BOARD_W, BOARD_H);

  drawBanner(ctx, state);
  ctx.restore();
}
