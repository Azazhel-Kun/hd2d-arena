import * as THREE from 'three';
import { clamp01, lerp, easeInOutCubic, easeOutCubic, easeOutBack, hexToCssRgba } from './math.js';
import {
  TYPE_COLORS,
  evaluateHpAt,
  evaluateStatsAt,
  evaluatePartyAt,
  isCutInActiveAt,
  getActiveFreezeCalloutAt,
  getActiveMoveCalloutAt,
  isItemConsumedAt,
} from './timeline.js';

let ballClipSeq = 0;

export function makeBallSvg(style, state) {
  const isMaster = style === 'masterball';
  const isUltra = style === 'ultraball';
  const cid = `bc${++ballClipSeq}`;
  const gid = `bg${ballClipSeq}`;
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
    return `<svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="8.6" fill="#1e293b" stroke="#090d16" stroke-width="1.8" opacity="0.88"/>
      <line x1="3.4" y1="12" x2="20.6" y2="12" stroke="#090d16" stroke-width="2"/>
      <circle cx="12" cy="12" r="2.6" fill="#334155" stroke="#090d16" stroke-width="1.4"/>
      <path d="M4.8,4.8L19.2,19.2M19.2,4.8L4.8,19.2" stroke="#090d16" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M4.8,4.8L19.2,19.2M19.2,4.8L4.8,19.2" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`;
  }

  if (state === 'open') {
    const glow = isMaster ? '#c084fc' : isUltra ? '#facc15' : '#38bdf8';
    const glowSoft = isMaster ? '#f3e8ff' : isUltra ? '#fef9c3' : '#e0f2fe';
    return `<svg viewBox="0 0 24 24" class="ball-svg-open">
      <defs>
        <clipPath id="${cid}"><path d="M4,11.4A8,8 0 0,1 20,11.4Z"/></clipPath>
        <radialGradient id="${gid}" cx="50%" cy="48%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>
          <stop offset="34%" stop-color="${glowSoft}" stop-opacity="0.92"/>
          <stop offset="68%" stop-color="${glow}" stop-opacity="0.62"/>
          <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle class="open-ball-halo" cx="12" cy="11.5" r="14.5" fill="url(#${gid})"/>
      <polygon class="open-ball-beam" points="12,12.6 2.8,0.4 21.2,0.4" fill="url(#${gid})" opacity="0.95"/>
      <polygon class="open-ball-beam" points="12,12.6 7.5,2.2 16.5,2.2" fill="#ffffff" opacity="0.72"/>
      <path d="M4,13.6A8,8 0 0,0 20,13.6Z" fill="#f8fafc" stroke="#0f172a" stroke-width="1.5"/>
      <path d="M4.2,13.6H19.8" stroke="#0f172a" stroke-width="1.6"/>
      <ellipse class="open-ball-core" cx="12" cy="12.5" rx="7.6" ry="3.8" fill="#ffffff"/>
      <ellipse cx="12" cy="12.5" rx="6.2" ry="2.6" fill="${glowSoft}" opacity="0.95"/>
      <g transform="translate(12,11.2) rotate(-38) translate(-12,-11.2)">
        <path d="M4,11.2A8,8 0 0,1 20,11.2Z" fill="${topFill}"/>
        <g clip-path="url(#${cid})" transform="translate(1,1.2)">${topDecor}</g>
        <path d="M4,11.2A8,8 0 0,1 20,11.2Z" fill="none" stroke="#0f172a" stroke-width="1.5"/>
      </g>
      <circle cx="12" cy="13.4" r="3.1" fill="#0f172a"/>
      <circle class="open-ball-led" cx="12" cy="13.4" r="2.2" fill="${glow}"/>
      <circle cx="12" cy="13.4" r="1.2" fill="#ffffff"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 24 24">
    <defs><clipPath id="${cid}"><circle cx="12" cy="12" r="8.2"/></clipPath></defs>
    <g clip-path="url(#${cid})">
      <rect x="3" y="3" width="18" height="9" fill="${topFill}"/>
      <rect x="3" y="12" width="18" height="9" fill="#f8fafc"/>
      <path d="M4,15.5Q12,19.2 20,15.5V21H4Z" fill="#cbd5e1" opacity="0.55"/>
      <g transform="translate(1,1)">${topDecor}</g>
      <rect x="3" y="10.8" width="18" height="2.4" fill="#0f172a"/>
    </g>
    <circle cx="12" cy="12" r="8.3" fill="none" stroke="#0f172a" stroke-width="1.7"/>
    <circle cx="12" cy="12" r="3.0" fill="#0f172a"/>
    <circle cx="12" cy="12" r="1.9" fill="#ffffff"/>
    <circle cx="12" cy="12" r="0.9" fill="#e2e8f0"/>
  </svg>`;
}

function makeItemIconSvg(itemKind, itemName) {
  const lower = String(itemKind || itemName || '').toLowerCase();
  if (lower.includes('sash')) {
    return `<svg viewBox="0 0 16 16" class="item-svg"><path d="M8 1.5L13.5 3.8V8.2C13.5 11.4 11.1 13.8 8 14.8C4.9 13.8 2.5 11.4 2.5 8.2V3.8L8 1.5Z" fill="#facc15" stroke="#713f12" stroke-width="1.1"/><path d="M8 3.6L11.4 5V8.1C11.4 10.2 9.9 11.8 8 12.6V3.6Z" fill="#fef08a"/></svg>`;
  }
  return `<svg viewBox="0 0 16 16" class="item-svg"><path d="M8 2.2C10.2 2.2 11.4 3.4 11.4 4.8C9.8 5.2 8.6 4.7 8 3.6C7.4 4.7 6.2 5.2 4.6 4.8C4.6 3.4 5.8 2.2 8 2.2Z" fill="#4ade80"/><path d="M8 4.4C10.8 4.4 12.6 6.8 12.2 10.2C11.9 12.8 10.1 14.4 8 14.4C5.9 14.4 4.1 12.8 3.8 10.2C3.4 6.8 5.2 4.4 8 4.4Z" fill="#facc15" stroke="#854d0e" stroke-width="1"/><ellipse cx="6.6" cy="8.2" rx="1.2" ry="2.2" fill="#fef9c3" opacity="0.85"/></svg>`;
}

function makeToastIconSvg(kind) {
  if (kind === 'sash') {
    return `<svg viewBox="0 0 20 20"><path d="M10 1.8L17 4.6V10.1C17 14.2 14 17.3 10 18.5C6 17.3 3 14.2 3 10.1V4.6L10 1.8Z" fill="#facc15" stroke="#451a03" stroke-width="1.3"/><path d="M10 4.5L14.5 6.3V10C14.5 12.6 12.6 14.6 10 15.6V4.5Z" fill="#fef08a"/></svg>`;
  }
  if (kind === 'faint') {
    return `<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#ef4444" stroke="#450a0a" stroke-width="1.4"/><path d="M6.2 6.2L13.8 13.8M13.8 6.2L6.2 13.8" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  }
  if (kind === 'bolt') {
    return `<svg viewBox="0 0 20 20"><path d="M11.6 1.5L3.8 11.2H9.6L8.2 18.5L16.2 8.8H10.4L11.6 1.5Z" fill="#facc15" stroke="#451a03" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  }
  if (kind === 'warn') {
    return `<svg viewBox="0 0 20 20"><path d="M10 2.2L18 16.8H2L10 2.2Z" fill="#f59e0b" stroke="#451a03" stroke-width="1.3" stroke-linejoin="round"/><rect x="9.1" y="7.2" width="1.8" height="4.8" rx="0.8" fill="#090d16"/><circle cx="10" cy="14.2" r="1.1" fill="#090d16"/></svg>`;
  }
  return `<svg viewBox="0 0 20 20"><path d="M10 2L12.1 7.2L17.8 7.8L13.4 11.5L14.8 17L10 14L5.2 17L6.6 11.5L2.2 7.8L7.9 7.2L10 2Z" fill="#4ade80" stroke="#052e16" stroke-width="1.2"/></svg>`;
}

function applyHpColor(el, ratio) {
  el.style.background =
    ratio <= 0.25
      ? 'linear-gradient(180deg,#fecaca 0%,#ef4444 45%,#b91c1c 100%)'
      : ratio <= 0.52
        ? 'linear-gradient(180deg,#fef08a 0%,#eab308 45%,#a16207 100%)'
        : 'linear-gradient(180deg,#bbf7d0 0%,#22c55e 45%,#15803d 100%)';
}

function formatCategoryBadge(category) {
  const raw = String(category || 'Physical').toLowerCase();
  if (raw.startsWith('spec')) return { code: 'SPC', cls: 'cat-spc' };
  if (raw.startsWith('stat')) return { code: 'STA', cls: 'cat-sta' };
  return { code: 'PHY', cls: 'cat-phy' };
}

/**
 * Mounts and deterministically updates the AAA HD-2D JRPG Broadcast HUD:
 * - Flush-top metallic Championship Crest (top: 0) + angled Icon-Badged Event Toasts (top: 54px)
 * - 440px sculpted metallic Corner HP Plates with proud 68x68 Silhouette-Breaking Portrait Medallions,
 *   full-width 16px glossy bevel HP bar + 20px header HP readout, low-HP crimson pulse,
 *   crisp "USED" item stamp, and 20x20 glowing open Pokéball dock
 * - 1080px Moveset Command Rail with dramatic lock-on contrast (locked lifted, others dimmed)
 * - Non-finisher Attack Callout Strip (elemental banner keeping 3D battle visible)
 * - Sculpted slanted Trainer Shout Banners (580px max-width) with protruding nameplate & mini bust
 * - 940px Tactical Math Breakdown Horizontal Equation Flow Bar
 * - Finisher-only Vertical Portrait Cut-In (speed streaks, elemental trainer tint, FINAL BLOW emblem)
 * - Full-width 100vw Championship Victory Splash with winner sprite medallion
 */
export function createBattleHud(compiled) {
  const hudRoot = document.getElementById('battle-hud');
  hudRoot.innerHTML = '';

  const projVec = new THREE.Vector3();

  // 1. Flush-Top Championship Crest (top: 0)
  const roundEl = document.createElement('div');
  roundEl.id = 'round-banner';
  roundEl.dataset.testid = 'round-banner';
  roundEl.innerHTML = `<span class="crest-shine"></span><span class="round-diamond"></span><span>${compiled.roundLabel || compiled.title}</span><span class="round-diamond"></span>`;
  hudRoot.appendChild(roundEl);

  // 2. Corner-Docked 440px Metallic HP Plates + Proud 68x68 Portrait Medallions + 20x20 Glowing Party Dock
  const plateRefs = {};
  for (const sideKey of ['left', 'right']) {
    const p = compiled.sides[sideKey].pokemon;
    const tr = compiled.sides[sideKey].trainer;
    const isLeft = sideKey === 'left';
    const sideClass = isLeft ? 'ally' : 'enemy';
    const primaryTypeColor = TYPE_COLORS[p.types?.[0]] || (isLeft ? '#38bdf8' : '#f59e0b');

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
      .map((tp) => `<span class="type-pill" style="--tp-bg:${TYPE_COLORS[tp] || '#475569'}">${tp}</span>`)
      .join('');

    const itemName = p.item || p.role || '';
    const itemHtml = itemName
      ? `<span class="item-chip" data-testid="item-${p.id}">
           <span class="item-icon">${makeItemIconSvg(p.itemKind, itemName)}</span>
           <span class="item-label">${itemName.toUpperCase()}</span>
           <span class="item-used-stamp">USED</span>
         </span>`
      : '';

    dockEl.innerHTML = `
      <div class="poke-plate ${sideClass}" id="plate-${sideKey}" data-testid="plate-${p.id}">
        <div class="hp-plate-shell ${sideClass}" style="--poke-glow:${hexToCssRgba(primaryTypeColor, 0.42)};--poke-accent:${primaryTypeColor}">
          <div class="hp-medallion ${sideClass}">
            <div class="hp-medallion-bg"></div>
            <img class="hp-portrait-img" alt="${p.name}" />
          </div>
          <div class="hp-card ${sideClass}">
            <div class="hp-specular-top"></div>
            <div class="hp-main-col ${sideClass}">
              <div class="hp-header-row">
                <div class="hp-identity">
                  <div class="hp-name">${p.name} ${genderHtml}</div>
                  <div class="hp-lv">Lv.${p.level}</div>
                </div>
                <div class="hp-nums">0 / ${p.maxHp}</div>
              </div>
              <div class="hp-bar-row">
                <span class="hp-tag">HP</span>
                <div class="hp-track">
                  <div class="hp-trail"></div>
                  <div class="hp-fill"></div>
                </div>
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
      trackEl: dockEl.querySelector('.hp-track'),
      trailEl: dockEl.querySelector('.hp-trail'),
      fillEl: dockEl.querySelector('.hp-fill'),
      numsEl: dockEl.querySelector('.hp-nums'),
      metaRowEl: dockEl.querySelector('.hp-meta-row'),
      itemChipEl: dockEl.querySelector('.item-chip'),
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
      .map((st) => `<div class="ball-slot ${st === 'open' ? 'is-open' : st === 'fainted' ? 'is-fainted' : ''}">${makeBallSvg(ref.ballStyle, st)}</div>`)
      .join('');
    ref.partyCountEl.textContent = `${states.filter((s) => s !== 'fainted').length}/${ref.partyTotal}`;
  }

  // 3. Sculpted Slanted Trainer Shout Banners (580px max-width) with Protruding Nameplate & Mini Bust
  const shoutRefs = {};
  for (const sideKey of ['left', 'right']) {
    const tr = compiled.sides[sideKey].trainer;
    const el = document.createElement('div');
    el.id = `shout-${sideKey}`;
    el.dataset.testid = `shout-${sideKey}`;
    el.className = `shout-banner ${sideKey === 'right' ? 'enemy' : 'ally'}`;
    el.innerHTML = `
      <div class="shout-speaker-tab">
        <span class="shout-tab-diamond"></span>
        <span>${tr.name}</span>
      </div>
      <div class="shout-body-plate">
        <div class="shout-leading-edge"></div>
        <div class="shout-bust-frame">
          <img class="shout-bust-img" alt="${tr.name}" />
        </div>
        <div class="shout-text-wrap">
          <div class="shout-text"></div>
        </div>
      </div>`;
    hudRoot.appendChild(el);
    shoutRefs[sideKey] = {
      el,
      trainerId: tr.id,
      bustImg: el.querySelector('.shout-bust-img'),
      bustBound: false,
      textEl: el.querySelector('.shout-text'),
    };
  }

  // 4. Angled Event Toast (top: 54px, leading SVG icon badge) & Non-Finisher Attack Callout Strip
  const actionToast = document.createElement('div');
  actionToast.id = 'action-toast';
  actionToast.dataset.testid = 'action-toast';
  actionToast.innerHTML = `<span class="toast-icon-badge" id="toast-icon"></span><span class="toast-text" id="toast-text"></span>`;
  hudRoot.appendChild(actionToast);
  const toastIconEl = actionToast.querySelector('#toast-icon');
  const toastTextEl = actionToast.querySelector('#toast-text');
  let lastToastIcon = '';

  const moveCalloutEl = document.createElement('div');
  moveCalloutEl.id = 'move-callout';
  moveCalloutEl.dataset.testid = 'move-callout';
  moveCalloutEl.innerHTML = `
    <div class="mc-streak"></div>
    <span class="mc-type-badge" id="mc-type"></span>
    <span class="mc-move-name" id="mc-name"></span>
    <span class="mc-sep" id="mc-sep">•</span>
    <span class="mc-power" id="mc-power"></span>`;
  hudRoot.appendChild(moveCalloutEl);
  const mcTypeEl = moveCalloutEl.querySelector('#mc-type');
  const mcNameEl = moveCalloutEl.querySelector('#mc-name');
  const mcSepEl = moveCalloutEl.querySelector('#mc-sep');
  const mcPowerEl = moveCalloutEl.querySelector('#mc-power');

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

  // 6. Sculpted Moveset Command Rail (Bottom Center, 1080px wide)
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
      <div class="moveset-header-bar">
        <div class="moveset-title">
          <span class="moveset-dot"></span>
          <span>${ownerPoke.name.toUpperCase()} • ${ms.headerLabel || 'CANONICAL PLATINUM BUILD'}</span>
        </div>
        <div class="moveset-sub" id="moveset-status">${ms.subtitle || 'READY'}</div>
      </div>
      <div class="moves-grid"></div>`;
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
        <span class="move-bracket tl"></span>
        <span class="move-bracket tr"></span>
        <span class="move-bracket bl"></span>
        <span class="move-bracket br"></span>
        <div class="move-ribbon">
          <span class="move-type-label">${m.type}</span>
          <div class="move-ribbon-meta">
            <span class="cat-badge ${cat.cls}">${cat.code}</span>
            <span class="move-power">${m.power || '—'}</span>
          </div>
        </div>
        <div class="move-body">
          <div class="move-name">${m.name}</div>
          <div class="move-lock-tag">◆ LOCKED</div>
        </div>
        <div class="move-bottom-edge"></div>`;
      grid.appendChild(card);
      return card;
    });
  }

  // 7. Tactical Math Breakdown Card (940px Horizontal Equation Flow Bar)
  const freezeVignette = document.getElementById('freeze-vignette');
  const freezeCalloutEl = document.getElementById('freeze-callout');
  const freezeTagEl = document.getElementById('freeze-tag');
  const freezeTitleEl = document.getElementById('freeze-title');
  const freezeChipsEl = document.getElementById('freeze-chips');
  const freezeFormulaEl = document.getElementById('freeze-formula');
  const freezeNoteEl = document.getElementById('freeze-note');
  let lastFreezeKey = '';

  // 8. Full-Width Championship Victory Splash (100vw)
  const winnerBannerEl = document.getElementById('winner-banner');
  const winnerSpriteImg = document.getElementById('winner-sprite-img');
  const winnerSubEl = document.getElementById('winner-sub');
  const winnerTitleEl = document.getElementById('winner-title');
  const winnerDetailEl = document.getElementById('winner-detail');
  let winnerSpriteBound = false;

  // 9. Finisher-Only Vertical Portrait Cut-In & Screen Flash refs
  const screenFlash = document.getElementById('screen-flash');
  const cutinRefs = {
    overlay: document.getElementById('cutin-overlay'),
    stage: document.getElementById('cutin-stage'),
    rays: document.getElementById('cutin-rays'),
    streaksTr: document.getElementById('cutin-streaks-tr'),
    streaksPk: document.getElementById('cutin-streaks-pk'),
    trainerWrap: document.getElementById('cutin-trainer-wrap'),
    trainerImg: document.getElementById('cutin-trainer-img'),
    pokeWrap: document.getElementById('cutin-poke-wrap'),
    auraRing: document.getElementById('cutin-aura-ring'),
    pokeImg: document.getElementById('cutin-poke-img'),
    labelWrap: document.getElementById('cutin-label-wrap'),
    eyebrow: document.getElementById('cutin-eyebrow'),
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

    const glow = active.glow || hexToCssRgba(active.color, 0.94);
    const bg = active.bg || `linear-gradient(180deg,#090d1a,${active.color} 52%,#090d1a)`;
    const trBg = active.trainerBg || `linear-gradient(180deg,#0b1328,${active.color} 55%,#0b1328)`;

    cutinRefs.overlay.style.visibility = 'visible';
    cutinRefs.overlay.style.opacity = String((Math.min(1, iT * 2.4) * (1 - oT)).toFixed(3));
    cutinRefs.overlay.style.setProperty('--cutin-bg', bg);
    cutinRefs.overlay.style.setProperty('--cutin-trainer-bg', trBg);
    cutinRefs.overlay.style.setProperty('--cutin-glow', glow);

    const insetPct = ((1 - slashX) * 50).toFixed(2);
    cutinRefs.stage.className = `cutin-stage side-${active.actor}`;
    cutinRefs.stage.style.transform = 'skewX(-10deg)';
    cutinRefs.stage.style.clipPath = `inset(0 ${insetPct}% 0 ${insetPct}%)`;
    cutinRefs.rays.style.transform = `rotate(${(u * 52).toFixed(1)}deg) scale(${(1.06 + u * 0.24).toFixed(3)})`;
    if (cutinRefs.streaksTr) cutinRefs.streaksTr.style.backgroundPosition = `0px ${Math.round(u * 760)}px`;
    if (cutinRefs.streaksPk) cutinRefs.streaksPk.style.backgroundPosition = `0px ${Math.round(-u * 880)}px`;

    const trId = compiled.sides[active.actor].trainer.id;
    const pkId = compiled.sides[active.actor].pokemon.id;
    if (portraitDataUrls[trId] && cutinRefs.trainerImg.src !== portraitDataUrls[trId]) {
      cutinRefs.trainerImg.src = portraitDataUrls[trId];
    }
    if (portraitDataUrls[pkId] && cutinRefs.pokeImg.src !== portraitDataUrls[pkId]) {
      cutinRefs.pokeImg.src = portraitDataUrls[pkId];
    }

    const trY = lerp(-86, 6, easeOutCubic(iT)) + u * 14;
    const pkY = lerp(96, -14, easeOutCubic(iT)) - u * 16;
    cutinRefs.trainerWrap.style.transform = `skewX(10deg) translateY(${trY.toFixed(1)}px) scale(${(1.04 + u * 0.05).toFixed(3)})`;
    cutinRefs.pokeWrap.style.transform = `skewX(10deg) translateY(${pkY.toFixed(1)}px) scale(${(lerp(1.16, 1.03, easeOutCubic(iT)) + u * 0.06).toFixed(3)})`;
    cutinRefs.auraRing.style.transform = `scale(${(0.86 + Math.sin(u * Math.PI * 6) * 0.14).toFixed(3)})`;

    if (cutinRefs.eyebrow) cutinRefs.eyebrow.textContent = active.eyebrow || 'FINAL BLOW';
    cutinRefs.moveName.textContent = active.moveName;
    cutinRefs.moveSub.textContent = active.sub;
    cutinRefs.labelWrap.style.transform = `translateX(-50%) skewX(-10deg) scale(${lerp(
      0.66,
      1,
      Math.min(1.06, easeOutBack(clamp01((u - 0.05) / 0.18)))
    ).toFixed(4)})`;
  }

  function updateMoveCallout(sec, cutinActive) {
    const mc = getActiveMoveCalloutAt(compiled, sec);
    if (!mc || cutinActive) {
      moveCalloutEl.style.visibility = 'hidden';
      moveCalloutEl.style.opacity = '0';
      return;
    }

    const dur = Math.max(0.25, mc.endSec - mc.startSec);
    const e = sec - mc.startSec;
    const inT = clamp01(e / 0.18);
    const outT = clamp01((e - (dur - 0.2)) / 0.2);
    const alpha = easeOutCubic(inT) * (1 - easeInOutCubic(outT));
    const dir = mc.actor === 'left' ? -1 : 1;
    const xShift = dir * (1 - easeOutCubic(inT)) * 90 - dir * easeInOutCubic(outT) * 70;

    moveCalloutEl.style.setProperty('--mc-color', mc.color);
    moveCalloutEl.style.setProperty('--mc-glow', hexToCssRgba(mc.color, 0.55));
    moveCalloutEl.style.visibility = 'visible';
    moveCalloutEl.style.opacity = String(alpha.toFixed(3));
    moveCalloutEl.style.transform = `translate(calc(-50% + ${xShift.toFixed(1)}px), 0px)`;

    mcTypeEl.textContent = mc.moveType.toUpperCase();
    mcNameEl.textContent = mc.moveName.toUpperCase();
    const hasPower = Boolean(mc.power);
    mcSepEl.style.display = hasPower ? 'inline' : 'none';
    mcPowerEl.style.display = hasPower ? 'inline' : 'none';
    mcPowerEl.textContent = mc.power;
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
    freezeCalloutEl.style.transform = `translate(-50%, ${((1 - Math.min(1, pop)) * 22 + outT * 18).toFixed(1)}px) scale(${lerp(0.95, 1, Math.min(1.02, pop)).toFixed(4)})`;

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

  function updateWinnerBanner(sec, portraitDataUrls) {
    const wb = compiled.winnerBanner;
    if (!winnerBannerEl || !wb || sec < wb.startSec) {
      if (winnerBannerEl) {
        winnerBannerEl.style.visibility = 'hidden';
        winnerBannerEl.style.opacity = '0';
      }
      return;
    }

    if (!winnerSpriteBound && winnerSpriteImg) {
      const sideKey = wb.side || (compiled.faintInfo.left ? 'right' : 'left');
      const winPokeId = compiled.sides[sideKey]?.pokemon?.id;
      if (winPokeId && portraitDataUrls[winPokeId]) {
        winnerSpriteImg.src = portraitDataUrls[winPokeId];
        winnerSpriteBound = true;
      }
    }

    const e = sec - wb.startSec;
    const inT = clamp01(e / 0.45);
    const easeIn = easeOutCubic(inT);
    const accent = wb.accent || '#facc15';

    winnerBannerEl.style.setProperty('--wb-accent', accent);
    winnerBannerEl.style.setProperty('--wb-glow', hexToCssRgba(accent, 0.55));
    winnerBannerEl.style.visibility = 'visible';
    winnerBannerEl.style.opacity = String(easeIn.toFixed(3));
    winnerBannerEl.style.transform = `translateY(${((1 - easeIn) * 26).toFixed(1)}px)`;

    winnerSubEl.textContent = wb.subtitle || 'MATCH COMPLETE';
    winnerTitleEl.textContent = wb.title || '';
    winnerDetailEl.textContent = wb.detail || '';
    winnerDetailEl.style.display = wb.detail ? 'block' : 'none';
  }

  function updateShout(sideKey, sec, portraitDataUrls) {
    const ref = shoutRefs[sideKey];
    if (!ref.bustBound && portraitDataUrls[ref.trainerId]) {
      ref.bustImg.src = portraitDataUrls[ref.trainerId];
      ref.bustBound = true;
    }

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
    const slideX = slideDir * ((1 - easeOutCubic(iR)) * 46 + easeInOutCubic(oR) * 32);

    ref.el.style.visibility = 'visible';
    ref.el.style.opacity = String((Math.min(1, iR * 2.2) * (1 - oR)).toFixed(3));
    ref.el.style.transform = `translateX(${slideX.toFixed(1)}px)`;
  }

  function update(sec, camera, trainersBySide, pokemonBySide, portraitDataUrls) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cutinActive = isCutInActiveAt(compiled, sec);

    // 1. Flush-Top Championship Crest (top: 0)
    if (compiled.roundLabel && !cutinActive) {
      const rIn = clamp01(sec / 0.45);
      roundEl.style.visibility = 'visible';
      roundEl.style.opacity = String(rIn.toFixed(3));
    } else {
      roundEl.style.visibility = 'hidden';
      roundEl.style.opacity = '0';
    }

    // 2. Corner-Docked 440px Metallic HP Plates + Glowing 20x20 Open Pokéball Dock
    const hpG = clamp01((sec - compiled.intro.hpInSec) / 0.52);
    const hpEase = easeOutCubic(hpG);
    const tpG = easeOutCubic(clamp01((sec - compiled.intro.typeInSec) / 0.42));

    // Deterministic open Pokéball glow pulse synced to videoSec
    const openPulse = 0.82 + Math.sin(sec * 7) * 0.18;
    const openScale = 1 + Math.sin(sec * 7) * 0.14;
    const lowHpPulse = 0.55 + Math.sin(sec * 8) * 0.45;

    for (const sideKey of ['left', 'right']) {
      const ref = plateRefs[sideKey];
      const p = ref.cfg;
      const isLeft = sideKey === 'left';

      if (!ref.portraitBound && portraitDataUrls[p.id]) {
        ref.portraitImg.src = portraitDataUrls[p.id];
        ref.portraitBound = true;
      }

      renderPartyStrip(sideKey, evaluatePartyAt(compiled, sideKey, sec));
      ref.partyBarEl.style.setProperty('--ball-pulse', openPulse.toFixed(3));
      ref.partyBarEl.style.setProperty('--ball-halo-scale', openScale.toFixed(3));

      if (cutinActive) {
        ref.dockEl.style.opacity = '0';
        ref.dockEl.style.visibility = 'hidden';
        continue;
      }
      ref.dockEl.style.visibility = 'visible';
      ref.dockEl.style.opacity = '1';

      const plateH = ref.plateEl.offsetHeight || 116;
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
      const plateOpacity = Math.min(1, hpG * 1.9) * lerp(1, 0.56, faintFade);

      ref.plateEl.style.visibility = 'visible';
      ref.plateEl.style.opacity = String(plateOpacity.toFixed(3));
      ref.plateEl.style.transform = `translateX(${(slideInX + hpState.shakeX).toFixed(1)}px)`;
      ref.plateEl.classList.toggle('fainted', faintFade > 0.5);

      const ratio = clamp01(hpState.current / hpState.maxHp);
      const trailRatio = clamp01(hpState.trail / hpState.maxHp);
      const displayPct = hpState.current > 0 ? Math.max(2.0, ratio * 100) : 0;
      const trailPct = hpState.trail > 0 ? Math.max(displayPct, trailRatio * 100) : 0;
      ref.fillEl.style.width = `${displayPct.toFixed(2)}%`;
      ref.trailEl.style.width = `${trailPct.toFixed(2)}%`;
      ref.numsEl.textContent = `${Math.round(hpState.current)} / ${hpState.maxHp}`;
      applyHpColor(ref.fillEl, ratio);

      // Pulsing crimson outer glow on HP bar when HP <= 25% and still standing
      const isLowHp = ratio > 0 && ratio <= 0.25 && faintFade < 0.5;
      ref.trackEl.classList.toggle('low-hp', isLowHp);
      if (isLowHp) {
        ref.trackEl.style.boxShadow = `inset 0 2px 5px rgba(0,0,0,0.85), 0 0 ${(10 + lowHpPulse * 12).toFixed(1)}px rgba(239,68,68,${(0.45 + lowHpPulse * 0.45).toFixed(2)})`;
      } else {
        ref.trackEl.style.boxShadow = 'inset 0 2px 5px rgba(0,0,0,0.85)';
      }

      ref.metaRowEl.style.opacity = String(tpG.toFixed(3));

      // Held Item chip with crisp USED stamp when consumed
      if (ref.itemChipEl) {
        const consumed = isItemConsumedAt(compiled, sideKey, sec);
        ref.itemChipEl.classList.toggle('consumed', consumed);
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

    // 3. Lower-Left & Lower-Right Sculpted Trainer Shout Banners
    updateShout('left', sec, portraitDataUrls);
    updateShout('right', sec, portraitDataUrls);

    // 4. Angled Event Toast (top: 54px, leading icon badge) & Non-Finisher Attack Callout Strip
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
      const iconKind = activeToast.icon || 'berry';
      if (lastToastIcon !== iconKind) {
        lastToastIcon = iconKind;
        toastIconEl.innerHTML = makeToastIconSvg(iconKind);
      }
      toastTextEl.textContent = activeToast.text;
      actionToast.style.setProperty('--toast-color', activeToast.color || '#4ade80');
      actionToast.style.setProperty('--toast-glow', hexToCssRgba(activeToast.color || '#4ade80', 0.48));
      actionToast.style.visibility = 'visible';
      actionToast.style.opacity = String(tA.toFixed(3));
      actionToast.style.transform = `translate(-50%, ${((1 - tA) * -14).toFixed(1)}px)`;
    } else {
      actionToast.style.visibility = 'hidden';
      actionToast.style.opacity = '0';
    }

    updateMoveCallout(sec, cutinActive || Boolean(activeToast));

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

    // 7. Finisher Cut-In, Tactical Breakdown Card, Full-Width Victory Splash, and Screen Flash
    updateCutIn(sec, portraitDataUrls);
    updateFreezeCallout(sec);
    updateWinnerBanner(sec, portraitDataUrls);

    let fo = 0;
    for (const fl of compiled.flashes) {
      if (sec >= fl.startSec && sec < fl.startSec + fl.dur) {
        fo = Math.max(fo, (1 - (sec - fl.startSec) / fl.dur) * fl.peak);
      }
    }
    screenFlash.style.opacity = String(fo);

    // 8. Sculpted Moveset Command Rail (1080px wide, high-contrast lock-on)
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
        let lockElapsed = 0;
        if (sec >= ms.scanStartSec) {
          const ord = [0, 1, 2, 3, ms.highlightIndex ?? 0];
          const si = Math.min(4, Math.floor((sec - ms.scanStartSec) / Math.max(0.05, stepSec)));
          aIdx = ord[si];
          locked = si === 4;
          if (locked) {
            lockElapsed = Math.max(0, sec - (ms.scanStartSec + 4 * stepSec));
          }
        }

        const lockT = locked ? easeOutCubic(clamp01(lockElapsed / 0.22)) : 0;
        const bracketPulse = 0.78 + Math.sin(sec * 10) * 0.22;
        movesetDock.style.setProperty('--bracket-pulse', bracketPulse.toFixed(3));

        movesetStatus.textContent = locked
          ? `LOCKED: ${ms.moves[aIdx].name.toUpperCase()}`
          : aIdx >= 0
            ? 'SCANNING...'
            : ms.subtitle || 'PLATINUM BUILD';
        movesetStatus.classList.toggle('locked', locked);

        moveCardEls.forEach((card, i) => {
          const cr = clamp01((sec - (ms.inSec + 0.08 + i * 0.09)) / 0.24);
          const ce = easeOutBack(cr);
          const act = i === aIdx;
          const isDimmed = locked && !act;

          card.classList.toggle('active', act);
          card.classList.toggle('locked', act && locked);
          card.classList.toggle('dimmed', isDimmed);

          const baseAlpha = Math.min(1, cr * 1.8);
          const finalAlpha = isDimmed ? baseAlpha * lerp(1, 0.45, lockT) : baseAlpha;
          const liftY = act ? (locked ? lerp(-4, -8, lockT) : -4) : 0;
          const cardScale = act
            ? locked
              ? lerp(1.02, 1.05, lockT)
              : 1.02
            : isDimmed
              ? lerp(1, 0.96, lockT)
              : 1;

          card.style.opacity = String(finalAlpha.toFixed(3));
          card.style.transform = `translateY(${((1 - Math.min(1, ce)) * 16 + liftY).toFixed(1)}px) scale(${(
            lerp(0.92, 1, Math.min(1.03, ce)) * cardScale
          ).toFixed(4)})`;
        });
      }
    }
  }

  return { update };
}
