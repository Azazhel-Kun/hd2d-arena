import { clamp01, lerp, easeInOutCubic, easeOutCubic } from './math.js';

export const TYPE_COLORS = {
  Normal: '#94a3b8',
  Fire: '#ea580c',
  Water: '#2563eb',
  Electric: '#eab308',
  Grass: '#16a34a',
  Ice: '#06b6d4',
  Fighting: '#c2410c',
  Poison: '#9333ea',
  Ground: '#ca8a04',
  Flying: '#6366f1',
  Psychic: '#ec4899',
  Bug: '#65a30d',
  Rock: '#a16207',
  Ghost: '#6d28d9',
  Dragon: '#4f46e5',
  Dark: '#334155',
  Steel: '#64748b',
  Fairy: '#f472b6',
};

export function otherSide(side) {
  return side === 'left' ? 'right' : 'left';
}

function sidePan(side) {
  return side === 'left' ? -0.45 : 0.45;
}

/**
 * Compiles a battle JSON document into deterministic curves, audio cues,
 * cut-in ducking windows, item consumption timestamps, and lookup structures
 * shared identically by the browser engine (`src/engine.js`) and headless
 * exporter (`render.mjs`).
 */
export function compileBattle(raw) {
  if (!raw || !raw.sides || !raw.sides.left || !raw.sides.right) {
    throw new Error('Invalid battle JSON: missing sides.left or sides.right');
  }

  const durationSec = Number(raw.durationSec || 25.0);
  const sides = {
    left: raw.sides.left,
    right: raw.sides.right,
  };
  const events = Array.isArray(raw.events) ? raw.events : [];

  const hpChanges = { left: [], right: [] };
  const statChanges = { left: [], right: [] };
  const itemConsumedAt = { left: null, right: null };
  const faintInfo = { left: null, right: null };
  const cutins = [];
  const moveCallouts = [];
  const freezeCallouts = [];
  const shouts = { left: [], right: [] };
  const toasts = [];
  const abilityBanners = [];
  const popups = [];
  const shakes = [];
  const flashes = [];
  const sfxCues = [];
  const rumbleTimes = [];

  const pushCue = (cue) => {
    if (typeof cue.t === 'number' && Number.isFinite(cue.t) && cue.t >= 0 && cue.t <= durationSec) {
      sfxCues.push(cue);
    }
  };

  // 1. Opening Pokéball throws & cries
  for (const sideKey of ['left', 'right']) {
    const poke = sides[sideKey].pokemon;
    const tw = poke.throw;
    if (!tw) continue;
    const pan = sidePan(sideKey);
    pushCue({ slot: 'ball_throw', t: tw.releaseSec, pan: pan * 1.15, vol: 0.9, maxDur: 0.65 });
    pushCue({ slot: 'ball_bounce', t: tw.landSec, pan, vol: 0.85, maxDur: 0.45 });
    pushCue({ slot: 'ball_open', t: tw.spawnSec, pan, vol: 0.95, maxDur: 0.7 });
    pushCue({
      slot: poke.crySlot || 'cry_garchomp',
      t: Number((tw.spawnSec + 0.1).toFixed(3)),
      pan,
      vol: 1.0,
      maxDur: 1.3,
    });
  }

  // 2. Intro HP plates & Moveset dock UI SFX
  const intro = raw.intro || {};
  const hpInSec = Number(intro.hpInSec ?? 6.0);
  const typeInSec = Number(intro.typeInSec ?? hpInSec + 0.35);
  pushCue({ slot: 'ui_cursor', t: hpInSec, pan: 0, vol: 0.72, maxDur: 0.3 });

  if (intro.moveset) {
    const ms = intro.moveset;
    const stepSec = Number(ms.stepSec ?? 0.28);
    pushCue({ slot: 'ui_cursor', t: ms.inSec, pan: 0, vol: 0.68, maxDur: 0.25 });
    for (let i = 0; i < 4; i++) {
      pushCue({
        slot: 'ui_cursor',
        t: Number((ms.scanStartSec + i * stepSec).toFixed(3)),
        pan: -0.24 + i * 0.16,
        vol: 0.62,
        maxDur: 0.2,
      });
    }
    pushCue({
      slot: 'ui_confirm',
      t: Number((ms.scanStartSec + 4 * stepSec).toFixed(3)),
      pan: 0,
      vol: 0.86,
      maxDur: 0.45,
    });
  }

  // Track running HP per side so we know exact before/after values
  const runningHp = {
    left: sides.left.pokemon.maxHp,
    right: sides.right.pokemon.maxHp,
  };

  function registerHpChange(sideKey, { startSec, endSec, delta, toHp, isHeal, shakeOnHit }) {
    const maxHp = sides[sideKey].pokemon.maxHp;
    const fromHp = runningHp[sideKey];
    const targetHp =
      typeof toHp === 'number'
        ? Math.max(0, Math.min(maxHp, toHp))
        : Math.max(0, Math.min(maxHp, fromHp + (delta || 0)));
    runningHp[sideKey] = targetHp;
    hpChanges[sideKey].push({
      startSec,
      endSec,
      fromHp,
      toHp: targetHp,
      isHeal: Boolean(isHeal || targetHp > fromHp),
      shakeOnHit: Boolean(shakeOnHit),
    });
    return { fromHp, toHp: targetHp };
  }

  function registerFreezeCallout(fc) {
    if (!fc) return;
    freezeCallouts.push(fc);
    pushCue({ slot: 'ui_confirm', t: fc.startSec, pan: 0, vol: 0.82, maxDur: 0.4 });
  }

  function registerItemProc(itemEv) {
    const targetSide = itemEv.side || itemEv.target || 'left';
    const pan = sidePan(targetSide);
    const fxStart = Number(itemEv.fxStart ?? itemEv.startSec);
    const fxEnd = Number(itemEv.fxEnd ?? fxStart + 1.55);
    const healStart = Number(itemEv.healStart ?? fxStart + 0.1);
    const healEnd = Number(itemEv.healEnd ?? fxStart + 1.15);

    if (itemEv.consumesItem !== false && itemConsumedAt[targetSide] === null) {
      itemConsumedAt[targetSide] = fxStart;
    }

    if (itemEv.toast) {
      toasts.push({
        startSec: itemEv.toastStart ?? fxStart - 0.05,
        endSec: itemEv.toastEnd ?? fxEnd + 0.25,
        text: itemEv.toast,
        color: itemEv.color || (itemEv.variant === 'sash' ? '#facc15' : '#4ade80'),
        icon: itemEv.icon || (itemEv.variant === 'sash' ? 'sash' : 'berry'),
      });
    }

    if (itemEv.freezeCallout) {
      registerFreezeCallout(itemEv.freezeCallout);
    }

    if (itemEv.variant === 'sash') {
      pushCue({ slot: 'sash_proc', t: fxStart, pan, vol: 0.95, maxDur: 0.9 });
      popups.push({
        id: `${itemEv.id || 'sash'}_${fxStart}`,
        side: targetSide,
        triggerSec: fxStart + 0.08,
        kind: 'sash',
        valueText: itemEv.popupText || 'FOCUS SASH!',
        badgeText: itemEv.badgeText || 'SURVIVED AT 1 HP',
        badgeStyle: 'gold',
        crit: false,
      });
      flashes.push({ startSec: fxStart, dur: 0.16, peak: 0.34 });
      shakes.push({ startSec: fxStart, dur: 0.35, mag: 0.18 });
    } else {
      pushCue({ slot: 'potion', t: fxStart, pan, vol: 0.92, maxDur: 1.55 });
      if (typeof itemEv.healAmount === 'number' || typeof itemEv.hpAfter === 'number') {
        const { fromHp, toHp } = registerHpChange(targetSide, {
          startSec: healStart,
          endSec: healEnd,
          delta: itemEv.healAmount,
          toHp: itemEv.hpAfter,
          isHeal: true,
        });
        const actualHeal = Math.max(0, Math.round(toHp - fromHp));
        popups.push({
          id: `${itemEv.id || 'heal'}_${fxStart}`,
          side: targetSide,
          triggerSec: healStart + 0.1,
          kind: 'heal',
          valueText: itemEv.popupText || `+${actualHeal} HP`,
          badgeText: itemEv.badgeText || null,
          badgeStyle: 'heal',
          crit: false,
        });
      }
    }
  }

  function registerKo(sideKey, koCfg, fallbackTrigger) {
    const startSec = Number(koCfg.faintStartSec ?? fallbackTrigger + 1.0);
    const doneSec = Number(koCfg.faintDoneSec ?? startSec + 0.72);
    faintInfo[sideKey] = { faintStartSec: startSec, faintDoneSec: doneSec };
    const poke = sides[sideKey].pokemon;
    const pan = sidePan(sideKey);

    pushCue({
      slot: poke.crySlot || 'cry_garchomp',
      t: startSec,
      pan,
      vol: 0.84,
      maxDur: 0.95,
      pitchDown: true,
    });
    pushCue({ slot: 'faint', t: Number((startSec + 0.14).toFixed(3)), pan, vol: 1.0, maxDur: 1.05 });

    toasts.push({
      startSec,
      endSec: startSec + 1.45,
      text: koCfg.toast || `${poke.name.toUpperCase()} FAINTED!`,
      color: '#ef4444',
      icon: 'faint',
    });
  }

  // 3. Process chronological battle events
  for (let idx = 0; idx < events.length; idx++) {
    const ev = events[idx];
    if (ev.type === 'freeze_callout') {
      registerFreezeCallout(ev);
      continue;
    }
    if (ev.type === 'item_proc') {
      registerItemProc(ev);
      continue;
    }
    if (ev.type === 'toast') {
      toasts.push({
        startSec: ev.startSec,
        endSec: ev.endSec,
        text: ev.text,
        color: ev.color || '#38bdf8',
        icon: ev.icon || 'berry',
      });
      continue;
    }
    if (ev.type === 'ability') {
      abilityBanners.push(ev);
      pushCue({ slot: 'intimidate', t: ev.startSec, pan: sidePan(ev.side || 'left'), vol: 0.9, maxDur: 0.75 });
      continue;
    }
    if (ev.type !== 'move') continue;

    const actor = ev.actor || 'left';
    const target = ev.target || (ev.vfx === 'stat_boost' || ev.vfx === 'heal_or_sash' ? actor : otherSide(actor));
    const targetPan = sidePan(target);

    if (ev.shout) {
      shouts[actor].push({
        startSec: ev.shout.startSec,
        endSec: ev.shout.endSec,
        text: ev.shout.text,
      });
    }

    const hasFinisherCutin = Boolean(ev.cutin && ev.isFinisher);
    if (hasFinisherCutin) {
      cutins.push({
        startSec: ev.cutin.startSec,
        endSec: ev.cutin.endSec,
        actor,
        eyebrow: ev.cutin.eyebrow || 'FINAL BLOW',
        moveName: ev.cutin.title || `${ev.moveName.toUpperCase()}!`,
        sub: ev.cutin.subtitle || 'CHAMPION FINISHER',
        color: ev.cutin.color || ev.color || '#f59e0b',
        bg: ev.cutin.bg || null,
        trainerBg: ev.cutin.trainerBg || null,
        glow: ev.cutin.glow || null,
      });
      pushCue({
        slot: 'cutin',
        t: ev.cutin.startSec,
        pan: sidePan(actor) * 0.65,
        vol: 1.0,
        maxDur: 0.85,
      });
    } else if (ev.moveName && ev.suppressCallout !== true) {
      const defaultStart = ev.calloutStartSec ?? (ev.shout ? Number((ev.shout.endSec + 0.05).toFixed(3)) : (ev.rushSec ?? ev.chargeSec ?? ev.jumpSec ?? ev.fxStart ?? ev.startSec ?? 0));
      const calloutDur = Number(ev.calloutDurSec ?? 0.95);
      const moveType = ev.moveType || (ev.vfx === 'beam' ? 'Ice' : ev.vfx === 'ground_slam' ? 'Ground' : 'Dragon');
      moveCallouts.push({
        startSec: defaultStart,
        endSec: ev.calloutEndSec ?? Number((defaultStart + calloutDur).toFixed(3)),
        actor,
        moveName: ev.moveName,
        moveType,
        power: ev.power || '',
        color: TYPE_COLORS[moveType] || ev.color || '#38bdf8',
      });
    }

    // Archetype cast/launch SFX
    if (ev.vfx === 'ground_slam') {
      const slamSec = Number(ev.slamSec ?? ev.startSec);
      rumbleTimes.push(slamSec);
      pushCue({
        slot: ev.sfx || 'rock_smash',
        t: slamSec,
        pan: sidePan(actor) * 0.3,
        vol: ev.isFinisher ? 1.1 : 1.02,
        maxDur: 0.95,
        rumble: true,
      });
      shakes.push({ startSec: slamSec, dur: ev.isFinisher ? 1.2 : 1.05, mag: ev.isFinisher ? 0.5 : 0.4 });
    } else if (ev.vfx === 'dragon_charge') {
      const rushSec = Number(ev.rushSec ?? ev.chargeSec ?? ev.startSec);
      const hitSec = Number(ev.hits?.[0]?.hitSec ?? rushSec + 0.25);
      rumbleTimes.push(hitSec);
      pushCue({
        slot: ev.sfx || 'dragon_rush',
        t: rushSec,
        pan: sidePan(actor) * 0.35,
        vol: 0.98,
        maxDur: 0.85,
      });
      shakes.push({ startSec: hitSec, dur: 0.85, mag: 0.42 });
    } else if (ev.vfx === 'beam') {
      const fireSec = Number(ev.fireSec ?? ev.startSec);
      pushCue({
        slot: ev.sfx || 'ice_beam',
        t: fireSec,
        pan: 0,
        vol: 0.95,
        maxDur: 1.5,
      });
    } else if (ev.vfx === 'projectile_burst') {
      const fireSec = Number(ev.fireSec ?? ev.startSec);
      pushCue({
        slot: ev.sfx || 'ball_throw',
        t: fireSec,
        pan: sidePan(actor) * 0.4,
        vol: 0.85,
        maxDur: 0.65,
      });
    } else if (ev.vfx === 'stat_boost') {
      const fxStart = Number(ev.fxStart ?? ev.startSec);
      const isDown = ev.direction === 'down';
      pushCue({
        slot: ev.sfx || (isDown ? 'stat_drop' : 'stat_up'),
        t: fxStart,
        pan: sidePan(target),
        vol: 0.9,
        maxDur: 0.95,
      });
      if (Array.isArray(ev.statChanges) && ev.statChanges.length > 0) {
        const triggerSec = Number(ev.statTriggerSec ?? fxStart + 0.25);
        for (const sc of ev.statChanges) {
          statChanges[target].push({
            startSec: triggerSec,
            stat: sc.stat,
            delta: sc.delta,
          });
        }
        const label = ev.popupText || ev.statChanges
          .map((sc) => `${sc.delta >= 0 ? '▲' : '▼'} ${sc.stat}`)
          .join('  ');
        popups.push({
          id: `${ev.id || 'stat'}_${idx}`,
          side: target,
          triggerSec,
          kind: isDown ? 'debuff' : 'buff',
          valueText: label,
          badgeText: ev.badgeText || ev.moveName.toUpperCase(),
          badgeStyle: isDown ? 'ko' : 'buff',
          crit: false,
        });
      }
      if (ev.toast) {
        toasts.push({
          startSec: ev.toastStart ?? fxStart + 0.1,
          endSec: ev.toastEnd ?? (ev.fxEnd ?? fxStart + 1.65) + 0.2,
          text: ev.toast,
          color: ev.toastColor || ev.color || '#facc15',
          icon: ev.toastIcon || 'berry',
        });
      }
    } else if (ev.vfx === 'heal_or_sash') {
      registerItemProc({
        ...ev,
        side: target,
        consumesItem: ev.consumesItem === true,
      });
      if (ev.afterFreezeCallout) {
        registerFreezeCallout(ev.afterFreezeCallout);
      }
    }

    if (ev.toast && ev.vfx !== 'stat_boost' && ev.vfx !== 'heal_or_sash') {
      toasts.push({
        startSec: ev.toastStart ?? (ev.endSec ?? ev.startSec ?? 0) - 0.15,
        endSec: ev.toastEnd ?? (ev.endSec ?? ev.startSec ?? 0) + 1.35,
        text: ev.toast,
        color: ev.toastColor || '#f59e0b',
        icon: ev.toastIcon || 'warn',
      });
    }

    // Process hits (single hit or multi-hit array like Dual Chop)
    const hits = Array.isArray(ev.hits)
      ? ev.hits
      : typeof ev.hitSec === 'number'
        ? [
            {
              hitSec: ev.hitSec,
              damage: ev.damage,
              hpAfter: ev.hpAfter,
              crit: ev.crit,
              effectiveness: ev.effectiveness,
              badgeText: ev.badgeText,
              badgeStyle: ev.badgeStyle,
              ko: ev.ko,
              faintStartSec: ev.faintStartSec,
              faintDoneSec: ev.faintDoneSec,
              flash: ev.flash,
            },
          ]
        : [];

    for (let hi = 0; hi < hits.length; hi++) {
      const hit = hits[hi];
      const hitSec = Number(hit.hitSec);
      const drainDur = hit.ko ? 0.78 : Number(hit.drainDur ?? 0.62);

      if (ev.vfx === 'slash_flurry') {
        pushCue({
          slot: 'hit_crit',
          t: Math.max(0, Number((hitSec - 0.08).toFixed(3))),
          pan: targetPan,
          vol: 0.95,
          maxDur: 0.55,
        });
      }

      const dmgSlot =
        hit.effectiveness === 'super' || hit.effectiveness === 'quad'
          ? 'hit_super'
          : hit.effectiveness === 'weak'
            ? 'stat_drop'
            : 'hit_normal';
      pushCue({ slot: dmgSlot, t: hitSec, pan: targetPan, vol: 1.02, maxDur: 0.9 });
      if (hit.crit) {
        pushCue({ slot: 'hit_crit', t: Number((hitSec + 0.02).toFixed(3)), pan: targetPan, vol: 0.95, maxDur: 0.7 });
      }

      const { fromHp, toHp } = registerHpChange(target, {
        startSec: hitSec,
        endSec: hitSec + drainDur,
        delta: typeof hit.damage === 'number' ? -Math.abs(hit.damage) : 0,
        toHp: hit.hpAfter,
        isHeal: false,
        shakeOnHit: true,
      });

      const shownDmg = typeof hit.damage === 'number' ? Math.abs(hit.damage) : Math.max(0, Math.round(fromHp - toHp));
      popups.push({
        id: `${ev.id || 'move'}_${idx}_hit${hi}`,
        side: target,
        triggerSec: hitSec,
        kind: 'damage',
        valueText: hit.crit ? `-${shownDmg}!` : `-${shownDmg}`,
        badgeText: hit.badgeText || null,
        badgeStyle:
          hit.badgeStyle ||
          (hit.ko ? 'ko' : ev.vfx === 'beam' ? 'ice' : ev.vfx === 'dragon_charge' ? 'dragon' : 'ground'),
        crit: Boolean(hit.crit),
      });

      if (ev.vfx === 'beam' || ev.vfx === 'slash_flurry' || ev.vfx === 'projectile_burst') {
        shakes.push({ startSec: hitSec, dur: 0.52, mag: hit.crit || hit.ko ? 0.34 : 0.24 });
      }
      if (hit.flash || hit.crit || hit.ko || ev.vfx === 'beam' || ev.vfx === 'dragon_charge') {
        flashes.push({ startSec: hitSec, dur: 0.17, peak: hit.ko ? 0.44 : hit.crit ? 0.48 : 0.36 });
      }

      const maxHp = sides[target].pokemon.maxHp;
      if (!hit.ko && toHp > 0 && toHp / maxHp <= 0.22 && !hit.suppressLowHp) {
        pushCue({
          slot: 'low_hp',
          t: Number((hitSec + 0.62).toFixed(3)),
          pan: targetPan * 0.8,
          vol: 0.44,
          maxDur: 0.8,
        });
      }

      if (hit.ko) {
        registerKo(target, hit, hitSec);
      }

      if (hit.afterProc) {
        registerItemProc(hit.afterProc);
      }

      if (hit.afterFreezeCallout) {
        registerFreezeCallout(hit.afterFreezeCallout);
      }
    }
  }

  // Optional Post-KO Winner Broadcast Banner
  const winnerBanner = raw.winnerBanner || null;
  if (winnerBanner && typeof winnerBanner.startSec === 'number') {
    pushCue({
      slot: 'victory_chime',
      t: winnerBanner.startSec,
      pan: 0,
      vol: 0.9,
      maxDur: 1.6,
    });
  }

  sfxCues.sort((a, b) => a.t - b.t);

  const cutinDuckWindows = cutins.map((c) => [
    Math.max(0, Number((c.startSec - 0.05).toFixed(3))),
    Math.min(durationSec, Number((c.endSec + 0.05).toFixed(3))),
  ]);

  return {
    raw,
    id: raw.id || 'battle',
    title: raw.title || 'HD-2D Champion Arena',
    roundLabel: raw.roundLabel || '',
    durationSec,
    bgmFile: raw.bgm || 'dpp_bgm.mp3',
    camera: {
      sweepStartSec: Number(raw.camera?.sweepStartSec ?? 3.0),
      sweepEndSec: Number(raw.camera?.sweepEndSec ?? 6.0),
      tiltShiftBlurPx: Number(raw.camera?.tiltShiftBlurPx ?? 1.45),
      focusY: Number(raw.camera?.focusY ?? 0.47),
      focusBand: Number(raw.camera?.focusBand ?? 0.17),
      vignette: Number(raw.camera?.vignette ?? 0.42),
    },
    intro: {
      hpInSec,
      typeInSec,
      moveset: intro.moveset || null,
    },
    sides,
    events,
    hpChanges,
    statChanges,
    itemConsumedAt,
    faintInfo,
    cutins,
    moveCallouts,
    freezeCallouts,
    shouts,
    toasts,
    abilityBanners,
    popups,
    shakes,
    flashes,
    winnerBanner,
    sfxCues,
    cutinDuckWindows,
    rumbleTimes,
  };
}

/**
 * Deterministically evaluates { current, trail, shakeX } HP state at `sec`.
 */
export function evaluateHpAt(compiled, sideKey, sec) {
  const maxHp = compiled.sides[sideKey].pokemon.maxHp;
  const fillIn = easeOutCubic(clamp01((sec - (compiled.intro.hpInSec + 0.1)) / 0.48));
  let cur = maxHp * fillIn;
  let trail = cur;
  let shakeX = 0;

  for (const seg of compiled.hpChanges[sideKey]) {
    if (sec < seg.startSec) break;
    const dur = Math.max(0.05, seg.endSec - seg.startSec);
    if (seg.isHeal) {
      const u = easeInOutCubic(clamp01((sec - seg.startSec) / dur));
      cur = lerp(seg.fromHp, seg.toHp, u);
      trail = cur;
    } else {
      const u = easeOutCubic(clamp01((sec - seg.startSec) / dur));
      const tu = easeOutCubic(clamp01((sec - (seg.startSec + 0.22)) / (dur + 0.05)));
      cur = lerp(seg.fromHp, seg.toHp, u);
      trail = lerp(seg.fromHp, seg.toHp, tu);
      if (seg.shakeOnHit && sec < seg.startSec + 0.45) {
        const dt = sec - seg.startSec;
        shakeX += Math.sin(dt * 76) * 8 * (1 - dt / 0.45);
      }
    }
  }

  return { current: cur, trail, maxHp, shakeX };
}

/**
 * Evaluates cumulative stat stage badges (e.g., ATK +1, SPE +1) active at `sec`.
 */
export function evaluateStatsAt(compiled, sideKey, sec) {
  const totals = new Map();
  const latestStart = new Map();
  for (const sc of compiled.statChanges[sideKey]) {
    if (sec < sc.startSec) continue;
    totals.set(sc.stat, (totals.get(sc.stat) || 0) + sc.delta);
    latestStart.set(sc.stat, sc.startSec);
  }
  const result = [];
  for (const [stat, stage] of totals.entries()) {
    if (stage === 0) continue;
    result.push({ stat, stage, startSec: latestStart.get(stat) });
  }
  return result;
}

/**
 * Evaluates 6-Pokéball party strip states ('closed' | 'open' | 'fainted') at `sec`.
 */
export function evaluatePartyAt(compiled, sideKey, sec) {
  const tr = compiled.sides[sideKey].trainer;
  const poke = compiled.sides[sideKey].pokemon;
  const count = tr.partyCount || 6;
  const faint = compiled.faintInfo[sideKey];
  const firstState =
    faint && sec >= faint.faintStartSec
      ? 'fainted'
      : poke.throw && sec >= poke.throw.releaseSec
        ? 'open'
        : 'closed';
  const arr = [firstState];
  for (let i = 1; i < count; i++) arr.push('closed');
  return arr;
}

/**
 * Deterministically integrates environment animation time so flames and drifting dust
 * slow down to 0.2x during Tactical Breakdown Callouts without stateful drift.
 */
export function evaluateEnvTimeAt(compiled, sec) {
  let slowedOverlap = 0;
  for (const fc of compiled.freezeCallouts) {
    if (sec <= fc.startSec) continue;
    const end = Math.min(sec, fc.endSec);
    if (end > fc.startSec) {
      slowedOverlap += end - fc.startSec;
    }
  }
  return Math.max(0, sec - slowedOverlap * 0.8);
}

/**
 * Evaluates active timeline phase label for the HUD scrubber bar.
 */
export function getPhaseLabelAt(compiled, sec) {
  if (compiled.winnerBanner && sec >= compiled.winnerBanner.startSec) {
    return `${sec.toFixed(1)}s — Winner Broadcast`;
  }
  for (const fc of compiled.freezeCallouts) {
    if (sec >= fc.startSec && sec <= fc.endSec) {
      return `${sec.toFixed(1)}s — ${fc.tag || 'Tactical Breakdown'}`;
    }
  }
  if (sec < compiled.camera.sweepStartSec) return `${sec.toFixed(1)}s — Standoff & Throws`;
  if (sec < compiled.camera.sweepEndSec) return `${sec.toFixed(1)}s — 2D to 3D Sweep`;
  if (compiled.intro.moveset && sec < compiled.intro.moveset.outSec + 0.35) return `${sec.toFixed(1)}s — Canonical Moveset Deck`;

  for (let i = compiled.events.length - 1; i >= 0; i--) {
    const ev = compiled.events[i];
    const s = ev.shout?.startSec ?? ev.startSec ?? ev.fxStart ?? 999;
    if (sec >= s) {
      return `${sec.toFixed(1)}s — ${ev.phaseLabel || ev.moveName || ev.title || 'Battle Action'}`;
    }
  }
  return `${sec.toFixed(1)}s — ${compiled.title}`;
}

export function isCutInActiveAt(compiled, sec) {
  return compiled.cutins.some((c) => sec >= c.startSec && sec <= c.endSec);
}

export function getActiveFreezeCalloutAt(compiled, sec) {
  for (const fc of compiled.freezeCallouts) {
    if (sec >= fc.startSec && sec <= fc.endSec) return fc;
  }
  return null;
}

export function getActiveMoveCalloutAt(compiled, sec) {
  for (const mc of compiled.moveCallouts || []) {
    if (sec >= mc.startSec && sec <= mc.endSec) return mc;
  }
  return null;
}

export function isItemConsumedAt(compiled, sideKey, sec) {
  const t = compiled.itemConsumedAt[sideKey];
  return typeof t === 'number' && sec >= t;
}
