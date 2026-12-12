import * as THREE from 'three';
import { clamp01, lerp, easeInOutCubic, easeOutCubic, easeOutBack, hexToCssRgba } from './math.js';
import {
  TYPE_COLORS,
  evaluateHpAt,
  evaluateStatsAt,
  evaluatePartyAt,
  isCutInActiveAt,
  getActiveFreezeCalloutAt,
  isItemConsumedAt,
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
      ? 'linear-gradient(180deg,#fca5a5,#ef4444 48%,#991b1b)'
      : ratio <= 0.52
        ? 'linear-gradient(180deg,#fef08a,#eab308 48%,#a16207)'
        : 'linear-gradient(180deg,#86efac,#22c55e 48%,#15803d)';
}

function formatCategoryBadge(category) {
  const raw = String(category || 'Physical').toLowerCase();
  if (raw.startsWith('spec')) return { code: 'SPC', cls: 'cat-spc' };
  if (raw.startsWith('stat')) return { code: 'STA', cls: 'cat-sta' };
  return { code: 'PHY', cls: 'cat-phy' };
}

/**
 * Mounts and deterministically updates the HD-2D Sinnoh Broadcast HUD:
 * - Persistent top-center tournament round header (top: 14px) + non-overlapping Action Toasts (top: 62px)
 * - Corner-docked 420px obsidian + metallic gold/cyan HP plates with 56x56 outer portraits,
 *   Type pills, Held Item pill (dims with strikethrough when consumed), dynamic stat badges,
 *   and attached 6-Pokéball party strip at the bottom edge
 * - Unified 1140px bottom-center Platinum Moveset Deck with 6px left type-bar & gold active brackets
 * - Lower-left & lower-right angled JRPG Shout Banners (480px max width)
 * - Widened 860px Tactical Breakdown Callout with 0.50 backdrop dim & color-coded math chips
 * - Balanced Vertical Disgaea-Style Cut-Ins (clamped trainer height, bold 48px move banner)
 * - Post-KO Winner Broadcast Banner
 */
export function createBattleHud(compiled) {
  const hudRoot = document.getElementById('battle-hud');
  hudRoot.innerHTML = '';

  const projVec = new THREE.Vector3();

  // 1. Persistent Tournament Match Header (top: 14px)
  const roundEl = document.createElement('div');
  roundEl.id = 'round-banner';
  roundEl.dataset.testid = 'round-banner';
  roundEl.innerHTML = `<span class="round-diamond"></span><span>${compiled.roundLabel || compiled.title}</span><span class="round-diamond"></span>`;
  hudRoot.appendChild(roundEl);

  // 2. Corner-Docked Obsidian HP Plates + Attached 6-Pokéball Party Strips
  const plateRefs = {};
  for (const sideKey of ['left', 'right']) {
    const p = compiled.sides[sideKey].pokemon;
    const tr = compiled.sides[sideKey].trainer;
    const isLeft = sideKey === 'left';
    const sideClass = isLeft ? 'ally' : 'enemy';

    const dockEl = document.createElement('div');
    dockEl.id = `corner-dock-${sideKey}`;
    dockEl.className = `corner-dock ${sideClass}`;

    const genderHtml =
      p.gender === 'M'
        ? '<span class="gender-m">♂</span>'
        : p.gender === 'F'
          ? '<span class="gender-f">♀</span>'
          : '';

    const typePills = (p.types || [])
      .map((tp) => `<span class="type-pill" style="background:${TYPE_COLORS[tp] || '#475569'}">${tp}</span>`)
      .join('');

    const itemName = p.item || p.role || '';
    const itemHtml = itemName
      ? `<span class="item-pill" data-testid="item-${p.id}"><span class="item-dot"></span><span class="item-label">${itemName.toUpperCase()}</span></span>`
      : '';

    dockEl.innerHTML = `
      <div class="poke-plate ${sideClass}" id="plate-${sideKey}" data-testid="plate-${p.id}">
        <div class="hp-card ${sideClass}">
          <div class="hp-inner-rim"></div>
          <div class="hp-top-accent"></div>
          <div class="hp-content ${sideClass}">
            <div class="hp-portrait-box ${sideClass}">
              <img class="hp-portrait-img" alt="${p.name}" />
            </div>
            <div class="hp-main-col">
              <div class="hp-title-row">
                <div class="hp-name">${p.name} ${genderHtml}</div>
                <div class="hp-lv">Lv.${p.level}</div>
              </div>
              <div class="hp-bar-row">
                <span class="hp-tag">HP</span>
                <div class="hp-track">
                  <div class="hp-trail"></div>
                  <div class="hp-fill"></div>
                </div>
                <span class="hp-nums">0 / ${p.maxHp}</span>
              </div>
              <div class="hp-meta-row">
                <div class="type-pills-group">${typePills}</div>
                ${itemHtml}
                <div class="stat-badges-group" data-testid="stats-${p.id}"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="party-bar ${sideClass}" id="party-${sideKey}" data-testid="party-${sideKey}">
        <span class="party-trainer-tag">${tr.name}</span>
        <div class="party-balls"></div>
        <span class="party-count">${tr.partyCount || 6}/${tr.partyCount || 6}</span>
      </div>`;

    hudRoot.appendChild(dockEl);

    plateRefs[sideKey] = {
      dockEl,
      plateEl: dockEl.querySelector('.poke-plate'),
      portraitImg: dockEl.querySelector('.hp-portrait-img'),
      portraitBound: false,
      trailEl: dockEl.querySelector('.hp-trail'),
      fillEl: dockEl.querySelector('.hp-fill'),
      numsEl: dockEl.querySelector('.hp-nums'),
      metaRowEl: dockEl.querySelector('.hp-meta-row'),
      itemPillEl: dockEl.querySelector('.item-pill'),
      statsGroupEl: dockEl.querySelector('.stat-badges-group'),
      partyBarEl: dockEl.querySelector('.party-bar'),
      partyBallsEl: dockEl.querySelector('.party-balls'),
      partyCountEl: dockEl.querySelector('.party-count'),
      ballStyle: tr.ballType || 'pokeball',
      partyTotal: tr.partyCount || 6,
      lastPartyKey: '',
      lastStatKey: '',
      cfg: p,
    };
  }

  function renderPartyStrip(sideKey, states) {
    const ref = plateRefs[sideKey];
    const key = states.join(',');
    if (ref.lastPartyKey === key) return;
    ref.lastPartyKey = key;
    ref.partyBallsEl.innerHTML = states
      .map((st) => `<div class="ball-slot">${makeBallSvg(ref.ballStyle, st)}</div>`)
      .join('');
    ref.partyCountEl.textContent = `${states.filter((s) => s !== 'fainted').length}/${ref.partyTotal}`;
  }

  // 3. Lower-Left / Lower-Right Angled JRPG Shout Banners
  const shoutRefs = {};
  for (const sideKey of ['left', 'right']) {
    const tr = compiled.sides[sideKey].trainer;
    const el = document.createElement('div');
    el.id = `shout-${sideKey}`;
    el.dataset.testid = `shout-${sideKey}`;
    el.className = `shout-banner ${sideKey === 'right' ? 'enemy' : 'ally'}`;
    el.innerHTML = `
      <div class="shout-accent-bar"></div>
      <div class="shout-content">
        <div class="shout-speaker">${tr.name}</div>
        <div class="shout-text"></div>
      </div>`;
    hudRoot.appendChild(el);
    shoutRefs[sideKey] = { el, textEl: el.querySelector('.shout-text') };
  }

  // 4. Action Toast (top: 62px, safely beneath top: 14px round header) & Ability Bar
  const actionToast = document.createElement('div');
  actionToast.id = 'action-toast';
  actionToast.dataset.testid = 'action-toast';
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

  // 6. Unified Platinum Moveset Deck (Bottom Center, 1140px wide)
  let movesetDock = null;
  let movesetStatus = null;
  let moveCardEls = [];
  if (compiled.intro.moveset) {
    const ms = compiled.intro.moveset;
    const ownerPoke = compiled.sides[ms.side || 'left'].pokemon;
    movesetDock = document.createElement('div');
    movesetDock.id = 'moveset-dock';
    movesetDock.dataset.testid = 'moveset-dock';
    movesetDock.innerHTML = `
      <div class="moveset-frame">
        <div class="moveset-header-bar">
          <div class="moveset-title">
            <span class="moveset-dot"></span>
            <span>${ownerPoke.name.toUpperCase()} • ${ms.headerLabel || 'CANONICAL CHAMPION BUILD'}</span>
          </div>
          <div class="moveset-sub" id="moveset-status">${ms.subtitle || 'READY'}</div>
        </div>
        <div class="moves-grid"></div>
      </div>`;
    hudRoot.appendChild(movesetDock);
    movesetStatus = movesetDock.querySelector('#moveset-status');
    const grid = movesetDock.querySelector('.moves-grid');
    moveCardEls = (ms.moves || []).map((m) => {
      const typeColor = TYPE_COLORS[m.type] || '#38bdf8';
      const cat = formatCategoryBadge(m.category);
      const card = document.createElement('div');
      card.className = 'move-card';
      card.style.setProperty('--type-color', typeColor);
      card.style.setProperty('--type-tint', hexToCssRgba(typeColor, 0.24));
      card.style.setProperty('--type-glow', hexToCssRgba(typeColor, 0.72));
      card.innerHTML = `
        <div class="move-type-bar"></div>
        <span class="move-bracket tl"></span>
        <span class="move-bracket tr"></span>
        <span class="move-bracket bl"></span>
        <span class="move-bracket br"></span>
        <div class="move-body">
          <div class="move-meta-top">
            <span class="move-type-label">${m.type}</span>
            <span class="cat-badge ${cat.cls}">${cat.code}</span>
          </div>
          <div class="move-name">${m.name}</div>
          <div class="move-footer">
            <span class="move-power">${m.power || '—'}</span>
            <span class="move-cursor">◆ LOCKED</span>
          </div>
        </div>`;
      grid.appendChild(card);
      return card;
    });
  }

  // 7. Tactical Breakdown Callout (Math Freeze Cards, 860px wide)
  const freezeVignette = document.getElementById('freeze-vignette');
  const freezeCalloutEl = document.getElementById('freeze-callout');
  const freezeTagEl = document.getElementById('freeze-tag');
  const freezeTitleEl = document.getElementById('freeze-title');
  const freezeChipsEl = document.getElementById('freeze-chips');
  const freezeFormulaEl = document.getElementById('freeze-formula');
  const freezeNoteEl = document.getElementById('freeze-note');
  let lastFreezeKey = '';

  // 8. Post-KO Winner Broadcast Banner
  const winnerBannerEl = document.getElementById('winner-banner');
  const winnerSubEl = document.getElementById('winner-sub');
  const winnerTitleEl = document.getElementById('winner-title');
  const winnerDetailEl = document.getElementById('winner-detail');

  // 9. Vertical Disgaea-Style Cut-In & Screen Flash refs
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

    const dur = Math.max(0.1, active.endSec - active.startSec);
    const e = sec - active.startSec;
    const u = clamp01(e / dur);
    const inDur = Math.min(0.2, dur * 0.22);
    const outDur = Math.min(0.2, dur * 0.22);
    const iT = clamp01(e / Math.max(0.05, inDur));
    const oT = clamp01((e - (dur - outDur)) / Math.max(0.05, outDur));
    const slashX = Math.max(0.01, easeOutCubic(iT) * (1 - easeInOutCubic(oT)));

    const glow = active.glow || hexToCssRgba(active.color, 0.92);
    const bg = active.bg || `linear-gradient(180deg,#090d1a,${active.color} 52%,#090d1a)`;
    const trBg = active.trainerBg || 'linear-gradient(180deg,#0f172a,#1e293b)';

    cutinRefs.overlay.style.visibility = 'visible';
    cutinRefs.overlay.style.opacity = String(Math.min(1, iT * 2.4) * (1 - oT));
    cutinRefs.overlay.style.setProperty('--cutin-bg', bg);
    cutinRefs.overlay.style.setProperty('--cutin-trainer-bg', trBg);
    cutinRefs.overlay.style.setProperty('--cutin-glow', glow);

    cutinRefs.stage.className = `cutin-stage side-${active.actor}`;
    cutinRefs.stage.style.transform = `skewX(-10deg) scaleX(${slashX.toFixed(4)})`;
    cutinRefs.rays.style.transform = `rotate(${(u * 48).toFixed(1)}deg) scale(${(1.05 + u * 0.24).toFixed(3)})`;
    cutinRefs.vlinesTr.style.backgroundPosition = `0px ${Math.round(u * 560)}px`;
    cutinRefs.vlinesPk.style.backgroundPosition = `0px ${Math.round(-u * 680)}px`;

    const trId = compiled.sides[active.actor].trainer.id;
    const pkId = compiled.sides[active.actor].pokemon.id;
    if (portraitDataUrls[trId] && cutinRefs.trainerImg.src !== portraitDataUrls[trId]) {
      cutinRefs.trainerImg.src = portraitDataUrls[trId];
    }
    if (portraitDataUrls[pkId] && cutinRefs.pokeImg.src !== portraitDataUrls[pkId]) {
      cutinRefs.pokeImg.src = portraitDataUrls[pkId];
    }

    // Balanced framing: keep trainer portrait proportionally matched to the Pokémon
    const trY = lerp(-86, 6, easeOutCubic(iT)) + u * 14;
    const pkY = lerp(96, -14, easeOutCubic(iT)) - u * 16;
    cutinRefs.trainerWrap.style.transform = `skewX(10deg) translateY(${trY.toFixed(1)}px) scale(${(1.04 + u * 0.05).toFixed(3)})`;
    cutinRefs.pokeWrap.style.transform = `skewX(10deg) translateY(${pkY.toFixed(1)}px) scale(${(lerp(1.16, 1.03, easeOutCubic(iT)) + u * 0.06).toFixed(3)})`;
    cutinRefs.auraRing.style.transform = `scale(${(0.86 + Math.sin(u * Math.PI * 6) * 0.14).toFixed(3)})`;

    cutinRefs.moveName.textContent = active.moveName;
    cutinRefs.moveSub.textContent = active.sub;
    cutinRefs.labelWrap.style.transform = `translateX(-50%) skewX(-10deg) scale(${lerp(
      0.66,
      1,
      Math.min(1.06, easeOutBack(clamp01((u - 0.05) / 0.18)))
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

    const dur = Math.max(0.3, fc.endSec - fc.startSec);
    const e = sec - fc.startSec;
    const inT = clamp01(e / 0.28);
    const outT = clamp01((e - (dur - 0.3)) / 0.3);
    const alpha = Math.min(1, easeOutCubic(inT)) * (1 - easeInOutCubic(outT));
    const pop = easeOutBack(inT);
    const accent = fc.accent || '#4ade80';

    freezeVignette.style.opacity = String((alpha * 0.5).toFixed(3));
    freezeCalloutEl.style.setProperty('--fc-accent', accent);
    freezeCalloutEl.style.setProperty('--fc-glow', hexToCssRgba(accent, 0.45));
    freezeCalloutEl.style.visibility = 'visible';
    freezeCalloutEl.style.opacity = String(alpha.toFixed(3));
    freezeCalloutEl.style.transform = `translate(-50%, ${((1 - Math.min(1, pop)) * 22 + outT * 18).toFixed(1)}px) scale(${lerp(0.94, 1, Math.min(1.02, pop)).toFixed(4)})`;

    const fcKey = `${fc.startSec}:${fc.title}`;
    if (lastFreezeKey !== fcKey) {
      lastFreezeKey = fcKey;
      freezeTagEl.textContent = fc.tag || 'TACTICAL BREAKDOWN';
      freezeTitleEl.textContent = fc.title || '';

      if (Array.isArray(fc.chips) && fc.chips.length > 0 && freezeChipsEl) {
        freezeChipsEl.innerHTML = fc.chips
          .map((chip, idx) => {
            const arrow = idx > 0 ? '<span class="freeze-arrow">→</span>' : '';
            const tone = chip.tone || 'neutral';
            const lblHtml = chip.label ? `<span class="chip-label">${chip.label}</span>` : '';
            return `${arrow}<div class="freeze-chip tone-${tone}">${lblHtml}<span class="chip-val">${chip.value}</span></div>`;
          })
          .join('');
        freezeChipsEl.style.display = 'flex';
        freezeFormulaEl.style.display = 'none';
      } else {
        if (freezeChipsEl) freezeChipsEl.style.display = 'none';
        freezeFormulaEl.textContent = fc.formula || '';
        freezeFormulaEl.style.display = fc.formula ? 'inline-flex' : 'none';
      }

      freezeNoteEl.textContent = fc.note || '';
      freezeNoteEl.style.display = fc.note ? 'block' : 'none';
    }
  }

  function updateWinnerBanner(sec) {
    const wb = compiled.winnerBanner;
    if (!winnerBannerEl || !wb || sec < wb.startSec) {
      if (winnerBannerEl) {
        winnerBannerEl.style.visibility = 'hidden';
        winnerBannerEl.style.opacity = '0';
      }
      return;
    }

    const e = sec - wb.startSec;
    const inT = clamp01(e / 0.42);
    const pop = easeOutBack(inT);
    const accent = wb.accent || '#facc15';

    winnerBannerEl.style.setProperty('--wb-accent', accent);
    winnerBannerEl.style.setProperty('--wb-glow', hexToCssRgba(accent, 0.55));
    winnerBannerEl.style.visibility = 'visible';
    winnerBannerEl.style.opacity = String(easeOutCubic(inT).toFixed(3));
    winnerBannerEl.style.transform = `translate(-50%, ${((1 - Math.min(1, pop)) * 28).toFixed(1)}px) scale(${lerp(0.92, 1, Math.min(1.03, pop)).toFixed(4)})`;

    winnerSubEl.textContent = wb.subtitle || 'MATCH RESULT';
    winnerTitleEl.textContent = wb.title || '';
    winnerDetailEl.textContent = wb.detail || '';
    winnerDetailEl.style.display = wb.detail ? 'block' : 'none';
  }

  function updateShout(sideKey, sec) {
    const ref = shoutRefs[sideKey];
    const list = compiled.shouts[sideKey];
    let active = null;
    for (const sh of list) {
      if (sec >= sh.startSec && sec <= sh.endSec + 0.18) {
        active = sh;
        break;
      }
    }
    if (!active || isCutInActiveAt(compiled, sec) || getActiveFreezeCalloutAt(compiled, sec)) {
      ref.el.style.visibility = 'hidden';
      ref.el.style.opacity = '0';
      return;
    }

    ref.textEl.textContent = `“${active.text}”`;
    const iR = clamp01((sec - active.startSec) / 0.2);
    const oR = clamp01((sec - active.endSec) / 0.18);
    const slideDir = sideKey === 'left' ? -1 : 1;
    const slideX = slideDir * ((1 - easeOutCubic(iR)) * 42 + easeInOutCubic(oR) * 28);

    ref.el.style.visibility = 'visible';
    ref.el.style.opacity = String((Math.min(1, iR * 2.2) * (1 - oR)).toFixed(3));
    ref.el.style.transform = `translateX(${slideX.toFixed(1)}px)`;
  }

  function update(sec, camera, trainersBySide, pokemonBySide, portraitDataUrls) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cutinActive = isCutInActiveAt(compiled, sec);

    // 1. Persistent Tournament Match Header (top: 14px, fades smoothly in at start and hides only under cut-in)
    if (compiled.roundLabel && !cutinActive) {
      const rIn = clamp01(sec / 0.45);
      roundEl.style.visibility = 'visible';
      roundEl.style.opacity = String(rIn.toFixed(3));
    } else {
      roundEl.style.visibility = 'hidden';
      roundEl.style.opacity = '0';
    }

    // 2. Corner-Docked Obsidian HP Plates + Attached 6-Pokéball Party Strips
    const hpG = clamp01((sec - compiled.intro.hpInSec) / 0.52);
    const hpEase = easeOutCubic(hpG);
    const tpG = easeOutCubic(clamp01((sec - compiled.intro.typeInSec) / 0.42));

    for (const sideKey of ['left', 'right']) {
      const ref = plateRefs[sideKey];
      const p = ref.cfg;
      const isLeft = sideKey === 'left';

      // Bind crisp 56x56 pixel portrait once available
      if (!ref.portraitBound && portraitDataUrls[p.id]) {
        ref.portraitImg.src = portraitDataUrls[p.id];
        ref.portraitBound = true;
      }

      // Always keep party strip updated from t=0.0s
      renderPartyStrip(sideKey, evaluatePartyAt(compiled, sideKey, sec));

      // Keep corner dock hidden during full-screen cut-in for maximum dramatic clarity
      if (cutinActive) {
        ref.dockEl.style.opacity = '0';
        ref.dockEl.style.visibility = 'hidden';
        continue;
      }
      ref.dockEl.style.visibility = 'visible';
      ref.dockEl.style.opacity = '1';

      const plateH = ref.plateEl.offsetHeight || 124;
      const partySlideY = lerp(-(plateH + 6), 0, hpEase);
      ref.partyBarEl.style.transform = `translateY(${partySlideY.toFixed(1)}px)`;

      if (hpG <= 0.001) {
        ref.plateEl.style.visibility = 'hidden';
        ref.plateEl.style.opacity = '0';
        continue;
      }

      const hpState = evaluateHpAt(compiled, sideKey, sec);
      const faint = compiled.faintInfo[sideKey];
      const faintFade = faint ? clamp01((sec - (faint.faintStartSec + 0.15)) / 0.45) : 0;

      const slideInX = (isLeft ? -1 : 1) * (1 - hpEase) * 44;
      const plateOpacity = Math.min(1, hpG * 1.9) * lerp(1, 0.52, faintFade);

      ref.plateEl.style.visibility = 'visible';
      ref.plateEl.style.opacity = String(plateOpacity.toFixed(3));
      ref.plateEl.style.transform = `translateX(${(slideInX + hpState.shakeX).toFixed(1)}px)`;
      ref.plateEl.classList.toggle('fainted', faintFade > 0.5);

      const ratio = clamp01(hpState.current / hpState.maxHp);
      const trailRatio = clamp01(hpState.trail / hpState.maxHp);
      ref.fillEl.style.width = `${(ratio * 100).toFixed(2)}%`;
      ref.trailEl.style.width = `${(trailRatio * 100).toFixed(2)}%`;
      ref.numsEl.textContent = `${Math.round(hpState.current)} / ${hpState.maxHp}`;
      applyHpColor(ref.fillEl, ratio);

      ref.metaRowEl.style.opacity = String(tpG.toFixed(3));

      // Held Item pill consumed state (dimmed with strikethrough)
      if (ref.itemPillEl) {
        const consumed = isItemConsumedAt(compiled, sideKey, sec);
        ref.itemPillEl.classList.toggle('consumed', consumed);
      }

      // Dynamic stat stage badges (▲ ATK, ▲ SPE, ▼ ATK)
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
        ref.statsGroupEl.style.transform = `scale(${lerp(0.76, 1, Math.min(1.08, easeOutBack(stT))).toFixed(3)})`;
      }
    }

    // 3. Lower-Left & Lower-Right JRPG Shout Banners
    updateShout('left', sec);
    updateShout('right', sec);

    // 4. Action Toast (pinned at top: 62px cleanly below round header)
    let activeToast = null;
    for (const ts of compiled.toasts) {
      if (sec >= ts.startSec && sec <= ts.endSec) {
        activeToast = ts;
        break;
      }
    }
    if (activeToast && !cutinActive) {
      const tIn = easeOutCubic(clamp01((sec - activeToast.startSec) / 0.22));
      const tOut = 1 - clamp01((sec - (activeToast.endSec - 0.26)) / 0.26);
      const tA = tIn * tOut;
      actionToast.textContent = activeToast.text;
      actionToast.style.borderColor = activeToast.color || '#4ade80';
      actionToast.style.setProperty('--toast-glow', hexToCssRgba(activeToast.color || '#4ade80', 0.4));
      actionToast.style.visibility = 'visible';
      actionToast.style.opacity = String(tA.toFixed(3));
      actionToast.style.transform = `translate(-50%, ${((1 - tA) * -14).toFixed(1)}px)`;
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
    if (activeAb && !cutinActive) {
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
      const life = pop.crit ? 1.65 : pop.kind === 'sash' ? 1.6 : 1.45;
      if (e < 0 || e > life || cutinActive) {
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
      const iT = clamp01(e / 0.16);
      const oT = clamp01((e - (life - 0.34)) / 0.34);
      const popScale = easeOutBack(iT);
      const rise = easeOutCubic(clamp01(e / life)) * 32;
      const sh = pop.crit && e < 0.32 ? Math.sin(e * 85) * 6 * (1 - e / 0.32) : 0;

      el.style.visibility = 'visible';
      el.style.opacity = String(Math.min(1, iT * 2.5) * (1 - oT));
      el.style.transform = `translate(${(sx - bw / 2 + sh).toFixed(1)}px, ${(sy - bh / 2 - rise).toFixed(1)}px) scale(${lerp(
        pop.crit ? 0.35 : 0.6,
        1,
        Math.min(pop.crit ? 1.18 : 1.08, popScale)
      ).toFixed(4)})`;
    }

    // 7. Cut-In, Freeze Callout, Winner Broadcast Banner, and Screen Flash
    updateCutIn(sec, portraitDataUrls);
    updateFreezeCallout(sec);
    updateWinnerBanner(sec);

    let fo = 0;
    for (const fl of compiled.flashes) {
      if (sec >= fl.startSec && sec < fl.startSec + fl.dur) {
        fo = Math.max(fo, (1 - (sec - fl.startSec) / fl.dur) * fl.peak);
      }
    }
    screenFlash.style.opacity = String(fo);

    // 8. Unified Platinum Moveset Deck (Bottom Center, 1140px wide)
    if (movesetDock && compiled.intro.moveset) {
      const ms = compiled.intro.moveset;
      const stepSec = Number(ms.stepSec ?? 0.28);
      const dIn = clamp01((sec - ms.inSec) / 0.36);
      const dOut = clamp01((sec - ms.outSec) / 0.34);
      if (dIn <= 0.001 || dOut >= 0.999 || cutinActive) {
        movesetDock.style.visibility = 'hidden';
        movesetDock.style.opacity = '0';
      } else {
        movesetDock.style.visibility = 'visible';
        movesetDock.style.opacity = String((easeOutCubic(dIn) * (1 - easeInOutCubic(dOut))).toFixed(3));
        movesetDock.style.transform = `translate(-50%, ${((1 - easeOutCubic(dIn)) * 46 + easeInOutCubic(dOut) * 58).toFixed(1)}px)`;

        let aIdx = -1;
        let locked = false;
        if (sec >= ms.scanStartSec) {
          const ord = [0, 1, 2, 3, ms.highlightIndex ?? 0];
          const si = Math.min(4, Math.floor((sec - ms.scanStartSec) / Math.max(0.05, stepSec)));
          aIdx = ord[si];
          locked = si === 4;
        }

        movesetStatus.textContent = locked
          ? `LOCKED: ${ms.moves[aIdx].name.toUpperCase()}`
          : aIdx >= 0
            ? 'SCANNING...'
            : ms.subtitle || 'CANONICAL BUILD';
        movesetStatus.classList.toggle('locked', locked);

        moveCardEls.forEach((card, i) => {
          const cr = clamp01((sec - (ms.inSec + 0.08 + i * 0.1)) / 0.26);
          const ce = easeOutBack(cr);
          const act = i === aIdx;
          card.classList.toggle('active', act);
          card.classList.toggle('locked', act && locked);
          card.style.opacity = String(Math.min(1, cr * 1.8));
          card.style.transform = `translateY(${((1 - Math.min(1, ce)) * 16 + (act ? -4 : 0)).toFixed(1)}px) scale(${(
            lerp(0.92, 1, Math.min(1.03, ce)) * (act ? (locked ? 1.035 : 1.018) : 1)
          ).toFixed(4)})`;
        });
      }
    }
  }

  return { update };
}
