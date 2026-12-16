import fs from 'node:fs';
import path from 'node:path';

const PACE = 1.4;
const VS_END = 5.6;

const r3 = (n) => Number(n.toFixed(3));
const pSec = (n) => r3(n * PACE);

const localAnim = (name, dex) => [
  `./assets/sprites/${name}_anim.gif`,
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${dex}.gif`,
];

// =========================================================================
// 1. CANONICAL 6v6 QUARTERFINAL 2 ROSTERS (STEVEN STONE vs. DIANTHA)
//    All Lv.100 Neutral 0-EV 31-IV canonical stats (HP = 2*Base+141, SPE = 2*Base+36)
// =========================================================================
const STEVEN_TEAM = [
  {
    id: 'steven_skarmory', name: 'Skarmory', level: 100, gender: 'M', maxHp: 271, speed: 176, ability: 'Sturdy',
    types: ['Steel', 'Flying'], item: null, crySlot: 'cry_skarmory',
    sources: localAnim('skarmory', 227), height: 3.45, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#94a3b8', ringRadius: 1.45, flashColor: '#e2e8f0', ballType: 'ultraball',
    throw: { windupSec: r3(VS_END + 5.85), releaseSec: r3(VS_END + 6.15), landSec: r3(VS_END + 6.75), spawnSec: r3(VS_END + 6.92) },
    moves: [
      { name: 'Steel Wing', type: 'Steel', category: 'Physical', power: '70' },
      { name: 'Aerial Ace', type: 'Flying', category: 'Physical', power: '60' },
      { name: 'Spikes', type: 'Ground', category: 'Status', power: '—' },
      { name: 'Toxic', type: 'Poison', category: 'Status', power: '—' },
    ],
  },
  {
    id: 'steven_aggron', name: 'Aggron', level: 100, gender: 'M', maxHp: 281, speed: 136, ability: 'Sturdy',
    types: ['Steel', 'Rock'], item: null, crySlot: 'cry_aggron',
    sources: localAnim('aggron', 306), height: 3.85, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#cbd5e1', ringRadius: 1.55, flashColor: '#f8fafc', ballType: 'ultraball',
    moves: [
      { name: 'Iron Tail', type: 'Steel', category: 'Physical', power: '100' },
      { name: 'Stone Edge', type: 'Rock', category: 'Physical', power: '100' },
      { name: 'Earthquake', type: 'Ground', category: 'Physical', power: '100' },
      { name: 'Dragon Claw', type: 'Dragon', category: 'Physical', power: '80' },
    ],
  },
  {
    id: 'steven_armaldo', name: 'Armaldo', level: 100, gender: 'M', maxHp: 291, speed: 126, ability: 'Battle Armor',
    types: ['Rock', 'Bug'], item: null, crySlot: 'cry_armaldo',
    sources: localAnim('armaldo', 348), height: 3.55, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#38bdf8', ringRadius: 1.45, flashColor: '#bae6fd', ballType: 'ultraball',
    moves: [
      { name: 'X-Scissor', type: 'Bug', category: 'Physical', power: '80' },
      { name: 'Rock Blast', type: 'Rock', category: 'Physical', power: '75' },
      { name: 'Crush Claw', type: 'Normal', category: 'Physical', power: '75' },
      { name: 'Metal Claw', type: 'Steel', category: 'Physical', power: '50' },
    ],
  },
  {
    id: 'steven_claydol', name: 'Claydol', level: 100, gender: '', maxHp: 261, speed: 186, ability: 'Levitate',
    types: ['Ground', 'Psychic'], item: null, crySlot: 'cry_claydol',
    sources: localAnim('claydol', 344), height: 3.35, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#d97706', ringRadius: 1.4, flashColor: '#fde68a', ballType: 'ultraball',
    moves: [
      { name: 'Earth Power', type: 'Ground', category: 'Special', power: '90' },
      { name: 'Psychic', type: 'Psychic', category: 'Special', power: '90' },
      { name: 'Ancient Power', type: 'Rock', category: 'Special', power: '60' },
      { name: 'Light Screen', type: 'Psychic', category: 'Status', power: '—' },
    ],
  },
  {
    id: 'steven_cradily', name: 'Cradily', level: 100, gender: 'M', maxHp: 313, speed: 122, ability: 'Suction Cups',
    types: ['Rock', 'Grass'], item: null, crySlot: 'cry_cradily',
    sources: localAnim('cradily', 346), height: 3.45, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#22c55e', ringRadius: 1.45, flashColor: '#86efac', ballType: 'ultraball',
    moves: [
      { name: 'Giga Drain', type: 'Grass', category: 'Special', power: '75' },
      { name: 'Sludge Bomb', type: 'Poison', category: 'Special', power: '90' },
      { name: 'Ancient Power', type: 'Rock', category: 'Special', power: '60' },
      { name: 'Confuse Ray', type: 'Ghost', category: 'Status', power: '—' },
    ],
  },
  {
    id: 'steven_metagross', name: 'Metagross', tag: 'ACE', level: 100, gender: '', maxHp: 301, speed: 176, ability: 'Clear Body',
    types: ['Steel', 'Psychic'], item: 'Metagrossite', itemKind: 'sash', role: 'CHAMPION ACE', crySlot: 'cry_metagross',
    sources: localAnim('metagross', 376), height: 3.35, x: -3.2, z: 0.55, flipX: true,
    ringColor: '#38bdf8', ringRadius: 1.55, flashColor: '#bae6fd', ballType: 'ultraball',
    mega: {
      name: 'Mega Metagross',
      tag: 'MEGA',
      speed: 256,
      ability: 'Tough Claws',
      sources: ['./assets/sprites/megametagross_anim.gif'],
      height: 3.0,
      ringColor: '#f472b6',
      flashColor: '#e0f2fe',
    },
    moves: [
      { name: 'Meteor Mash', type: 'Steel', category: 'Physical', power: '90' },
      { name: 'Zen Headbutt', type: 'Psychic', category: 'Physical', power: '80' },
      { name: 'Bullet Punch', type: 'Steel', category: 'Physical', power: '40' },
      { name: 'Giga Impact', type: 'Normal', category: 'Physical', power: '150' },
    ],
  },
];

const DIANTHA_TEAM = [
  {
    id: 'diantha_hawlucha', name: 'Hawlucha', level: 100, gender: 'M', maxHp: 297, speed: 272, ability: 'Limber',
    types: ['Fighting', 'Flying'], item: null, crySlot: 'cry_hawlucha',
    sources: localAnim('hawlucha', 701), height: 2.95, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#ef4444', ringRadius: 1.35, flashColor: '#fca5a5', ballType: 'pokeball',
    throw: { windupSec: r3(VS_END + 7.45), releaseSec: r3(VS_END + 7.75), landSec: r3(VS_END + 8.35), spawnSec: r3(VS_END + 8.52) },
    moves: [
      { name: 'Flying Press', type: 'Fighting', category: 'Physical', power: '100' },
      { name: 'Swords Dance', type: 'Normal', category: 'Status', power: '—' },
      { name: 'X-Scissor', type: 'Bug', category: 'Physical', power: '80' },
      { name: 'Poison Jab', type: 'Poison', category: 'Physical', power: '80' },
    ],
  },
  {
    id: 'diantha_aurorus', name: 'Aurorus', level: 100, gender: 'F', maxHp: 387, speed: 152, ability: 'Refrigerate',
    types: ['Rock', 'Ice'], item: null, crySlot: 'cry_aurorus',
    sources: localAnim('aurorus', 699), height: 3.95, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#38bdf8', ringRadius: 1.55, flashColor: '#bae6fd', ballType: 'pokeball',
    moves: [
      { name: 'Thunder', type: 'Electric', category: 'Special', power: '110' },
      { name: 'Blizzard', type: 'Ice', category: 'Special', power: '110' },
      { name: 'Light Screen', type: 'Psychic', category: 'Status', power: '—' },
      { name: 'Reflect', type: 'Psychic', category: 'Status', power: '—' },
    ],
  },
  {
    id: 'diantha_goodra', name: 'Goodra', level: 100, gender: 'F', maxHp: 321, speed: 196, ability: 'Sap Sipper',
    types: ['Dragon'], item: null, crySlot: 'cry_goodra',
    sources: localAnim('goodra', 706), height: 3.85, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#a855f7', ringRadius: 1.5, flashColor: '#e9d5ff', ballType: 'pokeball',
    moves: [
      { name: 'Dragon Pulse', type: 'Dragon', category: 'Special', power: '85' },
      { name: 'Focus Blast', type: 'Fighting', category: 'Special', power: '120' },
      { name: 'Fire Blast', type: 'Fire', category: 'Special', power: '110' },
      { name: 'Muddy Water', type: 'Water', category: 'Special', power: '90' },
    ],
  },
  {
    id: 'diantha_gourgeist', name: 'Gourgeist', level: 100, gender: 'F', maxHp: 271, speed: 204, ability: 'Pickup',
    types: ['Ghost', 'Grass'], item: null, crySlot: 'cry_gourgeist',
    sources: localAnim('gourgeist', 711), height: 3.25, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#c026d3', ringRadius: 1.4, flashColor: '#f0abfc', ballType: 'pokeball',
    moves: [
      { name: 'Seed Bomb', type: 'Grass', category: 'Physical', power: '80' },
      { name: 'Phantom Force', type: 'Ghost', category: 'Physical', power: '90' },
      { name: 'Shadow Sneak', type: 'Ghost', category: 'Physical', power: '40' },
      { name: 'Trick-or-Treat', type: 'Ghost', category: 'Status', power: '—' },
    ],
  },
  {
    id: 'diantha_tyrantrum', name: 'Tyrantrum', level: 100, gender: 'M', maxHp: 305, speed: 178, ability: 'Strong Jaw',
    types: ['Rock', 'Dragon'], item: null, crySlot: 'cry_tyrantrum',
    sources: localAnim('tyrantrum', 697), height: 3.95, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#b91c1c', ringRadius: 1.55, flashColor: '#fca5a5', ballType: 'pokeball',
    moves: [
      { name: 'Head Smash', type: 'Rock', category: 'Physical', power: '150' },
      { name: 'Dragon Claw', type: 'Dragon', category: 'Physical', power: '80' },
      { name: 'Crunch', type: 'Dark', category: 'Physical', power: '80' },
      { name: 'Earthquake', type: 'Ground', category: 'Physical', power: '100' },
    ],
  },
  {
    id: 'diantha_gardevoir', name: 'Gardevoir', tag: 'ACE', level: 100, gender: 'F', maxHp: 277, speed: 196, ability: 'Trace',
    types: ['Psychic', 'Fairy'], item: 'Gardevoirite', itemKind: 'sash', role: 'CHAMPION ACE', crySlot: 'cry_gardevoir',
    sources: localAnim('gardevoir', 282), height: 3.45, x: 3.2, z: 0.55, flipX: false,
    ringColor: '#f472b6', ringRadius: 1.5, flashColor: '#fbcfe8', ballType: 'ultraball',
    mega: {
      name: 'Mega Gardevoir',
      tag: 'MEGA',
      speed: 236,
      ability: 'Pixilate',
      sources: ['./assets/sprites/megagardevoir_anim.gif'],
      height: 3.75,
      ringColor: '#ec4899',
      flashColor: '#fce7f3',
    },
    moves: [
      { name: 'Moonblast', type: 'Fairy', category: 'Special', power: '95' },
      { name: 'Psychic', type: 'Psychic', category: 'Special', power: '90' },
      { name: 'Shadow Ball', type: 'Ghost', category: 'Special', power: '80' },
      { name: 'Thunderbolt', type: 'Electric', category: 'Special', power: '90' },
    ],
  },
];

// =========================================================================
// 2. SEQUENTIAL TIMELINE BUILDER
// =========================================================================
const events = [];
const cameraCues = [];
const actMarks = { act1Start: 0, act1End: 0, act2Start: 0, act2End: 0, act3Start: 0, act3End: 0 };

function cam(preset, startSec, endSec, opts = {}) {
  cameraCues.push({
    preset,
    startSec: r3(startSec),
    endSec: r3(endSec),
    cut: Boolean(opts.cut),
    transitionSec: opts.transitionSec ?? 0.58,
    outSec: opts.outSec ?? 0.58,
  });
}

// Smooth Opening Trainer Spotlights -> Full Frame -> Pokéball Releases
cam('trainer_left', VS_END + 0.15, VS_END + 2.45, { cut: false, transitionSec: 0.45, outSec: 0.45 });
cam('trainer_right', VS_END + 2.95, VS_END + 5.15, { cut: false, transitionSec: 0.45, outSec: 0.45 });

let t = r3(VS_END + 11.4);

function startTurn(num) {
  events.push({ type: 'turn', turn: num, startSec: r3(t) });
}

function addSwitch({ side, toIndex, fromFaint = false, shoutText, toast, phaseLabel }) {
  const s = t;
  const swCam = side === 'left' ? 'switch_left' : 'switch_right';
  let recallStartSec = null;
  let recallEndSec = null;
  let releaseSec;

  if (fromFaint) {
    releaseSec = r3(s + pSec(0.85));
  } else {
    recallStartSec = r3(s + pSec(0.55));
    recallEndSec = r3(recallStartSec + 0.55);
    releaseSec = r3(recallEndSec + pSec(0.45));
  }

  const landSec = r3(releaseSec + 0.58);
  const spawnSec = r3(landSec + 0.16);
  const doneSec = r3(spawnSec + pSec(0.75));

  cam(swCam, s, r3(doneSec + 0.18), { cut: false, transitionSec: 0.55, outSec: 0.58 });

  events.push({
    type: 'switch',
    side,
    toIndex,
    fromFaint,
    startSec: r3(s),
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

function addMegaEvolve({ side, shoutText, toast, color = '#f472b6' }) {
  const s = t;
  const swCam = side === 'left' ? 'switch_left' : 'switch_right';
  const fxStart = r3(s + pSec(0.85));
  const swapSec = r3(fxStart + 1.10);
  const fxEnd = r3(swapSec + 1.15);

  cam(swCam, s, r3(fxEnd + pSec(0.35)), { cut: false, transitionSec: 0.52, outSec: 0.55 });

  events.push({
    type: 'mega_evolve',
    side,
    startSec: fxStart,
    swapSec,
    endSec: fxEnd,
    color,
    shout: shoutText ? { startSec: r3(s + 0.06), endSec: r3(swapSec + 0.2), text: shoutText } : null,
    toast,
    phaseLabel: toast,
  });
  t = r3(fxEnd + pSec(0.72));
}

function addFullRestore({ side, shoutText, toast, phaseLabel }) {
  const s = t;
  const swCam = side === 'left' ? 'switch_left' : 'switch_right';
  const fxStart = r3(s + pSec(1.25));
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

const KO_CUTIN_ART = {
  'Aerial Ace': './assets/cutins/qf2_skarmory_aerial_ace.jpg',
  'Thunder': './assets/cutins/qf2_aurorus_thunder.jpg',
  'Iron Tail': './assets/cutins/qf2_aggron_iron_tail.jpg',
  'Dragon Pulse': './assets/cutins/qf2_goodra_dragon_pulse.jpg',
  'Earth Power': './assets/cutins/qf2_claydol_earth_power.jpg',
  'Seed Bomb': './assets/cutins/qf2_gourgeist_seed_bomb.jpg',
  'Sludge Bomb': './assets/cutins/qf2_cradily_sludge_bomb.jpg',
  'Head Smash': './assets/cutins/qf2_tyrantrum_head_smash.jpg',
  'Meteor Mash': './assets/cutins/qf2_mega_metagross_meteor_mash.jpg',
};

function addMove({
  actor, target, moveName, moveType, power = '', vfx, color, accentColor, sfx,
  shoutText, damage, hpAfter, effectiveness = 'normal', badgeText, badgeStyle,
  immune = false, ko = false, isFinisher = false, cutin = null,
  statChanges = null, applyStatus = null, healAmount = null,
  afterProc = null, freeze = null, toast = null, meleeDash = false,
  originY = null, originXOff = null, cameraStyle = 'auto',
}) {
  const s = t;
  const targetSide = target || (vfx === 'stat_boost' || vfx === 'heal_or_sash' ? actor : (actor === 'left' ? 'right' : 'left'));

  const scanStart = r3(s);
  const lockSec = r3(s + pSec(0.45));
  const calloutLine = shoutText || `${moveName}!`;
  const shoutDur = pSec(1.42);
  const shout = { startSec: r3(s + 0.08), endSec: r3(s + 0.08 + shoutDur), text: calloutLine };

  let cursor = r3(s + pSec(1.36));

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
      subtitle: badgeText || (isRight ? 'DIANTHA STRIKES' : 'STEVEN STRIKES'),
      color: cHex,
      image: KO_CUTIN_ART[moveName] || null,
      bg: `linear-gradient(180deg, #060b18 0%, ${cHex} 50%, #060b18 100%)`,
      trainerBg: isRight
        ? 'linear-gradient(180deg, #500724 0%, #db2777 52%, #1f0a1a 100%)'
        : 'linear-gradient(180deg, #0f172a 0%, #38bdf8 52%, #082f49 100%)',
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

  if (vfx === 'thunder_bolt') {
    ev.startSec = r3(cursor);
    ev.chargeSec = r3(cursor);
    ev.strikeSec = r3(cursor + 0.34);
    const hitSec = r3(cursor + 0.44);
    ev.endSec = r3(hitSec + 1.15);
    ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
    endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
  } else if (vfx === 'ground_slam') {
    ev.startSec = r3(cursor);
    ev.jumpSec = r3(cursor);
    ev.slamSec = r3(cursor + 0.34);
    const hitSec = r3(cursor + 0.46);
    ev.endSec = r3(hitSec + 1.15);
    ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
    endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
  } else if (vfx === 'beam') {
    ev.startSec = r3(cursor);
    ev.chargeSec = r3(cursor);
    ev.fireSec = r3(cursor + 0.4);
    const hitSec = r3(cursor + 0.72);
    ev.endSec = r3(hitSec + 1.15);
    ev.hits = [{ hitSec, damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
    endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
  } else if (vfx === 'projectile_burst') {
    ev.startSec = r3(cursor);
    ev.fireSec = r3(cursor + 0.14);
    const hitSec = r3(cursor + 0.62);
    ev.endSec = r3(hitSec + 1.08);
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
    const hitSec = r3(cursor + 0.42);
    if (isFinisher) {
      ev.slowMo = { startSec: hitSec, endSec: r3(hitSec + 1.65), factor: 0.26 };
      ev.endSec = r3(hitSec + 2.15);
      ev.hits = [{ slashStart: r3(cursor + 0.12), hitSec, slashEnd: r3(hitSec + 1.45), damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec, true) }];
      endCursor = koEndCursor(hitSec, true);
    } else {
      ev.endSec = r3(hitSec + 0.98);
      ev.hits = [{ slashStart: r3(cursor + 0.12), hitSec, slashEnd: r3(hitSec + 0.72), damage, hpAfter, effectiveness, badgeText, badgeStyle, immune, ko, ...koFields(hitSec) }];
      endCursor = ko ? koEndCursor(hitSec) : r3(ev.endSec + pSec(0.55));
    }
  } else if (vfx === 'stat_boost') {
    ev.startSec = r3(cursor);
    ev.fxStart = r3(cursor + 0.1);
    ev.fxEnd = r3(cursor + 1.8);
    ev.endSec = ev.fxEnd;
    fxAnchorSec = ev.fxStart;
    if (statChanges) ev.statChanges = statChanges;
    endCursor = r3(ev.fxEnd + pSec(0.6));
  }
  ev._camEnd = r3(endCursor - 0.12);

  if (afterProc && ev.hits && ev.hits[0]) {
    const pStart = r3(ev.hits[0].hitSec + 1.05);
    const pEnd = r3(pStart + 1.55);
    ev.hits[0].afterProc = {
      ...afterProc,
      side: targetSide,
      fxStart: pStart,
      fxEnd: pEnd,
    };
    endCursor = Math.max(endCursor, r3(pEnd + pSec(0.5)));
  }

  ev.cubeEndSec = r3(endCursor - 0.18);
  events.push(ev);
  t = endCursor;

  if (freeze) {
    const fStart = r3(t + 0.25);
    const fEnd = r3(fStart + pSec(freeze.dur || 3.6));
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
// ACT 1: STEEL WALL VS. KALOS SPEED (Turns 1–6)
// =========================================================================
actMarks.act1Start = 0;

// Turn 1: Hawlucha Swords Dance (+2 ATK) -> Skarmory Aerial Ace (2x)
startTurn(1);
addMove({
  actor: 'right', target: 'right', moveName: 'Swords Dance', moveType: 'Normal', power: 'STATUS',
  vfx: 'stat_boost', color: '#ef4444', accentColor: '#fde047',
  shoutText: 'Set the stage, Hawlucha — Swords Dance!',
  statChanges: [{ stat: 'ATK', delta: 2 }], toast: "HAWLUCHA'S ATTACK ROSE SHARPLY!",
});
addMove({
  actor: 'left', moveName: 'Aerial Ace', moveType: 'Flying', power: '60 BP',
  vfx: 'slash_flurry', meleeDash: true, sfx: 'air_slash', color: '#38bdf8', accentColor: '#e0f2fe',
  shoutText: 'Clip its wings, Skarmory — Aerial Ace!',
  damage: 162, hpAfter: 135, effectiveness: 'super', badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'gold',
});

// Turn 2: +2 Hawlucha Flying Press -> Skarmory Aerial Ace KO #1 (FIRST BLOOD!)
startTurn(2);
addMove({
  actor: 'right', moveName: 'Flying Press', moveType: 'Fighting', power: '100 BP',
  vfx: 'dragon_charge', color: '#f97316', accentColor: '#fde047',
  shoutText: 'Dive from the rafters — Flying Press!',
  damage: 178, hpAfter: 93, effectiveness: 'normal', badgeText: '+2 ATK BOOST!', badgeStyle: 'gold',
});
addMove({
  actor: 'left', moveName: 'Aerial Ace', moveType: 'Flying', power: '60 BP',
  vfx: 'slash_flurry', meleeDash: true, sfx: 'air_slash', color: '#38bdf8', accentColor: '#e0f2fe',
  shoutText: 'Precision steel — Aerial Ace!',
  damage: 135, hpAfter: 0, effectiveness: 'super', ko: true, badgeText: 'FIRST BLOOD!', badgeStyle: 'ko',
});
addSwitch({
  side: 'right', toIndex: 1, fromFaint: true,
  shoutText: 'Step into the spotlight, Aurorus!',
  toast: 'DIANTHA SENT OUT AURORUS!',
});

// Turn 3: Skarmory Steel Wing (4x) -> Aurorus Thunder KO #2 (5-5 TIED!)
startTurn(3);
addMove({
  actor: 'left', moveName: 'Steel Wing', moveType: 'Steel', power: '70 BP',
  vfx: 'slash_flurry', meleeDash: true, color: '#94a3b8', accentColor: '#f8fafc',
  shoutText: 'Strike its crystal armor — Steel Wing!',
  damage: 232, hpAfter: 155, effectiveness: 'quad', badgeText: '4× SUPER EFFECTIVE!', badgeStyle: 'gold',
});
addMove({
  actor: 'right', moveName: 'Thunder', moveType: 'Electric', power: '110 BP',
  vfx: 'thunder_bolt', sfx: 'thunder', color: '#facc15', accentColor: '#fef9c3',
  shoutText: 'Shatter that steel — Thunder!',
  damage: 93, hpAfter: 0, effectiveness: 'super', ko: true, badgeText: '5-5 TIED!', badgeStyle: 'ko',
});
addSwitch({
  side: 'left', toIndex: 1, fromFaint: true,
  shoutText: 'Aggron, show them true iron might!',
  toast: 'STEVEN SENT OUT AGGRON!',
});

// Turn 4: Diantha Full Restore #1 on Aurorus -> Aggron Iron Tail (4x OHKO! KO #3 — 5-4 STEVEN!)
startTurn(4);
addFullRestore({
  side: 'right',
  shoutText: 'Encore performance — Full Restore, Aurorus!',
  toast: 'DIANTHA USED FULL RESTORE! (1 LEFT)',
});
addMove({
  actor: 'left', moveName: 'Iron Tail', moveType: 'Steel', power: '100 BP',
  vfx: 'slash_flurry', meleeDash: true, color: '#cbd5e1', accentColor: '#ffffff',
  shoutText: 'Crush right through the heal — Iron Tail!',
  damage: 387, hpAfter: 0, effectiveness: 'quad', ko: true, badgeText: '4× ONE-SHOT KO!', badgeStyle: 'ko',
});
addSwitch({
  side: 'right', toIndex: 2, fromFaint: true,
  shoutText: 'Melt that iron wall, Goodra!',
  toast: 'DIANTHA SENT OUT GOODRA!',
});

// Turn 5: Goodra Focus Blast (4x -> STURDY 1 HP!) -> Aggron Dragon Claw (2x)
startTurn(5);
addMove({
  actor: 'right', moveName: 'Focus Blast', moveType: 'Fighting', power: '120 BP',
  vfx: 'projectile_burst', color: '#f97316', accentColor: '#fef08a',
  shoutText: 'End it in one blow — Focus Blast!',
  damage: 280, hpAfter: 1, effectiveness: 'quad', badgeText: '4× SUPER EFFECTIVE!', badgeStyle: 'gold',
  afterProc: {
    variant: 'sash', popupText: 'STURDY!', badgeText: 'SURVIVED AT 1 HP',
    toast: "AGGRON'S STURDY HELD ON AT 1 HP!", color: '#facc15', icon: 'sash',
  },
});
addMove({
  actor: 'left', moveName: 'Dragon Claw', moveType: 'Dragon', power: '80 BP',
  vfx: 'slash_flurry', meleeDash: true, color: '#6366f1', accentColor: '#c7d2fe',
  shoutText: 'Counter with everything — Dragon Claw!',
  damage: 148, hpAfter: 173, effectiveness: 'super', badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'dragon',
});

// Turn 6: Goodra Dragon Pulse finishes Aggron (KO #4 — 4-4 TIED!)
startTurn(6);
addMove({
  actor: 'right', moveName: 'Dragon Pulse', moveType: 'Dragon', power: '85 BP',
  vfx: 'beam', color: '#8b5cf6', accentColor: '#f0abfc',
  shoutText: 'Curtain call — Dragon Pulse!',
  damage: 1, hpAfter: 0, effectiveness: 'weak', ko: true, badgeText: '4-4 TIED!', badgeStyle: 'ko',
});
addSwitch({
  side: 'left', toIndex: 2, fromFaint: true,
  shoutText: 'Armaldo, take the field!',
  toast: 'STEVEN SENT OUT ARMALDO!',
});

actMarks.act1End = r3(t);
actMarks.act2Start = r3(t);

// =========================================================================
// ACT 2: ANCIENT FOSSILS & KALOS COUNTER-PUNCH (Turns 7–13)
// =========================================================================

// Turn 7: Goodra Fire Blast -> Armaldo X-Scissor
startTurn(7);
addMove({
  actor: 'right', moveName: 'Fire Blast', moveType: 'Fire', power: '110 BP',
  vfx: 'projectile_burst', color: '#ef4444', accentColor: '#fde047',
  shoutText: 'Scorch the arena, Goodra — Fire Blast!',
  damage: 152, hpAfter: 139, effectiveness: 'normal',
});
addMove({
  actor: 'left', moveName: 'X-Scissor', moveType: 'Bug', power: '80 BP',
  vfx: 'slash_flurry', meleeDash: true, color: '#84cc16', accentColor: '#ecfccb',
  shoutText: 'Slice right back — X-Scissor!',
  damage: 124, hpAfter: 49, effectiveness: 'normal',
});

// Turn 8: Goodra Dragon Pulse KO #5 (4-3 DIANTHA!)
startTurn(8);
addMove({
  actor: 'right', moveName: 'Dragon Pulse', moveType: 'Dragon', power: '85 BP',
  vfx: 'beam', color: '#8b5cf6', accentColor: '#f0abfc',
  shoutText: 'Another encore — Dragon Pulse!',
  damage: 139, hpAfter: 0, effectiveness: 'normal', ko: true, badgeText: '4-3 DIANTHA!', badgeStyle: 'ko',
});
addSwitch({
  side: 'left', toIndex: 3, fromFaint: true,
  shoutText: 'Claydol, shut Goodra down!',
  toast: 'STEVEN SENT OUT CLAYDOL!',
});

// Turn 9: Goodra Muddy Water (2x) -> Claydol Earth Power KO #6 (3-3 TIED!)
startTurn(9);
addMove({
  actor: 'right', moveName: 'Muddy Water', moveType: 'Water', power: '90 BP',
  vfx: 'projectile_burst', sfx: 'water_crash', color: '#2563eb', accentColor: '#bae6fd',
  shoutText: 'Wash it away — Muddy Water!',
  damage: 128, hpAfter: 133, effectiveness: 'super', badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'ice',
});
addMove({
  actor: 'left', moveName: 'Earth Power', moveType: 'Ground', power: '90 BP',
  vfx: 'ground_slam', color: '#d97706', accentColor: '#fde68a',
  shoutText: 'Rupture the ground — Earth Power!',
  damage: 49, hpAfter: 0, effectiveness: 'normal', ko: true, badgeText: '3-3 TIED!', badgeStyle: 'ko',
});
addSwitch({
  side: 'right', toIndex: 3, fromFaint: true,
  shoutText: 'Gourgeist, harvest the victory!',
  toast: 'DIANTHA SENT OUT GOURGEIST!',
});

// Turn 10: Gourgeist (204 SPE) outspeeds Claydol (186 SPE) -> Seed Bomb KO #7 (3-2 DIANTHA!)
startTurn(10);
addMove({
  actor: 'right', moveName: 'Seed Bomb', moveType: 'Grass', power: '80 BP',
  vfx: 'projectile_burst', color: '#22c55e', accentColor: '#bbf7d0',
  shoutText: 'Outspeed and strike — Seed Bomb!',
  damage: 133, hpAfter: 0, effectiveness: 'super', ko: true, badgeText: '3-2 DIANTHA!', badgeStyle: 'ko',
});
addSwitch({
  side: 'left', toIndex: 4, fromFaint: true,
  shoutText: 'Cradily, weather the storm!',
  toast: 'STEVEN SENT OUT CRADILY!',
});

// Turn 11: Gourgeist Phantom Force -> Cradily Sludge Bomb (2x)
startTurn(11);
addMove({
  actor: 'right', moveName: 'Phantom Force', moveType: 'Ghost', power: '90 BP',
  vfx: 'slash_flurry', meleeDash: true, color: '#9333ea', accentColor: '#f0abfc',
  shoutText: 'Strike from the shadows — Phantom Force!',
  damage: 118, hpAfter: 195, effectiveness: 'normal',
});
addMove({
  actor: 'left', moveName: 'Sludge Bomb', moveType: 'Poison', power: '90 BP',
  vfx: 'projectile_burst', sfx: 'sludge_bomb', color: '#9333ea', accentColor: '#e9d5ff',
  shoutText: 'Answer with venom — Sludge Bomb!',
  damage: 144, hpAfter: 127, effectiveness: 'super', badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'gold',
});

// Turn 12: Gourgeist Seed Bomb -> Cradily Sludge Bomb KO #8 (2-2 TIED!)
startTurn(12);
addMove({
  actor: 'right', moveName: 'Seed Bomb', moveType: 'Grass', power: '80 BP',
  vfx: 'projectile_burst', color: '#22c55e', accentColor: '#bbf7d0',
  shoutText: 'Keep pressing, Gourgeist — Seed Bomb!',
  damage: 108, hpAfter: 87, effectiveness: 'normal',
});
addMove({
  actor: 'left', moveName: 'Sludge Bomb', moveType: 'Poison', power: '90 BP',
  vfx: 'projectile_burst', sfx: 'sludge_bomb', color: '#9333ea', accentColor: '#e9d5ff',
  shoutText: 'Finish it, Cradily — Sludge Bomb!',
  damage: 127, hpAfter: 0, effectiveness: 'super', ko: true, badgeText: '2-2 TIED!', badgeStyle: 'ko',
});
addSwitch({
  side: 'right', toIndex: 4, fromFaint: true,
  shoutText: 'Tyrantrum, roar and dominate!',
  toast: 'DIANTHA SENT OUT TYRANTRUM!',
});

// Turn 13: Tyrantrum (178 SPE) Head Smash KO #9 (2-1 DIANTHA!)
startTurn(13);
addMove({
  actor: 'right', moveName: 'Head Smash', moveType: 'Rock', power: '150 BP',
  vfx: 'dragon_charge', color: '#b91c1c', accentColor: '#fca5a5',
  shoutText: 'Unleash prehistoric force — Head Smash!',
  damage: 87, hpAfter: 0, effectiveness: 'normal', ko: true, badgeText: '2-1 DIANTHA!', badgeStyle: 'ko',
});
addSwitch({
  side: 'left', toIndex: 5, fromFaint: true,
  shoutText: 'Our final trump card — Metagross, show them perfection!',
  toast: 'STEVEN SENT OUT METAGROSS!',
});

actMarks.act2End = r3(t);
actMarks.act3Start = r3(t);

// =========================================================================
// ACT 3: DUAL MEGA EVOLUTION CLIMAX (Turns 14–18)
// =========================================================================

// Turn 14: STEVEN MEGA EVOLVES METAGROSS (176 -> 256 SPE!) -> Meteor Mash KO #10 (1-1 FINAL ACES!)
startTurn(14);
addMegaEvolve({
  side: 'left',
  shoutText: 'Respond to my heart — Key Stone, Mega Evolve Metagross!',
  toast: 'METAGROSS MEGA EVOLVED INTO MEGA METAGROSS! (256 SPE)',
  color: '#38bdf8',
});
addMove({
  actor: 'left', moveName: 'Meteor Mash', moveType: 'Steel', power: '90 BP',
  vfx: 'slash_flurry', meleeDash: true, color: '#94a3b8', accentColor: '#e0f2fe',
  shoutText: 'Tough Claws steel — Meteor Mash!',
  damage: 305, hpAfter: 0, effectiveness: 'super', ko: true, badgeText: '1-1 FINAL ACES!', badgeStyle: 'ko',
});
addSwitch({
  side: 'right', toIndex: 5, fromFaint: true,
  shoutText: 'The grand finale begins — Gardevoir, take center stage!',
  toast: 'DIANTHA SENT OUT GARDEVOIR!',
});

// Turn 15: DIANTHA MEGA EVOLVES GARDEVOIR (196 -> 236 SPE!) -> Mega Metagross Zen Headbutt -> Mega Gardevoir Shadow Ball (2x!)
startTurn(15);
addMegaEvolve({
  side: 'right',
  shoutText: 'Shine brighter than ever — Mega Evolve, Gardevoir!',
  toast: 'GARDEVOIR MEGA EVOLVED INTO MEGA GARDEVOIR! (236 SPE)',
  color: '#ec4899',
});
addMove({
  actor: 'left', moveName: 'Zen Headbutt', moveType: 'Psychic', power: '80 BP',
  vfx: 'slash_flurry', meleeDash: true, color: '#a855f7', accentColor: '#e9d5ff',
  shoutText: 'Test its defenses — Zen Headbutt!',
  damage: 124, hpAfter: 153, effectiveness: 'weak', badgeText: 'RESISTED', badgeStyle: 'ice',
});
addMove({
  actor: 'right', moveName: 'Shadow Ball', moveType: 'Ghost', power: '80 BP',
  vfx: 'projectile_burst', color: '#7e22ce', accentColor: '#e879f9',
  shoutText: 'Gen 6 Steel loses Ghost resist — Shadow Ball!',
  damage: 172, hpAfter: 129, effectiveness: 'super', badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'gold',
});

// Turn 16: Steven Full Restore #1 (129 -> 301 HP) -> Mega Gardevoir Shadow Ball (2x -> 129 HP) + Tactical Speed Breakdown!
startTurn(16);
addFullRestore({
  side: 'left',
  shoutText: 'Full Restore! Back to peak condition, Mega Metagross!',
  toast: 'STEVEN USED FULL RESTORE! (1 LEFT)',
});
addMove({
  actor: 'right', moveName: 'Shadow Ball', moveType: 'Ghost', power: '80 BP',
  vfx: 'projectile_burst', color: '#7e22ce', accentColor: '#e879f9',
  shoutText: 'Strike again before it closes in — Shadow Ball!',
  damage: 172, hpAfter: 129, effectiveness: 'super', badgeText: '2× SUPER EFFECTIVE!', badgeStyle: 'gold',
  freeze: {
    dur: 3.5,
    tag: 'THE MEGA SPEED CHECKMATE',
    title: 'TOUGH CLAWS METEOR MASH OUTSPEEDS BY 20!',
    accent: '#38bdf8',
    chips: [
      { label: 'MEGA METAGROSS', value: '256 SPE', tone: 'ally' },
      { label: 'MEGA GARDEVOIR', value: '236 SPE', tone: 'enemy' },
      { label: 'TOUGH CLAWS', value: '1.3× STAB', tone: 'final' },
      { label: 'METEOR MASH', value: 'OHKO RANGE', tone: 'final' },
    ],
    note: 'Mega Metagross jumps to 256 Speed — cleanly outspeeding Mega Gardevoir (236) to seal Quarterfinal 2.',
  },
});

// Turn 17: FINAL BLOW — Mega Metagross Finisher Cut-In -> METEOR MASH KO (OTS + Slow-Mo Hitstun!)
startTurn(17);
addMove({
  actor: 'left', moveName: 'Meteor Mash', moveType: 'Steel', power: '90 BP',
  vfx: 'slash_flurry', meleeDash: true, color: '#94a3b8', accentColor: '#e0f2fe',
  shoutText: 'End this masterpiece — Meteor Mash!',
  damage: 153, hpAfter: 0, effectiveness: 'super', ko: true,
  badgeText: 'STEVEN ADVANCES!', badgeStyle: 'ko',
  isFinisher: true,
  cutin: {
    eyebrow: 'FINAL BLOW • MEGA CLIMAX',
    title: 'METEOR MASH!',
    subtitle: 'STEVEN ADVANCES TO SEMIFINAL 1',
    color: '#38bdf8',
    bg: 'linear-gradient(180deg,#082f49,#38bdf8 50%,#0f172a)',
    trainerBg: 'linear-gradient(180deg,#0f172a,#334155 52%,#020617)',
    glow: 'rgba(56,189,248,0.95)',
  },
});

// =========================================================================
// CAMERA RULE PASS (Same smooth OTS rule as EP1!)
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

// Winner Announcement: Heroic FRONT VIEW of Champion Steven & Mega Metagross!
const winStart = r3(t + 0.45);
const totalDuration = r3(winStart + 6.8);
cam('winner_left', r3(winStart - 0.45), totalDuration, { cut: false, transitionSec: 0.85, outSec: 0.1 });
cameraCues.sort((a, b) => a.startSec - b.startSec);
actMarks.act3End = totalDuration;

const battleJson = {
  id: 'ep2_qf2_steven_vs_diantha_6v6',
  title: 'EP2: Quarterfinal 2 — Steven vs. Diantha (Full 6v6)',
  roundLabel: 'QF2 • FULL 6V6 • SINNOH CHAMPION CHAMBER',
  arena: 'sinnoh_chamber',
  dualMovesets: true,
  vsIntro: {
    startSec: 0,
    endSec: VS_END,
    ribbon: 'QUARTERFINAL 2 • 6V6 CHAMPIONSHIP',
    leftName: 'Champion Steven',
    leftRole: 'HOENN STEEL MASTER',
    leftImage: './assets/sprites/steven_vs.png',
    leftFlip: true,
    leftAceImage: './assets/artwork/megametagross.png',
    leftAceName: 'ACE MEGA METAGROSS',
    leftAceFlip: true,
    leftTeam: [
      { name: 'SKARMORY', image: './assets/artwork/skarmory.png' },
      { name: 'AGGRON', image: './assets/artwork/aggron.png' },
      { name: 'ARMALDO', image: './assets/artwork/armaldo.png' },
      { name: 'CLAYDOL', image: './assets/artwork/claydol.png' },
      { name: 'CRADILY', image: './assets/artwork/cradily.png' },
    ],
    rightName: 'Champion Diantha',
    rightRole: 'KALOS GRAND ACTRESS',
    rightImage: './assets/sprites/diantha_vs.png',
    rightFlip: false,
    rightAceImage: './assets/artwork/megagardevoir.png',
    rightAceName: 'ACE MEGA GARDEVOIR',
    rightAceFlip: false,
    rightTeam: [
      { name: 'HAWLUCHA', image: './assets/artwork/hawlucha.png' },
      { name: 'AURORUS', image: './assets/artwork/aurorus.png' },
      { name: 'GOODRA', image: './assets/artwork/goodra.png' },
      { name: 'GOURGEIST', image: './assets/artwork/gourgeist.png' },
      { name: 'TYRANTRUM', image: './assets/artwork/tyrantrum.png' },
    ],
  },
  durationSec: totalDuration,
  bgm: 'dpp_bgm.mp3',
  bgmVolume: 0.48,
  camera: {
    allowPreSweepCues: true,
    sweepStartSec: r3(VS_END + 9.15),
    sweepEndSec: r3(VS_END + 11.4),
    tiltShiftBlurPx: 1.45,
    focusY: 0.47,
    focusBand: 0.17,
    vignette: 0.42,
  },
  intro: {
    hpInSec: r3(VS_END + 11.4),
    typeInSec: r3(VS_END + 11.8),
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
        id: 'steven', name: 'Champion Steven',
        sources: ['./assets/sprites/steven_idle_b2w2.png', './assets/sprites/steven.png'],
        actionSources: ['./assets/sprites/steven_anim.gif'],
        height: 2.75, x: -6.2, y: 0.03, z: 0.9,
        moveTo: { x: -7.1, z: -1.1 }, walkBob: 0.08, walkSteps: 7,
        throwDir: 1, flipX: true, partyCount: 6, ballType: 'ultraball',
      },
      team: STEVEN_TEAM,
    },
    right: {
      bagItems: 2,
      bagItemName: 'FULL RESTORE',
      trainer: {
        id: 'diantha', name: 'Champion Diantha',
        sources: ['./assets/sprites/diantha.png'],
        height: 2.72, x: 6.2, y: 0.03, z: 0.9,
        moveTo: { x: 7.1, z: -1.1 }, walkBob: 0.08, walkSteps: 7,
        throwDir: -1, flipX: false, partyCount: 6, ballType: 'pokeball',
      },
      team: DIANTHA_TEAM,
    },
  },
  events,
  cameraCues,
  acts: [
    { id: 'act1', label: 'Act 1: Steel Wall vs. Kalos Speed', startSec: actMarks.act1Start, endSec: actMarks.act1End },
    { id: 'act2', label: 'Act 2: Ancient Fossils & Kalos Counter-Punch', startSec: actMarks.act2Start, endSec: actMarks.act2End },
    { id: 'act3', label: 'Act 3: Dual Mega Evolution Ace Climax', startSec: actMarks.act3Start, endSec: actMarks.act3End },
  ],
  winnerBanner: {
    startSec: winStart,
    side: 'left',
    pokemonId: 'steven_metagross',
    crySlot: 'cry_metagross',
    confetti: true,
    duckBgm: true,
    subtitle: 'QUARTERFINAL 2 COMPLETE • FULL 6V6',
    title: "QF2 WINNER — CHAMPION STEVEN'S MEGA METAGROSS",
    detail: 'DUAL MEGA CLIMAX • 256 VS 236 SPEED CHECKMATE',
    nextMatch: 'UP NEXT • SEMIFINAL 1: WALLACE VS. STEVEN',
    accent: '#38bdf8',
  },
};

const outPath = path.resolve(process.cwd(), 'battles/ep2_qf2_steven_vs_diantha_6v6.json');
fs.writeFileSync(outPath, JSON.stringify(battleJson, null, 2));

console.log(`Generated: ${outPath}`);
console.log(`Total Duration: ${totalDuration}s (${Math.round(totalDuration * 60)} frames @ 60fps) | PACE=${PACE}`);
console.log(`Events: ${events.length} | PBR Camera Cues: ${cameraCues.length}`);
console.log('\n--- EP2 QF2 Render Command ---');
console.log(`node render.mjs --battle=battles/ep2_qf2_steven_vs_diantha_6v6.json --aspect=16:9 --fps=60 --out=output/ep2_qf2_steven_vs_diantha.mp4`);
