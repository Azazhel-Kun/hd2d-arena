import * as THREE from 'three';
import { clamp01, lerp, easeInOutCubic, easeOutCubic, easeOutBack, hexToCssRgba } from './math.js';
import {
  TYPE_COLORS,
  evaluateHpAt,
  evaluateStatsAt,
  evaluatePartyAt,
  evaluatePartySlotsAt,
  evaluateStatusAt,
  evaluateBagAt,
  getActiveSlotAt,
  getSlotFaintInfo,
  getActiveWeatherAt,
  getTurnAt,
  getActiveCubeActionAt,
  getActiveTurnSideAt,
  isVsIntroActiveAt,
  isCutInActiveAt,
  getActiveFreezeCalloutAt,
  getActiveMoveCalloutAt,
  isItemConsumedAt,
} from './timeline.js';

let ballClipSeq = 0;

function getShortTrainerName(name) {
  return String(name || '')
    .replace(/^champion\s+/i, '')
    .trim()
    .toUpperCase();
}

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
    return `<svg viewBox="0 0 24 24" class="ball-svg-fainted">
      <defs><clipPath id="${cid}"><circle cx="12" cy="12" r="8.2"/></clipPath></defs>
      <g clip-path="url(#${cid})" opacity="0.34">
        <rect x="3" y="3" width="18" height="9" fill="#475569"/>
        <rect x="3" y="12" width="18" height="9" fill="#94a3b8"/>
        <rect x="3" y="10.8" width="18" height="2.4" fill="#0f172a"/>
      </g>
      <circle cx="12" cy="12" r="8.2" fill="none" stroke="#334155" stroke-width="1.6" opacity="0.65"/>
      <circle cx="12" cy="12" r="2.9" fill="#1e293b" opacity="0.72"/>
      <circle cx="12" cy="12" r="1.5" fill="#64748b" opacity="0.65"/>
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

  return `<svg viewBox="0 0 24 24" class="ball-svg-clean">
    <defs><clipPath id="${cid}"><circle cx="12" cy="12" r="9.2"/></clipPath></defs>
    <g clip-path="url(#${cid})">
      <rect x="2" y="2" width="20" height="10" fill="${isMaster ? '#7e22ce' : isUltra ? '#1e293b' : '#ef233c'}"/>
      <rect x="2" y="12" width="20" height="10" fill="#ffffff"/>
      <path d="M2,15.6Q12,19.4 22,15.6V22H2Z" fill="#cbd5e1" opacity="0.65"/>
      <ellipse cx="8.2" cy="6.6" rx="2.7" ry="1.35" transform="rotate(-24 8.2 6.6)" fill="#ffffff" opacity="0.48"/>
      <rect x="2" y="10.4" width="20" height="3.2" fill="#09090b"/>
    </g>
    <circle cx="12" cy="12" r="9.2" fill="none" stroke="#09090b" stroke-width="2.1"/>
    <circle cx="12" cy="12" r="3.6" fill="#09090b"/>
    <circle cx="12" cy="12" r="2.2" fill="#ffffff"/>
    <circle cx="12" cy="12" r="1.0" fill="#cbd5e1"/>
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

function buildItemChipHtml(p) {
  const itemName = p.item || p.role || '';
  if (!itemName) return '';
  return `<span class="item-chip" data-testid="item-${p.id}">
    <span class="item-icon">${makeItemIconSvg(p.itemKind, itemName)}</span>
    <span class="item-label">${itemName.toUpperCase()}</span>
    <span class="item-used-stamp">USED</span>
  </span>`;
}

function buildGenderHtml(gender) {
  if (gender === 'M') return '<span class="gender-m">♂</span>';
  if (gender === 'F') return '<span class="gender-f">♀</span>';
  return '';
}

function buildTypePillsHtml(types) {
  return (types || [])
    .map((tp) => `<span class="type-pill" style="--tp-bg:${TYPE_COLORS[tp] || '#475569'}">${tp}</span>`)
    .join('');
}

function buildCubeQuadrantsHtml(moves) {
  const list = Array.isArray(moves) && moves.length > 0 ? moves.slice(0, 4) : [];
  while (list.length < 4) {
    list.push({ name: '—', type: 'Normal', category: 'Status', power: '' });
  }
  return list
    .map((m, idx) => {
      const col = TYPE_COLORS[m.type] || '#38bdf8';
      const cat = formatCategoryBadge(m.category);
      return `<div class="cube-quad" data-qidx="${idx}" style="--q-color:${col};--q-tint:${hexToCssRgba(col, 0.25)};--q-glow:${hexToCssRgba(col, 0.6)}">
        <div class="cube-quad-inner">
          <div class="cube-quad-top">
            <span class="cube-q-type">${m.type || 'Normal'}</span>
            <span class="cube-q-meta">
              <span class="cat-badge ${cat.cls}">${cat.code}</span>
              <span class="cube-q-power">${m.power || '—'}</span>
            </span>
          </div>
          <div class="cube-q-name">${m.name || '—'}</div>
        </div>
      </div>`;
    })
    .join('');
}

export function createBattleHud(compiled) {
  const hudRoot = document.getElementById('battle-hud');
  hudRoot.innerHTML = '';
  hudRoot.classList.toggle('has-dual-cubes', Boolean(compiled.hasDualCubes));

  const projVec = new THREE.Vector3();
  const leftShortName = getShortTrainerName(compiled.sides.left.trainer.name);
  const rightShortName = getShortTrainerName(compiled.sides.right.trainer.name);

  // 0. Opening Vertical Portrait "VS" Overlay Refs
  const vsRefs = {
    overlay: document.getElementById('vs-overlay'),
    panelL: document.getElementById('vs-panel-left'),
    panelR: document.getElementById('vs-panel-right'),
    paintL: document.getElementById('vs-paint-left'),
    paintR: document.getElementById('vs-paint-right'),
    sheenL: document.getElementById('vs-sheen-left'),
    sheenR: document.getElementById('vs-sheen-right'),
    aceL: document.getElementById('vs-ace-left'),
    aceR: document.getElementById('vs-ace-right'),
    aceBadgeL: document.getElementById('vs-ace-badge-left'),
    aceBadgeR: document.getElementById('vs-ace-badge-right'),
    aceNameL: document.getElementById('vs-ace-name-left'),
    aceNameR: document.getElementById('vs-ace-name-right'),
    imgL: document.getElementById('vs-img-left'),
    imgR: document.getElementById('vs-img-right'),
    nameWrapL: document.getElementById('vs-name-wrap-left'),
    nameWrapR: document.getElementById('vs-name-wrap-right'),
    roleL: document.getElementById('vs-role-left'),
    nameL: document.getElementById('vs-name-left'),
    roleR: document.getElementById('vs-role-right'),
    nameR: document.getElementById('vs-name-right'),
    clashRing: document.getElementById('vs-clash-ring'),
    badge: document.getElementById('vs-badge-wrap'),
    stockBar: document.getElementById('vs-stock-bar'),
    teamL: document.getElementById('vs-team-left'),
    teamR: document.getElementById('vs-team-right'),
    cardsL: [],
    cardsR: [],
    bound: false,
  };

  function bindVsAssets(portraitDataUrls) {
    if (vsRefs.bound || !compiled.vsIntro || !vsRefs.overlay) return;
    vsRefs.bound = true;
    const v = compiled.vsIntro;
    if (vsRefs.roleL) vsRefs.roleL.textContent = v.leftRole;
    if (vsRefs.nameL) vsRefs.nameL.textContent = getShortTrainerName(v.leftName);
    if (vsRefs.roleR) vsRefs.roleR.textContent = v.rightRole;
    if (vsRefs.nameR) vsRefs.nameR.textContent = getShortTrainerName(v.rightName);
    if (vsRefs.aceNameL && v.leftAceName) {
      vsRefs.aceNameL.textContent = String(v.leftAceName).replace(/^\s*ACE\s*[:\-]?\s*/i, '').trim();
    }
    if (vsRefs.aceNameR && v.rightAceName) {
      vsRefs.aceNameR.textContent = String(v.rightAceName).replace(/^\s*ACE\s*[:\-]?\s*/i, '').trim();
    }

    const leftFallback = portraitDataUrls[compiled.sides.left.trainer.id] || '';
    const rightFallback = portraitDataUrls[compiled.sides.right.trainer.id] || '';
    if (vsRefs.imgL) {
      vsRefs.imgL.onerror = () => {
        if (leftFallback && vsRefs.imgL.src !== leftFallback) vsRefs.imgL.src = leftFallback;
      };
      vsRefs.imgL.src = v.leftImage || leftFallback;
    }
    if (vsRefs.imgR) {
      vsRefs.imgR.onerror = () => {
        if (rightFallback && vsRefs.imgR.src !== rightFallback) vsRefs.imgR.src = rightFallback;
      };
      vsRefs.imgR.src = v.rightImage || rightFallback;
    }
    if (vsRefs.aceL) {
      vsRefs.aceL.src = v.leftAceImage || '';
      vsRefs.aceL.style.transform = v.leftAceFlip === false ? 'none' : 'scaleX(-1)';
    }
    if (vsRefs.aceR) {
      vsRefs.aceR.src = v.rightAceImage || '';
      vsRefs.aceR.style.transform = v.rightAceFlip ? 'scaleX(-1)' : 'none';
    }

    if (vsRefs.teamL && Array.isArray(v.leftTeam) && v.leftTeam.length > 0) {
      vsRefs.teamL.innerHTML = v.leftTeam
        .map((m) => `<div class="vs-jcard"><img src="${m.image}" alt="" /><span>${m.name}</span></div>`)
        .join('');
      vsRefs.cardsL = Array.from(vsRefs.teamL.querySelectorAll('.vs-jcard'));
    }
    if (vsRefs.teamR && Array.isArray(v.rightTeam) && v.rightTeam.length > 0) {
      vsRefs.teamR.innerHTML = v.rightTeam
        .map((m) => `<div class="vs-jcard"><img src="${m.image}" alt="" /><span>${m.name}</span></div>`)
        .join('');
      vsRefs.cardsR = Array.from(vsRefs.teamR.querySelectorAll('.vs-jcard'));
    }
  }

  function updateVsIntro(sec, portraitDataUrls) {
    if (!vsRefs.overlay || !compiled.vsIntro || !isVsIntroActiveAt(compiled, sec)) {
      if (vsRefs.overlay) {
        vsRefs.overlay.style.visibility = 'hidden';
        vsRefs.overlay.style.opacity = '0';
      }
      return false;
    }

    bindVsAssets(portraitDataUrls);
    const v = compiled.vsIntro;
    const dur = Math.max(0.4, v.endSec - v.startSec);
    const e = sec - v.startSec;

    // Exit curtain window (final 0.56s)
    const exitDur = Math.min(0.56, dur * 0.16);
    const outT = clamp01((e - (dur - exitDur)) / Math.max(0.1, exitDur));
    const exitEase = easeInOutCubic(outT);
    const bgAlpha = clamp01(e / 0.24) * (1 - exitEase);

    // Subtle micro-shake when center VS slams in at e = 1.22s
    const clashDt = e - 1.22;
    const shakeAmp = clashDt >= 0 && clashDt < 0.26 ? (1 - clashDt / 0.26) * 7.5 : 0;
    const shX = shakeAmp > 0 ? Math.sin(clashDt * 125) * shakeAmp : 0;
    const shY = shakeAmp > 0 ? Math.cos(clashDt * 142) * shakeAmp * 0.65 : 0;

    vsRefs.overlay.style.visibility = 'visible';
    vsRefs.overlay.style.opacity = String(bgAlpha.toFixed(3));

    // Whole-side split-shutter exit (zero entry offset — individual elements animate per beat!)
    const exitSlideL = -exitEase * 108;
    const exitSlideR = exitEase * 108;
    if (vsRefs.panelL) {
      vsRefs.panelL.style.transform = `translate3d(calc(${exitSlideL.toFixed(2)}% + ${shX.toFixed(1)}px), ${shY.toFixed(1)}px, 0)`;
    }
    if (vsRefs.panelR) {
      vsRefs.panelR.style.transform = `translate3d(calc(${exitSlideR.toFixed(2)}% + ${shX.toFixed(1)}px), ${shY.toFixed(1)}px, 0)`;
    }

    // BEAT 1 (0.08s -> 0.72s): LANCE ENTERS FIRST!
    const ribLIn = easeOutCubic(clamp01((e - 0.06) / 0.36));
    if (vsRefs.paintL) {
      vsRefs.paintL.style.transform = `translateX(${lerp(-108, 0, ribLIn).toFixed(2)}%)`;
      vsRefs.paintL.style.opacity = String(clamp01((e - 0.04) / 0.14).toFixed(3));
    }
    const trLIn = easeOutBack(clamp01((e - 0.14) / 0.38));
    const trLFlip = v.leftFlip ? -1 : 1;
    if (vsRefs.imgL) {
      const lx = lerp(-340, 0, Math.min(1.06, trLIn));
      const ls = lerp(1.08, 1.0, clamp01((e - 0.14) / 0.34));
      vsRefs.imgL.style.transform = `translateX(${lx.toFixed(1)}px) scaleX(${trLFlip}) scale(${ls.toFixed(3)})`;
      vsRefs.imgL.style.opacity = String(clamp01((e - 0.12) / 0.16).toFixed(3));
    }
    const nmLIn = easeOutCubic(clamp01((e - 0.22) / 0.32));
    if (vsRefs.nameWrapL) {
      vsRefs.nameWrapL.style.transform = `translate(${lerp(-140, 0, nmLIn).toFixed(1)}px, ${lerp(-36, 0, nmLIn).toFixed(1)}px)`;
      vsRefs.nameWrapL.style.opacity = String(clamp01((e - 0.20) / 0.16).toFixed(3));
    }

    // BEAT 2 (0.82s -> 1.56s): WALLACE ENTERS SECOND + CENTER VS CLASH!
    const ribRIn = easeOutCubic(clamp01((e - 0.80) / 0.36));
    if (vsRefs.paintR) {
      vsRefs.paintR.style.transform = `translateX(${lerp(108, 0, ribRIn).toFixed(2)}%)`;
      vsRefs.paintR.style.opacity = String(clamp01((e - 0.78) / 0.14).toFixed(3));
    }
    const trRIn = easeOutBack(clamp01((e - 0.88) / 0.38));
    const trRFlip = v.rightFlip ? -1 : 1;
    if (vsRefs.imgR) {
      const rx = lerp(340, 0, Math.min(1.06, trRIn));
      const rs = lerp(1.08, 1.0, clamp01((e - 0.88) / 0.34));
      vsRefs.imgR.style.transform = `translateX(${rx.toFixed(1)}px) scaleX(${trRFlip}) scale(${rs.toFixed(3)})`;
      vsRefs.imgR.style.opacity = String(clamp01((e - 0.86) / 0.16).toFixed(3));
    }
    const nmRIn = easeOutCubic(clamp01((e - 0.96) / 0.32));
    if (vsRefs.nameWrapR) {
      vsRefs.nameWrapR.style.transform = `translate(${lerp(140, 0, nmRIn).toFixed(1)}px, ${lerp(-36, 0, nmRIn).toFixed(1)}px)`;
      vsRefs.nameWrapR.style.opacity = String(clamp01((e - 0.94) / 0.16).toFixed(3));
    }

    // Center VS Emblem slams in from 2.7x -> 1.0x at e = 1.22s + living heartbeat pulse
    const vsIn = clamp01((e - 1.18) / 0.28);
    const vsPop = easeOutBack(vsIn);
    const vsPulse = e > 1.52 ? 1 + Math.sin((e - 1.52) * 5.2) * 0.038 : 1;
    const vsScale = (vsIn < 1 ? lerp(2.65, 1.0, Math.min(1.08, vsPop)) : vsPulse) * (1 + exitEase * 1.25);
    if (vsRefs.badge) {
      vsRefs.badge.style.transform = `translate(calc(-50% + ${shX.toFixed(1)}px), calc(-50% + ${shY.toFixed(1)}px)) scale(${vsScale.toFixed(3)})`;
      vsRefs.badge.style.opacity = String((clamp01((e - 1.16) / 0.12) * (1 - exitEase)).toFixed(3));
    }
    if (vsRefs.clashRing) {
      const crT = clamp01((e - 1.22) / 0.42);
      const crActive = e >= 1.22 && crT < 1;
      vsRefs.clashRing.style.opacity = crActive ? String((Math.pow(1 - crT, 1.5) * 0.92).toFixed(3)) : '0';
      vsRefs.clashRing.style.transform = `translate(-50%, -50%) scale(${lerp(0.35, 3.6, easeOutCubic(crT)).toFixed(3)})`;
    }

    // BEAT 3 (1.66s -> 2.60s): THEIR ACES BURST IN (DRAGONITE THEN MILOTIC)!
    const aceLFlip = v.leftAceFlip === false ? 1 : -1;
    const aceLT = clamp01((e - 1.66) / 0.42);
    const aceLPop = easeOutBack(aceLT);
    const floatL = e > 2.12 ? Math.sin((e - 2.12) * 3.4) * 4.5 : 0;
    if (vsRefs.aceL) {
      const ax = lerp(-280, 0, Math.min(1.05, aceLPop));
      const as = lerp(0.66, 1.0, easeOutCubic(aceLT));
      vsRefs.aceL.style.transform = `translate(${ax.toFixed(1)}px, ${floatL.toFixed(1)}px) scaleX(${aceLFlip}) scale(${as.toFixed(3)})`;
      vsRefs.aceL.style.opacity = String(clamp01((e - 1.64) / 0.16).toFixed(3));
    }
    const abLT = easeOutBack(clamp01((e - 1.86) / 0.30));
    if (vsRefs.aceBadgeL) {
      vsRefs.aceBadgeL.style.transform = `translateX(${lerp(-220, 0, Math.min(1.06, abLT)).toFixed(1)}px) skewX(-12deg)`;
      vsRefs.aceBadgeL.style.opacity = String(clamp01((e - 1.84) / 0.14).toFixed(3));
    }

    const aceRFlip = v.rightAceFlip ? -1 : 1;
    const aceRT = clamp01((e - 2.06) / 0.42);
    const aceRPop = easeOutBack(aceRT);
    const floatR = e > 2.52 ? Math.sin((e - 2.52) * 3.4 + 1.2) * 4.5 : 0;
    if (vsRefs.aceR) {
      const rx = lerp(280, 0, Math.min(1.05, aceRPop));
      const rs = lerp(0.66, 1.0, easeOutCubic(aceRT));
      vsRefs.aceR.style.transform = `translate(${rx.toFixed(1)}px, ${floatR.toFixed(1)}px) scaleX(${aceRFlip}) scale(${rs.toFixed(3)})`;
      vsRefs.aceR.style.opacity = String(clamp01((e - 2.04) / 0.16).toFixed(3));
    }
    const abRT = easeOutBack(clamp01((e - 2.26) / 0.30));
    if (vsRefs.aceBadgeR) {
      vsRefs.aceBadgeR.style.transform = `translateX(${lerp(220, 0, Math.min(1.06, abRT)).toFixed(1)}px) skewX(12deg)`;
      vsRefs.aceBadgeR.style.opacity = String(clamp01((e - 2.24) / 0.14).toFixed(3));
    }

    // Metallic diagonal sheen sweep across both ribbons during heroic hold (3.70s -> 4.65s)
    const sheenT = clamp01((e - 3.68) / 0.85);
    const sheenOp = sheenT > 0 && sheenT < 1 ? Math.sin(sheenT * Math.PI) * 0.72 : 0;
    if (vsRefs.sheenL) {
      vsRefs.sheenL.style.left = `${lerp(-35, 125, easeInOutCubic(sheenT)).toFixed(1)}%`;
      vsRefs.sheenL.style.opacity = sheenOp.toFixed(3);
    }
    if (vsRefs.sheenR) {
      vsRefs.sheenR.style.left = `${lerp(125, -35, easeInOutCubic(sheenT)).toFixed(1)}%`;
      vsRefs.sheenR.style.opacity = sheenOp.toFixed(3);
    }

    // BEAT 4 (2.68s -> 3.88s): STAGGERED 5v5 POKÉMON ROSTER CARD DEAL (Lance L->R, Wallace R->L)
    if (vsRefs.stockBar) {
      vsRefs.stockBar.style.opacity = '1';
      vsRefs.stockBar.style.transform = 'none';
    }
    vsRefs.cardsL.forEach((card, i) => {
      const cInT = clamp01((e - (2.68 + i * 0.095)) / 0.28);
      const cOutT = clamp01((e - (dur - exitDur - 0.06 + i * 0.04)) / 0.30);
      const cPop = easeOutBack(cInT);
      const cDrop = easeInOutCubic(cOutT);
      const cy = lerp(145, 0, Math.min(1.06, cPop)) + cDrop * 185;
      const cs = lerp(0.76, 1.0, easeOutCubic(cInT)) * (1 - cDrop * 0.14);
      card.style.transform = `translateY(${cy.toFixed(1)}px) skewX(-12deg) scale(${cs.toFixed(3)})`;
      card.style.opacity = String((clamp01(cInT * 2.4) * (1 - cDrop)).toFixed(3));
    });
    const rLen = vsRefs.cardsR.length;
    vsRefs.cardsR.forEach((card, i) => {
      const revIdx = Math.max(0, rLen - 1 - i); // Right-to-left deal mirroring Lance!
      const cInT = clamp01((e - (3.22 + revIdx * 0.095)) / 0.28);
      const cOutT = clamp01((e - (dur - exitDur - 0.06 + revIdx * 0.04)) / 0.30);
      const cPop = easeOutBack(cInT);
      const cDrop = easeInOutCubic(cOutT);
      const cy = lerp(145, 0, Math.min(1.06, cPop)) + cDrop * 185;
      const cs = lerp(0.76, 1.0, easeOutCubic(cInT)) * (1 - cDrop * 0.14);
      card.style.transform = `translateY(${cy.toFixed(1)}px) skewX(12deg) scale(${cs.toFixed(3)})`;
      card.style.opacity = String((clamp01(cInT * 2.4) * (1 - cDrop)).toFixed(3));
    });
    return true;
  }

  // 1. Concept D — Kinetic Chevron Scorebug (LANCE [5] | TURN X | [4] WALLACE)
  const leftPartyInit = compiled.sides.left.trainer.partyCount || compiled.sides.left.team.length || 6;
  const rightPartyInit = compiled.sides.right.trainer.partyCount || compiled.sides.right.team.length || 6;
  const fallbackTurnLabel = compiled.hasDualCubes ? '6V6' : 'BATTLE';
  const conciseRoundLabel = String(compiled.roundLabel || compiled.title || '')
    .replace(/\s*[•·]\s*FULL\s+6V6/i, '')
    .trim();
  const roundEl = document.createElement('div');
  roundEl.id = 'round-banner';
  roundEl.dataset.testid = 'round-banner';
  roundEl.innerHTML = `
    <div class="sb-side sb-left" id="sb-side-left">
      <span class="sb-wing-in">
        <span class="sb-trainer">${leftShortName}</span>
        <span class="sb-score" id="sb-score-left">${leftPartyInit}</span>
      </span>
    </div>
    <div class="sb-center">
      <div class="sb-center-in">
        <span class="sb-round">${conciseRoundLabel}</span>
        <span class="turn-chip" id="turn-chip">${fallbackTurnLabel}</span>
      </div>
    </div>
    <div class="sb-side sb-right" id="sb-side-right">
      <span class="sb-wing-in">
        <span class="sb-score" id="sb-score-right">${rightPartyInit}</span>
        <span class="sb-trainer">${rightShortName}</span>
      </span>
    </div>`;
  hudRoot.appendChild(roundEl);
  const turnChipEl = roundEl.querySelector('#turn-chip');
  const sbSideLeftEl = roundEl.querySelector('#sb-side-left');
  const sbSideRightEl = roundEl.querySelector('#sb-side-right');
  const sbScoreEls = {
    left: roundEl.querySelector('#sb-score-left'),
    right: roundEl.querySelector('#sb-score-right'),
  };
  let lastTurnVal = undefined;

  const topStatusStack = document.createElement('div');
  topStatusStack.id = 'top-status-stack';
  topStatusStack.innerHTML = `
    <div id="turn-owner-pill" data-testid="turn-owner-pill"></div>
    <div id="weather-pill"><span class="weather-dot"></span><span id="weather-pill-text">RAIN</span></div>`;
  hudRoot.appendChild(topStatusStack);
  const turnOwnerPill = topStatusStack.querySelector('#turn-owner-pill');
  const weatherPill = topStatusStack.querySelector('#weather-pill');
  const weatherPillText = topStatusStack.querySelector('#weather-pill-text');
  let lastTurnOwnerSide = null;

  // 2. Upscaled 520px Corner-Docked Metallic HP Plates
  const plateRefs = {};
  for (const sideKey of ['left', 'right']) {
    const p = compiled.sides[sideKey].team[0];
    const tr = compiled.sides[sideKey].trainer;
    const isLeft = sideKey === 'left';
    const sideClass = isLeft ? 'ally' : 'enemy';
    const primaryTypeColor = TYPE_COLORS[p.types?.[0]] || (isLeft ? '#38bdf8' : '#f59e0b');
    const bagTotal = compiled.sides[sideKey].bagItems || 0;

    const dockEl = document.createElement('div');
    dockEl.id = `corner-dock-${sideKey}`;
    dockEl.className = `corner-dock ${sideClass}`;

    const bagHtml =
      bagTotal > 0
        ? `<span class="bag-pill" data-testid="bag-${sideKey}"><span class="bag-icon">✚</span><span class="bag-count">FULL RESTORE ×${bagTotal}</span></span>`
        : '';

    dockEl.innerHTML = `
      <div class="poke-plate ${sideClass}" id="plate-${sideKey}" data-testid="plate-${p.id}">
        <div class="hp-plate-shell ${sideClass}" style="--poke-glow:${hexToCssRgba(primaryTypeColor, 0.44)};--poke-accent:${primaryTypeColor}">
          <div class="hp-card ${sideClass}">
            <div class="hp-specular-top"></div>
            <div class="hp-medallion ${sideClass}">
              <div class="hp-medallion-bg"></div>
              <img class="hp-portrait-img" alt="${p.name}" />
            </div>
            <div class="hp-main-col ${sideClass}">
              <div class="hp-header-row">
                <div class="hp-identity">
                  <div class="hp-name">${p.name} ${buildGenderHtml(p.gender)}</div>
                  <span class="poke-tag"></span>
                  <div class="hp-lv">Lv.${p.level}</div>
                  <span class="status-pill" data-testid="status-${sideKey}"></span>
                </div>
                <div class="hp-nums">0<span class="hp-nums-max"> / ${p.maxHp}</span></div>
              </div>
              <div class="hp-lower-body">
                <div class="hp-bar-row">
                  <span class="hp-tag">HP</span>
                  <div class="hp-track">
                    <div class="hp-trail"></div>
                    <div class="hp-fill"></div>
                  </div>
                </div>
                <div class="hp-meta-row">
                  <div class="type-pills-group">${buildTypePillsHtml(p.types)}</div>
                  <div class="item-slot-wrap">${buildItemChipHtml(p)}</div>
                  <div class="stat-badges-group" data-testid="stats-${sideKey}"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="party-bar ${sideClass}" id="party-${sideKey}" data-testid="party-${sideKey}">
        <div class="party-bar-inner">
          <span class="party-trainer-tag">${getShortTrainerName(tr.name)}</span>
          <div class="party-balls"></div>
          <span class="party-count">${tr.partyCount || 6}/${tr.partyCount || 6}</span>
          ${bagHtml}
        </div>
      </div>`;

    hudRoot.appendChild(dockEl);

    plateRefs[sideKey] = {
      dockEl,
      plateEl: dockEl.querySelector('.poke-plate'),
      shellEl: dockEl.querySelector('.hp-plate-shell'),
      portraitImg: dockEl.querySelector('.hp-portrait-img'),
      nameEl: dockEl.querySelector('.hp-name'),
      tagEl: dockEl.querySelector('.poke-tag'),
      lvEl: dockEl.querySelector('.hp-lv'),
      statusEl: dockEl.querySelector('.status-pill'),
      trackEl: dockEl.querySelector('.hp-track'),
      trailEl: dockEl.querySelector('.hp-trail'),
      fillEl: dockEl.querySelector('.hp-fill'),
      numsEl: dockEl.querySelector('.hp-nums'),
      metaRowEl: dockEl.querySelector('.hp-meta-row'),
      typeGroupEl: dockEl.querySelector('.type-pills-group'),
      itemSlotEl: dockEl.querySelector('.item-slot-wrap'),
      itemChipEl: dockEl.querySelector('.item-chip'),
      statsGroupEl: dockEl.querySelector('.stat-badges-group'),
      partyBarEl: dockEl.querySelector('.party-bar'),
      partyBallsEl: dockEl.querySelector('.party-balls'),
      partyCountEl: dockEl.querySelector('.party-count'),
      bagPillEl: dockEl.querySelector('.bag-pill'),
      bagCountEl: dockEl.querySelector('.bag-count'),
      ballStyle: tr.ballType || 'pokeball',
      partyTotal: tr.partyCount || 6,
      lastSlotIdx: -1,
      lastPortraitId: '',
      lastPartyKey: '',
      lastStatKey: '',
      lastStatusKey: '',
      lastBagKey: '',
    };
  }

  function syncActivePokemonPlate(sideKey, activePoke, portraitDataUrls) {
    const ref = plateRefs[sideKey];
    const isLeft = sideKey === 'left';
    const primaryTypeColor = TYPE_COLORS[activePoke.types?.[0]] || (isLeft ? '#38bdf8' : '#f59e0b');

    const slotKey = `${activePoke.slotIdx}:${activePoke.isMega ? 'mega' : 'base'}`;
    if (ref.lastSlotIdx !== slotKey) {
      ref.lastSlotIdx = slotKey;
      ref.plateEl.dataset.testid = `plate-${activePoke.id}`;
      ref.shellEl.style.setProperty('--poke-glow', hexToCssRgba(primaryTypeColor, 0.44));
      ref.shellEl.style.setProperty('--poke-accent', primaryTypeColor);
      ref.nameEl.innerHTML = `${activePoke.name} ${buildGenderHtml(activePoke.gender)}`;
      ref.lvEl.textContent = `Lv.${activePoke.level}`;
      if (activePoke.tag) {
        ref.tagEl.textContent = activePoke.tag;
        ref.tagEl.classList.add('active');
      } else {
        ref.tagEl.textContent = '';
        ref.tagEl.classList.remove('active');
      }
      ref.typeGroupEl.innerHTML = buildTypePillsHtml(activePoke.types);
      ref.itemSlotEl.innerHTML = buildItemChipHtml(activePoke);
      ref.itemChipEl = ref.itemSlotEl.querySelector('.item-chip');
      ref.portraitImg.alt = activePoke.name;
    }

    const wantPortraitKey = activePoke.isMega && portraitDataUrls[`${activePoke.id}_mega`] ? `${activePoke.id}_mega` : activePoke.id;
    if (ref.lastPortraitId !== wantPortraitKey && portraitDataUrls[wantPortraitKey]) {
      ref.portraitImg.src = portraitDataUrls[wantPortraitKey];
      ref.lastPortraitId = wantPortraitKey;
    }
  }

  function renderPartyStrip(sideKey, slotStates, portraitDataUrls) {
    const ref = plateRefs[sideKey];
    const key = slotStates
      .map((s) => `${s.state}:${s.pokemonId}:${portraitDataUrls?.[s.pokemonId] ? 1 : 0}`)
      .join('|');
    if (ref.lastPartyKey === key) return;
    ref.lastPartyKey = key;
    const aliveCount = slotStates.filter((s) => s.state !== 'fainted').length;
    ref.partyBallsEl.innerHTML = slotStates
      .map((slot) => {
        const portrait = slot.pokemonId ? portraitDataUrls?.[slot.pokemonId] : '';
        if (slot.state === 'open' && portrait) {
          return `<div class="ball-slot is-open is-profile" title="${slot.name} (On Field)">
            <span class="live-indicator"></span>
            <span class="party-poke-ring"><img class="party-poke-img" src="${portrait}" alt="${slot.name}" /></span>
          </div>`;
        }
        if (slot.state === 'fainted' && portrait) {
          return `<div class="ball-slot is-fainted is-profile" title="${slot.name} (Fainted)">
            <span class="party-poke-ring"><img class="party-poke-img" src="${portrait}" alt="${slot.name}" /></span>
            <span class="ko-x-mark">✕</span>
          </div>`;
        }
        if (slot.state === 'revealed' && portrait) {
          return `<div class="ball-slot is-revealed is-profile" title="${slot.name} (Bench)">
            <span class="party-poke-ring"><img class="party-poke-img" src="${portrait}" alt="${slot.name}" /></span>
          </div>`;
        }
        return `<div class="ball-slot ${slot.state === 'open' ? 'is-open' : slot.state === 'fainted' ? 'is-fainted' : ''}">${makeBallSvg(ref.ballStyle, slot.state)}</div>`;
      })
      .join('');
    ref.partyCountEl.textContent = `${aliveCount}/${ref.partyTotal}`;
    if (sbScoreEls[sideKey]) {
      sbScoreEls[sideKey].textContent = String(aliveCount);
    }
  }

  // 3. Dual Left & Right 1-Column Vertical Moveset Rails (V7)
  const cubeRefs = {};
  if (compiled.hasDualCubes) {
    for (const sideKey of ['left', 'right']) {
      const sideClass = sideKey === 'left' ? 'ally' : 'enemy';
      const leadPoke = compiled.sides[sideKey].team[0];
      const dock = document.createElement('div');
      dock.id = `move-cube-${sideKey}`;
      dock.className = `move-cube-dock ${sideClass} is-idle`;
      dock.innerHTML = `
        <div class="move-cube-shell">
          <div class="cube-header">
            <div class="cube-owner"><span class="cube-owner-dot"></span><span class="cube-owner-name">${leadPoke.name.toUpperCase()}</span></div>
            <div class="cube-status">STANDBY</div>
          </div>
          <div class="cube-grid-wrap">
            <div class="cube-grid">${buildCubeQuadrantsHtml(leadPoke.moves)}</div>
            <div class="cube-center-diamond"></div>
            <div class="cube-action-overlay"></div>
          </div>
        </div>`;
      hudRoot.appendChild(dock);
      cubeRefs[sideKey] = {
        dock,
        ownerNameEl: dock.querySelector('.cube-owner-name'),
        statusEl: dock.querySelector('.cube-status'),
        gridEl: dock.querySelector('.cube-grid'),
        overlayEl: dock.querySelector('.cube-action-overlay'),
        quadEls: Array.from(dock.querySelectorAll('.cube-quad')),
        lastSlotIdx: 0,
      };
    }
  }

  // 2C. Bottom-Center Live Pokémon Speed Meter (SS3)
  let speedRefs = null;
  if (compiled.hasDualCubes) {
    const smEl = document.createElement('div');
    smEl.id = 'speed-meter';
    smEl.dataset.testid = 'speed-meter';
    smEl.innerHTML = `
      <div class="sm-header">
        <span class="sm-title">⚡ SPEED METER</span>
        <span class="sm-edge-badge" id="sm-edge-badge">SPEED TIE</span>
      </div>
      <div class="sm-row">
        <div class="sm-side left" id="sm-side-left">
          <div class="sm-meta">
            <span class="sm-poke" id="sm-poke-left">GYARADOS</span>
            <span class="sm-val-wrap"><span class="sm-mod" id="sm-mod-left"></span><span class="sm-val" id="sm-val-left">198</span><span class="sm-unit">SPE</span></span>
          </div>
          <div class="sm-track"><div class="sm-fill" id="sm-fill-left"></div></div>
        </div>
        <div class="sm-vs-bolt">⚡</div>
        <div class="sm-side right" id="sm-side-right">
          <div class="sm-meta">
            <span class="sm-poke" id="sm-poke-right">WAILORD</span>
            <span class="sm-val-wrap"><span class="sm-mod" id="sm-mod-right"></span><span class="sm-val" id="sm-val-right">156</span><span class="sm-unit">SPE</span></span>
          </div>
          <div class="sm-track"><div class="sm-fill" id="sm-fill-right"></div></div>
        </div>
      </div>`;
    hudRoot.appendChild(smEl);
    speedRefs = {
      root: smEl,
      edgeBadge: smEl.querySelector('#sm-edge-badge'),
      sides: {
        left: {
          wrap: smEl.querySelector('#sm-side-left'),
          poke: smEl.querySelector('#sm-poke-left'),
          mod: smEl.querySelector('#sm-mod-left'),
          val: smEl.querySelector('#sm-val-left'),
          fill: smEl.querySelector('#sm-fill-left'),
        },
        right: {
          wrap: smEl.querySelector('#sm-side-right'),
          poke: smEl.querySelector('#sm-poke-right'),
          mod: smEl.querySelector('#sm-mod-right'),
          val: smEl.querySelector('#sm-val-right'),
          fill: smEl.querySelector('#sm-fill-right'),
        },
      },
    };
  }

  function computeLiveSpeed(sideKey, sec, activeWeather) {
    const slot = getActiveSlotAt(compiled, sideKey, sec);
    const p = slot.pokemon;
    const base = Number(p.speed || 180);
    const stats = evaluateStatsAt(compiled, sideKey, sec);
    const speStat = stats.find((s) => String(s.stat).toUpperCase() === 'SPE');
    const stage = speStat ? speStat.stage : 0;
    const stageMult = stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);
    const isSwiftSwim = String(p.ability || '').toLowerCase() === 'swift swim' && activeWeather?.type === 'rain';
    const status = evaluateStatusAt(compiled, sideKey, slot.slotIdx, sec);
    const isPar = status === 'PAR';
    let eff = Math.floor(base * stageMult);
    if (isSwiftSwim) eff = Math.floor(eff * 2);
    if (isPar) eff = Math.floor(eff * 0.5);

    let modText = '';
    let modKind = '';
    if (isSwiftSwim && isPar) {
      modText = '2× RAIN • PAR ½×';
      modKind = 'slow';
    } else if (isSwiftSwim) {
      modText = '☔ 2× SWIFT SWIM';
      modKind = 'boost';
    } else if (isPar) {
      modText = 'PAR ½×';
      modKind = 'slow';
    } else if (stage > 0) {
      modText = `+${stage} SPE`;
      modKind = 'boost';
    } else if (stage < 0) {
      modText = `${stage} SPE`;
      modKind = 'slow';
    }
    const label = p.tag && !p.isMega ? `${p.name} ${p.tag}` : p.name;
    return { label, speed: eff, modText, modKind };
  }

  function updateSpeedMeter(sec, hiddenByOverlay, activeWeather) {
    if (!speedRefs) return;
    const introT = clamp01((sec - (compiled.intro.hpInSec + 0.25)) / 0.45);
    if (introT <= 0.001 || hiddenByOverlay) {
      speedRefs.root.style.visibility = 'hidden';
      speedRefs.root.style.opacity = '0';
      return;
    }
    const ease = easeOutCubic(introT);
    const L = computeLiveSpeed('left', sec, activeWeather);
    const R = computeLiveSpeed('right', sec, activeWeather);
    const maxScale = Math.max(360, L.speed, R.speed);

    speedRefs.root.style.visibility = 'visible';
    speedRefs.root.style.opacity = String(ease.toFixed(3));
    speedRefs.root.style.transform = `translate(-50%, ${((1 - ease) * 32).toFixed(1)}px) skewX(-10deg)`;

    const leftFaster = L.speed > R.speed;
    const rightFaster = R.speed > L.speed;

    for (const [k, data, isFast] of [
      ['left', L, leftFaster],
      ['right', R, rightFaster],
    ]) {
      const s = speedRefs.sides[k];
      s.poke.textContent = data.label.toUpperCase();
      s.val.textContent = String(data.speed);
      s.mod.textContent = data.modText;
      s.mod.className = data.modKind ? `sm-mod ${data.modKind}` : 'sm-mod';
      s.fill.style.width = `${Math.max(12, Math.min(100, (data.speed / maxScale) * 100)).toFixed(1)}%`;
      s.wrap.classList.toggle('is-faster', isFast);
    }

    if (leftFaster) {
      speedRefs.edgeBadge.textContent = `◀ ${L.label.toUpperCase()} FASTER (+${L.speed - R.speed})`;
      speedRefs.edgeBadge.className = 'sm-edge-badge left';
    } else if (rightFaster) {
      speedRefs.edgeBadge.textContent = `${R.label.toUpperCase()} FASTER (+${R.speed - L.speed}) ▶`;
      speedRefs.edgeBadge.className = 'sm-edge-badge right';
    } else {
      speedRefs.edgeBadge.textContent = `SPEED TIE (${L.speed})`;
      speedRefs.edgeBadge.className = 'sm-edge-badge tie';
    }
  }

  function updateDualCubes(sec, hiddenByOverlay) {
    if (!compiled.hasDualCubes) return;
    const cubeIntro = clamp01((sec - (compiled.intro.hpInSec + 0.25)) / 0.45);

    for (const sideKey of ['left', 'right']) {
      const ref = cubeRefs[sideKey];
      if (!ref) continue;
      if (cubeIntro <= 0.001 || hiddenByOverlay) {
        ref.dock.style.visibility = 'hidden';
        ref.dock.style.opacity = '0';
        continue;
      }

      const activeSlot = getActiveSlotAt(compiled, sideKey, sec);
      const p = activeSlot.pokemon;

      if (ref.lastSlotIdx !== activeSlot.slotIdx) {
        ref.lastSlotIdx = activeSlot.slotIdx;
        const tagSuffix = p.tag && !p.isMega ? ` ${p.tag}` : '';
        ref.ownerNameEl.textContent = `${p.name.toUpperCase()}${tagSuffix}`;
        ref.gridEl.innerHTML = buildCubeQuadrantsHtml(p.moves);
        ref.quadEls = Array.from(ref.gridEl.querySelectorAll('.cube-quad'));
      }

      const isLeft = sideKey === 'left';
      const swEase =
        activeSlot.fromSlotIdx >= 0
          ? easeOutCubic(clamp01((sec - activeSlot.spawnSec) / 0.38))
          : easeOutCubic(cubeIntro);
      const act = getActiveCubeActionAt(compiled, sideKey, sec);
      const isActive = Boolean(act);

      const idleTuck = isActive ? 0 : (isLeft ? -4 : 4);
      const slideX = (isLeft ? -1 : 1) * (1 - swEase) * 86 + idleTuck;

      ref.dock.classList.toggle('is-active', isActive);
      ref.dock.classList.toggle('is-idle', !isActive);

      const baseAlpha = isActive ? 1.0 : 0.74;
      ref.dock.style.visibility = 'visible';
      ref.dock.style.opacity = String((swEase * baseAlpha).toFixed(3));
      ref.dock.style.transform = `translateX(${slideX.toFixed(1)}px) scale(${isActive ? 1.01 : 0.99})`;

      ref.overlayEl.style.visibility = 'hidden';
      ref.overlayEl.style.opacity = '0';
      ref.quadEls.forEach((q) => {
        q.classList.remove('scanning', 'locked', 'dimmed');
      });

      if (!act) {
        ref.statusEl.textContent = 'STANDBY';
      } else if (act.kind === 'switch' || act.kind === 'item') {
        ref.statusEl.textContent = act.kind === 'switch' ? 'PIVOTING' : 'BAG ITEM';
        ref.overlayEl.textContent = act.label;
        ref.overlayEl.style.setProperty('--act-color', act.color || '#38bdf8');
        ref.overlayEl.style.setProperty('--act-glow', hexToCssRgba(act.color || '#38bdf8', 0.45));
        ref.overlayEl.style.visibility = 'visible';
        ref.overlayEl.style.opacity = '1';
      } else if (act.kind === 'move') {
        const locked = sec >= act.lockSec;
        if (locked) {
          ref.statusEl.textContent = 'LOCKED';
          ref.quadEls.forEach((q, idx) => {
            if (idx === act.moveIndex) q.classList.add('locked');
            else q.classList.add('dimmed');
          });
        } else {
          ref.statusEl.textContent = 'SELECTING';
          const scanU = clamp01((sec - act.startSec) / Math.max(0.05, act.lockSec - act.startSec));
          const stepIdx = Math.min(3, Math.floor(scanU * 4));
          ref.quadEls.forEach((q, idx) => {
            if (idx === stepIdx) q.classList.add('scanning');
          });
        }
      }
    }
  }

  // 4. Sculpted Slanted Trainer Shout Banners (Top-Docked directly under HP Plates in 6v6)
  const shoutRefs = {};
  for (const sideKey of ['left', 'right']) {
    const tr = compiled.sides[sideKey].trainer;
    const el = document.createElement('div');
    el.id = `shout-${sideKey}`;
    el.dataset.testid = `shout-${sideKey}`;
    el.className = `shout-banner ${sideKey === 'right' ? 'enemy' : 'ally'}`;
    el.innerHTML = `
      <div class="shout-body-plate">
        <div class="shout-leading-edge"></div>
        <div class="shout-bust-frame">
          <img class="shout-bust-img" alt="${tr.name}" />
        </div>
        <div class="shout-text-wrap">
          <div class="shout-speaker-inline">${tr.name}</div>
          <div class="shout-text"></div>
        </div>
      </div>`;
    hudRoot.appendChild(el);
    shoutRefs[sideKey] = {
      el,
      trainerId: tr.id,
      bustImg: el.querySelector('.shout-bust-img'),
      lastSrc: '',
      textEl: el.querySelector('.shout-text'),
    };
  }

  // 5. Angled Event Toast & Non-Finisher Attack Callout Strip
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

  // 6. Dynamic Damage / Crit / Heal / Sash / Stat Popups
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

  // 7. Legacy 1v1 Moveset Command Rail (skipped when Dual 1-Column Rails are active)
  let movesetDock = null;
  let movesetStatus = null;
  let moveCardEls = [];
  if (!compiled.hasDualCubes && compiled.intro.moveset) {
    const ms = compiled.intro.moveset;
    const sideTeam = compiled.sides[ms.side || 'left'].team;
    const ownerPoke = sideTeam[ms.slotIdx ?? 0] || sideTeam[0];
    movesetDock = document.createElement('div');
    movesetDock.id = 'moveset-dock';
    movesetDock.dataset.testid = 'moveset-dock';
    movesetDock.innerHTML = `
      <div class="moveset-header-bar">
        <div class="moveset-title">
          <span class="moveset-dot"></span>
          <span>${ownerPoke.name.toUpperCase()} • ${ms.headerLabel || 'CANONICAL CHAMPION BUILD'}</span>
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

  // 8. Tactical Breakdown Card, Victory Splash & Finisher Cut-In refs
  const freezeVignette = document.getElementById('freeze-vignette');
  const freezeCalloutEl = document.getElementById('freeze-callout');
  const freezeTagEl = document.getElementById('freeze-tag');
  const freezeTitleEl = document.getElementById('freeze-title');
  const freezeChipsEl = document.getElementById('freeze-chips');
  const freezeFormulaEl = document.getElementById('freeze-formula');
  const freezeNoteEl = document.getElementById('freeze-note');
  let lastFreezeKey = '';

  const winnerBannerEl = document.getElementById('winner-banner');
  const winnerSpriteImg = document.getElementById('winner-sprite-img');
  const winnerSubEl = document.getElementById('winner-sub');
  const winnerTitleEl = document.getElementById('winner-title');
  const winnerDetailEl = document.getElementById('winner-detail');
  const winnerNextEl = document.getElementById('winner-next');
  const winnerNextTextEl = document.getElementById('winner-next-text');

  const actMarkerEl = document.getElementById('act-marker-banner');
  const actMarkerTagEl = document.getElementById('act-marker-tag');
  const actMarkerTitleEl = document.getElementById('act-marker-title');
  const actMarkerSubEl = document.getElementById('act-marker-sub');
  let winnerSpriteBound = false;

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
    artStage: document.getElementById('cutin-art-stage'),
    artImg: document.getElementById('cutin-art-img'),
    artFlash: document.getElementById('cutin-art-flash'),
    p5Hud: document.getElementById('cutin-p5-hud'),
    p5Eyebrow: document.getElementById('cutin-p5-eyebrow'),
    p5Move: document.getElementById('cutin-p5-move'),
    p5Sub: document.getElementById('cutin-p5-sub'),
  };

  // Preload all illustrated cut-in assets so headless renders never miss a frame
  const _preloadedCutinImgs = [];
  for (const c of compiled.cutins || []) {
    if (c.image) {
      const im = new Image();
      im.src = c.image;
      _preloadedCutinImgs.push(im);
    }
  }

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
      cutinRefs.overlay.classList.remove('is-art-mode');
      return;
    }

    const dur = Math.max(0.1, active.endSec - active.startSec);
    const e = sec - active.startSec;
    const u = clamp01(e / dur);
    const inDur = Math.min(0.18, dur * 0.2);
    const outDur = Math.min(0.18, dur * 0.2);
    const iT = clamp01(e / Math.max(0.05, inDur));
    const oT = clamp01((e - (dur - outDur)) / Math.max(0.05, outDur));

    if (active.image && cutinRefs.artStage && cutinRefs.artImg) {
      cutinRefs.overlay.classList.add('is-art-mode');
      cutinRefs.overlay.style.visibility = 'visible';
      cutinRefs.overlay.style.opacity = String((Math.min(1, iT * 3.0) * (1 - easeInOutCubic(oT))).toFixed(3));
      const accent = active.color || '#ef4444';
      cutinRefs.overlay.style.setProperty('--cutin-p5-accent', accent);

      if (cutinRefs.artImg.getAttribute('data-src') !== active.image) {
        cutinRefs.artImg.setAttribute('data-src', active.image);
        cutinRefs.artImg.src = active.image;
      }

      // Snappy diagonal slash wipe-in & exit + anime punch-zoom + micro impact shake
      const wipeIn = easeOutCubic(iT);
      const wipeOut = easeInOutCubic(oT);
      const clipTop = ((1 - wipeIn) * 44 + wipeOut * 44).toFixed(2);
      cutinRefs.artStage.style.clipPath = `polygon(0% ${clipTop}%, 100% ${Math.max(0, Number(clipTop) - 10).toFixed(2)}%, 100% ${(100 - Number(clipTop)).toFixed(2)}%, 0% ${Math.min(100, 100 - Number(clipTop) + 10).toFixed(2)}%)`;

      const punchScale = lerp(1.14, 1.01, wipeIn) + u * 0.055 + wipeOut * 0.06;
      const shakeDecay = clamp01(1 - e / 0.22);
      const shX = Math.sin(e * 95) * 9 * shakeDecay;
      const shY = Math.cos(e * 112) * 6 * shakeDecay;
      cutinRefs.artImg.style.transform = `translate(${shX.toFixed(1)}px, ${shY.toFixed(1)}px) scale(${punchScale.toFixed(4)})`;

      if (cutinRefs.artFlash) {
        const flashOp = e < 0.14 ? Math.pow(1 - e / 0.14, 2) * 0.82 : 0;
        cutinRefs.artFlash.style.opacity = flashOp.toFixed(3);
      }

      if (cutinRefs.p5Eyebrow) cutinRefs.p5Eyebrow.textContent = active.eyebrow || 'ELIMINATION • KO STRIKE';
      if (cutinRefs.p5Move) cutinRefs.p5Move.textContent = String(active.moveName || '').replace(/!+$/, '');
      if (cutinRefs.p5Sub) cutinRefs.p5Sub.textContent = active.sub || '';
      if (cutinRefs.p5Hud) {
        const hudIn = easeOutBack(clamp01((e - 0.05) / 0.22));
        const hudX = lerp(-280, 0, Math.min(1.06, hudIn)) - wipeOut * 220;
        cutinRefs.p5Hud.style.transform = `translateX(${hudX.toFixed(1)}px) skewX(-16deg) rotate(-8.5deg)`;
        cutinRefs.p5Hud.style.opacity = String((clamp01((e - 0.03) / 0.12) * (1 - wipeOut)).toFixed(3));
      }
      return;
    }

    cutinRefs.overlay.classList.remove('is-art-mode');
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
    const team = compiled.sides[active.actor].team;
    const pkObj = team[active.actorSlotIdx ?? 0] || compiled.sides[active.actor].pokemon;
    const pkId = pkObj.id;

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
    cutinRefs.labelWrap.style.transform = `translateX(-50%) skewX(-10deg) rotate(-1deg) scale(${lerp(
      0.66,
      1,
      Math.min(1.06, easeOutBack(clamp01((u - 0.05) / 0.18)))
    ).toFixed(4)})`;
  }

  function updateMoveCallout(sec, hidden) {
    const mc = getActiveMoveCalloutAt(compiled, sec);
    if (!mc || hidden) {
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
    moveCalloutEl.style.transform = `translate(calc(-50% + ${xShift.toFixed(1)}px), 0px) skewX(-14deg)`;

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
      return false;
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
    freezeCalloutEl.style.transform = `translate(-50%, ${((1 - Math.min(1, pop)) * 22 + outT * 18).toFixed(1)}px) skewX(-6deg) rotate(-0.6deg) scale(${lerp(0.95, 1, Math.min(1.02, pop)).toFixed(4)})`;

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
    return true;
  }

  function updateWinnerBanner(sec, portraitDataUrls) {
    const wb = compiled.winnerBanner;
    if (!winnerBannerEl || !wb || sec < wb.startSec) {
      if (winnerBannerEl) {
        winnerBannerEl.style.visibility = 'hidden';
        winnerBannerEl.style.opacity = '0';
      }
      return false;
    }

    if (!winnerSpriteBound && winnerSpriteImg) {
      const sideKey = wb.side || (compiled.faintInfo.left ? 'right' : 'left');
      const activeWin = getActiveSlotAt(compiled, sideKey, wb.startSec);
      const winPokeId = wb.pokemonId || activeWin?.pokemon?.id || compiled.sides[sideKey]?.pokemon?.id;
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
    if (winnerNextEl && winnerNextTextEl) {
      if (wb.nextMatch) {
        winnerNextTextEl.textContent = wb.nextMatch;
        winnerNextEl.style.display = 'inline-block';
      } else {
        winnerNextEl.style.display = 'none';
      }
    }
    return true;
  }

  function updateActMarker(sec, hiddenByOverlay) {
    if (!actMarkerEl || !compiled.actMarkers || compiled.actMarkers.length === 0) return;
    let active = null;
    for (const am of compiled.actMarkers) {
      if (sec >= am.startSec && sec <= am.endSec) {
        active = am;
        break;
      }
    }
    if (!active || hiddenByOverlay) {
      actMarkerEl.style.visibility = 'hidden';
      actMarkerEl.style.opacity = '0';
      return;
    }
    const iT = easeOutCubic(clamp01((sec - active.startSec) / 0.28));
    const oT = 1 - clamp01((sec - (active.endSec - 0.3)) / 0.3);
    const alpha = Math.min(1, iT * 1.4) * oT;
    actMarkerEl.style.setProperty('--act-accent', active.accent || '#facc15');
    if (actMarkerTagEl) actMarkerTagEl.textContent = active.act || 'ACT';
    if (actMarkerTitleEl) actMarkerTitleEl.textContent = active.title || '';
    if (actMarkerSubEl) {
      actMarkerSubEl.textContent = active.subtitle || '';
      actMarkerSubEl.style.display = active.subtitle ? 'block' : 'none';
    }
    actMarkerEl.style.visibility = 'visible';
    actMarkerEl.style.opacity = String(alpha.toFixed(3));
    actMarkerEl.style.transform = `translate(-50%, ${((1 - iT) * -18).toFixed(1)}px)`;
  }

  function updateShout(sideKey, sec, portraitDataUrls, hiddenByOverlay) {
    const ref = shoutRefs[sideKey];
    const list = compiled.shouts[sideKey];
    let active = null;
    for (const sh of list) {
      if (sec >= sh.startSec && sec <= sh.endSec + 0.18) {
        active = sh;
        break;
      }
    }
    if (!active || hiddenByOverlay || getActiveFreezeCalloutAt(compiled, sec)) {
      ref.el.style.visibility = 'hidden';
      ref.el.style.opacity = '0';
      return;
    }

    // Use live animated B2W2 trainer sprite frame when available, falling back to static portrait
    const liveSrc = portraitDataUrls[`${ref.trainerId}_live`] || portraitDataUrls[ref.trainerId] || '';
    if (liveSrc && ref.lastSrc !== liveSrc) {
      ref.bustImg.src = liveSrc;
      ref.lastSrc = liveSrc;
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

  function update(sec, camera, trainersBySide, activePokemonBySide, portraitDataUrls) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const vsActive = updateVsIntro(sec, portraitDataUrls);
    const cutinActive = isCutInActiveAt(compiled, sec);
    const winnerScreenActive = Boolean(compiled.winnerBanner && sec >= compiled.winnerBanner.startSec);
    const suppressHud = vsActive || cutinActive || winnerScreenActive;

    // 1. Top Broadcast Scorebug + Live Turn Chip
    if (compiled.roundLabel && !suppressHud) {
      const crestBaseSec = compiled.vsIntro ? compiled.vsIntro.endSec : 0;
      const rIn = clamp01((sec - crestBaseSec) / 0.45);
      roundEl.style.visibility = 'visible';
      roundEl.style.opacity = String(rIn.toFixed(3));
      const curTurn = getTurnAt(compiled, sec);
      if (curTurn !== lastTurnVal) {
        lastTurnVal = curTurn;
        if (curTurn != null) {
          turnChipEl.textContent = `TURN ${String(curTurn).padStart(2, '0')}`;
          turnChipEl.classList.add('active');
        } else {
          turnChipEl.textContent = fallbackTurnLabel;
          turnChipEl.classList.remove('active');
        }
      }
    } else {
      roundEl.style.visibility = 'hidden';
      roundEl.style.opacity = '0';
    }

    // 1B. Top-Middle Active Turn Ownership Pill + Scorebug Turn Accent + Weather Pill
    const turnOwner = !suppressHud ? getActiveTurnSideAt(compiled, sec) : null;
    if (sbSideLeftEl) sbSideLeftEl.classList.toggle('is-turn', turnOwner === 'left');
    if (sbSideRightEl) sbSideRightEl.classList.toggle('is-turn', turnOwner === 'right');
    if (turnOwner) {
      if (lastTurnOwnerSide !== turnOwner) {
        lastTurnOwnerSide = turnOwner;
        turnOwnerPill.className = `side-${turnOwner}`;
        turnOwnerPill.innerHTML =
          turnOwner === 'left'
            ? `<span class="turn-owner-arrow">◀</span><span>${leftShortName}'S TURN</span>`
            : `<span>${rightShortName}'S TURN</span><span class="turn-owner-arrow">▶</span>`;
      }
      turnOwnerPill.style.display = 'inline-flex';
      turnOwnerPill.style.visibility = 'visible';
      turnOwnerPill.style.opacity = '1';
    } else {
      turnOwnerPill.style.display = 'none';
      turnOwnerPill.style.visibility = 'hidden';
      turnOwnerPill.style.opacity = '0';
    }

    const activeWeather = getActiveWeatherAt(compiled, sec);
    const hasWeatherPill = Boolean(activeWeather && activeWeather.intensity > 0.02 && !suppressHud);
    topStatusStack.classList.toggle('turn-right', turnOwner === 'right');
    topStatusStack.classList.toggle('turn-only-left', turnOwner === 'left' && !hasWeatherPill);
    topStatusStack.classList.toggle('turn-only-right', turnOwner === 'right' && !hasWeatherPill);

    if (hasWeatherPill) {
      weatherPillText.textContent = activeWeather.label || activeWeather.type.toUpperCase();
      weatherPill.style.display = 'inline-flex';
      weatherPill.style.visibility = 'visible';
      weatherPill.style.opacity = String(activeWeather.intensity.toFixed(3));
    } else {
      weatherPill.style.display = 'none';
      weatherPill.style.visibility = 'hidden';
      weatherPill.style.opacity = '0';
    }

    updateSpeedMeter(sec, suppressHud, activeWeather);

    // 2. Upscaled 520px Corner-Docked HP Plates + Party Dock + Bag Counter
    const hpG = clamp01((sec - compiled.intro.hpInSec) / 0.52);
    const hpEase = easeOutCubic(hpG);
    const tpG = easeOutCubic(clamp01((sec - compiled.intro.typeInSec) / 0.42));

    const openPulse = 0.82 + Math.sin(sec * 7) * 0.18;
    const openScale = 1 + Math.sin(sec * 7) * 0.14;
    const lowHpPulse = 0.55 + Math.sin(sec * 8) * 0.45;

    for (const sideKey of ['left', 'right']) {
      const ref = plateRefs[sideKey];
      const isLeft = sideKey === 'left';
      const activeSlot = getActiveSlotAt(compiled, sideKey, sec);
      const p = activeSlot.pokemon;

      syncActivePokemonPlate(sideKey, p, portraitDataUrls);

      renderPartyStrip(sideKey, evaluatePartySlotsAt(compiled, sideKey, sec), portraitDataUrls);
      ref.partyBarEl.style.setProperty('--ball-pulse', openPulse.toFixed(3));
      ref.partyBarEl.style.setProperty('--ball-halo-scale', openScale.toFixed(3));

      if (ref.bagPillEl && ref.bagCountEl) {
        const bag = evaluateBagAt(compiled, sideKey, sec);
        const bKey = `${bag.remaining}/${bag.total}`;
        if (ref.lastBagKey !== bKey) {
          ref.lastBagKey = bKey;
          ref.bagCountEl.textContent = `FULL RESTORE ×${bag.remaining}`;
          ref.bagPillEl.classList.toggle('empty', bag.remaining <= 0);
        }
      }

      if (suppressHud) {
        ref.dockEl.style.opacity = '0';
        ref.dockEl.style.visibility = 'hidden';
        continue;
      }
      ref.dockEl.style.visibility = 'visible';
      ref.dockEl.style.opacity = '1';

      const plateH = ref.plateEl.offsetHeight || 104;
      const partySlideY = lerp(-(plateH + 8), 0, hpEase);
      ref.partyBarEl.style.transform = `translateY(${partySlideY.toFixed(1)}px) skewX(${isLeft ? -10 : 10}deg) rotate(${isLeft ? -0.8 : 0.8}deg)`;

      if (hpG <= 0.001) {
        ref.plateEl.style.visibility = 'hidden';
        ref.plateEl.style.opacity = '0';
        continue;
      }

      const hpState = evaluateHpAt(compiled, sideKey, sec);
      const faint = getSlotFaintInfo(compiled, sideKey, activeSlot.slotIdx);
      const faintFade = faint ? clamp01((sec - (faint.faintStartSec + 0.15)) / 0.45) : 0;

      const swEase = activeSlot.fromSlotIdx >= 0 ? easeOutCubic(clamp01((sec - activeSlot.spawnSec) / 0.34)) : hpEase;
      const slideInX = (isLeft ? -1 : 1) * (1 - swEase) * 44;
      const plateOpacity = Math.min(1, hpG * 1.9, swEase * 1.9) * lerp(1, 0.56, faintFade);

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
      ref.numsEl.innerHTML = `${Math.round(hpState.current)}<span class="hp-nums-max"> / ${hpState.maxHp}</span>`;
      applyHpColor(ref.fillEl, ratio);

      const isLowHp = ratio > 0 && ratio <= 0.25 && faintFade < 0.5;
      ref.trackEl.classList.toggle('low-hp', isLowHp);
      if (isLowHp) {
        ref.trackEl.style.boxShadow = `inset 0 2px 6px rgba(0,0,0,0.9), 0 0 ${(10 + lowHpPulse * 12).toFixed(1)}px rgba(239,68,68,${(0.45 + lowHpPulse * 0.45).toFixed(2)})`;
      } else {
        ref.trackEl.style.boxShadow = 'inset 0 2px 6px rgba(0,0,0,0.9)';
      }

      ref.metaRowEl.style.opacity = String(tpG.toFixed(3));

      const status = evaluateStatusAt(compiled, sideKey, activeSlot.slotIdx, sec);
      const sKey = status || '';
      if (ref.lastStatusKey !== sKey) {
        ref.lastStatusKey = sKey;
        if (status) {
          ref.statusEl.textContent = status.toUpperCase();
          ref.statusEl.className = `status-pill active status-${status.toLowerCase()}`;
        } else {
          ref.statusEl.textContent = '';
          ref.statusEl.className = 'status-pill';
        }
      }

      if (ref.itemChipEl) {
        const consumed = isItemConsumedAt(compiled, sideKey, sec);
        ref.itemChipEl.classList.toggle('consumed', consumed);
      }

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

    // 3. Top-Docked Trainer Shout Banners
    updateShout('left', sec, portraitDataUrls, suppressHud);
    updateShout('right', sec, portraitDataUrls, suppressHud);

    // 4. Angled Event Toast & Non-Finisher Attack Callout Strip
    let activeToast = null;
    for (const ts of compiled.toasts) {
      if (sec >= ts.startSec && sec <= ts.endSec) {
        activeToast = ts;
        break;
      }
    }
    if (activeToast && !suppressHud) {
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
      actionToast.style.transform = `translate(-50%, ${((1 - tA) * -14).toFixed(1)}px) skewX(-14deg)`;
    } else {
      actionToast.style.visibility = 'hidden';
      actionToast.style.opacity = '0';
    }

    updateMoveCallout(sec, suppressHud || Boolean(activeToast));

    // 5. Left & Mirrored Right Ability Banners
    let activeAb = null;
    for (const ab of compiled.abilityBanners) {
      if (sec >= ab.startSec && sec <= ab.endSec) {
        activeAb = ab;
        break;
      }
    }
    if (activeAb && !suppressHud) {
      const isRightAb = activeAb.side === 'right';
      const dir = isRightAb ? 1 : -1;
      const iT = easeOutCubic(clamp01((sec - activeAb.startSec) / 0.28));
      const oT = easeInOutCubic(clamp01((sec - (activeAb.endSec - 0.3)) / 0.3));
      abilityBar.classList.toggle('side-right', isRightAb);
      abilityBar.querySelector('.ability-sub').textContent = activeAb.subtitle || '';
      abilityBar.querySelector('.ability-title').textContent = activeAb.title || '';
      abilityBar.querySelector('.ability-effect').textContent = activeAb.effect || '';
      abilityBar.style.visibility = 'visible';
      abilityBar.style.opacity = String((Math.min(1, iT * 1.5) * (1 - oT)).toFixed(3));
      abilityBar.style.transform = `translateX(${(dir * 110 * (1 - iT) + dir * 110 * oT).toFixed(1)}%)`;
    } else {
      abilityBar.style.visibility = 'hidden';
      abilityBar.style.opacity = '0';
    }

    // 6. Damage / Crit / Heal / Sash / Stat Popups
    for (const { pop, el } of popupEls) {
      const e = sec - pop.triggerSec;
      const life = pop.crit ? 1.65 : pop.kind === 'sash' ? 1.6 : 1.45;
      if (e < 0 || e > life || suppressHud) {
        el.style.visibility = 'hidden';
        el.style.opacity = '0';
        continue;
      }
      const pk = getActiveSlotAt(compiled, pop.side, sec)?.pokemon || compiled.sides[pop.side].pokemon;
      const yAnchor = pop.kind === 'buff' || pop.kind === 'debuff' ? 2.85 : pop.kind === 'sash' ? 2.7 : 2.52;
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
      el.style.opacity = String((Math.min(1, iT * 2.5) * (1 - oT)).toFixed(3));
      el.style.transform = `translate(${(sx - bw / 2 + sh).toFixed(1)}px, ${(sy - bh / 2 - rise).toFixed(1)}px) scale(${lerp(
        pop.crit ? 0.35 : 0.6,
        1,
        Math.min(pop.crit ? 1.18 : 1.08, popScale)
      ).toFixed(4)})`;
    }

    // 7. Finisher Cut-In, Tactical Breakdown Card, Full-Width Victory Splash, Act Markers, and 2x2 Decks
    updateCutIn(sec, portraitDataUrls);
    const freezeActive = updateFreezeCallout(sec);
    const winnerActive = updateWinnerBanner(sec, portraitDataUrls);
    updateActMarker(sec, suppressHud || freezeActive || winnerActive || Boolean(activeToast));
    updateDualCubes(sec, suppressHud || freezeActive || winnerActive);

    let fo = 0;
    for (const fl of compiled.flashes) {
      if (sec >= fl.startSec && sec < fl.startSec + fl.dur) {
        fo = Math.max(fo, (1 - (sec - fl.startSec) / fl.dur) * fl.peak);
      }
    }
    screenFlash.style.opacity = String(fo);

    // 8. Legacy 1v1 Moveset Command Rail
    if (movesetDock && compiled.intro.moveset) {
      const ms = compiled.intro.moveset;
      const stepSec = Number(ms.stepSec ?? 0.28);
      const dIn = clamp01((sec - ms.inSec) / 0.36);
      const dOut = clamp01((sec - ms.outSec) / 0.34);
      if (dIn <= 0.001 || dOut >= 0.999 || suppressHud) {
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
          if (locked) lockElapsed = Math.max(0, sec - (ms.scanStartSec + 4 * stepSec));
        }

        const lockT = locked ? easeOutCubic(clamp01(lockElapsed / 0.22)) : 0;
        const bracketPulse = 0.78 + Math.sin(sec * 10) * 0.22;
        movesetDock.style.setProperty('--bracket-pulse', bracketPulse.toFixed(3));

        movesetStatus.textContent = locked
          ? `LOCKED: ${ms.moves[aIdx].name.toUpperCase()}`
          : aIdx >= 0
            ? 'SCANNING...'
            : ms.subtitle || 'CHAMPION BUILD';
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
          const cardScale = act ? (locked ? lerp(1.02, 1.05, lockT) : 1.02) : isDimmed ? lerp(1, 0.96, lockT) : 1;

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