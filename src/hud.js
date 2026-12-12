import * as THREE from 'three';
import { clamp01, lerp, easeInOutCubic, easeOutCubic, easeOutBack, hexToCssRgba } from './math.js';
import {
  TYPE_COLORS,
  evaluateHpAt,
  evaluateStatsAt,
  evaluatePartyAt,
  isCutInActiveAt,
  getActiveFreezeCalloutAt,
} from './timeline.js';

let ballClipSeq = 0;

export function makeBallSvg(style, state) {
  const isMaster = style === 'masterball';
  const isUltra = style === 'ultraball';
  const cid = `bc${++ballClipSeq}`;
  const topFill = isMaster ? '#7e22ce' : isUltra ? '#1e293b' : '#dc2626';
  const topHi = isMaster ? '#a855f7' : isUltra ? '#475569' : '#f87171';

  const topDecor = isMaster
    ? `<ellipse cx="5.2" cy="6.4" rx="2.6" ry="2.2" transform="rotate(-28 5.2 6.4)" fill="#ec4899" stroke="#4a044e" stroke-width="0.65"/>
       <ellipse cx="16.8" cy="6.4" rx="2.6" ry="2.2" transform="rotate(28 16.8 6.4)" fill="#ec4899" stroke="#4a044e" stroke-width="0.65"/>
       <path d="M8.6,8.2V4.8L11,7.1L13.4,4.8V8.2" fill="none" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>`
    : isUltra
      ? `<rect x="5.4" y="2.4" width="2.4" height="7.6" fill="#facc15"/>
         <rect x="14.2" y="2.4" width="2.4" height="7.6" fill="#facc15"/>
         <rect x="5.4" y="3.4" width="11.2" height="2.2" fill="#fde047"/>`
      : `<ellipse cx="7.6" cy="6.3" rx="2.3" ry="1.2" transform="rotate(-24 7.6 6.3)" fill="${topHi}" opacity="0.72"/>`;

  if (state === 'fainted') {
    return `<svg viewBox="0 0 22 22"><circle cx="11" cy="11" r="8.5" fill="#334155" stroke="#0f172a" stroke-width="1.8" opacity="0.7"/><line x1="2.5" y1="11" x2="19.5" y2="11" stroke="#0f172a" stroke-width="1.8"/><circle cx="11" cy="11" r="2.5" fill="#475569" stroke="#0f172a" stroke-width="1.4"/><path d="M5,5L17,17M17,5L5,17" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  }

  if (state === 'open') {
    const glow = isMaster ? '#c084fc' : isUltra ? '#facc15' : '#38bdf8';
    return `<svg viewBox="0 0 22 22">
      <defs><clipPath id="${cid}"><path d="M3,10.2A8,8 0 0,1 19,10.2Z"/></clipPath></defs>
      <circle cx="11" cy="10.5" r="9.2" fill="${glow}" opacity="0.34"/>
      <ellipse cx="11" cy="11.8" rx="6.8" ry="2.9" fill="#fff" opacity="0.92"/>
      <path d="M3,12.2A8,8 0 0,0 19,12.2Z" fill="#f8fafc" stroke="#0f172a" stroke-width="1.6"/>
      <path d="M3.2,12.2H18.8" stroke="#0f172a" stroke-width="1.7"/>
      <g transform="translate(11,10.4) rotate(-30) translate(-11,-10.4)">
        <path d="M3,10.2A8,8 0 0,1 19,10.2Z" fill="${topFill}"/>
        <g clip-path="url(#${cid})">${topDecor}</g>
        <path d="M3,10.2A8,8 0 0,1 19,10.2Z" fill="none" stroke="#0f172a" stroke-width="1.6"/>
      </g>
      <circle cx="11" cy="12.2" r="2.4" fill="${glow}" stroke="#0f172a" stroke-width="1.4"/>
      <circle cx="11" cy="12.2" r="1.0" fill="#ffffff"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 22 22">
    <defs><clipPath id="${cid}"><circle cx="11" cy="11" r="8.2"/></clipPath></defs>
    <g clip-path="url(#${cid})">
      <rect x="2" y="2" width="18" height="9" fill="${topFill}"/>
      <rect x="2" y="11" width="18" height="9" fill="#f8fafc"/>
      <path d="M3,14.5Q11,18.2 19,14.5V20H3Z" fill="#cbd5e1" opacity="0.55"/>
      ${topDecor}
      <rect x="2" y="9.8" width="18" height="2.4" fill="#0f172a"/>
    </g>
    <circle cx="11" cy="11" r="8.3" fill="none" stroke="#0f172a" stroke-width="1.7"/>
    <circle cx="11" cy="11" r="3.0" fill="#0f172a"/>
    <circle cx="11" cy="11" r="1.9" fill="#ffffff"/>
    <circle cx="11" cy="11" r="0.9" fill="#e2e8f0"/>
  </svg>`;
}

function applyHpColor(el, ratio) {
  el.style.background =
    ratio <= 0.24
      ? 'linear-gradient(180deg,#fca5a5,#ef4444 50%,#991b1b)'
      : ratio <= 0.52
        ? 'linear-gradient(180deg,#fef08a,#eab308 50%,#a16207)'
        : 'linear-gradient(180deg,#86efac,#22c55e 50%,#15803d)';
}

/**
 * Mounts and deterministically updates every HTML/CSS Platinum battle HUD layer:
 * - 6-ball party bars
 * - Chamfered silver-header Platinum HP plates + type pills + dynamic stat badges
 * - Elemental-banner Moveset Dock
 * - Compact Platinum trainer shouts
 * - Action toast & Ability slide-in bar
 * - Damage / Critical / Heal / Sash / Stat popups
 * - Vertical Disgaea-style 2-column cut-ins
 * - New "freeze_callout" math/mechanic breakdown card
 */
export function createBattleHud(compiled) {
  const hudRoot = document.getElementById('battle-hud');
  hudRoot.innerHTML = '';

  const projVec = new THREE.Vector3();

  // Optional tournament round badge (top-center subtle header during intro)
  const roundEl = document.createElement('div');
  roundEl.id = 'round-banner';
  roundEl.textContent = compiled.roundLabel || compiled.title;
  hudRoot.appendChild(roundEl);

  // 1. Party bars for left & right trainers
  const partyRefs = {};
  for (const sideKey of ['left', 'right']) {
    const tr = compiled.sides[sideKey].trainer;
    const el = document.createElement('div');
    el.id = `party-${sideKey}`;
    el.className = `party-bar ${tr.accent || (sideKey === 'left' ? 'ally' : 'enemy')}`;
    hudRoot.appendChild(el);
    partyRefs[sideKey] = { el, style: tr.ballType || 'pokeball', total: tr.partyCount || 6, lastKey: '' };
  }

  function renderPartyBar(sideKey, states) {
    const ref = partyRefs[sideKey];
    const key = states.join(',');
    if (ref.lastKey === key) return;
    ref.lastKey = key;
    ref.el.innerHTML = `<div class="party-balls">${states
      .map((st) => `<div class="ball-slot">${makeBallSvg(ref.style, st)}</div>`)
      .join('')}</div><span class="party-count">${states.filter((s) => s !== 'fainted').length}/${ref.total}</span>`;
  }

  // 2. Chamfered silver-header Platinum HP plates
  const plateRefs = {};
  for (const sideKey of ['left', 'right']) {
    const p = compiled.sides[sideKey].pokemon;
    const cardSide = sideKey === 'left' ? 'ally' : 'enemy';
    const el = document.createElement('div');
    el.id = `plate-${sideKey}`;
    el.dataset.testid = `plate-${p.id}`;
    el.className = 'poke-plate';
    const genderHtml =
      p.gender === 'M'
        ? '<span class="gender-m">♂</span>'
        : p.gender === 'F'
          ? '<span class="gender-f">♀</span>'
          : '';
    const pills = (p.types || [])
      .map((tp) => `<span class="type-pill" style="background:${TYPE_COLORS[tp] || '#475569'}">${tp}</span>`)
      .join('');
    el.innerHTML = `
      <div class="hp-card ${cardSide}">
        <div class="hp-top-strip"></div>
        <div class="hp-header">
          <div class="hp-name-wrap">
            <span class="hp-ball-dot"></span>
            <div class="hp-name">${p.name} ${genderHtml}</div>
          </div>
          <div class="hp-lv">Lv.${p.level}</div>
        </div>
        <div class="hp-body">
          <div class="hp-bar-row">
            <span class="hp-tag">HP</span>
            <div class="hp-track"><div class="hp-trail"></div><div class="hp-fill"></div></div>
          </div>
          <div class="hp-footer">
            <span class="hp-role">${p.role || p.item || ''}</span>
            <span class="hp-nums">0 / ${p.maxHp}</span>
          </div>
        </div>
      </div>
      <div class="type-row">
        <div class="type-pills-group">${pills}</div>
        <div class="stat-badges-group" data-testid="stats-${p.id}"></div>
      </div>`;
    hudRoot.appendChild(el);
    plateRefs[sideKey] = {
      el,
      trailEl: el.querySelector('.hp-trail'),
      fillEl: el.querySelector('.hp-fill'),
      numsEl: el.querySelector('.hp-nums'),
      typeRowEl: el.querySelector('.type-row'),
      statsGroupEl: el.querySelector('.stat-badges-group'),
      lastStatKey: '',
      cfg: p,
    };
  }

  // 3. Trainer shout windows
  const shoutRefs = {};
  for (const sideKey of ['left', 'right']) {
    const tr = compiled.sides[sideKey].trainer;
    const el = document.createElement('div');
    el.id = `shout-${sideKey}`;
    el.className = `shout-bubble ${sideKey === 'right' ? 'enemy' : ''}`;
    el.innerHTML = `<div class="shout-speaker">${tr.name}</div><div class="shout-text"></div>`;
    hudRoot.appendChild(el);
    shoutRefs[sideKey] = { el, textEl: el.querySelector('.shout-text') };
  }

  // 4. Action Toast & Ability Bar
  const actionToast = document.createElement('div');
  actionToast.id = 'action-toast';
  hudRoot.appendChild(actionToast);

  const abilityBar = document.createElement('div');
  abilityBar.id = 'ability-bar';
  abilityBar.innerHTML = `<div class="ability-sub"></div><div class="ability-title"></div><div class="ability-effect"></div>`;
  hudRoot.appendChild(abilityBar);

  // 5. Dynamic Damage / Crit / Heal / Sash / Stat Popups
  const popupEls = compiled.popups.map((pop) => {
    const el = document.createElement('div');
    el.className = 'dmg-pop';
    el.dataset.testid = `popup-${pop.id}`;
    const critHtml = pop.crit ? '<div class="dmg-crit-tag">CRITICAL</div>' : '';
    const numClass =
      pop.kind === 'heal'
        ? 'dmg-num heal'
        : pop.kind === 'debuff'
          ? 'dmg-num debuff'
          : pop.kind === 'buff'
            ? 'dmg-num buff'
            : pop.kind === 'sash'
              ? 'dmg-num sash'
              : pop.crit
                ? 'dmg-num crit'
                : 'dmg-num';
    const badgeHtml = pop.badgeText ? `<div class="eff-pill ${pop.badgeStyle || 'ground'}">${pop.badgeText}</div>` : '';
    el.innerHTML = `${critHtml}<div class="${numClass}">${pop.valueText}</div>${badgeHtml}`;
    hudRoot.appendChild(el);
    return { pop, el };
  });

  // 6. Elemental-Banner Moveset Dock
  let movesetDock = null;
  let movesetStatus = null;
  let moveCardEls = [];
  if (compiled.intro.moveset) {
    const ms = compiled.intro.moveset;
    const ownerPoke = compiled.sides[ms.side || 'left'].pokemon;
    movesetDock = document.createElement('div');
    movesetDock.id = 'moveset-dock';
    movesetDock.innerHTML = `
      <div class="moveset-header-bar">
        <div class="moveset-title"><span class="moveset-dot"></span><span>${ownerPoke.name.toUpperCase()} • COMMAND</span></div>
        <div class="moveset-sub" id="moveset-status">${ms.subtitle || 'PLATINUM BUILD'}</div>
      </div>
      <div class="moves-grid"></div>`;
    hudRoot.appendChild(movesetDock);
    movesetStatus = movesetDock.querySelector('#moveset-status');
    const grid = movesetDock.querySelector('.moves-grid');
    moveCardEls = (ms.moves || []).map((m) => {
      const card = document.createElement('div');
      card.className = 'move-card';
      card.style.setProperty('--type-color', TYPE_COLORS[m.type] || '#38bdf8');
      card.innerHTML = `<div class="move-banner"><span>${m.type}</span><span class="move-cursor">◆</span></div><div class="move-body"><div class="move-name">${m.name}</div><div class="move-stats"><span class="cat-badge">${(m.category || 'Phys').slice(0, 4)}</span><span>${m.power || '—'}</span></div></div>`;
      grid.appendChild(card);
      return card;
    });
  }

  // 7. Freeze Callout Overlay (Math / Mid-Move Mechanics Explainer)
  const freezeVignette = document.getElementById('freeze-vignette');
  const freezeCalloutEl = document.getElementById('freeze-callout');
  const freezeTagEl = document.getElementById('freeze-tag');
  const freezeTitleEl = document.getElementById('freeze-title');
  const freezeFormulaEl = document.getElementById('freeze-formula');
  const freezeNoteEl = document.getElementById('freeze-note');

  // 8. Vertical Disgaea-Style Cut-In & Screen Flash refs
  const screenFlash = document.getElementById('screen-flash');
  const cutinRefs = {
    overlay: document.getElementById('cutin-overlay'),
    stage: document.getElementById('cutin-stage'),
    rays: document.getElementById('cutin-rays'),
    vlinesTr: document.getElementById('cutin-vlines-tr'),
    vlinesPk: document.getElementById('cutin-vlines-pk'),
    trainerWrap: document.getElementById('cutin-trainer-wrap'),
    trainerImg: document.getElementById('cutin-trainer-img'),
    pokeWrap: document.getElementById('cutin-poke-wrap'),
    auraRing: document.getElementById('cutin-aura-ring'),
    pokeImg: document.getElementById('cutin-poke-img'),
    labelWrap: document.getElementById('cutin-label-wrap'),
    moveName: document.getElementById('cutin-move-name'),
    moveSub: document.getElementById('cutin-move-sub'),
  };

  function updateCutIn(sec, portraitDataUrls) {
    let active = null;
    for (const c of compiled.cutins) {
      if (sec >= c.startSec && sec <= c.endSec) {
        active = c;
        break;
      }
    }
    if (!active) {
      cutinRefs.overlay.style.visibility = 'hidden';
      cutinRefs.overlay.style.opacity = '0';
      return;
    }

    const u = clamp01((sec - active.startSec) / Math.max(0.05, active.endSec - active.startSec));
    const iT = clamp01(u / 0.18);
    const oT = clamp01((u - 0.8) / 0.2);
    const slashX = Math.max(0.01, easeOutCubic(iT) * (1 - easeInOutCubic(oT)));

    const glow = active.glow || hexToCssRgba(active.color, 0.92);
    const bg = active.bg || `linear-gradient(180deg,#090d1a,${active.color} 52%,#090d1a)`;
    const trBg = active.trainerBg || 'linear-gradient(180deg,#0f172a,#1e293b)';

    cutinRefs.overlay.style.visibility = 'visible';
    cutinRefs.overlay.style.opacity = String(Math.min(1, iT * 2.6) * (1 - oT));
    cutinRefs.overlay.style.setProperty('--cutin-bg', bg);
    cutinRefs.overlay.style.setProperty('--cutin-trainer-bg', trBg);
    cutinRefs.overlay.style.setProperty('--cutin-glow', glow);

    cutinRefs.stage.className = `cutin-stage side-${active.actor}`;
    cutinRefs.stage.style.transform = `skewX(-10deg) scaleX(${slashX.toFixed(4)})`;
    cutinRefs.rays.style.transform = `rotate(${(u * 44).toFixed(1)}deg) scale(${(1.05 + u * 0.25).toFixed(3)})`;
    cutinRefs.vlinesTr.style.backgroundPosition = `0px ${Math.round(u * 520)}px`;
    cutinRefs.vlinesPk.style.backgroundPosition = `0px ${Math.round(-u * 640)}px`;

    const trId = compiled.sides[active.actor].trainer.id;
    const pkId = compiled.sides[active.actor].pokemon.id;
    if (portraitDataUrls[trId]) cutinRefs.trainerImg.src = portraitDataUrls[trId];
    if (portraitDataUrls[pkId]) cutinRefs.pokeImg.src = portraitDataUrls[pkId];

    const trY = lerp(-120, 12, easeOutCubic(iT)) + u * 18;
    const pkY = lerp(130, -24, easeOutCubic(iT)) - u * 22;
    cutinRefs.trainerWrap.style.transform = `skewX(10deg) translateY(${trY.toFixed(1)}px) scale(${(1.22 + u * 0.08).toFixed(3)})`;
    cutinRefs.pokeWrap.style.transform = `skewX(10deg) translateY(${pkY.toFixed(1)}px) scale(${(lerp(1.26, 1.05, easeOutCubic(iT)) + u * 0.1).toFixed(3)})`;
    cutinRefs.auraRing.style.transform = `scale(${(0.86 + Math.sin(u * Math.PI * 6) * 0.14).toFixed(3)})`;

    cutinRefs.moveName.textContent = active.moveName;
    cutinRefs.moveSub.textContent = active.sub;
    cutinRefs.labelWrap.style.transform = `translateX(-50%) skewX(-10deg) scale(${lerp(
      0.6,
      1,
      Math.min(1.08, easeOutBack(clamp01((u - 0.06) / 0.2)))
    ).toFixed(4)})`;
  }

  function updateFreezeCallout(sec) {
    const fc = getActiveFreezeCalloutAt(compiled, sec);
    if (!fc) {
      freezeVignette.style.opacity = '0';
      freezeCalloutEl.style.visibility = 'hidden';
      freezeCalloutEl.style.opacity = '0';
      return;
    }
    const dur = Math.max(0.2, fc.endSec - fc.startSec);
    const e = sec - fc.startSec;
    const inT = clamp01(e / 0.22);
    const outT = clamp01((e - (dur - 0.24)) / 0.24);
    const alpha = Math.min(1, easeOutCubic(inT)) * (1 - easeInOutCubic(outT));
    const pop = easeOutBack(inT);
    const accent = fc.accent || '#4ade80';

    freezeVignette.style.opacity = String((alpha * 0.45).toFixed(3));
    freezeCalloutEl.style.setProperty('--fc-accent', accent);
    freezeCalloutEl.style.setProperty('--fc-glow', hexToCssRgba(accent, 0.45));
    freezeCalloutEl.style.visibility = 'visible';
    freezeCalloutEl.style.opacity = String(alpha.toFixed(3));
    freezeCalloutEl.style.transform = `translate(-50%, ${((1 - Math.min(1, pop)) * 22 + outT * 18).toFixed(1)}px) scale(${lerp(0.92, 1, Math.min(1.03, pop)).toFixed(4)})`;

    freezeTagEl.textContent = fc.tag || 'BATTLE MECHANIC';
    freezeTitleEl.textContent = fc.title || '';
    freezeFormulaEl.textContent = fc.formula || '';
    freezeFormulaEl.style.display = fc.formula ? 'inline-flex' : 'none';
    freezeNoteEl.textContent = fc.note || '';
    freezeNoteEl.style.display = fc.note ? 'block' : 'none';
  }

  function updateShout(sideKey, camera, trainerObj, sec, w, h) {
    const ref = shoutRefs[sideKey];
    const list = compiled.shouts[sideKey];
    let active = null;
    for (const sh of list) {
      if (sec >= sh.startSec && sec <= sh.endSec + 0.14) {
        active = sh;
        break;
      }
    }
    if (!active || !trainerObj || isCutInActiveAt(compiled, sec)) {
      ref.el.style.visibility = 'hidden';
      ref.el.style.opacity = '0';
      return;
    }

    ref.textEl.textContent = `“${active.text}”`;
    const iR = clamp01((sec - active.startSec) / 0.15);
    const oR = clamp01((sec - active.endSec) / 0.14);
    const pop = easeOutBack(iR);
    projVec
      .set(trainerObj.pivot.position.x, trainerObj.pivot.position.y + trainerObj.height + 1.05, trainerObj.pivot.position.z)
      .project(camera);
    const bw = ref.el.offsetWidth || 240;
    const bh = ref.el.offsetHeight || 52;
    const sx = Math.max(bw / 2 + 18, Math.min(w - bw / 2 - 18, (projVec.x * 0.5 + 0.5) * w));
    const sy = Math.max(bh + 18, Math.min(h - 90, (-projVec.y * 0.5 + 0.5) * h));
    ref.el.style.visibility = 'visible';
    ref.el.style.opacity = String(Math.min(1, iR * 2.6) * (1 - oR));
    ref.el.style.transform = `translate(${(sx - bw / 2).toFixed(1)}px, ${(
      sy -
      bh -
      12 +
      (1 - Math.min(1, pop)) * 12 -
      oR * 8
    ).toFixed(1)}px) scale(${(lerp(0.8, 1, Math.min(1.04, pop)) * (1 - oR * 0.05)).toFixed(4)})`;
  }

  function update(sec, camera, trainersBySide, pokemonBySide, portraitDataUrls) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isP = w < h;

    // Subtle round header during intro (fades once action starts)
    const rFade = 1 - clamp01((sec - 6.8) / 0.5);
    if (rFade > 0.01 && compiled.roundLabel) {
      roundEl.style.visibility = 'visible';
      roundEl.style.opacity = String((Math.min(1, sec / 0.45) * rFade).toFixed(3));
    } else {
      roundEl.style.visibility = 'hidden';
      roundEl.style.opacity = '0';
    }

    // 1. Party bars
    for (const sideKey of ['left', 'right']) {
      renderPartyBar(sideKey, evaluatePartyAt(compiled, sideKey, sec));
      const tr = trainersBySide[sideKey];
      const ref = partyRefs[sideKey];
      if (!tr || !ref) continue;
      projVec.set(tr.pivot.position.x, tr.pivot.position.y + tr.height + 0.48, tr.pivot.position.z).project(camera);
      const bw = ref.el.offsetWidth || 195;
      ref.el.style.transform = `translate(${(
        Math.max(bw / 2 + 16, Math.min(w - bw / 2 - 16, (projVec.x * 0.5 + 0.5) * w)) -
        bw / 2
      ).toFixed(1)}px, ${(Math.max(46, Math.min(h - 90, (-projVec.y * 0.5 + 0.5) * h)) - 34).toFixed(1)}px)`;
    }

    // 2. Platinum HP Plates + dynamic stat pills
    const hpG = clamp01((sec - compiled.intro.hpInSec) / 0.48);
    const tpG = easeOutCubic(clamp01((sec - compiled.intro.typeInSec) / 0.4));

    for (const sideKey of ['left', 'right']) {
      const ref = plateRefs[sideKey];
      const p = ref.cfg;
      const faint = compiled.faintInfo[sideKey];
      const fo = faint ? clamp01((sec - (faint.faintStartSec + 0.15)) / 0.4) : 0;

      if (hpG <= 0.001 || fo >= 0.999) {
        ref.el.style.visibility = 'hidden';
        ref.el.style.opacity = '0';
        continue;
      }

      const hpState = evaluateHpAt(compiled, sideKey, sec);
      const vis = Math.min(1, hpG * 1.8) * (1 - fo);
      const pS = lerp(0.86, 1, Math.min(1.06, easeOutBack(hpG)));
      const sY = (1 - Math.min(1, easeOutBack(hpG))) * 22 + fo * 24;

      projVec.set(p.x, p.hudOffsetY || 3.8, p.z).project(camera);
      const pw = isP ? 196 : 224;
      const sx = Math.max(pw / 2 + 16, Math.min(w - pw / 2 - 16, (projVec.x * 0.5 + 0.5) * w));
      const sy = Math.max(98, Math.min(h - (isP ? 290 : 230), (-projVec.y * 0.5 + 0.5) * h - 6));

      ref.el.style.visibility = 'visible';
      ref.el.style.opacity = String(vis);
      ref.el.style.transform = `translate(${(sx - pw / 2 + hpState.shakeX).toFixed(1)}px, ${(sy - 88 + sY).toFixed(1)}px) scale(${pS.toFixed(4)})`;

      const ratio = clamp01(hpState.current / hpState.maxHp);
      const trailRatio = clamp01(hpState.trail / hpState.maxHp);
      ref.fillEl.style.width = `${(ratio * 100).toFixed(2)}%`;
      ref.trailEl.style.width = `${(trailRatio * 100).toFixed(2)}%`;
      ref.numsEl.textContent = `${Math.round(hpState.current)} / ${hpState.maxHp}`;
      applyHpColor(ref.fillEl, ratio);

      ref.typeRowEl.style.opacity = String(tpG);
      ref.typeRowEl.style.transform = `translateY(${((1 - tpG) * -10).toFixed(1)}px)`;

      // Dynamic stat stage badges (▲ ATK, ▲ SPE, ▼ ATK, etc.)
      const activeStats = evaluateStatsAt(compiled, sideKey, sec);
      const statKey = activeStats.map((s) => `${s.stat}:${s.stage}`).join('|');
      if (ref.lastStatKey !== statKey) {
        ref.lastStatKey = statKey;
        ref.statsGroupEl.innerHTML = activeStats
          .map((s) => {
            const isUp = s.stage > 0;
            const tri = isUp ? '▲' : '▼';
            const cls = isUp ? 'stat-buff-pill' : 'stat-debuff-pill';
            const mult = Math.abs(s.stage) > 1 ? `×${Math.abs(s.stage)}` : '';
            return `<span class="${cls}" data-testid="stat-${p.id}-${s.stat.toLowerCase()}"><span class="stat-tri">${tri}</span><span>${s.stat}${mult}</span></span>`;
          })
          .join('');
      }
      if (activeStats.length > 0) {
        const newestStart = Math.max(...activeStats.map((s) => s.startSec));
        const stT = clamp01((sec - newestStart) / 0.25);
        ref.statsGroupEl.style.opacity = String(Math.min(1, stT * 1.8));
        ref.statsGroupEl.style.transform = `scale(${lerp(0.7, 1, Math.min(1.1, easeOutBack(stT))).toFixed(3)})`;
      }
    }

    // 3. Trainer shouts
    updateShout('left', camera, trainersBySide.left, sec, w, h);
    updateShout('right', camera, trainersBySide.right, sec, w, h);

    // 4. Action Toast
    let activeToast = null;
    for (const ts of compiled.toasts) {
      if (sec >= ts.startSec && sec <= ts.endSec) {
        activeToast = ts;
        break;
      }
    }
    if (activeToast) {
      const tIn = easeOutCubic(clamp01((sec - activeToast.startSec) / 0.2));
      const tOut = 1 - clamp01((sec - (activeToast.endSec - 0.26)) / 0.26);
      const tA = tIn * tOut;
      actionToast.textContent = activeToast.text;
      actionToast.style.borderColor = activeToast.color || '#4ade80';
      actionToast.style.visibility = 'visible';
      actionToast.style.opacity = String(tA.toFixed(3));
      actionToast.style.transform = `translate(-50%, ${((1 - tA) * -18).toFixed(1)}px)`;
    } else {
      actionToast.style.visibility = 'hidden';
      actionToast.style.opacity = '0';
    }

    // 5. Ability Banner
    let activeAb = null;
    for (const ab of compiled.abilityBanners) {
      if (sec >= ab.startSec && sec <= ab.endSec) {
        activeAb = ab;
        break;
      }
    }
    if (activeAb) {
      const iT = easeOutCubic(clamp01((sec - activeAb.startSec) / 0.28));
      const oT = easeInOutCubic(clamp01((sec - (activeAb.endSec - 0.3)) / 0.3));
      abilityBar.querySelector('.ability-sub').textContent = activeAb.subtitle || '';
      abilityBar.querySelector('.ability-title').textContent = activeAb.title || '';
      abilityBar.querySelector('.ability-effect').textContent = activeAb.effect || '';
      abilityBar.style.visibility = 'visible';
      abilityBar.style.opacity = String(Math.min(1, iT * 1.5) * (1 - oT));
      abilityBar.style.transform = `translateX(${(-110 * (1 - iT) - 110 * oT).toFixed(1)}%)`;
    } else {
      abilityBar.style.visibility = 'hidden';
      abilityBar.style.opacity = '0';
    }

    // 6. Damage / Crit / Heal / Sash / Stat Popups
    for (const { pop, el } of popupEls) {
      const e = sec - pop.triggerSec;
      const life = pop.crit ? 1.55 : pop.kind === 'sash' ? 1.45 : 1.3;
      if (e < 0 || e > life) {
        el.style.visibility = 'hidden';
        el.style.opacity = '0';
        continue;
      }
      const pk = compiled.sides[pop.side].pokemon;
      const yAnchor = pop.kind === 'buff' || pop.kind === 'debuff' ? 2.65 : pop.kind === 'sash' ? 2.55 : 2.38;
      projVec.set(pk.x, yAnchor, pk.z).project(camera);
      const sx = (projVec.x * 0.5 + 0.5) * w;
      const sy = (-projVec.y * 0.5 + 0.5) * h;
      const bw = el.offsetWidth || 200;
      const bh = el.offsetHeight || 72;
      const iT = clamp01(e / 0.15);
      const oT = clamp01((e - (life - 0.32)) / 0.32);
      const popScale = easeOutBack(iT);
      const rise = easeOutCubic(clamp01(e / life)) * 30;
      const sh = pop.crit && e < 0.32 ? Math.sin(e * 85) * 6 * (1 - e / 0.32) : 0;

      el.style.visibility = 'visible';
      el.style.opacity = String(Math.min(1, iT * 2.5) * (1 - oT));
      el.style.transform = `translate(${(sx - bw / 2 + sh).toFixed(1)}px, ${(sy - bh / 2 - rise).toFixed(1)}px) scale(${lerp(
        pop.crit ? 0.35 : 0.6,
        1,
        Math.min(pop.crit ? 1.18 : 1.08, popScale)
      ).toFixed(4)})`;
    }

    // 7. Cut-In, Freeze Callout, and Screen Flash
    updateCutIn(sec, portraitDataUrls);
    updateFreezeCallout(sec);

    let fo = 0;
    for (const fl of compiled.flashes) {
      if (sec >= fl.startSec && sec < fl.startSec + fl.dur) {
        fo = Math.max(fo, (1 - (sec - fl.startSec) / fl.dur) * fl.peak);
      }
    }
    screenFlash.style.opacity = String(fo);

    // 8. Moveset Dock
    if (movesetDock && compiled.intro.moveset) {
      const ms = compiled.intro.moveset;
      const dIn = clamp01((sec - ms.inSec) / 0.32);
      const dOut = clamp01((sec - ms.outSec) / 0.28);
      if (dIn <= 0.001 || dOut >= 0.999) {
        movesetDock.style.visibility = 'hidden';
        movesetDock.style.opacity = '0';
      } else {
        movesetDock.style.visibility = 'visible';
        movesetDock.style.opacity = String(easeOutCubic(dIn) * (1 - easeInOutCubic(dOut)));
        movesetDock.style.transform = `translate(-50%, ${((1 - easeOutCubic(dIn)) * 52 + easeInOutCubic(dOut) * 68).toFixed(1)}px)`;
        let aIdx = -1;
        let locked = false;
        if (sec >= ms.scanStartSec) {
          const ord = [0, 1, 2, 3, ms.highlightIndex ?? 0];
          const si = Math.min(4, Math.floor((sec - ms.scanStartSec) / 0.13));
          aIdx = ord[si];
          locked = si === 4;
        }
        movesetStatus.textContent = locked
          ? `READY: ${ms.moves[aIdx].name.toUpperCase()}`
          : aIdx >= 0
            ? 'SCANNING...'
            : ms.subtitle || 'PLATINUM BUILD';
        moveCardEls.forEach((card, i) => {
          const cr = clamp01((sec - (ms.inSec + 0.08 + i * 0.1)) / 0.24);
          const ce = easeOutBack(cr);
          const act = i === aIdx;
          card.classList.toggle('active', act);
          card.style.opacity = String(Math.min(1, cr * 1.8));
          card.style.transform = `translateY(${((1 - Math.min(1, ce)) * 20 + (act ? -7 : 0)).toFixed(1)}px) scale(${(
            lerp(0.88, 1, Math.min(1.04, ce)) * (act ? (locked ? 1.06 : 1.03) : 1)
          ).toFixed(4)})`;
        });
      }
    }
  }

  return { update };
}
