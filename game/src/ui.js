// DOM HUD: turn-order bar, selected-unit panel, damage preview card,
// battle log, objective banner and title / victory / defeat overlays.

import { MAPS } from './maps.js';
import { classOf, CRESTS } from './units.js';
import { initiative, living } from './state.js';
import { statusLabel, abilityReady } from './combat.js';
import { terrainAt } from './board.js';
import { isMuted } from './audio.js';

const $ = id => document.getElementById(id);
// Letter crests come from units.js (render in every font; emoji do not).
const CLASS_ICON = CRESTS;

let lastLogLen = -1;
let lastTurnKey = '';

export function buildUI(handlers) {
  $('btn-end').addEventListener('click', handlers.endTurn);
  $('btn-undo').addEventListener('click', handlers.undo);
  $('btn-ability').addEventListener('click', handlers.ability);
  $('btn-wait').addEventListener('click', handlers.wait);
  $('btn-mute').addEventListener('click', handlers.mute);
  $('btn-start').addEventListener('click', handlers.start);
  $('btn-next').addEventListener('click', handlers.next);
  $('btn-retry').addEventListener('click', handlers.retry);
  $('btn-again').addEventListener('click', handlers.again);
}

function bar(frac, cls) {
  return `<div class="bar ${cls}"><div style="width:${Math.max(0, Math.min(100, frac * 100))}%"></div></div>`;
}

export function updateUI(state) {
  const map = MAPS[state.mapIndex];
  $('objective').innerHTML =
    `<b>${map.name}</b><span>${map.objective}</span>` +
    `<span class="obj-count">Round ${state.round} · Foes left ${living(state, 'enemy').length} · Heroes ${living(state, 'player').length}</span>`;
  $('phase-pill').textContent = state.screen !== 'battle' ? 'Hollow Vale'
    : state.phase === 'player' ? `Your Phase — Round ${state.round}` : 'Enemy Phase';
  $('phase-pill').className = 'phase-pill ' + (state.phase === 'enemy' ? 'enemy' : 'player');
  $('btn-mute').textContent = isMuted() ? 'Sound: Off' : 'Sound: On';

  // ---- turn order bar (initiative) ----
  const order = initiative(state);
  const turnKey = order.map(u => u.id + (u.acted ? 'x' : '') + u.hp).join('|') + state.phase + (state.selected?.id || 0);
  if (turnKey !== lastTurnKey) {
    lastTurnKey = turnKey;
    $('turn-order').innerHTML = '<span class="to-label">Turn<br>Order</span>' + order.map(u => {
      const c = classOf(u);
      const cls = ['chip', u.side, u.acted ? 'done' : '', state.selected === u ? 'active' : ''].join(' ');
      return `<div class="${cls}" title="${u.name} — ${c.name}, SPD ${u.spd}">
        <div class="chip-face" style="background:${c.color}">${CLASS_ICON[u.cls] || '?'}</div>
        <div class="chip-name">${u.name.split(' ').pop()}</div>
        <div class="chip-hp"><div style="width:${u.hp / u.maxHp * 100}%"></div></div>
      </div>`;
    }).join('<div class="to-arrow">›</div>');
  }

  // ---- selected / hovered unit panel ----
  const u = state.selected;
  const panel = $('unit-panel');
  if (u) {
    const c = classOf(u);
    const terr = terrainAt(state, u.x, u.y);
    const statuses = statusLabel(u);
    panel.innerHTML = `
      <div class="unit-head">
        <div class="unit-face" style="background:${c.color}">${CLASS_ICON[u.cls]}</div>
        <div>
          <div class="unit-name">${u.name}</div>
          <div class="unit-class">${c.name} · ${c.role} · ${u.side === 'player' ? 'Hero' : 'Enemy'}</div>
        </div>
        <div class="unit-terr" title="${terr.desc}">${terr.name}${terr.def ? ` +${terr.def} DEF` : ''}${terr.eva ? ` +${terr.eva} evade` : ''}</div>
      </div>
      <div class="hp-row"><span>HP ${u.hp}/${u.maxHp}</span>${bar(u.hp / u.maxHp, 'hp')}</div>
      <div class="hp-row"><span>MP ${u.mp}/${u.maxMp}</span>${bar(u.mp / u.maxMp, 'mp')}</div>
      <div class="stat-grid">
        <div><b>${u.atk}</b><span>ATK</span></div>
        <div><b>${u.def}</b><span>DEF</span></div>
        <div><b>${u.mov}</b><span>MOV</span></div>
        <div><b>${u.rng[0]}-${u.rng[1]}</b><span>RANGE</span></div>
        <div><b>${u.spd}</b><span>SPD</span></div>
      </div>
      <div class="weapon">Weapon: ${c.weapon}</div>
      <div class="ability-box ${abilityReady(u) && u.side === 'player' ? 'ready' : ''}">
        <b>${c.ability.name}</b> <span>${c.ability.mp} MP · CD ${c.ability.cd}${u.cd ? ` · ready in ${u.cd}` : ''}</span>
        <p>${c.ability.desc}</p>
      </div>
      <div class="passive">${c.passive}</div>
      ${statuses.length ? `<div class="statuses">${statuses.join(' · ')}</div>` : ''}
      ${u.side === 'player' ? `<div class="unit-state">${u.acted ? '✓ Done this round' : u.moved ? 'Moved — now attack, use ability, or Wait' : 'Ready — blue tiles move, red zone is weapon reach'}</div>` : ''}
    `;
  } else {
    panel.innerHTML = `<div class="unit-empty">Select a hero.<br><span>Blue tiles = movement · Red zone = weapon reach after moving.<br>Hover an enemy to preview damage before you commit.</span></div>`;
  }

  // ---- damage preview card ----
  const pv = $('preview');
  if (state.preview && state.selected) {
    const { attacker, defender, p } = state.preview;
    pv.classList.add('show');
    pv.innerHTML = `
      <div class="pv-title">${attacker.name} attacks ${defender.name}</div>
      <div class="pv-main">
        <div class="pv-hit">${p.hit}%<span>hit chance</span></div>
        <div class="pv-dmg">${p.dmg}<span>damage${p.kill ? ' · LETHAL' : ''}</span></div>
        <div class="pv-crit">${p.crit}%<span>crit ×1.6</span></div>
      </div>
      ${p.counter ? `<div class="pv-counter">Counter: ${p.counter.dmg} dmg at ${p.counter.hit}%${p.counter.brace ? ' (Braced!)' : ''}</div>`
        : '<div class="pv-counter safe">No counterattack — safe shot</div>'}
      ${p.mods.length ? `<div class="pv-mods">${p.mods.map(m => `<span>${m}</span>`).join('')}</div>` : ''}
      <div class="pv-hint">Click the target to strike · Esc to cancel</div>`;
  } else if (state.mode === 'aoe' && state.selected) {
    pv.classList.add('show');
    pv.innerHTML = `<div class="pv-title">Fireball targeting</div>
      <div class="pv-hint">The orange 3×3 blast burns everyone inside — friend or foe. Click to unleash, Esc to cancel.</div>`;
  } else if (state.mode === 'heal' && state.selected) {
    pv.classList.add('show');
    pv.innerHTML = `<div class="pv-title">Mend targeting</div>
      <div class="pv-hint">Click a wounded ally within range 3 to restore 14 HP and cleanse poison/burn.</div>`;
  } else {
    pv.classList.remove('show');
  }

  // ---- buttons ----
  const mine = state.screen === 'battle' && state.phase === 'player';
  $('btn-end').disabled = !mine;
  $('btn-undo').disabled = !(mine && state.undo);
  const canAbility = mine && u && u.side === 'player' && !u.acted && abilityReady(u);
  $('btn-ability').disabled = !canAbility;
  $('btn-ability').textContent = u && u.side === 'player'
    ? `Ability: ${classOf(u).ability.name}${u.cd ? ` (CD ${u.cd})` : ''}` : 'Ability';
  $('btn-wait').disabled = !(mine && u && u.side === 'player' && !u.acted);
  $('message').textContent = state.message || '';

  // ---- battle log ----
  if (state.log.length !== lastLogLen) {
    lastLogLen = state.log.length;
    const el = $('log');
    el.innerHTML = state.log.slice(-40).map(l => `<div class="log-line ${l.cls}">${l.text}</div>`).join('');
    el.scrollTop = el.scrollHeight;
  }

  // ---- overlays ----
  $('overlay-title').classList.toggle('show', state.screen === 'title');
  $('overlay-victory').classList.toggle('show', state.screen === 'victory');
  $('overlay-defeat').classList.toggle('show', state.screen === 'defeat');
  if (state.screen === 'victory') {
    const last = state.mapIndex >= MAPS.length - 1;
    $('victory-stars').textContent = '★'.repeat(state.stars) + '☆'.repeat(3 - state.stars);
    $('victory-title').textContent = last ? 'The Vale Is Free!' : 'Victory!';
    $('victory-text').innerHTML =
      `${map.name} cleared in <b>${state.round} rounds</b> (par ${map.par}) · ` +
      `${state.losses === 0 ? 'No hero fell — flawless!' : state.losses + ' hero(es) fell.'}<br>` +
      `Campaign stars: <b>${state.totalStars} / ${MAPS.length * 3}</b>` +
      (last ? '<br>Warlord Malach is broken. The ford, the ruins and the vale breathe again.' : `<br>Next: <b>${MAPS[state.mapIndex + 1].name}</b>`);
    $('btn-next').textContent = last ? 'Play the Campaign Again' : `Next: ${MAPS[state.mapIndex + 1].name.split('—')[1].trim()}`;
  }
}
