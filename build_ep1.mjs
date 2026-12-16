import fs from 'node:fs';
import path from 'node:path';

// Adjust this single multiplier if you want faster (1.15) or slower (1.55) commentary pacing
const PACE = 1.4;
const VS_END = 5.6;

const LOCAL_POKE_GIFS = {
  6: './assets/sprites/charizard_anim.gif',
  149: './assets/sprites/dragonite_anim.gif',
  350: './assets/sprites/milotic_anim.gif',
};

const pokeSources = (dex) => [
  ...(LOCAL_POKE_GIFS[dex] ? [LOCAL_POKE_GIFS[dex]] : []),
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${dex}.gif`,
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/${dex}.png`,
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${dex}.png`,
];

const trainerSources = (key) => {
  const b2w2 =
    key === 'lance'
      ? './assets/sprites/lance_idle_b2w2.png'
      : key === 'wallace'
        ? './assets/sprites/wallace_idle_b2w2.png'
        : null;
  return [
    ...(b2w2 ? [b2w2] : []),
    `./assets/sprites/${key}.png`,
    `https://play.pokemonshowdown.com/sprites/trainers/${key}.png`,
  ];
};

const r3 = (n) => Number(n.toFixed(3));
const pSec = (n) => r3(n * PACE);

// =========================================================================
// 1. CANONICAL 6v6 DEBUT ROSTERS (Upscaled Gyarados & Dragonite)
// =========================================================================
const LANCE_TEAM = [
  {
    id: 'lance_gyarados', name: 'Gyarados', level: 100, gender: 'M', maxHp: 331, speed: 198, ability: 'Intimidate',
    types: ['Water', 'Flying'], item: null, crySlot: 'cry_gyarados',
    sources: pokeSources(130), height: 4.05, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#38bdf8', ringRadius: 1.5, flashColor: '#7dd3fc', ballType: 'pokeball',
    throw: { windupSec: r3(VS_END + 5.85), releaseSec: r3(VS_END + 6.15), landSec: r3(VS_END + 6.75), spawnSec: r3(VS_END + 6.92) },
    moves: [
      { name: 'Waterfall', type: 'Water', category: 'Physical', power: '80' },
      { name: 'Ice Fang', type: 'Ice', category: 'Physical', power: '65' },
      { name: 'Dragon Pulse', type: 'Dragon', category: 'Special', power: '85' },
      { name: 'Flail', type: 'Normal', category: 'Physical', power: 'VAR' },
    ],
  },
  {
    id: 'lance_dnite1', name: 'Dragonite', tag: 'I', level: 100, gender: 'M', maxHp: 323, speed: 196, ability: 'Inner Focus',
    types: ['Dragon', 'Flying'], item: null, crySlot: 'cry_dragonite',
    sources: pokeSources(149), height: 3.95, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#f59e0b', ringRadius: 1.45, flashColor: '#fde047', ballType: 'pokeball',
    moves: [
      { name: 'Dragon Rush', type: 'Dragon', category: 'Physical', power: '100' },
      { name: 'Thunder', type: 'Electric', category: 'Special', power: '110' },
      { name: 'Thunder Wave', type: 'Electric', category: 'Status', power: '—' },
      { name: 'Hyper Beam', type: 'Normal', category: 'Special', power: '150' },
    ],
  },
  {
    id: 'lance_aerodactyl', name: 'Aerodactyl', level: 100, gender: 'M', maxHp: 301, speed: 296, ability: 'Pressure',
    types: ['Rock', 'Flying'], item: null, crySlot: 'cry_aerodactyl',
    sources: pokeSources(142), height: 4.35, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#a8a29e', ringRadius: 1.4, flashColor: '#e2e8f0', ballType: 'pokeball',
    moves: [
      { name: 'Rock Slide', type: 'Rock', category: 'Physical', power: '75' },
      { name: 'Thunder Fang', type: 'Electric', category: 'Physical', power: '65' },
      { name: 'Crunch', type: 'Dark', category: 'Physical', power: '80' },
      { name: 'Aerial Ace', type: 'Flying', category: 'Physical', power: '60' },
    ],
  },
  {
    id: 'lance_dnite2', name: 'Dragonite', tag: 'II', level: 100, gender: 'M', maxHp: 323, speed: 196, ability: 'Inner Focus',
    types: ['Dragon', 'Flying'], item: null, crySlot: 'cry_dragonite',
    sources: pokeSources(149), height: 3.95, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#818cf8', ringRadius: 1.45, flashColor: '#c7d2fe', ballType: 'pokeball',
    moves: [
      { name: 'Dragon Rush', type: 'Dragon', category: 'Physical', power: '100' },
      { name: 'Blizzard', type: 'Ice', category: 'Special', power: '110' },
      { name: 'Thunder Wave', type: 'Electric', category: 'Status', power: '—' },
      { name: 'Hyper Beam', type: 'Normal', category: 'Special', power: '150' },
    ],
  },
  {
    id: 'lance_charizard', name: 'Charizard', level: 100, gender: 'M', maxHp: 297, speed: 236, ability: 'Blaze',
    types: ['Fire', 'Flying'], item: null, crySlot: 'cry_charizard',
    sources: pokeSources(6), height: 4.65, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#f97316', ringRadius: 1.45, flashColor: '#fdba74', ballType: 'pokeball',
    moves: [
      { name: 'Air Slash', type: 'Flying', category: 'Special', power: '75' },
      { name: 'Fire Fang', type: 'Fire', category: 'Physical', power: '65' },
      { name: 'Dragon Claw', type: 'Dragon', category: 'Physical', power: '80' },
      { name: 'Shadow Claw', type: 'Ghost', category: 'Physical', power: '70' },
    ],
  },
  {
    id: 'lance_dnite_ace', name: 'Dragonite', tag: 'ACE', level: 100, gender: 'M', maxHp: 323, speed: 196, ability: 'Inner Focus',
    types: ['Dragon', 'Flying'], item: null, role: 'CHAMPION ACE', crySlot: 'cry_dragonite',
    sources: pokeSources(149), height: 4.15, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#ef4444', ringRadius: 1.55, flashColor: '#fca5a5', ballType: 'ultraball',
    moves: [
      { name: 'Outrage', type: 'Dragon', category: 'Physical', power: '120' },
      { name: 'Fire Blast', type: 'Fire', category: 'Special', power: '110' },
      { name: 'Hyper Beam', type: 'Normal', category: 'Special', power: '150' },
      { name: 'Safeguard', type: 'Normal', category: 'Status', power: '—' },
    ],
  },
];

const WALLACE_TEAM = [
  {
    id: 'wallace_wailord', name: 'Wailord', level: 100, gender: 'M', maxHp: 481, speed: 156, ability: 'Water Veil',
    types: ['Water'], item: null, crySlot: 'cry_wailord',
    sources: pokeSources(321), height: 3.85, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#38bdf8', ringRadius: 1.65, flashColor: '#7dd3fc', ballType: 'pokeball',
    throw: { windupSec: r3(VS_END + 7.45), releaseSec: r3(VS_END + 7.75), landSec: r3(VS_END + 8.35), spawnSec: r3(VS_END + 8.52) },
    moves: [
      { name: 'Rain Dance', type: 'Water', category: 'Status', power: '—' },
      { name: 'Water Spout', type: 'Water', category: 'Special', power: '150' },
      { name: 'Blizzard', type: 'Ice', category: 'Special', power: '110' },
      { name: 'Double-Edge', type: 'Normal', category: 'Physical', power: '120' },
    ],
  },
  {
    id: 'wallace_whiscash', name: 'Whiscash', level: 100, gender: 'M', maxHp: 361, speed: 156, ability: 'Oblivious',
    types: ['Water', 'Ground'], item: null, crySlot: 'cry_whiscash',
    sources: pokeSources(340), height: 3.05, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#eab308', ringRadius: 1.35, flashColor: '#fde047', ballType: 'pokeball',
    moves: [
      { name: 'Earthquake', type: 'Ground', category: 'Physical', power: '100' },
      { name: 'Surf', type: 'Water', category: 'Special', power: '90' },
      { name: 'Amnesia', type: 'Psychic', category: 'Status', power: '—' },
      { name: 'Hyper Beam', type: 'Normal', category: 'Special', power: '150' },
    ],
  },
  {
    id: 'wallace_tentacruel', name: 'Tentacruel', level: 100, gender: 'M', maxHp: 301, speed: 236, ability: 'Clear Body',
    types: ['Water', 'Poison'], item: null, crySlot: 'cry_tentacruel',
    sources: pokeSources(73), height: 3.45, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#a855f7', ringRadius: 1.4, flashColor: '#e9d5ff', ballType: 'pokeball',
    moves: [
      { name: 'Ice Beam', type: 'Ice', category: 'Special', power: '90' },
      { name: 'Sludge Bomb', type: 'Poison', category: 'Special', power: '90' },
      { name: 'Hydro Pump', type: 'Water', category: 'Special', power: '110' },
      { name: 'Toxic', type: 'Poison', category: 'Status', power: '—' },
    ],
  },
  {
    id: 'wallace_ludicolo', name: 'Ludicolo', level: 100, gender: 'M', maxHp: 301, speed: 176, ability: 'Swift Swim',
    types: ['Water', 'Grass'], item: null, crySlot: 'cry_ludicolo',
    sources: pokeSources(272), height: 2.65, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#22c55e', ringRadius: 1.4, flashColor: '#86efac', ballType: 'pokeball',
    moves: [
      { name: 'Surf', type: 'Water', category: 'Special', power: '90' },
      { name: 'Giga Drain', type: 'Grass', category: 'Special', power: '75' },
      { name: 'Leech Seed', type: 'Grass', category: 'Status', power: '—' },
      { name: 'Double Team', type: 'Normal', category: 'Status', power: '—' },
    ],
  },
  {
    id: 'wallace_gyarados', name: 'Gyarados', level: 100, gender: 'M', maxHp: 331, speed: 198, ability: 'Intimidate',
    types: ['Water', 'Flying'], item: null, crySlot: 'cry_gyarados',
    sources: pokeSources(130), height: 4.05, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#0284c7', ringRadius: 1.5, flashColor: '#7dd3fc', ballType: 'pokeball',
    moves: [
      { name: 'Dragon Dance', type: 'Dragon', category: 'Status', power: '—' },
      { name: 'Earthquake', type: 'Ground', category: 'Physical', power: '100' },
      { name: 'Hyper Beam', type: 'Normal', category: 'Special', power: '150' },
      { name: 'Surf', type: 'Water', category: 'Special', power: '90' },
    ],
  },
  {
    id: 'wallace_milotic', name: 'Milotic', tag: 'ACE', level: 100, gender: 'F', maxHp: 331, speed: 198, ability: 'Marvel Scale',
    types: ['Water'], item: 'Sitrus Berry', itemKind: 'berry', crySlot: 'cry_milotic',
    sources: pokeSources(350), height: 3.75, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#22d3ee', ringRadius: 1.55, flashColor: '#bae6fd', ballType: 'ultraball',
    moves: [
      { name: 'Surf', type: 'Water', category: 'Special', power: '90' },
      { name: 'Ice Beam', type: 'Ice', category: 'Special', power: '90' },
      { name: 'Recover', type: 'Normal', category: 'Status', power: '—' },
      { name: 'Toxic', type: 'Poison', category: 'Status', power: '—' },
    ],
  },
];

// =========================================================================
// 2. SEQUENTIAL TIMELINE BUILDER (VS Intro + Commentary Pace + Elimination Cut-Ins)
// =========================================================================
const events = [];
const cameraCues = [];
const actMarks = {};
let t = r3(VS_END + 12.8); // Starts after Trainer zoom-pan intros (0.3–5.15s), full frame (5.15–5.85s), throws (5.85–9.15s), sweep & HUD reveal

const cam = (preset, startSec, endSec, opt = {}) => {
  const s = r3(startSec);
  const e = r3(endSec);
  if (e <= s + 0.05) return;
  cameraCues.push({ preset, startSec: s, endSec: e, ...opt });
};

// Opening Trainer Spotlight Pan & Zoom (0.85s gap between left & right creates one smooth continuous pan across the arena!)
cam('trainer_left', r3(VS_END + 0.30), r3(VS_END + 2.30), { cut: false, transitionSec: 0.65, outSec: 0.45 });
cam('trainer_right', r3(VS_END + 3.15), r3(VS_END + 5.15), { cut: false, transitionSec: 0.45, outSec: 0.65 });

function startTurn(num) {
  events.push({ type: 'turn', turn: num, startSec: r3(t) });
}

function addActMarker({ act, title, subtitle, accent = '#facc15', dur = 2.5, startAt = null }) {
  const s = typeof startAt === 'number' ? r3(startAt) : r3(t);
  events.push({
    type: 'act_marker',
    startSec: s,
    endSec: r3(s + dur),
    act,
    title,
    subtitle,
    accent,
  });
  if (typeof startAt !== 'number') {
    t = r3(s + dur + 0.25);
  }
}

function addAbility({ side, targetSide, subtitle, title, effect, statChanges, popupText, blocked = false, dur = 2.2 }) {
  const d = pSec(dur);
  events.push({
    type: 'ability', side, targetSide,
    startSec: r3(t), endSec: r3(t + d),
    subtitle, title, effect, statChanges, popupText, blocked,
  });
  t = r3(t + d + pSec(0.45));
}

function addSwitch({ side, toIndex, fromFaint = false, shoutText, toast, phaseLabel }) {
  const s = t;
  const swCam = side === 'left' ? 'switch_left' : 'switch_right';

  let recallStartSec = null;
  let recallEndSec = null;
  let releaseSec;

  if (!fromFaint) {
    recallStartSec = r3(s + pSec(0.65));
    recallEndSec = r3(recallStartSec + 0.65);
    releaseSec = r3(recallEndSec + pSec(0.38));
  } else {
    releaseSec = r3(s + pSec(0.95));
  }
  const landSec = r3(releaseSec + 0.56);
  const spawnSec = r3(landSec + 0.16);
  const doneSec = r3(spawnSec + pSec(1.15));

  // Pan + tight zoom showing ONLY the switching Champion & their on-field Pokémon
  cam(swCam, s, doneSec, { cut: false, transitionSec: 0.62, outSec: 0.62 });

  events.push({
    type: 'switch',
    side,
    toIndex,
    fromFaint,
    recallStartSec,
    recallEndSec,
    windupSec: r3(releaseSec - 0.25),
    releaseSec,
    landSec,
    spawnSec,
    shout: shoutText ? { startSec: r3(s + 0.05), endSec: r3(releaseSec + 0.35), text: shoutText } : null,
    toast,
    phaseLabel: phaseLabel || toast,
  });
  t = r3(doneSec + pSec(0.55));
}

function addFullRestore({ side, shoutText, toast, phaseLabel }) {
  const s = t;
  const swCam = side === 'left' ? 'switch_left' : 'switch_right';
  const fxStart = r3(s + pSec(1.3));
  const fxEnd = r3(fxStart + 1.85);

  cam(swCam, s, r3(fxEnd + pSec(0.35)), { cut: false, transitionSec: 0.58, outSec: 0.58 });

  events.push({
    type: 'trainer_item',
    side,
    startSec: r3(s),
    fxStart,
    fxEnd,
    healStart: r3(fxStart + 0.14),
    healEnd: r3(fxStart + 1.45),
    healToFull: true,
    clearsStatus: true,
    itemName: 'Full Restore',
    color: '#38bdf8',
    icon: 'berry',
    badgeText: 'FULL RESTORE!',
    shout: { startSec: r3(s + 0.05), endSec: r3(fxStart + 0.25), text: shoutText },
    toast,
    phaseLabel: phaseLabel || toast,
  });
  t = r3(fxEnd + pSec(0.8));
}

function addMove({
  actor, target, moveName, moveType, power = '', vfx, color, accentColor, sfx,
  shoutText, damage, hpAfter, effectiveness = 'normal', badgeText, badgeStyle,
  immune = false, ko = false, isFinisher = false, cutin = null,
  statChanges = null, applyStatus = null, healAmount = null,
  afterProc = null, freeze = null, toast = null, meleeDash = false,
  originY = null, originXOff = null,
  cameraStyle = 'auto',
}) {
  const s = t;
  const targetSide = target || (vfx === 'stat_boost' || vfx === 'heal_or_sash' ? actor : (actor === 'left' ? 'right' : 'left'));

  const scanStart = r3(s);
  const lockSec = r3(s + pSec(0.45));
  const calloutLine = shoutText || `${moveName}!`;
  const shoutDur = pSec(1.45);
  const shout = { startSec: r3(s + 0.08), endSec: r3(s + 0.08 + shoutDur), text: calloutLine };

  let cursor = r3(s + pSec(1.38));

  const KO_CUTIN_ART = {
    'Dragon Rush': './assets/cutins/ko_dragonite_dragon_rush.jpg',
    'Sludge Bomb': './assets/cutins/ko_tentacruel_sludge_bomb.jpg',
    'Thunder Fang': './assets/cutins/ko_aerodactyl_thunder_fang.jpg',
    'Surf': './assets/cutins/ko_milotic_surf.jpg',
    'Ice Beam': './assets/cutins/ko_milotic_ice_beam.jpg',
  };
  let cutinObj = null;
  if (isFinisher && cutin) {
    cutinObj = {
      ...cutin,
      image: cutin.image || KO_CUTIN_ART[moveName] || null,
      startSec: r3(cursor + 0.1),
      endSec: r3(cursor + 1.65),
    };
    cursor = r3(cursor + 1.72);
  } else if (ko) {
    const cHex = color || '#38bdf8';
    const isRight = actor === 'right';
    cutinObj = {
      eyebrow: 'ELIMINATION • KO STRIKE',
      title: `${moveName.toUpperCase()}!`,
      subtitle: badgeText || (isRight ? 'WALLACE STRIKES' : 'LANCE STRIKES'),
      color: cHex,
      image: KO_CUTIN_ART[moveName] || null,
      bg: `linear-gradient(180deg, #060b18 0%, ${cHex} 50%, #060b18 100%)`,
      trainerBg: isRight
        ? 'linear-gradient(180deg, #082f49 0%, #0369a1 52%, #041326 100%)'
        : 'linear-gradient(180deg, #450a0a 0%, #b91c1c 52%, #1f0a14 100%)',
      startSec: r3(cursor + 0.08),
      endSec: r3(cursor + 1.23),
    };
    cursor = r3(cursor + 1.28);
  }

  const ev = {
    type: 'move',
    actor,
    target: targetSide,
    moveName,
    moveType,
    power,
    vfx,
    color,
    accentColor,
    sfx,
    shout,
    cubeScanStartSec: scanStart,
    cubeLockSec: lockSec,
    isFinisher,
    cutin: cutinObj,
    toast,
    meleeDash,
    ...(typeof originY === 'number' ? { originY } : {}),
    ...(typeof originXOff === 'number' ? { originXOff } : {}),
    _camStart: r3(s),
    _camCursor: r3(cursor),
    _camStyle: cameraStyle,
    phaseLabel: `${moveName}${ko ? ' (KO!)' : ''}`,
  };

  let endCursor = cursor;
  let fxAnchorSec = cursor;
  const koFields = (hitSec, fin = false) => {
    if (!ko) return {};
    if (fin) {
      return {
        faintStartSec: r3(hitSec + 1.75),
        faintRecallStartSec: r3(hitSec + 2.40),
        faintDoneSec: r3(hitSec + 3.40),
      };
    }
    return {
      faintStartSec: r3(hitSec + 1.00),
      faintRecallStartSec: r3(hitSec + 1.55),
      faintDoneSec: r3(hitSec + 2.45),
    };
  };
  const koEndCursor = (hitSec, fin = false) => (fin ? r3(hitSec + 4.15) : r3(hitSec + 3.25));

  if (vfx === 'waterfall_drop') {
    ev.startSec = r3(cursor);
    ev.chargeSec = r3(cursor);
    ev.dropSec = r3(cursor + 0.18);
    const hitSec = r3(cursor + 0.42);
    ev.endSec = r3(hitSec + 0.98);
    ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
    endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
  } else if (vfx === 'water_spout') {
    ev.startSec = r3(cursor);
    ev.chargeSec = r3(cursor);
    ev.eruptSec = r3(cursor + 0.2);
    const hitSec = r3(cursor + 0.38);
    ev.endSec = r3(hitSec + 1.05);
    ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
    endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
  } else if (vfx === 'thunder_bolt') {
    ev.startSec = r3(cursor);
    ev.chargeSec = r3(cursor);
    ev.strikeSec = r3(cursor + 0.34);
    const hitSec = r3(cursor + 0.44);
    ev.endSec = r3(hitSec + 1.15);
    ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
    endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
  } else if (vfx === 'beam') {
    ev.startSec = r3(cursor);
    ev.chargeSec = r3(cursor);
    ev.fireSec = r3(cursor + 0.4);
    const hitSec = r3(cursor + 0.72);
    if (isFinisher) {
      // Dramatic Final Blow Slow-Mo during Dragonite's hitstun, followed by red laser recall!
      ev.slowMo = { startSec: hitSec, endSec: r3(hitSec + 1.65), factor: 0.26 };
      ev.endSec = r3(hitSec + 2.15);
      ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec, true) }];
      endCursor = koEndCursor(hitSec, true);
    } else {
      ev.endSec = r3(hitSec + 1.15);
      ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
      endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
    }
  } else if (vfx === 'projectile_burst') {
    ev.startSec = r3(cursor);
    ev.fireSec = r3(cursor + 0.14);
    const hitSec = r3(cursor + 0.62);
    ev.endSec = r3(hitSec + 1.08);
    ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
    endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
  } else if (vfx === 'outrage_barrage') {
    ev.startSec = r3(cursor);
    const hitSec = r3(cursor + 0.34);
    ev.endSec = r3(hitSec + 1.12);
    ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
    endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
  } else if (vfx === 'dragon_charge') {
    ev.startSec = r3(cursor);
    ev.chargeSec = r3(cursor);
    ev.rushSec = r3(cursor + 0.14);
    const hitSec = r3(cursor + 0.84);
    ev.endSec = r3(hitSec + 1.12);
    ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
    endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
  } else if (vfx === 'slash_flurry') {
    ev.startSec = r3(cursor);
    const hitSec = r3(cursor + 0.38);
    ev.endSec = r3(hitSec + 0.96);
    ev.hits = [{ slashStart: r3(cursor + 0.12), hitSec, slashEnd: r3(hitSec + 0.72), damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
    endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
  } else if (vfx === 'thunder_wave') {
    ev.startSec = r3(cursor);
    ev.fxStart = r3(cursor + 0.08);
    ev.fxEnd = r3(cursor + 1.92);
    ev.endSec = ev.fxEnd;
    ev.statusTriggerSec = r3(ev.fxStart + 0.66);
    fxAnchorSec = ev.fxStart;
    if (applyStatus) {
      ev.applyStatus = applyStatus;
      ev.popupText = `${applyStatus}!`;
      ev.badgeText = moveName.toUpperCase();
    }
    endCursor = r3(ev.fxEnd + pSec(0.6));
  } else if (vfx === 'stat_boost') {
    ev.startSec = r3(cursor);
    ev.fxStart = r3(cursor + 0.1);
    ev.fxEnd = r3(cursor + 1.85);
    ev.endSec = ev.fxEnd;
    fxAnchorSec = ev.fxStart;
    if (statChanges) ev.statChanges = statChanges;
    if (applyStatus) {
      ev.applyStatus = applyStatus;
      ev.popupText = `${applyStatus}!`;
      ev.badgeText = moveName.toUpperCase();
    }
    if (cameraStyle === 'weather') {
      cam('weather_tilt', cursor, r3(ev.fxEnd + pSec(0.65)), { cut: false, transitionSec: 0.6, outSec: 0.6 });
    }
    endCursor = r3(ev.fxEnd + pSec(0.65));
  } else if (vfx === 'heal_or_sash') {
    ev.startSec = r3(cursor);
    ev.fxStart = r3(cursor + 0.1);
    ev.fxEnd = r3(cursor + 1.75);
    ev.healStart = r3(cursor + 0.22);
    ev.healEnd = r3(cursor + 1.45);
    ev.healAmount = healAmount;
    ev.hpAfter = hpAfter;
    ev.variant = 'move_heal';
    ev.hideIcon = true;
    ev.consumesItem = false;
    ev.badgeText = moveName.toUpperCase();
    fxAnchorSec = ev.fxStart;
    endCursor = r3(ev.fxEnd + pSec(0.6));
  }
  ev._camEnd = r3(endCursor - 0.12);

  if (afterProc && ev.hits && ev.hits[0]) {
    const pStart = r3(ev.hits[0].hitSec + 1.05);
    const pEnd = r3(pStart + 1.65);
    ev.hits[0].afterProc = {
      ...afterProc,
      side: targetSide,
      fxStart: pStart,
      fxEnd: pEnd,
      healStart: r3(pStart + 0.14),
      healEnd: r3(pStart + 1.25),
    };
    endCursor = Math.max(endCursor, r3(pEnd + pSec(0.55)));
  }

  ev.cubeEndSec = r3(endCursor - 0.18);
  events.push(ev);
  t = endCursor;

  if (freeze) {
    const fStart = r3(t + 0.25);
    const fEnd = r3(fStart + pSec(freeze.dur || 3.8));
    events.push({
      type: 'freeze_callout',
      startSec: fStart,
      endSec: fEnd,
      tag: freeze.tag,
      title: freeze.title,
      accent: freeze.accent || '#38bdf8',
      chips: freeze.chips,
      note: freeze.note,
    });
    t = r3(fEnd + pSec(0.55));
  }

  return { startSec: s, fxStartSec: fxAnchorSec, endSec: t };
}

// =========================================================================
// 3. OPENING INTIMIDATE (during 9.15s–11.65s crane sweep, right after spawns)
// =========================================================================
events.push({
  type: 'ability',
  side: 'left',
  targetSide: 'right',
  startSec: r3(VS_END + 9.10),
  endSec: r3(VS_END + 11.50),
  subtitle: "GYARADOS'S ABILITY",
  title: 'INTIMIDATE',
  effect: "WAILORD'S ATTACK FELL!",
  statChanges: [{ stat: 'ATK', delta: -1 }],
  popupText: '▼ ATK',
});

// =========================================================================
// ACT 1: WEATHER WAR, ELECTRIC IMMUNITY & FIRST BLOOD (Turns 1–5)
// =========================================================================
actMarks.act1Start = 0;

// Turn 1: Gyarados Waterfall (falling from top!) -> Wailord Rain Dance
startTurn(1);
addMove({
  actor: 'left', moveName: 'Waterfall', moveType: 'Water', power: '80 BP',
  vfx: 'waterfall_drop', color: '#0284c7', accentColor: '#bae6fd',
  shoutText: 'Gyarados, crash down with Waterfall!',
  damage: 107, hpAfter: 374, effectiveness: 'weak', badgeText: 'RESISTED', badgeStyle: 'ice',
});

const rain1Move = addMove({
  actor: 'right', target: 'right', moveName: 'Rain Dance', moveType: 'Water', power: 'WEATHER',
  vfx: 'stat_boost', color: '#38bdf8', accentColor: '#bae6fd',
  shoutText: 'Summon the storm, Wailord — Rain Dance!',
  toast: 'IT STARTED TO RAIN! (5 TURNS)', cameraStyle: 'weather',
});
const rain1Event = {
  type: 'weather', weather: 'rain', startSec: rain1Move.fxStartSec, endSec: 0,
  label: 'RAIN DANCE', totalTurns: 5, startTurn: 1,
};
events.push(rain1Event);

// Turn 2: Lance pivots Gyarados -> Dragonite I -> Wailord Water Spout (bursting from ground!)
startTurn(2);
addSwitch({
  side: 'left', toIndex: 1, fromFaint: false,
  shoutText: 'Gyarados, fall back! Dragonite, take the rain!',
  toast: 'LANCE SWITCHED IN DRAGONITE!',
});
addMove({
  actor: 'right', moveName: 'Water Spout', moveType: 'Water', power: '116 BP',
  vfx: 'water_spout', color: '#0284c7', accentColor: '#e0f2fe',
  shoutText: 'Erupt from beneath — Water Spout!',
  damage: 95, hpAfter: 228, effectiveness: 'weak', badgeText: 'RAIN BOOSTED', badgeStyle: 'ice',
});

// Turn 3: Wallace reads 100%-acc Thunder & hard-switches Whiscash -> Vertical Lightning Strike (IMMUNE!)
startTurn(3);
addSwitch({
  side: 'right', toIndex: 1, fromFaint: false,
  shoutText: 'I read that Thunder! Whiscash, absorb it!',
  toast: 'WALLACE SWITCHED IN WHISCASH!',
});
addMove({
  actor: 'left', moveName: 'Thunder', moveType: 'Electric', power: '110 BP',
  vfx: 'thunder_bolt', color: '#facc15', accentColor: '#fef9c3', sfx: 'thunder',
  shoutText: 'Strike from the clouds — Thunder!',
  immune: true, badgeText: 'GROUND IMMUNITY', badgeStyle: 'gold', cameraStyle: 'low',
  freeze: {
    dur: 3.6,
    tag: 'OPTIMAL SWITCH READ',
    title: 'WHISCASH DENIES 100%-ACCURATE RAIN THUNDER!',
    accent: '#facc15',
    chips: [
      { label: 'RAIN THUNDER', value: '100% ACC', tone: 'warn' },
      { label: 'HARD SWITCH', value: 'WHISCASH', tone: 'neutral' },
      { label: 'GROUND TYPE', value: '0 DMG', tone: 'final' },
    ],
    note: 'Wallace protects Wailord from a lethal Electric hit and takes control of Turn 3.',
  },
});

// Turn 4: Dragonite I Dragon Rush -> Whiscash Rain Surf
startTurn(4);
addMove({
  actor: 'left', moveName: 'Dragon Rush', moveType: 'Dragon', power: '100 BP',
  vfx: 'dragon_charge', color: '#6366f1', accentColor: '#e879f9',
  shoutText: 'Break through its bulk — Dragon Rush!',
  damage: 197, hpAfter: 164, effectiveness: 'normal', badgeText: 'STAB 100 BP', badgeStyle: 'dragon',
});
addMove({
  actor: 'right', moveName: 'Surf', moveType: 'Water', power: '90 BP',
  vfx: 'projectile_burst', color: '#2563eb', accentColor: '#bae6fd',
  shoutText: 'Ride the rain, Whiscash — Surf!',
  damage: 65, hpAfter: 163, effectiveness: 'weak', badgeText: 'RESISTED', badgeStyle: 'ice',
});

// Turn 5: Dragonite I KOs Whiscash (6-5 Lance!) -> Rain #1 Ends -> Tentacruel enters
startTurn(5);
addMove({
  actor: 'left', moveName: 'Dragon Rush', moveType: 'Dragon', power: '100 BP',
  vfx: 'dragon_charge', color: '#6366f1', accentColor: '#e879f9',
  shoutText: 'Finish it off — Dragon Rush!',
  damage: 197, hpAfter: 0, ko: true, badgeText: 'FIRST BLOOD!', badgeStyle: 'ko', cameraStyle: 'low',
});
rain1Event.endSec = r3(t - 0.15);
events.push({ type: 'toast', startSec: r3(t - 0.1), endSec: r3(t + 1.55), text: 'THE RAIN STOPPED!', color: '#94a3b8', icon: 'warn' });
addSwitch({
  side: 'right', toIndex: 2, fromFaint: true,
  shoutText: 'Tentacruel, freeze the dragons!',
  toast: 'WALLACE SENT OUT TENTACRUEL!',
});

actMarks.act1End = r3(t);
actMarks.act2Start = r3(t);

// =========================================================================
// ACT 2: CLEAR BODY, RAIN #2 & SWIFT SWIM LUDICOLO (Turns 6–15)
// =========================================================================

// Turn 6: Lance pivots Dragonite I -> Gyarados -> Clear Body -> Ice Beam
startTurn(6);
addSwitch({
  side: 'left', toIndex: 0, fromFaint: false,
  shoutText: 'Dragonite, return! Gyarados, take the Ice Beam!',
  toast: 'LANCE SWITCHED IN GYARADOS!',
});
addAbility({
  side: 'right',
  subtitle: "TENTACRUEL'S ABILITY",
  title: 'CLEAR BODY',
  effect: 'BLOCKED INTIMIDATE!',
  blocked: true,
  popupText: 'BLOCKED!',
  dur: 2.0,
});
addMove({
  actor: 'right', moveName: 'Ice Beam', moveType: 'Ice', power: '90 BP',
  vfx: 'beam', color: '#06b6d4', accentColor: '#bae6fd', originY: 1.85, originXOff: 0.75,
  shoutText: 'Tentacruel, fire Ice Beam!',
  damage: 60, hpAfter: 271, effectiveness: 'normal', badgeText: 'NEUTRAL', badgeStyle: 'ice',
});

// Turn 7–8: Sludge Bomb vs Waterfall trades
startTurn(7);
addMove({
  actor: 'right', moveName: 'Sludge Bomb', moveType: 'Poison', power: '90 BP',
  vfx: 'projectile_burst', color: '#9333ea', accentColor: '#e9d5ff',
  shoutText: 'Switch to poison — Sludge Bomb!',
  damage: 90, hpAfter: 181, effectiveness: 'normal', badgeText: 'STAB', badgeStyle: 'dragon',
});
addMove({
  actor: 'left', moveName: 'Waterfall', moveType: 'Water', power: '80 BP',
  vfx: 'waterfall_drop', color: '#0284c7', accentColor: '#bae6fd',
  shoutText: 'Push back with Waterfall!',
  damage: 82, hpAfter: 219, effectiveness: 'weak', badgeText: 'RESISTED', badgeStyle: 'ice',
});

startTurn(8);
addMove({
  actor: 'right', moveName: 'Sludge Bomb', moveType: 'Poison', power: '90 BP',
  vfx: 'projectile_burst', color: '#9333ea', accentColor: '#e9d5ff',
  shoutText: 'Keep the pressure on — Sludge Bomb!',
  damage: 90, hpAfter: 91, effectiveness: 'normal', cameraStyle: 'wide',
});
addMove({
  actor: 'left', moveName: 'Waterfall', moveType: 'Water', power: '80 BP',
  vfx: 'waterfall_drop', color: '#0284c7', accentColor: '#bae6fd',
  shoutText: 'Chip it down, Gyarados — Waterfall!',
  damage: 82, hpAfter: 137, effectiveness: 'weak', cameraStyle: 'wide',
});

// Turn 9: Tentacruel KOs Gyarados (5-5!) -> Lance sends Aerodactyl (296 Spe)
startTurn(9);
addMove({
  actor: 'right', moveName: 'Sludge Bomb', moveType: 'Poison', power: '90 BP',
  vfx: 'projectile_burst', color: '#9333ea', accentColor: '#e9d5ff',
  shoutText: 'End it here — Sludge Bomb!',
  damage: 92, hpAfter: 0, ko: true, badgeText: '5-5 TIED!', badgeStyle: 'ko',
});
addSwitch({
  side: 'left', toIndex: 2, fromFaint: true,
  shoutText: 'Take the skies, Aerodactyl!',
  toast: 'LANCE SENT OUT AERODACTYL!',
});

// Turn 10: Aerodactyl (296 Spe) Thunder Fang KOs Tentacruel (5-4 Lance!) -> Wailord returns
startTurn(10);
addMove({
  actor: 'left', moveName: 'Thunder Fang', moveType: 'Electric', power: '65 BP',
  vfx: 'slash_flurry', meleeDash: true, sfx: 'thunder_fang', color: '#eab308', accentColor: '#fef08a',
  shoutText: 'Outspeed it, Aerodactyl — Thunder Fang!',
  damage: 153, hpAfter: 0, effectiveness: 'super', ko: true, badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'gold',
});
addSwitch({
  side: 'right', toIndex: 0, fromFaint: true,
  shoutText: 'Wailord, summon the storm once more!',
  toast: 'WALLACE SENT OUT WAILORD!',
});

// Turn 11: Aerodactyl Thunder Fang chips Wailord -> Wailord sets Rain Dance #2!
startTurn(11);
addMove({
  actor: 'left', moveName: 'Thunder Fang', moveType: 'Electric', power: '65 BP',
  vfx: 'slash_flurry', meleeDash: true, sfx: 'thunder_fang', color: '#eab308', accentColor: '#fef08a',
  shoutText: 'Strike before it moves — Thunder Fang!',
  damage: 200, hpAfter: 174, effectiveness: 'super', badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'gold',
});
const rain2Move = addMove({
  actor: 'right', target: 'right', moveName: 'Rain Dance', moveType: 'Water', power: 'WEATHER',
  vfx: 'stat_boost', color: '#38bdf8', accentColor: '#bae6fd',
  shoutText: 'One final torrent — Rain Dance!',
  toast: 'RAIN POURED DOWN AGAIN! (5 TURNS)', cameraStyle: 'weather',
});
const rain2Event = {
  type: 'weather', weather: 'rain', startSec: rain2Move.fxStartSec, endSec: 0,
  label: 'RAIN • SWIFT SWIM', totalTurns: 5, startTurn: 11,
};
events.push(rain2Event);

// Turn 12: Aerodactyl KOs Wailord (5-3 Lance!) -> Swift Swim Ludicolo enters (352 Spe!)
startTurn(12);
addMove({
  actor: 'left', moveName: 'Thunder Fang', moveType: 'Electric', power: '65 BP',
  vfx: 'slash_flurry', meleeDash: true, sfx: 'thunder_fang', color: '#eab308', accentColor: '#fef08a',
  shoutText: 'Bring down the giant — Thunder Fang!',
  damage: 200, hpAfter: 0, effectiveness: 'super', ko: true, badgeText: '5-3 LANCE!', badgeStyle: 'ko',
});
addSwitch({
  side: 'right', toIndex: 3, fromFaint: true,
  shoutText: 'Dance in the rain, Ludicolo!',
  toast: 'WALLACE SENT OUT LUDICOLO! (352 SPE)',
});

// Turn 13: Lance reads Swift Swim Surf OHKO & pivots Aerodactyl -> Dragonite II
startTurn(13);
addSwitch({
  side: 'left', toIndex: 3, fromFaint: false,
  shoutText: 'Pull back, Aerodactyl! Dragonite, weather the Surf!',
  toast: 'LANCE SWITCHED IN DRAGONITE!',
});
addMove({
  actor: 'right', moveName: 'Surf', moveType: 'Water', power: '90 BP',
  vfx: 'projectile_burst', color: '#2563eb', accentColor: '#bae6fd',
  shoutText: 'Full speed in the rain — Surf!',
  damage: 74, hpAfter: 249, effectiveness: 'weak', badgeText: 'SWIFT SWIM', badgeStyle: 'ice',
});

// Turn 14: Ludicolo Surf -> Dragonite II Thunder Wave (PAR!)
startTurn(14);
addMove({
  actor: 'right', moveName: 'Surf', moveType: 'Water', power: '90 BP',
  vfx: 'projectile_burst', color: '#2563eb', accentColor: '#bae6fd',
  shoutText: 'Crash through again — Surf!',
  damage: 74, hpAfter: 175, effectiveness: 'weak', cameraStyle: 'wide',
});
addMove({
  actor: 'left', target: 'right', moveName: 'Thunder Wave', moveType: 'Electric', power: 'STATUS',
  vfx: 'thunder_wave', sfx: 'thunder_wave', color: '#facc15', accentColor: '#fef9c3',
  shoutText: 'Shut down its speed — Thunder Wave!',
  applyStatus: 'PAR', toast: 'LUDICOLO WAS PARALYZED!',
});

// Turn 15: Wallace uses Full Restore #1 (cures PAR!) -> Dragonite II punishes with Dragon Rush (-204)
startTurn(15);
addFullRestore({
  side: 'right',
  shoutText: 'Full Restore! Shake off that paralysis, Ludicolo!',
  toast: 'WALLACE USED FULL RESTORE! (1 LEFT)',
});
addMove({
  actor: 'left', moveName: 'Dragon Rush', moveType: 'Dragon', power: '100 BP',
  vfx: 'dragon_charge', color: '#6366f1', accentColor: '#e879f9',
  shoutText: 'Punish the heal — Dragon Rush!',
  damage: 204, hpAfter: 97, effectiveness: 'normal', badgeText: 'PUNISHED HEAL!', badgeStyle: 'dragon',
});

actMarks.act2End = r3(t);
actMarks.act3Start = r3(t);

// =========================================================================
// ACT 3: MODERN SPLIT TRAP, FULL RESTORE ENDGAME & ACE CLIMAX (Turns 16–30)
// =========================================================================

// Turn 16: Ludicolo Surf -> Dragonite II KOs Ludicolo (5-2!) -> Rain #2 ends -> Wallace Gyarados
startTurn(16);
addMove({
  actor: 'right', moveName: 'Surf', moveType: 'Water', power: '90 BP',
  vfx: 'projectile_burst', color: '#2563eb', accentColor: '#bae6fd',
  shoutText: 'One more wave, Ludicolo — Surf!',
  damage: 74, hpAfter: 101, effectiveness: 'weak', cameraStyle: 'wide',
});
addMove({
  actor: 'left', moveName: 'Dragon Rush', moveType: 'Dragon', power: '100 BP',
  vfx: 'dragon_charge', color: '#6366f1', accentColor: '#e879f9',
  shoutText: 'Sweep it aside — Dragon Rush!',
  damage: 204, hpAfter: 0, ko: true, badgeText: '5-2 LANCE!', badgeStyle: 'ko', cameraStyle: 'low',
});
rain2Event.endSec = r3(t - 0.15);
events.push({ type: 'toast', startSec: r3(t - 0.1), endSec: r3(t + 1.55), text: 'THE RAIN STOPPED!', color: '#94a3b8', icon: 'warn' });
addSwitch({
  side: 'right', toIndex: 4, fromFaint: true,
  shoutText: 'Hold the line, Gyarados!',
  toast: 'WALLACE SENT OUT GYARADOS!',
});
addAbility({
  side: 'right', targetSide: 'left',
  subtitle: "GYARADOS'S ABILITY",
  title: 'INTIMIDATE',
  effect: "DRAGONITE'S ATTACK FELL!",
  statChanges: [{ stat: 'ATK', delta: -1 }],
  popupText: '▼ ATK',
  dur: 2.0,
});

// Turn 17: Wallace Gyarados Special Hyper Beam (Gen 4 Split Trap!) -> Dragonite II survives at 23 HP
startTurn(17);
addMove({
  actor: 'right', moveName: 'Hyper Beam', moveType: 'Normal', power: '150 BP',
  vfx: 'beam', color: '#f59e0b', accentColor: '#fef08a', originY: 1.08, originXOff: 0.95,
  shoutText: 'Blast through it, Gyarados — Hyper Beam!',
  damage: 78, hpAfter: 23, effectiveness: 'normal', badgeText: 'SPECIAL SPLIT', badgeStyle: 'gold',
  toast: 'GYARADOS MUST RECHARGE!',
  freeze: {
    dur: 3.8,
    tag: 'GEN 4 PHYSICAL/SPECIAL SPLIT',
    title: "WALLACE'S GYARADOS CAN'T TOUCH FLYING-TYPES!",
    accent: '#f59e0b',
    chips: [
      { label: 'EARTHQUAKE', value: 'IMMUNE', tone: 'damage' },
      { label: 'HYPER BEAM', value: '156 SpA', tone: 'warn' },
      { label: 'DAMAGE', value: 'ONLY -78', tone: 'final' },
    ],
    note: 'With only Earthquake as a physical move, Dragon Dance is useless against Lance’s 6 Flying-types.',
  },
});
addMove({
  actor: 'left', moveName: 'Dragon Rush', moveType: 'Dragon', power: '100 BP',
  vfx: 'dragon_charge', color: '#6366f1', accentColor: '#e879f9',
  shoutText: 'Strike back while you stand — Dragon Rush!',
  damage: 124, hpAfter: 207, effectiveness: 'normal',
});

// Turn 18: Lance pivots Aerodactyl on recharge turn -> 4x Thunder Fang KO (5-1 Lance!) -> MILOTIC ENTERS!
startTurn(18);
addSwitch({
  side: 'left', toIndex: 2, fromFaint: false,
  shoutText: 'Free switch on the recharge! Aerodactyl, finish it!',
  toast: 'LANCE SWITCHED IN AERODACTYL!',
});
addMove({
  actor: 'left', moveName: 'Thunder Fang', moveType: 'Electric', power: '65 BP',
  vfx: 'slash_flurry', meleeDash: true, sfx: 'thunder_fang', color: '#eab308', accentColor: '#fef08a',
  shoutText: 'Four times super effective — Thunder Fang!',
  damage: 263, hpAfter: 0, effectiveness: 'quad', ko: true, badgeText: '4× SUPER EFFECTIVE!', badgeStyle: 'ko',
});

addSwitch({
  side: 'right', toIndex: 5, fromFaint: true,
  shoutText: 'Five remain, and it ends with elegance. Go, Milotic!',
  toast: "WALLACE'S FINAL ACE — MILOTIC!",
});

// Turn 19: Aerodactyl Thunder Fang -> Milotic Surf (-272 -> 29 HP)
startTurn(19);
addMove({
  actor: 'left', moveName: 'Thunder Fang', moveType: 'Electric', power: '65 BP',
  vfx: 'slash_flurry', meleeDash: true, sfx: 'thunder_fang', color: '#eab308', accentColor: '#fef08a',
  shoutText: 'Keep up the voltage — Thunder Fang!',
  damage: 132, hpAfter: 199, effectiveness: 'super', badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'gold',
});
addMove({
  actor: 'right', moveName: 'Surf', moveType: 'Water', power: '90 BP',
  vfx: 'projectile_burst', color: '#2563eb', accentColor: '#bae6fd',
  shoutText: 'Wash it from the sky — Surf!',
  damage: 272, hpAfter: 29, effectiveness: 'super', badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'ice',
});

// Turn 20: Aerodactyl pops Milotic's Sitrus Berry (+82 -> 149 HP) -> Milotic Surf KOs Aerodactyl (4-1)
startTurn(20);
addMove({
  actor: 'left', moveName: 'Thunder Fang', moveType: 'Electric', power: '65 BP',
  vfx: 'slash_flurry', meleeDash: true, sfx: 'thunder_fang', color: '#eab308', accentColor: '#fef08a',
  shoutText: 'One more strike, Aerodactyl — Thunder Fang!',
  damage: 132, hpAfter: 67, effectiveness: 'super',
  afterProc: {
    variant: 'berry', healAmount: 82, hpAfter: 149,
    toast: 'MILOTIC ATE ITS SITRUS BERRY! (+82 HP)', color: '#4ade80', icon: 'berry',
  },
});
addMove({
  actor: 'right', moveName: 'Surf', moveType: 'Water', power: '90 BP',
  vfx: 'projectile_burst', color: '#2563eb', accentColor: '#bae6fd',
  shoutText: 'One down, four to go — Surf!',
  damage: 272, hpAfter: 0, effectiveness: 'super', ko: true, badgeText: '4-1 LANCE', badgeStyle: 'ko',
});

// Turn 21: Lance sends Charizard -> Air Slash chips Milotic to 69 -> Wallace burns Full Restore #2!
startTurn(21);
addSwitch({
  side: 'left', toIndex: 4, fromFaint: true,
  shoutText: 'Pressure it with speed, Charizard!',
  toast: 'LANCE SENT OUT CHARIZARD!',
});
addMove({
  actor: 'left', moveName: 'Air Slash', moveType: 'Flying', power: '75 BP',
  vfx: 'slash_flurry', color: '#38bdf8', accentColor: '#f8fafc', meleeDash: true,
  shoutText: 'Cut it down, Charizard — Air Slash!',
  damage: 80, hpAfter: 69, effectiveness: 'normal',
});
addFullRestore({
  side: 'right',
  shoutText: 'My final Full Restore! Rise back to perfection, Milotic!',
  toast: 'WALLACE USED FULL RESTORE! (0 LEFT)',
});

// Turn 22–24: Charizard Air Slash -> Milotic Surf -> Optimal Recover Setup -> Surf KO (3-1)
startTurn(22);
addMove({
  actor: 'left', moveName: 'Air Slash', moveType: 'Flying', power: '75 BP',
  vfx: 'slash_flurry', color: '#38bdf8', accentColor: '#f8fafc', meleeDash: true,
  shoutText: 'Keep chipping away — Air Slash!',
  damage: 80, hpAfter: 251, effectiveness: 'normal', cameraStyle: 'wide',
});
addMove({
  actor: 'right', moveName: 'Surf', moveType: 'Water', power: '90 BP',
  vfx: 'projectile_burst', color: '#2563eb', accentColor: '#bae6fd',
  shoutText: 'Douse those flames — Surf!',
  damage: 246, hpAfter: 51, effectiveness: 'super', badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'ice',
});

startTurn(23);
addMove({
  actor: 'left', moveName: 'Air Slash', moveType: 'Flying', power: '75 BP',
  vfx: 'slash_flurry', color: '#38bdf8', accentColor: '#f8fafc', meleeDash: true,
  shoutText: 'Do not give it room to breathe — Air Slash!',
  damage: 80, hpAfter: 171, effectiveness: 'normal', cameraStyle: 'wide',
});
addMove({
  actor: 'right', target: 'right', moveName: 'Recover', moveType: 'Normal', power: 'HEAL',
  vfx: 'heal_or_sash', color: '#22d3ee', accentColor: '#e0f2fe',
  shoutText: 'Recover before the Dragons arrive!',
  healAmount: 160, hpAfter: 331, toast: 'MILOTIC RESTORED ITS HEALTH!',
});

startTurn(24);
addMove({
  actor: 'left', moveName: 'Air Slash', moveType: 'Flying', power: '75 BP',
  vfx: 'slash_flurry', color: '#38bdf8', accentColor: '#f8fafc', meleeDash: true,
  shoutText: 'Give it everything, Charizard — Air Slash!',
  damage: 80, hpAfter: 251, effectiveness: 'normal', cameraStyle: 'wide',
});
addMove({
  actor: 'right', moveName: 'Surf', moveType: 'Water', power: '90 BP',
  vfx: 'projectile_burst', color: '#2563eb', accentColor: '#bae6fd',
  shoutText: 'Now bring out the Dragons — Surf!',
  damage: 246, hpAfter: 0, effectiveness: 'super', ko: true, badgeText: '3-1 LANCE', badgeStyle: 'ko',
});

// Turn 25: Triple-Dragonite Gauntlet — Dragonite II (23 HP) falls to Ice Beam!
startTurn(25);
addSwitch({
  side: 'left', toIndex: 3, fromFaint: true,
  shoutText: 'Back into the fray, Dragonite!',
  toast: 'LANCE SENT OUT DRAGONITE II! (23 HP)',
});
addMove({
  actor: 'right', moveName: 'Ice Beam', moveType: 'Ice', power: '90 BP',
  vfx: 'beam', color: '#06b6d4', accentColor: '#bae6fd', originY: 2.58, originXOff: 0.65,
  shoutText: 'Outsped — Ice Beam!',
  damage: 284, hpAfter: 0, effectiveness: 'quad', ko: true, badgeText: '4× SUPER EFFECTIVE!', badgeStyle: 'ko',
});

// Turn 26–27: Dragonite I (163 HP) -> Lance Full Restore #1 -> 2-Turn Ice Beam KO (1-1!)
startTurn(26);
addSwitch({
  side: 'left', toIndex: 1, fromFaint: true,
  shoutText: 'Hold fast, Dragonite!',
  toast: 'LANCE SENT OUT DRAGONITE I! (163 HP)',
});
addFullRestore({
  side: 'left',
  shoutText: 'Full Restore! Hang in there, Dragonite!',
  toast: 'LANCE USED FULL RESTORE! (1 LEFT)',
});
addMove({
  actor: 'right', moveName: 'Ice Beam', moveType: 'Ice', power: '90 BP',
  vfx: 'beam', color: '#06b6d4', accentColor: '#bae6fd', originY: 2.58, originXOff: 0.65,
  shoutText: 'Freeze through the heal — Ice Beam!',
  damage: 284, hpAfter: 39, effectiveness: 'quad', badgeText: '4× SUPER EFFECTIVE!', badgeStyle: 'ice',
});

startTurn(27);
addMove({
  actor: 'right', moveName: 'Ice Beam', moveType: 'Ice', power: '90 BP',
  vfx: 'beam', color: '#06b6d4', accentColor: '#bae6fd', originY: 2.58, originXOff: 0.65,
  shoutText: 'One dragon left — Ice Beam!',
  damage: 284, hpAfter: 0, effectiveness: 'quad', ko: true, badgeText: '1-1 FINAL ACE!', badgeStyle: 'ko',
});

// Turn 28: FINAL 1v1 ACE SHOWDOWN — Ace Dragonite (323 HP, FR 1/2) vs Milotic (251 HP, FR 0/2)
startTurn(28);
addSwitch({
  side: 'left', toIndex: 5, fromFaint: true,
  shoutText: 'It all comes down to my Ace! Outrage everything, Dragonite!',
  toast: "LANCE'S FINAL ACE — DRAGONITE!",
});
addMove({
  actor: 'right', moveName: 'Ice Beam', moveType: 'Ice', power: '90 BP',
  vfx: 'beam', color: '#06b6d4', accentColor: '#bae6fd', originY: 2.58, originXOff: 0.65,
  shoutText: 'Speed decides this! Ice Beam!',
  damage: 284, hpAfter: 39, effectiveness: 'quad', badgeText: '4× SUPER EFFECTIVE!', badgeStyle: 'ice',
});
addMove({
  actor: 'left', moveName: 'Outrage', moveType: 'Dragon', power: '120 BP',
  vfx: 'outrage_barrage', color: '#dc2626', accentColor: '#fde047',
  shoutText: 'End this sweep right now — Outrage!',
  damage: 220, hpAfter: 31, effectiveness: 'normal', badgeText: 'SURVIVED AT 31 HP!', badgeStyle: 'dragon',
  freeze: {
    dur: 4.0,
    tag: 'THE 1-POINT BASE SPEED CHECKMATE',
    title: 'MILOTIC SURVIVES OUTRAGE AT 31 HP!',
    accent: '#38bdf8',
    chips: [
      { label: 'RECOVER SETUP', value: '251 HP', tone: 'heal' },
      { label: 'OUTRAGE', value: '-220 DMG', tone: 'damage' },
      { label: 'MILOTIC LEFT', value: '31 HP', tone: 'warn' },
      { label: 'SPEED EDGE', value: '198 vs 196', tone: 'final' },
    ],
    note: 'Healing against Charizard left Milotic with 31 HP to spare — now 198 Speed beats Lance’s final Full Restore.',
  },
});

// Turn 29: Lance burns final Full Restore #2 -> Ice Beam drops Ace back to 39 HP!
startTurn(29);
addFullRestore({
  side: 'left',
  shoutText: 'My last Full Restore! We will not fall at Indigo Plateau!',
  toast: 'LANCE USED FULL RESTORE! (0 LEFT)',
});
addMove({
  actor: 'right', moveName: 'Ice Beam', moveType: 'Ice', power: '90 BP',
  vfx: 'beam', color: '#06b6d4', accentColor: '#bae6fd', originY: 2.58, originXOff: 0.65,
  shoutText: 'Not even a Full Restore saves it — Ice Beam!',
  damage: 284, hpAfter: 39, effectiveness: 'quad', badgeText: 'BACK TO 39 HP!', badgeStyle: 'ice',
});

// Turn 30: FINAL BLOW — Wallace's Milotic Finisher Vertical Cut-In -> ICE BEAM KO (OTS + Slow-Mo Hitstun!)
startTurn(30);
addMove({
  actor: 'right', moveName: 'Ice Beam', moveType: 'Ice', power: '90 BP',
  vfx: 'beam', color: '#06b6d4', accentColor: '#bae6fd', originY: 2.58, originXOff: 0.65,
  shoutText: 'Take the crown of Indigo Plateau — Ice Beam!',
  damage: 284, hpAfter: 0, effectiveness: 'quad', ko: true,
  badgeText: '1V5 REVERSE SWEEP!', badgeStyle: 'ko',
  isFinisher: true,
  cutin: {
    eyebrow: 'FINAL BLOW • 1V5 REVERSE SWEEP',
    title: 'ICE BEAM!',
    subtitle: 'WALLACE ADVANCES TO SEMIFINAL 1',
    color: '#06b6d4',
    bg: 'linear-gradient(180deg,#041326,#0284c7 50%,#082f49)',
    trainerBg: 'linear-gradient(180deg,#082f49,#0369a1 52%,#041326)',
    glow: 'rgba(56,189,248,0.95)',
  },
});

// =========================================================================
// CAMERA RULE PASS: Every 3rd use of same skill (or 2nd if max 2), every KO
// last-hit move, beam shoots, and the Final Blow -> Smooth Over-the-Shoulder!
// Routine idle turns stay steady & zoomed-out (no random panning/tilting).
// =========================================================================
const moveTotalUses = new Map();
for (const ev of events) {
  if (ev.type === 'move' && ev.vfx !== 'stat_boost' && ev.vfx !== 'heal_or_sash') {
    const key = `${ev.actor}|${ev.moveName}`;
    moveTotalUses.set(key, (moveTotalUses.get(key) || 0) + 1);
  }
}
const moveSeenUses = new Map();
for (const ev of events) {
  if (ev.type === 'move' && ev.vfx !== 'stat_boost' && ev.vfx !== 'heal_or_sash') {
    const key = `${ev.actor}|${ev.moveName}`;
    const n = (moveSeenUses.get(key) || 0) + 1;
    moveSeenUses.set(key, n);
    const total = moveTotalUses.get(key) || 1;
    const hitRule = n % 3 === 0 || (total === 2 && n === 2);
    const isKo = Boolean(ev.hits?.[0]?.ko);
    const isFin = Boolean(ev.isFinisher);
    const isBeam = ev.vfx === 'beam';
    if (hitRule || isKo || isFin || isBeam) {
      const otsPreset = ev.actor === 'left' ? 'ots_left' : 'ots_right';
      const camStart = r3(Math.max(ev._camStart, ev._camCursor - 0.55));
      const camEnd = isFin ? r3(ev._camEnd + 0.15) : ev._camEnd;
      cam(otsPreset, camStart, camEnd, { cut: false, transitionSec: 0.55, outSec: 0.62 });
    }
  }
  delete ev._camStart;
  delete ev._camCursor;
  delete ev._camEnd;
  delete ev._camStyle;
}

// Winner Announcement: Pan smoothly back to heroic FRONT VIEW of Wallace & Milotic!
const winStart = r3(t + 0.45);
const totalDuration = r3(winStart + 6.8);
cam('winner_right', r3(winStart - 0.45), totalDuration, { cut: false, transitionSec: 0.85, outSec: 0.1 });
cameraCues.sort((a, b) => a.startSec - b.startSec);
actMarks.act3End = totalDuration;

const battleJson = {
  id: 'ep1_qf1_lance_vs_wallace_6v6',
  title: 'EP1: Quarterfinal 1 — Lance vs. Wallace (Full 6v6)',
  roundLabel: 'QF1 • FULL 6V6 • INDIGO DRAGON CHAMBER',
  arena: 'indigo_dragon_chamber',
  dualMovesets: true,
  vsIntro: {
    startSec: 0,
    endSec: VS_END,
    ribbon: 'QUARTERFINAL 1 • 6V6 CHAMPIONSHIP',
    leftName: 'Champion Lance',
    leftRole: 'DRAGON MASTER',
    leftImage: './assets/sprites/lance_vs.png',
    leftAceImage: './assets/artwork/dragonite.png',
    leftAceName: 'ACE DRAGONITE',
    leftAceFlip: true,
    leftTeam: [
      { name: 'GYARADOS', image: './assets/artwork/gyarados.png' },
      { name: 'DNITE I', image: './assets/artwork/dragonite.png' },
      { name: 'AERODACTYL', image: './assets/artwork/aerodactyl.png' },
      { name: 'DNITE II', image: './assets/artwork/dragonite.png' },
      { name: 'CHARIZARD', image: './assets/artwork/charizard.png' },
    ],
    rightName: 'Champion Wallace',
    rightRole: 'HOENN CHAMPION',
    rightImage: './assets/sprites/wallace_vs.png',
    rightAceImage: './assets/artwork/milotic.png',
    rightAceName: 'ACE MILOTIC',
    rightAceFlip: false,
    rightTeam: [
      { name: 'WAILORD', image: './assets/artwork/wailord.png' },
      { name: 'WHISCASH', image: './assets/artwork/whiscash.png' },
      { name: 'TENTACRUEL', image: './assets/artwork/tentacruel.png' },
      { name: 'LUDICOLO', image: './assets/artwork/ludicolo.png' },
      { name: 'GYARADOS', image: './assets/artwork/gyarados.png' },
    ],
  },
  durationSec: totalDuration,
  bgm: 'Lance Battle Theme - Epic Remix.mp3',
  bgmVolume: 0.52,
  camera: {
    allowPreSweepCues: true,
    sweepStartSec: r3(VS_END + 9.15),
    sweepEndSec: r3(VS_END + 11.65),
    tiltShiftBlurPx: 1.45,
    focusY: 0.47,
    focusBand: 0.17,
    vignette: 0.42,
  },
  intro: {
    hpInSec: r3(VS_END + 11.65),
    typeInSec: r3(VS_END + 12.05),
  },
  trainerIntroActions: [
    { side: 'left', startSec: r3(VS_END + 0.55), endSec: r3(VS_END + 2.15) },
    { side: 'right', startSec: r3(VS_END + 3.35), endSec: r3(VS_END + 4.95) },
  ],
  sides: {
    left: {
      bagItems: 2,
      bagItemName: 'FULL RESTORE',
      trainer: {
        id: 'lance', name: 'Champion Lance',
        sources: trainerSources('lance'),
        actionSources: ['./assets/sprites/lance_anim.gif'],
        height: 2.75, x: -6.2, y: 0.03, z: 0.9,
        moveTo: { x: -7.1, z: -1.1 }, walkBob: 0.08, walkSteps: 7,
        throwDir: 1, flipX: false, partyCount: 6, ballType: 'pokeball',
      },
      team: LANCE_TEAM,
    },
    right: {
      bagItems: 2,
      bagItemName: 'FULL RESTORE',
      trainer: {
        id: 'wallace', name: 'Champion Wallace',
        sources: trainerSources('wallace'),
        actionSources: ['./assets/sprites/wallace_anim.gif'],
        height: 2.75, x: 6.2, y: 0.03, z: 0.9,
        moveTo: { x: 7.1, z: -1.1 }, walkBob: 0.08, walkSteps: 7,
        throwDir: -1, flipX: false, partyCount: 6, ballType: 'pokeball',
      },
      team: WALLACE_TEAM,
    },
  },
  events,
  cameraCues,
  acts: [
    { id: 'act1', label: 'Act 1: Opening Clash', startSec: actMarks.act1Start, endSec: actMarks.act1End },
    { id: 'act2', label: 'Act 2: Mid-Game Pivots & Weather Shifts', startSec: actMarks.act2Start, endSec: actMarks.act2End },
    { id: 'act3', label: 'Act 3: Endgame & Final Blow', startSec: actMarks.act3Start, endSec: actMarks.act3End },
  ],
  winnerBanner: {
    startSec: winStart,
    side: 'right',
    pokemonId: 'wallace_milotic',
    crySlot: 'cry_milotic',
    confetti: true,
    duckBgm: true,
    subtitle: 'QUARTERFINAL 1 COMPLETE • FULL 6V6',
    title: "QF1 WINNER — CHAMPION WALLACE'S MILOTIC",
    detail: '1V5 REVERSE SWEEP • SURVIVED OUTRAGE AT 31 / 331 HP',
    nextMatch: 'UP NEXT • QUARTERFINAL 2: STEVEN VS. DIANTHA',
    accent: '#38bdf8',
  },
};

const outPath = path.resolve(process.cwd(), 'battles/ep1_qf1_lance_vs_wallace_6v6.json');
fs.writeFileSync(outPath, JSON.stringify(battleJson, null, 2));

console.log(`Generated: ${outPath}`);
console.log(`Total Duration: ${totalDuration}s (${Math.round(totalDuration * 60)} frames @ 60fps) | PACE=${PACE}`);
console.log(`Events: ${events.length} | PBR Camera Cues: ${cameraCues.length}`);
console.log('\n--- EP1 Full Video Flow Render Commands (Opening + 3-Act Battle) ---');
console.log(`node render-ep1-intro.mjs --fps=60 --audio=assets/audio/script.mp3 --out=output/ep1_00_opening.mp4`);
console.log(`node render.mjs --battle=battles/ep1_qf1_lance_vs_wallace_6v6.json --aspect=16:9 --fps=60 --start=${actMarks.act1Start} --end=${actMarks.act1End} --out=output/ep1_01_act1.mp4`);
console.log(`node render.mjs --battle=battles/ep1_qf1_lance_vs_wallace_6v6.json --aspect=16:9 --fps=60 --start=${actMarks.act2Start} --end=${actMarks.act2End} --out=output/ep1_02_act2.mp4`);
console.log(`node render.mjs --battle=battles/ep1_qf1_lance_vs_wallace_6v6.json --aspect=16:9 --fps=60 --start=${actMarks.act3Start} --end=${actMarks.act3End} --out=output/ep1_03_act3.mp4`);