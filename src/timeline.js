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

function normalizeSide(rawSide) {
  const team =
    Array.isArray(rawSide.team) && rawSide.team.length > 0
      ? rawSide.team.map((p, idx) => ({ ...p, slotIdx: idx }))
      : [{ ...rawSide.pokemon, slotIdx: 0 }];
  const trainer = {
    ...rawSide.trainer,
    partyCount: rawSide.trainer?.partyCount || Math.max(6, team.length),
  };
  return {
    trainer,
    team,
    pokemon: team[0],
    bagItems: Number(rawSide.bagItems ?? trainer.bagItems ?? 0),
    bagItemName: rawSide.bagItemName || trainer.bagItemName || 'FULL RESTORE',
  };
}

function resolveMoveIndex(poke, ev) {
  if (typeof ev.moveIndex === 'number' && ev.moveIndex >= 0 && ev.moveIndex <= 3) {
    return ev.moveIndex;
  }
  const moves = Array.isArray(poke?.moves) ? poke.moves : [];
  const target = String(ev.moveName || '').trim().toLowerCase();
  if (!target || moves.length === 0) return 0;
  const idx = moves.findIndex((m) => String(m.name || '').trim().toLowerCase() === target);
  return idx >= 0 ? idx : 0;
}

/**
 * Compiles 1v1 or full 6v6 battle JSON documents into deterministic curves,
 * opening VS clash intro, 1-column moveset lock-on windows, active turn ownership,
 * trainer animation windows, turn/weather countdowns, switch/recall timelines,
 * status/bag trackers, PBR camera cues, elimination cut-ins, and 1:1 audio cues.
 */
export function compileBattle(raw) {
  if (!raw || !raw.sides || !raw.sides.left || !raw.sides.right) {
    throw new Error('Invalid battle JSON: missing sides.left or sides.right');
  }

  const durationSec = Number(raw.durationSec || 25.0);
  const sides = {
    left: normalizeSide(raw.sides.left),
    right: normalizeSide(raw.sides.right),
  };
  const hasDualCubes =
    raw.dualMovesets === true ||
    (sides.left.team.some((p) => Array.isArray(p.moves) && p.moves.length > 0) &&
      sides.right.team.some((p) => Array.isArray(p.moves) && p.moves.length > 0));

  const rawEvents = Array.isArray(raw.events) ? raw.events : [];
  const events = [];

  const hpChanges = {
    left: sides.left.team.map(() => []),
    right: sides.right.team.map(() => []),
  };
  const statusTimeline = {
    left: sides.left.team.map(() => []),
    right: sides.right.team.map(() => []),
  };
  const itemConsumedAt = {
    left: sides.left.team.map(() => null),
    right: sides.right.team.map(() => null),
  };
  const megaTimeline = {
    left: sides.left.team.map(() => null),
    right: sides.right.team.map(() => null),
  };
  const slotFaints = {
    left: sides.left.team.map(() => null),
    right: sides.right.team.map(() => null),
  };
  const faintInfo = { left: null, right: null };
  const statChanges = { left: [], right: [] };
  const cubeActions = { left: [], right: [] };
  const trainerActionWindows = { left: [], right: [] };
  const turnTimeline = [];

  const activeTimeline = {
    left: [
      {
        slotIdx: 0,
        fromSlotIdx: -1,
        recallStartSec: null,
        recallEndSec: null,
        releaseSec: sides.left.team[0].throw?.releaseSec ?? 0.55,
        landSec: sides.left.team[0].throw?.landSec ?? 1.08,
        spawnSec: sides.left.team[0].throw?.spawnSec ?? 1.22,
      },
    ],
    right: [
      {
        slotIdx: 0,
        fromSlotIdx: -1,
        recallStartSec: null,
        recallEndSec: null,
        releaseSec: sides.right.team[0].throw?.releaseSec ?? 2.0,
        landSec: sides.right.team[0].throw?.landSec ?? 2.52,
        spawnSec: sides.right.team[0].throw?.spawnSec ?? 2.66,
      },
    ],
  };
  const switchEvents = [];
  const bagTimeline = {
    left: [{ startSec: 0, remaining: sides.left.bagItems }],
    right: [{ startSec: 0, remaining: sides.right.bagItems }],
  };
  const weatherTimeline = [];
  const cameraCues = Array.isArray(raw.cameraCues) ? [...raw.cameraCues] : [];

  const cutins = [];
  const moveCallouts = [];
  const freezeCallouts = [];
  const shouts = { left: [], right: [] };
  const toasts = [];
  const actMarkers = [];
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

  const pushCamera = (cam) => {
    if (!cam) return;
    if (Array.isArray(cam)) {
      for (const c of cam) cameraCues.push(c);
    } else {
      cameraCues.push(cam);
    }
  };

  let lastRegisteredTurn = 0;
  const registerTurn = (turnNum, sec) => {
    if (typeof turnNum === 'number' && turnNum > lastRegisteredTurn && typeof sec === 'number') {
      lastRegisteredTurn = turnNum;
      turnTimeline.push({ turn: turnNum, startSec: sec });
    }
  };

  // 0. Optional Opening "VS" Clash Intro (Smash Paint-Splash + 6v6 Stock Bar)
  const vsIntro = raw.vsIntro
    ? {
        startSec: Number(raw.vsIntro.startSec ?? 0),
        endSec: Number(raw.vsIntro.endSec ?? 2.8),
        ribbon: raw.vsIntro.ribbon || raw.roundLabel || raw.title || 'CHAMPIONSHIP 6V6',
        leftName: raw.vsIntro.leftName || sides.left.trainer.name,
        leftRole: raw.vsIntro.leftRole || 'DRAGON MASTER',
        leftImage: raw.vsIntro.leftImage || './assets/sprites/lance_vs.png',
        leftFlip: Boolean(raw.vsIntro.leftFlip),
        leftAceImage: raw.vsIntro.leftAceImage || './assets/artwork/dragonite.png',
        leftAceName: raw.vsIntro.leftAceName || 'ACE DRAGONITE',
        leftAceFlip: raw.vsIntro.leftAceFlip ?? true,
        leftTeam: Array.isArray(raw.vsIntro.leftTeam) ? raw.vsIntro.leftTeam : [],
        rightName: raw.vsIntro.rightName || sides.right.trainer.name,
        rightRole: raw.vsIntro.rightRole || 'WATER CHAMPION',
        rightImage: raw.vsIntro.rightImage || './assets/sprites/wallace_vs.png',
        rightFlip: Boolean(raw.vsIntro.rightFlip),
        rightAceImage: raw.vsIntro.rightAceImage || './assets/artwork/milotic.png',
        rightAceName: raw.vsIntro.rightAceName || 'ACE MILOTIC',
        rightAceFlip: raw.vsIntro.rightAceFlip ?? false,
        rightTeam: Array.isArray(raw.vsIntro.rightTeam) ? raw.vsIntro.rightTeam : [],
      }
    : null;

  if (vsIntro) {
    const s0 = vsIntro.startSec;
    const dur = Math.max(1.2, vsIntro.endSec - s0);
    if (dur >= 4.5) {
      // Staged motion-graphics SFX: Lance -> Wallace -> VS clash -> Aces -> 5v5 card deal -> exit swoosh
      pushCue({ slot: 'cutin', t: Number((s0 + 0.10).toFixed(3)), pan: -0.65, vol: 0.78, maxDur: 0.65 });
      pushCue({ slot: 'cutin', t: Number((s0 + 0.84).toFixed(3)), pan: 0.65, vol: 0.78, maxDur: 0.65 });
      pushCue({ slot: 'hit_super', t: Number((s0 + 1.22).toFixed(3)), pan: 0, vol: 0.82, maxDur: 0.55 });
      pushCue({ slot: 'sash_proc', t: Number((s0 + 1.68).toFixed(3)), pan: -0.55, vol: 0.72, maxDur: 0.6 });
      pushCue({ slot: 'sash_proc', t: Number((s0 + 2.08).toFixed(3)), pan: 0.55, vol: 0.72, maxDur: 0.6 });
      for (let i = 0; i < 5; i++) {
        pushCue({
          slot: 'ui_cursor',
          t: Number((s0 + 2.68 + i * 0.095).toFixed(3)),
          pan: Number((-0.75 + i * 0.14).toFixed(2)),
          vol: 0.75,
          maxDur: 0.22,
        });
      }
      for (let i = 0; i < 5; i++) {
        pushCue({
          slot: 'ui_cursor',
          t: Number((s0 + 3.22 + i * 0.095).toFixed(3)),
          pan: Number((0.75 - i * 0.14).toFixed(2)),
          vol: 0.75,
          maxDur: 0.22,
        });
      }
      pushCue({ slot: 'cutin', t: Number((vsIntro.endSec - 0.52).toFixed(3)), pan: 0, vol: 0.74, maxDur: 0.6 });
      flashes.push({ startSec: Number((s0 + 1.22).toFixed(3)), dur: 0.22, peak: 0.42 });
      flashes.push({ startSec: Math.max(0, vsIntro.endSec - 0.16), dur: 0.26, peak: 0.58 });
    } else {
      pushCue({ slot: 'cutin', t: Number((s0 + 0.18).toFixed(3)), pan: 0, vol: 0.92, maxDur: 0.85 });
      flashes.push({ startSec: Math.max(0, vsIntro.endSec - 0.16), dur: 0.28, peak: 0.72 });
    }
  }

  // 1. Opening Pokéball throws & cries + Optional Trainer Intro Spotlights
  if (Array.isArray(raw.trainerIntroActions)) {
    for (const act of raw.trainerIntroActions) {
      if (act?.side && trainerActionWindows[act.side] && typeof act.startSec === 'number' && typeof act.endSec === 'number') {
        trainerActionWindows[act.side].push({ startSec: act.startSec, endSec: act.endSec });
      }
    }
  }
  for (const sideKey of ['left', 'right']) {
    const poke = sides[sideKey].team[0];
    const tw = poke.throw;
    if (!tw) continue;
    const pan = sidePan(sideKey);
    trainerActionWindows[sideKey].push({
      startSec: Math.max(0, (tw.windupSec ?? tw.releaseSec - 0.25) - 0.05),
      endSec: tw.spawnSec + 0.25,
    });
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

  // 2. Intro HP plates & Legacy 1v1 Moveset dock UI SFX
  const intro = raw.intro || {};
  if (intro.fadeFromWhite) {
    flashes.push({ startSec: 0, dur: 0.48, peak: 1.0 });
  }
  const hpInSec = Number(intro.hpInSec ?? 6.0);
  const typeInSec = Number(intro.typeInSec ?? hpInSec + 0.35);
  pushCue({ slot: 'ui_cursor', t: hpInSec, pan: 0, vol: 0.72, maxDur: 0.3 });

  if (intro.moveset && !hasDualCubes) {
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

  const activeSlot = { left: 0, right: 0 };
  const runningHp = {
    left: sides.left.team.map((p) => p.maxHp),
    right: sides.right.team.map((p) => p.maxHp),
  };
  const runningBag = {
    left: sides.left.bagItems,
    right: sides.right.bagItems,
  };

  function registerHpChange(sideKey, slotIdx, { startSec, endSec, delta, toHp, isHeal, shakeOnHit }) {
    const poke = sides[sideKey].team[slotIdx];
    const maxHp = poke.maxHp;
    const fromHp = runningHp[sideKey][slotIdx];
    const targetHp =
      typeof toHp === 'number'
        ? Math.max(0, Math.min(maxHp, toHp))
        : Math.max(0, Math.min(maxHp, fromHp + (delta || 0)));
    runningHp[sideKey][slotIdx] = targetHp;
    hpChanges[sideKey][slotIdx].push({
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

  function registerItemProc(itemEv, slotOverride = null) {
    const targetSide = itemEv.side || itemEv.target || 'left';
    const slotIdx = slotOverride ?? activeSlot[targetSide];
    const pan = sidePan(targetSide);
    const fxStart = Number(itemEv.fxStart ?? itemEv.startSec);
    const fxEnd = Number(itemEv.fxEnd ?? fxStart + 1.55);
    const healStart = Number(itemEv.healStart ?? fxStart + 0.1);
    const healEnd = Number(itemEv.healEnd ?? fxStart + 1.15);

    if (itemEv.consumesItem !== false && itemConsumedAt[targetSide][slotIdx] === null) {
      itemConsumedAt[targetSide][slotIdx] = fxStart;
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
      if (typeof itemEv.healAmount === 'number' || typeof itemEv.hpAfter === 'number' || itemEv.healToFull) {
        const targetHp = itemEv.healToFull ? sides[targetSide].team[slotIdx].maxHp : itemEv.hpAfter;
        const { fromHp, toHp } = registerHpChange(targetSide, slotIdx, {
          startSec: healStart,
          endSec: healEnd,
          delta: itemEv.healAmount,
          toHp: targetHp,
          isHeal: true,
        });
        const actualHeal = Math.max(0, Math.round(toHp - fromHp));
        popups.push({
          id: `${itemEv.id || 'heal'}_${fxStart}`,
          side: targetSide,
          triggerSec: healStart + 0.1,
          kind: 'heal',
          valueText: itemEv.popupText || (actualHeal > 0 ? `+${actualHeal} HP` : 'CURED!'),
          badgeText: itemEv.badgeText || null,
          badgeStyle: 'heal',
          crit: false,
        });
      }
    }
  }

  function registerKo(sideKey, slotIdx, koCfg, fallbackTrigger) {
    const startSec = Number(koCfg.faintStartSec ?? fallbackTrigger + 0.95);
    const doneSec = Number(koCfg.faintDoneSec ?? startSec + 1.35);
    const totalDur = Math.max(0.2, doneSec - startSec);
    const recallStartSec = Number(
      koCfg.faintRecallStartSec ?? (totalDur >= 1.1 ? startSec + 0.52 : startSec + totalDur * 0.35)
    );
    const info = { faintStartSec: startSec, faintRecallStartSec: recallStartSec, faintDoneSec: doneSec, slotIdx };
    slotFaints[sideKey][slotIdx] = info;
    faintInfo[sideKey] = info;
    statusTimeline[sideKey][slotIdx].push({ startSec: doneSec, status: null });

    trainerActionWindows[sideKey].push({
      startSec: Number(Math.max(0, recallStartSec - 0.12).toFixed(3)),
      endSec: Number((doneSec + 0.15).toFixed(3)),
    });

    const poke = sides[sideKey].team[slotIdx];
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
    pushCue({ slot: 'ball_open', t: Number(recallStartSec.toFixed(3)), pan, vol: 0.85, maxDur: 0.65 });

    toasts.push({
      startSec,
      endSec: Math.max(startSec + 1.45, doneSec + 0.35),
      text: koCfg.toast || `${poke.name.toUpperCase()} FAINTED!`,
      color: '#ef4444',
      icon: 'faint',
    });
  }

  // 3. Process chronological battle events
  for (let idx = 0; idx < rawEvents.length; idx++) {
    const ev = rawEvents[idx];
    pushCamera(ev.camera);

    if (ev.type === 'turn') {
      registerTurn(Number(ev.turn), Number(ev.startSec));
      continue;
    }

    if (typeof ev.turn === 'number') {
      const tAnchor = ev.shout?.startSec ?? ev.recallStartSec ?? ev.releaseSec ?? ev.startSec ?? ev.fxStart;
      registerTurn(ev.turn, Number(tAnchor));
    }

    if (ev.type === 'camera') {
      pushCamera(ev);
      continue;
    }

    if (ev.type === 'weather') {
      weatherTimeline.push({
        type: ev.weather || 'rain',
        startSec: Number(ev.startSec),
        endSec: Number(ev.endSec ?? durationSec),
        label: ev.label || (ev.weather === 'rain' ? 'RAIN' : ''),
        totalTurns: typeof ev.totalTurns === 'number' ? ev.totalTurns : null,
        startTurn: typeof ev.startTurn === 'number' ? ev.startTurn : lastRegisteredTurn || 1,
      });
      if (ev.toast) {
        toasts.push({
          startSec: ev.toastStart ?? ev.startSec,
          endSec: ev.toastEnd ?? ev.startSec + 1.7,
          text: ev.toast,
          color: ev.color || '#38bdf8',
          icon: ev.icon || 'berry',
        });
      }
      continue;
    }

    if (ev.type === 'switch') {
      const sideKey = ev.side || 'left';
      const fromSlotIdx = activeSlot[sideKey];
      const toSlotIdx = Number(ev.toIndex);
      const nextPoke = sides[sideKey].team[toSlotIdx];
      if (!nextPoke) continue;

      const isFromFaint = Boolean(ev.fromFaint || ev.recallStartSec === undefined || ev.recallStartSec === null);
      const recallStartSec = isFromFaint ? null : Number(ev.recallStartSec);
      const recallEndSec = isFromFaint ? null : Number(ev.recallEndSec ?? recallStartSec + 0.52);
      const releaseSec = Number(ev.releaseSec ?? (recallEndSec ? recallEndSec + 0.25 : ev.startSec + 0.35));
      const landSec = Number(ev.landSec ?? releaseSec + 0.45);
      const spawnSec = Number(ev.spawnSec ?? landSec + 0.14);
      const windupSec = Number(ev.windupSec ?? Math.max(0, releaseSec - 0.2));

      activeSlot[sideKey] = toSlotIdx;
      statChanges[sideKey].push({ startSec: recallStartSec ?? releaseSec, reset: true });

      const swRecord = {
        side: sideKey,
        fromSlotIdx,
        slotIdx: toSlotIdx,
        recallStartSec,
        recallEndSec,
        windupSec,
        releaseSec,
        landSec,
        spawnSec,
      };
      activeTimeline[sideKey].push(swRecord);
      switchEvents.push(swRecord);

      const actStart = Math.min(ev.shout?.startSec ?? releaseSec, recallStartSec ?? releaseSec);
      trainerActionWindows[sideKey].push({ startSec: actStart, endSec: spawnSec + 0.2 });

      if (hasDualCubes) {
        cubeActions[sideKey].push({
          kind: 'switch',
          label: ev.cubeLabel || `⇄ SWITCH: ${nextPoke.name.toUpperCase()}`,
          startSec: actStart,
          endSec: spawnSec + 0.22,
          color: sideKey === 'left' ? '#38bdf8' : '#facc15',
        });
      }

      if (ev.shout) {
        shouts[sideKey].push({ startSec: ev.shout.startSec, endSec: ev.shout.endSec, text: ev.shout.text });
      }
      if (ev.toast) {
        toasts.push({
          startSec: ev.toastStart ?? releaseSec - 0.1,
          endSec: ev.toastEnd ?? spawnSec + 1.25,
          text: ev.toast,
          color: ev.color || (sideKey === 'left' ? '#38bdf8' : '#facc15'),
          icon: ev.icon || 'bolt',
        });
      }

      const pan = sidePan(sideKey);
      if (!isFromFaint) {
        pushCue({ slot: 'ball_open', t: recallStartSec, pan, vol: 0.78, maxDur: 0.55 });
      }
      pushCue({ slot: 'ball_throw', t: releaseSec, pan: pan * 1.15, vol: 0.9, maxDur: 0.65 });
      pushCue({ slot: 'ball_bounce', t: landSec, pan, vol: 0.85, maxDur: 0.45 });
      pushCue({ slot: 'ball_open', t: spawnSec, pan, vol: 0.95, maxDur: 0.7 });
      pushCue({
        slot: nextPoke.crySlot || 'cry_garchomp',
        t: Number((spawnSec + 0.1).toFixed(3)),
        pan,
        vol: 1.0,
        maxDur: 1.3,
      });

      events.push(ev);
      continue;
    }

    if (ev.type === 'mega_evolve') {
      const sideKey = ev.side || 'left';
      const slotIdx = typeof ev.slotIdx === 'number' ? ev.slotIdx : activeSlot[sideKey];
      const poke = sides[sideKey].team[slotIdx];
      const startSec = Number(ev.startSec ?? 0);
      const swapSec = Number(ev.swapSec ?? startSec + 1.05);
      const endSec = Number(ev.endSec ?? startSec + 2.05);
      megaTimeline[sideKey][slotIdx] = { startSec, swapSec, endSec };

      const actStart = Math.min(ev.shout?.startSec ?? startSec, startSec);
      trainerActionWindows[sideKey].push({ startSec: actStart, endSec: swapSec + 0.35 });
      if (hasDualCubes) {
        cubeActions[sideKey].push({
          kind: 'item',
          label: `✦ ${(poke?.mega?.name || `Mega ${poke?.name || ''}`).toUpperCase()}!`,
          startSec: actStart,
          endSec,
          color: '#f472b6',
        });
      }
      if (ev.shout) {
        shouts[sideKey].push({ startSec: ev.shout.startSec, endSec: ev.shout.endSec, text: ev.shout.text });
      }
      const pan = sidePan(sideKey);
      pushCue({ slot: 'mega_evolve', t: startSec, pan: pan * 0.4, vol: 0.98, maxDur: 2.1 });
      if (poke?.crySlot) {
        pushCue({ slot: poke.crySlot, t: Number((swapSec + 0.08).toFixed(3)), pan, vol: 1.0, maxDur: 1.3 });
      }
      flashes.push({ startSec: Number((swapSec - 0.06).toFixed(3)), dur: 0.34, peak: 0.72 });
      shakes.push({ startSec: swapSec, dur: 0.55, mag: 0.24 });
      toasts.push({
        startSec: Number((swapSec - 0.05).toFixed(3)),
        endSec: Number((endSec + 0.75).toFixed(3)),
        text: ev.toast || `${(poke?.name || 'POKÉMON').toUpperCase()} MEGA EVOLVED!`,
        color: ev.color || '#f472b6',
        icon: 'bolt',
      });
      events.push({ ...ev, slotIdx, startSec, swapSec, endSec });
      continue;
    }

    if (ev.type === 'trainer_item') {
      const sideKey = ev.side || 'left';
      const slotIdx = activeSlot[sideKey];
      const fxStart = Number(ev.fxStart ?? ev.startSec);
      const fxEnd = Number(ev.fxEnd ?? fxStart + 1.55);
      const actStart = ev.shout?.startSec ?? Math.max(0, fxStart - 0.25);

      trainerActionWindows[sideKey].push({ startSec: actStart, endSec: fxStart + 0.65 });

      if (hasDualCubes) {
        cubeActions[sideKey].push({
          kind: 'item',
          label: ev.cubeLabel || `✚ ${(ev.itemName || 'FULL RESTORE').toUpperCase()}`,
          startSec: actStart,
          endSec: fxEnd,
          color: '#4ade80',
        });
      }

      if (ev.shout) {
        shouts[sideKey].push({ startSec: ev.shout.startSec, endSec: ev.shout.endSec, text: ev.shout.text });
      }

      runningBag[sideKey] = Math.max(0, runningBag[sideKey] - 1);
      bagTimeline[sideKey].push({ startSec: fxStart, remaining: runningBag[sideKey] });

      if (ev.clearsStatus !== false) {
        statusTimeline[sideKey][slotIdx].push({ startSec: fxStart + 0.15, status: null });
      }

      const vfxProxy = {
        ...ev,
        type: 'item_proc',
        originalType: 'trainer_item',
        side: sideKey,
        variant: 'move_heal',
        hideIcon: true,
        consumesItem: false,
        healToFull: ev.healToFull !== false,
        color: ev.color || '#38bdf8',
        badgeText: ev.badgeText || (ev.itemName || 'FULL RESTORE').toUpperCase(),
      };
      registerItemProc(vfxProxy, slotIdx);
      events.push(vfxProxy);
      continue;
    }

    if (ev.type === 'freeze_callout') {
      registerFreezeCallout(ev);
      events.push(ev);
      continue;
    }

    if (ev.type === 'item_proc') {
      const sideKey = ev.side || ev.target || 'left';
      registerItemProc(ev, activeSlot[sideKey]);
      events.push(ev);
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
      events.push(ev);
      continue;
    }

    if (ev.type === 'act_marker') {
      actMarkers.push({
        startSec: Number(ev.startSec ?? 0),
        endSec: Number(ev.endSec ?? (Number(ev.startSec ?? 0) + 2.6)),
        act: ev.act || 'ACT 1',
        title: ev.title || '',
        subtitle: ev.subtitle || '',
        accent: ev.accent || '#facc15',
      });
      pushCue({ slot: 'ui_cursor', t: Number(ev.startSec ?? 0), pan: 0, vol: 0.65, maxDur: 0.25 });
      events.push(ev);
      continue;
    }

    if (ev.type === 'ability') {
      abilityBanners.push(ev);
      pushCue({ slot: 'intimidate', t: ev.startSec, pan: sidePan(ev.side || 'left'), vol: 0.9, maxDur: 0.75 });
      if (Array.isArray(ev.statChanges) && ev.targetSide) {
        const trig = Number(ev.statTriggerSec ?? ev.startSec + 0.35);
        for (const sc of ev.statChanges) {
          statChanges[ev.targetSide].push({ startSec: trig, stat: sc.stat, delta: sc.delta });
        }
        const label = ev.popupText || ev.statChanges.map((sc) => `${sc.delta >= 0 ? '▲' : '▼'} ${sc.stat}`).join('  ');
        popups.push({
          id: `ab_${idx}_${trig}`,
          side: ev.targetSide,
          triggerSec: trig,
          kind: ev.statChanges[0].delta < 0 ? 'debuff' : 'buff',
          valueText: label,
          badgeText: ev.title || 'ABILITY',
          badgeStyle: ev.statChanges[0].delta < 0 ? 'ko' : 'buff',
          crit: false,
        });
      } else if (ev.blocked || /BLOCK|IMMUN|PREVENT|PROTECT/i.test(String(ev.effect || ''))) {
        const trig = Number(ev.statTriggerSec ?? ev.startSec + 0.25);
        const defSide = ev.side || 'right';
        popups.push({
          id: `ab_blk_${idx}_${trig}`,
          side: defSide,
          triggerSec: trig,
          kind: 'sash',
          valueText: ev.popupText || 'BLOCKED!',
          badgeText: ev.title || 'PROTECTED',
          badgeStyle: 'ice',
          crit: false,
        });
      }
      events.push(ev);
      continue;
    }

    if (ev.type !== 'move') {
      events.push(ev);
      continue;
    }

    const actor = ev.actor || 'left';
    const target = ev.target || (ev.vfx === 'stat_boost' || ev.vfx === 'heal_or_sash' ? actor : otherSide(actor));
    const actorSlotIdx = activeSlot[actor];
    const targetSlotIdx = activeSlot[target];
    const targetPan = sidePan(target);
    const actorPoke = sides[actor].team[actorSlotIdx];

    if (hasDualCubes && ev.moveName) {
      const moveIdx = resolveMoveIndex(actorPoke, ev);
      const scanStart = Number(
        ev.cubeScanStartSec ??
          (ev.shout ? Math.max(0, ev.shout.startSec - 0.12) : Math.max(0, (ev.startSec ?? 0) - 0.45))
      );
      const lockSec = Number(
        ev.cubeLockSec ?? (ev.shout ? ev.shout.startSec + 0.36 : Math.max(scanStart + 0.28, (ev.startSec ?? 0) - 0.08))
      );
      const cubeEnd = Number(
        ev.cubeEndSec ?? Math.max(ev.endSec ?? (ev.startSec ?? 0) + 1.0, (ev.shout?.endSec ?? 0) + 0.25)
      );
      cubeActions[actor].push({
        kind: 'move',
        slotIdx: actorSlotIdx,
        moveIndex: moveIdx,
        moveName: ev.moveName,
        startSec: scanStart,
        lockSec,
        endSec: cubeEnd,
      });
      pushCue({ slot: 'ui_confirm', t: lockSec, pan: sidePan(actor) * 0.6, vol: 0.44, maxDur: 0.28 });
    }

    if (ev.setWeather) {
      weatherTimeline.push({
        type: ev.setWeather.type || 'rain',
        startSec: Number(ev.setWeather.startSec ?? ev.fxStart ?? ev.startSec),
        endSec: Number(ev.setWeather.endSec ?? durationSec),
        label: ev.setWeather.label || 'RAIN',
        totalTurns: typeof ev.setWeather.totalTurns === 'number' ? ev.setWeather.totalTurns : null,
        startTurn: typeof ev.setWeather.startTurn === 'number' ? ev.setWeather.startTurn : lastRegisteredTurn || 1,
      });
    }

    if (ev.shout) {
      shouts[actor].push({
        startSec: ev.shout.startSec,
        endSec: ev.shout.endSec,
        text: ev.shout.text,
      });
      trainerActionWindows[actor].push({
        startSec: ev.shout.startSec,
        endSec: ev.shout.endSec + 0.2,
      });
    }

    const hasCutin = Boolean(ev.cutin);
    if (hasCutin) {
      cutins.push({
        startSec: ev.cutin.startSec,
        endSec: ev.cutin.endSec,
        actor,
        actorSlotIdx,
        eyebrow: ev.cutin.eyebrow || 'FINAL BLOW',
        moveName: ev.cutin.title || `${ev.moveName.toUpperCase()}!`,
        sub: ev.cutin.subtitle || 'CHAMPION FINISHER',
        color: ev.cutin.color || ev.color || '#f59e0b',
        bg: ev.cutin.bg || null,
        trainerBg: ev.cutin.trainerBg || null,
        glow: ev.cutin.glow || null,
        image: ev.cutin.image || null,
      });
      pushCue({
        slot: 'cutin',
        t: ev.cutin.startSec,
        pan: sidePan(actor) * 0.65,
        vol: 1.0,
        maxDur: 0.85,
      });
    } else if (ev.moveName && ev.suppressCallout !== true) {
      const defaultStart =
        ev.calloutStartSec ??
        (ev.shout
          ? Number((ev.shout.endSec + 0.05).toFixed(3))
          : ev.rushSec ?? ev.chargeSec ?? ev.jumpSec ?? ev.fxStart ?? ev.startSec ?? 0);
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
        vol: 0.9,
        maxDur: 0.75,
      });
      pushCue({
        slot: 'dragon_dive',
        t: rushSec,
        hitOffset: Number(Math.max(0.18, hitSec - rushSec).toFixed(3)),
        pan: targetPan * 0.35,
        vol: 0.95,
        maxDur: 1.45,
      });
      shakes.push({ startSec: hitSec, dur: 0.85, mag: 0.42 });
    } else if (ev.vfx === 'thunder_bolt') {
      const strikeSec = Number(ev.strikeSec ?? ev.fireSec ?? (ev.startSec ?? 0) + 0.24);
      const hitSec = Number(ev.hits?.[0]?.hitSec ?? strikeSec + 0.08);
      rumbleTimes.push(hitSec);
      pushCue({
        slot: ev.sfx || 'thunder',
        t: strikeSec,
        pan: targetPan * 0.55,
        vol: 1.0,
        maxDur: 1.3,
      });
      shakes.push({ startSec: hitSec, dur: 0.62, mag: 0.32 });
      flashes.push({ startSec: strikeSec, dur: 0.16, peak: 0.38 });
    } else if (ev.vfx === 'waterfall_drop' || ev.vfx === 'water_spout') {
      const castSec = Number(ev.dropSec ?? ev.eruptSec ?? ev.fireSec ?? ev.startSec);
      const hitSec = Number(ev.hits?.[0]?.hitSec ?? castSec + 0.22);
      rumbleTimes.push(hitSec);
      pushCue({
        slot: ev.sfx || 'water_crash',
        t: castSec,
        pan: targetPan * 0.45,
        vol: 0.96,
        maxDur: 1.25,
      });
      shakes.push({ startSec: hitSec, dur: 0.62, mag: 0.3 });
    } else if (ev.vfx === 'beam') {
      const fireSec = Number(ev.fireSec ?? ev.startSec);
      const isHyper = String(ev.moveName || '').toLowerCase().includes('hyper beam');
      pushCue({
        slot: ev.sfx || (isHyper ? 'hyper_beam' : 'ice_beam'),
        t: fireSec,
        pan: 0,
        vol: 0.95,
        maxDur: 1.5,
      });
    } else if (ev.vfx === 'outrage_barrage') {
      const hitSec = Number(ev.hits?.[0]?.hitSec ?? (ev.startSec ?? 0) + 0.28);
      rumbleTimes.push(hitSec);
      for (let bi = 0; bi < 3; bi++) {
        pushCue({
          slot: bi === 0 ? (ev.sfx || 'hit_super') : 'hit_normal',
          t: Number((hitSec - 0.1 + bi * 0.22).toFixed(3)),
          pan: targetPan * 0.5,
          vol: bi === 0 ? 0.92 : 0.72,
          maxDur: 0.55,
        });
      }
      shakes.push({ startSec: hitSec - 0.08, dur: 0.82, mag: 0.36 });
    } else if (ev.vfx === 'projectile_burst') {
      const fireSec = Number(ev.fireSec ?? ev.startSec);
      const mLow = String(ev.moveName || '').toLowerCase();
      const autoSlot =
        mLow.includes('sludge')
          ? 'sludge_bomb'
          : mLow.includes('surf') || mLow.includes('hydro')
            ? 'water_crash'
            : 'ball_throw';
      pushCue({
        slot: ev.sfx || autoSlot,
        t: fireSec,
        pan: sidePan(actor) * 0.4,
        vol: 0.9,
        maxDur: 1.15,
      });
    } else if (ev.vfx === 'slash_flurry') {
      const mLow = String(ev.moveName || '').toLowerCase();
      const hitSec = Number(ev.hits?.[0]?.hitSec ?? (ev.startSec ?? 0) + 0.35);
      if (ev.sfx || mLow.includes('thunder fang') || mLow.includes('air slash')) {
        pushCue({
          slot: ev.sfx || (mLow.includes('thunder fang') ? 'thunder_fang' : 'air_slash'),
          t: Number(Math.max(0, hitSec - 0.18).toFixed(3)),
          pan: targetPan * 0.45,
          vol: 0.95,
          maxDur: 0.95,
        });
      }
    } else if (ev.vfx === 'thunder_wave') {
      const fxStart = Number(ev.fxStart ?? ev.startSec);
      const fxEnd = Number(ev.fxEnd ?? fxStart + 1.85);
      const trig = Number(ev.statusTriggerSec ?? fxStart + (fxEnd - fxStart) * 0.36);
      pushCue({
        slot: ev.sfx || 'thunder_wave',
        t: fxStart,
        pan: sidePan(actor) * 0.3,
        vol: 0.96,
        maxDur: 1.55,
      });
      shakes.push({ startSec: trig, dur: 0.45, mag: 0.16 });
      if (ev.applyStatus) {
        statusTimeline[target][targetSlotIdx].push({ startSec: trig, status: ev.applyStatus });
        popups.push({
          id: `${ev.id || 'twave'}_${idx}`,
          side: target,
          triggerSec: trig,
          kind: 'debuff',
          valueText: ev.popupText || `${ev.applyStatus}!`,
          badgeText: ev.badgeText || ev.moveName.toUpperCase(),
          badgeStyle: 'gold',
          crit: false,
        });
      }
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
        const label =
          ev.popupText || ev.statChanges.map((sc) => `${sc.delta >= 0 ? '▲' : '▼'} ${sc.stat}`).join('  ');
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
      if (ev.applyStatus) {
        const trig = Number(ev.statusTriggerSec ?? fxStart + 0.28);
        statusTimeline[target][targetSlotIdx].push({ startSec: trig, status: ev.applyStatus });
        popups.push({
          id: `${ev.id || 'status'}_${idx}`,
          side: target,
          triggerSec: trig,
          kind: 'debuff',
          valueText: ev.popupText || `${ev.applyStatus}!`,
          badgeText: ev.badgeText || ev.moveName.toUpperCase(),
          badgeStyle: ev.badgeStyle || 'gold',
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
      registerItemProc(
        {
          ...ev,
          side: target,
          consumesItem: ev.consumesItem === true,
        },
        targetSlotIdx
      );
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
              immune: ev.immune,
              applyStatus: ev.applyStatus,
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

      if (hit.immune) {
        pushCue({ slot: 'stat_drop', t: hitSec, pan: targetPan, vol: 0.9, maxDur: 0.65 });
        popups.push({
          id: `${ev.id || 'move'}_${idx}_imm${hi}`,
          side: target,
          triggerSec: hitSec,
          kind: 'sash',
          valueText: hit.valueText || 'NO EFFECT!',
          badgeText: hit.badgeText || 'IMMUNE',
          badgeStyle: hit.badgeStyle || 'gold',
          crit: false,
        });
        if (hit.afterFreezeCallout) registerFreezeCallout(hit.afterFreezeCallout);
        continue;
      }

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

      const { fromHp, toHp } = registerHpChange(target, targetSlotIdx, {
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
          (hit.ko
            ? 'ko'
            : ev.vfx === 'beam' || ev.vfx === 'waterfall_drop' || ev.vfx === 'water_spout'
              ? 'ice'
              : ev.vfx === 'dragon_charge'
                ? 'dragon'
                : 'ground'),
        crit: Boolean(hit.crit),
      });

      if (hit.applyStatus) {
        statusTimeline[target][targetSlotIdx].push({ startSec: hitSec + 0.25, status: hit.applyStatus });
      }

      if (ev.vfx === 'beam' || ev.vfx === 'slash_flurry' || ev.vfx === 'projectile_burst') {
        shakes.push({ startSec: hitSec, dur: 0.52, mag: hit.crit || hit.ko ? 0.34 : 0.24 });
      }
      if (
        hit.flash ||
        hit.crit ||
        hit.ko ||
        ev.vfx === 'beam' ||
        ev.vfx === 'dragon_charge' ||
        ev.vfx === 'waterfall_drop' ||
        ev.vfx === 'water_spout'
      ) {
        flashes.push({ startSec: hitSec, dur: 0.17, peak: hit.ko ? 0.44 : hit.crit ? 0.48 : 0.34 });
      }

      const maxHp = sides[target].team[targetSlotIdx].maxHp;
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
        registerKo(target, targetSlotIdx, hit, hitSec);
      }

      if (hit.afterProc) {
        registerItemProc(hit.afterProc, targetSlotIdx);
      }

      if (hit.afterFreezeCallout) {
        registerFreezeCallout(hit.afterFreezeCallout);
      }
    }

    events.push({ ...ev, actorSlotIdx, targetSlotIdx });
  }

  const winnerBanner = raw.winnerBanner || null;
  if (winnerBanner && typeof winnerBanner.startSec === 'number') {
    const winSide = winnerBanner.side || 'right';
    if (trainerActionWindows[winSide]) {
      trainerActionWindows[winSide].push({
        startSec: Math.max(0, winnerBanner.startSec - 0.35),
        endSec: durationSec + 2.0,
      });
    }
    pushCue({
      slot: 'victory_chime',
      t: winnerBanner.startSec,
      pan: 0,
      vol: 1.08,
      maxDur: 4.35,
    });
    if (winnerBanner.confetti) {
      pushCue({
        slot: 'ball_open',
        t: Number((winnerBanner.startSec + 0.04).toFixed(3)),
        pan: 0,
        vol: 0.52,
        maxDur: 0.65,
      });
    }
    if (winnerBanner.crySlot) {
      pushCue({
        slot: winnerBanner.crySlot,
        t: Number((winnerBanner.startSec + 0.45).toFixed(3)),
        pan: sidePan(winSide) * 0.35,
        vol: 0.78,
        maxDur: 1.35,
      });
    }
  }

  sfxCues.sort((a, b) => a.t - b.t);
  cameraCues.sort((a, b) => a.startSec - b.startSec);

  const cutinDuckWindows = cutins.map((c) => [
    Math.max(0, Number((c.startSec - 0.05).toFixed(3))),
    Math.min(durationSec, Number((c.endSec + 0.05).toFixed(3))),
  ]);
  if (winnerBanner && typeof winnerBanner.startSec === 'number' && winnerBanner.duckBgm) {
    cutinDuckWindows.push([Math.max(0, Number((winnerBanner.startSec - 0.12).toFixed(3))), durationSec]);
  }

  return {
    raw,
    id: raw.id || 'battle',
    title: raw.title || 'HD-2D Champion Arena',
    roundLabel: raw.roundLabel || '',
    arena: raw.arena || 'sinnoh_chamber',
    hasDualCubes,
    vsIntro,
    durationSec,
    bgmFile: raw.bgm || 'dpp_bgm.mp3',
    camera: {
      allowPreSweepCues: Boolean(raw.camera?.allowPreSweepCues),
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
    statusTimeline,
    itemConsumedAt,
    megaTimeline,
    slotFaints,
    faintInfo,
    activeTimeline,
    switchEvents,
    bagTimeline,
    weatherTimeline,
    turnTimeline,
    cubeActions,
    trainerActionWindows,
    cameraCues,
    cutins,
    moveCallouts,
    freezeCallouts,
    shouts,
    toasts,
    actMarkers,
    acts: Array.isArray(raw.acts) ? raw.acts : [],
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

export function isVsIntroActiveAt(compiled, sec) {
  const v = compiled.vsIntro;
  return Boolean(v && sec >= v.startSec && sec <= v.endSec);
}

export function getTurnAt(compiled, sec) {
  const list = compiled.turnTimeline;
  if (!list || list.length === 0) return null;
  let cur = null;
  for (const item of list) {
    if (sec >= item.startSec) cur = item.turn;
    else break;
  }
  return cur;
}

export function getActiveCubeActionAt(compiled, sideKey, sec) {
  const list = compiled.cubeActions?.[sideKey] || [];
  for (let i = list.length - 1; i >= 0; i--) {
    const act = list[i];
    if (sec >= act.startSec && sec <= act.endSec) return act;
  }
  return null;
}

export function getActiveTurnSideAt(compiled, sec) {
  const leftAct = getActiveCubeActionAt(compiled, 'left', sec);
  const rightAct = getActiveCubeActionAt(compiled, 'right', sec);
  if (leftAct && !rightAct) return 'left';
  if (rightAct && !leftAct) return 'right';
  if (leftAct && rightAct) return leftAct.startSec >= rightAct.startSec ? 'left' : 'right';
  return null;
}

export function getTrainerActionWindowAt(compiled, sideKey, sec) {
  const list = compiled.trainerActionWindows?.[sideKey] || [];
  for (let i = list.length - 1; i >= 0; i--) {
    const w = list[i];
    if (sec >= w.startSec && sec <= w.endSec) return w;
  }
  return null;
}

export function getMegaStateAt(compiled, sideKey, slotIdx, sec) {
  const m = compiled.megaTimeline?.[sideKey]?.[slotIdx];
  if (!m) return { isMega: false, activeEvent: null };
  return {
    isMega: sec >= m.swapSec,
    activeEvent: sec >= m.startSec && sec <= m.endSec ? m : null,
  };
}

export function getActiveSlotAt(compiled, sideKey, sec) {
  const list = compiled.activeTimeline[sideKey];
  let cur = list[0];
  for (let i = 1; i < list.length; i++) {
    if (sec >= list[i].spawnSec) cur = list[i];
    else break;
  }
  const basePoke = compiled.sides[sideKey].team[cur.slotIdx];
  const ms = getMegaStateAt(compiled, sideKey, cur.slotIdx, sec);
  const pokemon =
    ms.isMega && basePoke?.mega
      ? {
          ...basePoke,
          name: basePoke.mega.name || `Mega ${basePoke.name}`,
          tag: basePoke.mega.tag ?? 'MEGA',
          speed: basePoke.mega.speed ?? basePoke.speed,
          ability: basePoke.mega.ability ?? basePoke.ability,
          ringColor: basePoke.mega.ringColor ?? basePoke.ringColor,
          flashColor: basePoke.mega.flashColor ?? basePoke.flashColor,
          isMega: true,
        }
      : basePoke;
  return {
    ...cur,
    pokemon,
  };
}

export function getSlotVisibilityAt(compiled, sideKey, slotIdx, sec) {
  const list = compiled.activeTimeline[sideKey];
  let activeInterval = null;
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (entry.slotIdx !== slotIdx) continue;
    const next = list[i + 1] || null;
    const endLimit = next ? (next.recallEndSec ?? next.spawnSec) : compiled.durationSec + 10;
    if (sec >= entry.spawnSec && sec <= endLimit) {
      activeInterval = { entry, next };
      break;
    }
  }

  const faint = compiled.slotFaints[sideKey][slotIdx];
  if (!activeInterval) return { visible: false, spawnSec: 0, recallProgress: 0, faint };
  if (faint && sec >= faint.faintDoneSec) return { visible: false, spawnSec: activeInterval.entry.spawnSec, recallProgress: 0, faint };

  let recallProgress = 0;
  if (faint && sec >= (faint.faintRecallStartSec ?? faint.faintStartSec) && sec < faint.faintDoneSec) {
    const koRs = faint.faintRecallStartSec ?? faint.faintStartSec;
    recallProgress = Math.max(
      recallProgress,
      clamp01((sec - koRs) / Math.max(0.05, faint.faintDoneSec - koRs))
    );
  }
  if (activeInterval.next && typeof activeInterval.next.recallStartSec === 'number') {
    const rs = activeInterval.next.recallStartSec;
    const re = activeInterval.next.recallEndSec ?? rs + 0.52;
    if (sec >= rs) {
      recallProgress = clamp01((sec - rs) / Math.max(0.05, re - rs));
      if (sec >= re) return { visible: false, spawnSec: activeInterval.entry.spawnSec, recallProgress: 1, faint };
    }
  }

  return { visible: true, spawnSec: activeInterval.entry.spawnSec, recallProgress, faint };
}

export function getSlotFaintInfo(compiled, sideKey, slotIdx) {
  return compiled.slotFaints[sideKey][slotIdx] || null;
}

export function evaluateHpAt(compiled, sideKey, sec) {
  const active = getActiveSlotAt(compiled, sideKey, sec);
  const slotIdx = active.slotIdx;
  const maxHp = active.pokemon.maxHp;

  let cur = maxHp;
  if (slotIdx === 0 && sec < compiled.intro.hpInSec + 0.65) {
    const fillIn = easeOutCubic(clamp01((sec - (compiled.intro.hpInSec + 0.1)) / 0.48));
    cur = maxHp * fillIn;
  }
  let trail = cur;
  let shakeX = 0;

  for (const seg of compiled.hpChanges[sideKey][slotIdx]) {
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

  return { current: cur, trail, maxHp, shakeX, slotIdx };
}

export function evaluateStatsAt(compiled, sideKey, sec) {
  const totals = new Map();
  const latestStart = new Map();
  for (const sc of compiled.statChanges[sideKey]) {
    if (sec < sc.startSec) continue;
    if (sc.reset) {
      totals.clear();
      latestStart.clear();
      continue;
    }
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

export function evaluateStatusAt(compiled, sideKey, slotIdx, sec) {
  const list = compiled.statusTimeline[sideKey][slotIdx] || [];
  let st = null;
  for (const item of list) {
    if (sec >= item.startSec) st = item.status;
    else break;
  }
  return st;
}

export function evaluateBagAt(compiled, sideKey, sec) {
  const total = compiled.sides[sideKey].bagItems || 0;
  const label = compiled.sides[sideKey].bagItemName || 'FULL RESTORE';
  let remaining = total;
  for (const b of compiled.bagTimeline[sideKey]) {
    if (sec >= b.startSec) remaining = b.remaining;
    else break;
  }
  return { remaining, total, label };
}

export function getActiveWeatherAt(compiled, sec) {
  for (let i = compiled.weatherTimeline.length - 1; i >= 0; i--) {
    const w = compiled.weatherTimeline[i];
    if (sec >= w.startSec && sec <= w.endSec) {
      const fadeIn = clamp01((sec - w.startSec) / 0.8);
      const fadeOut = clamp01((w.endSec - sec) / 0.8);
      let label = w.label || w.type.toUpperCase();
      if (typeof w.totalTurns === 'number') {
        const curTurn = getTurnAt(compiled, sec) ?? w.startTurn;
        const elapsedTurns = Math.max(0, curTurn - w.startTurn);
        const left = Math.max(1, w.totalTurns - elapsedTurns);
        label = `${w.label || 'RAIN'} • ${left} ${left === 1 ? 'TURN' : 'TURNS'} LEFT`;
      }
      return { type: w.type, label, intensity: Math.min(fadeIn, fadeOut) };
    }
  }
  return null;
}

export function evaluatePartyAt(compiled, sideKey, sec) {
  const tr = compiled.sides[sideKey].trainer;
  const count = tr.partyCount || 6;
  const list = compiled.activeTimeline[sideKey];

  let openIdx = -1;
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    const next = list[i + 1] || null;
    if (sec >= entry.releaseSec) {
      const recalled = next && typeof next.recallStartSec === 'number' && sec >= next.recallStartSec && sec < next.releaseSec;
      openIdx = recalled ? -1 : entry.slotIdx;
    }
  }

  const arr = [];
  for (let i = 0; i < count; i++) {
    const f = compiled.slotFaints[sideKey][i];
    if (f && sec >= f.faintStartSec) arr.push('fainted');
    else if (i === openIdx) arr.push('open');
    else arr.push('closed');
  }
  return arr;
}

export function evaluatePartySlotsAt(compiled, sideKey, sec) {
  const tr = compiled.sides[sideKey].trainer;
  const team = compiled.sides[sideKey].team || [];
  const count = tr.partyCount || Math.max(6, team.length);
  const list = compiled.activeTimeline[sideKey] || [];

  let openIdx = -1;
  const revealed = new Set();
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    const next = list[i + 1] || null;
    if (sec >= entry.spawnSec) {
      revealed.add(entry.slotIdx);
    }
    if (sec >= entry.releaseSec) {
      const recalled = next && typeof next.recallStartSec === 'number' && sec >= next.recallStartSec && sec < next.releaseSec;
      openIdx = recalled ? -1 : entry.slotIdx;
    }
  }

  const slots = [];
  for (let i = 0; i < count; i++) {
    const poke = team[i] || null;
    const f = compiled.slotFaints[sideKey][i];
    let state = 'closed';
    if (f && sec >= f.faintStartSec) state = 'fainted';
    else if (i === openIdx && sec >= (list[0]?.spawnSec ?? 0)) state = 'open';
    else if (revealed.has(i)) state = 'revealed';
    slots.push({
      slotIdx: i,
      state,
      pokemonId: poke?.id || '',
      name: poke?.name || '',
    });
  }
  return slots;
}

export function evaluateEnvTimeAt(compiled, sec) {
  let slowedOverlap = 0;
  for (const fc of compiled.freezeCallouts) {
    if (sec <= fc.startSec) continue;
    const end = Math.min(sec, fc.endSec);
    if (end > fc.startSec) slowedOverlap += end - fc.startSec;
  }
  return Math.max(0, sec - slowedOverlap * 0.8);
}

export function getPhaseLabelAt(compiled, sec) {
  if (isVsIntroActiveAt(compiled, sec)) return `${sec.toFixed(1)}s — Champion VS Intro`;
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
  if (!compiled.hasDualCubes && compiled.intro.moveset && sec < compiled.intro.moveset.outSec + 0.35) {
    return `${sec.toFixed(1)}s — Canonical Moveset Deck`;
  }

  for (let i = compiled.events.length - 1; i >= 0; i--) {
    const ev = compiled.events[i];
    const s = ev.shout?.startSec ?? ev.recallStartSec ?? ev.releaseSec ?? ev.startSec ?? ev.fxStart ?? 999;
    if (sec >= s) {
      return `${sec.toFixed(1)}s — ${ev.phaseLabel || ev.moveName || ev.toast || ev.title || 'Battle Action'}`;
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
  const active = getActiveSlotAt(compiled, sideKey, sec);
  const t = compiled.itemConsumedAt[sideKey][active.slotIdx];
  return typeof t === 'number' && sec >= t;
}