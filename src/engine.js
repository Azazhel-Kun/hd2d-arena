import * as THREE from 'three';
import { clamp01, lerp, easeInOutCubic, easeOutCubic, easeOutBack, hexToInt } from './math.js';
import { compileBattle, getPhaseLabelAt, getActiveFreezeCalloutAt, evaluateEnvTimeAt } from './timeline.js';
import { buildChampionChamber, createTiltShiftComposer } from './environment.js';
import { loadSpriteSources, advanceSprite, createBillboardFactory, createTeamRing } from './sprites.js';
import { createVfxSystem } from './vfx.js';
import { createBattleHud } from './hud.js';
import { createBattleAudioEngine } from '../audioEngine.js';

const DEFAULT_BATTLE_PATH = 'battles/qf4_garchomp_vs_haxorus.json';
const KNOWN_BATTLES = [
  { path: 'battles/qf1_dragonite_vs_milotic.json', label: 'QF1: Dragonite vs. Milotic' },
  { path: 'battles/qf2_metagross_vs_gardevoir.json', label: 'QF2: Metagross vs. Gardevoir' },
  { path: 'battles/qf3_charizard_vs_volcarona.json', label: 'QF3: Charizard vs. Volcarona' },
  { path: 'battles/qf4_garchomp_vs_haxorus.json', label: 'QF4: Garchomp vs. Haxorus' },
  { path: 'battles/sf1_milotic_vs_metagross.json', label: 'SF1: Milotic vs. Metagross' },
  { path: 'battles/sf2_garchomp_vs_charizard.json', label: 'SF2: Garchomp vs. Charizard' },
  { path: 'battles/final_garchomp_vs_milotic.json', label: 'FINAL: Garchomp vs. Milotic' },
];

function getRequestedBattlePath() {
  const params = new URLSearchParams(window.location.search);
  const b = params.get('battle');
  if (b && /^[a-zA-Z0-9_./-]+\.json$/.test(b) && !b.includes('..')) {
    return b.replace(/^\/+/, '');
  }
  return DEFAULT_BATTLE_PATH;
}

async function boot() {
  const battlePath = getRequestedBattlePath();
  const resp = await fetch(`./${battlePath}`);
  if (!resp.ok) {
    throw new Error(`Failed to load battle JSON (${resp.status}): ${battlePath}`);
  }
  const rawBattle = await resp.json();
  const compiled = compileBattle(rawBattle);
  document.title = `HD-2D Sinnoh Arena — ${compiled.title}`;

  // Setup battle selector dropdown in #hud
  const battleSelect = document.getElementById('battleSelect');
  if (battleSelect) {
    battleSelect.innerHTML = '';
    const options = [...KNOWN_BATTLES];
    if (!options.some((o) => o.path === battlePath)) {
      options.unshift({ path: battlePath, label: compiled.title });
    }
    for (const opt of options) {
      const el = document.createElement('option');
      el.value = opt.path;
      el.textContent = opt.label;
      el.selected = opt.path === battlePath;
      battleSelect.appendChild(el);
    }
    battleSelect.addEventListener('change', (e) => {
      const next = e.target.value;
      const url = new URL(window.location.href);
      url.searchParams.set('battle', next);
      window.location.href = url.toString();
    });
  }

  // --- Three.js Scene, Renderer & Two-Pass TiltShift Composer ---
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(18, window.innerWidth / window.innerHeight, 0.1, 180);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  document.body.appendChild(renderer.domElement);

  const post = createTiltShiftComposer(renderer, scene, camera, compiled.camera);
  const billboards = [];
  const addBillboard = createBillboardFactory(scene, billboards);
  const chamber = buildChampionChamber(scene, addBillboard);
  const vfx = createVfxSystem(scene, billboards, addBillboard);
  const hud = createBattleHud(compiled);

  const trainersBySide = {};
  const pokemonBySide = {};
  const teamRings = {};
  const portraitDataUrls = {};
  const sidePositions = {};

  // --- Load Trainers & Pokémon Sprites via ImageDecoder ---
  await Promise.all(
    ['left', 'right'].map(async (sideKey) => {
      const tr = compiled.sides[sideKey].trainer;
      const anim = await loadSpriteSources(tr.sources, Boolean(tr.flipX), tr.name, sideKey === 'left' ? '#38bdf8' : '#f59e0b');
      portraitDataUrls[tr.id] = anim.portraitUrl;
      const width = tr.height * anim.aspect;
      const { pivot, mesh, mat } = addBillboard(anim.tex, tr.x, tr.y ?? 0.03, tr.z, width, tr.height, 0.14);
      trainersBySide[sideKey] = {
        ...anim,
        side: sideKey,
        id: tr.id,
        height: tr.height,
        pivot,
        mesh,
        mat,
        throwDir: tr.throwDir ?? (sideKey === 'left' ? 1 : -1),
        animOffsetMs: tr.animOffsetMs || 0,
        startX: tr.x,
        baseY: tr.y ?? 0.03,
        startZ: tr.z,
        moveTo: tr.moveTo || null,
        walkBob: tr.walkBob ?? 0,
        walkSteps: tr.walkSteps ?? 7,
        handOffset: tr.handOffset || { x: sideKey === 'left' ? 0.45 : -0.45, y: 1.8, z: 0.15 },
      };
    })
  );

  await Promise.all(
    ['left', 'right'].map(async (sideKey, idx) => {
      const p = compiled.sides[sideKey].pokemon;
      const anim = await loadSpriteSources(p.sources, Boolean(p.flipX), p.name, p.ringColor || '#38bdf8');
      portraitDataUrls[p.id] = anim.portraitUrl;
      const width = p.height * anim.aspect;
      const flashColor = hexToInt(p.flashColor, sideKey === 'left' ? 0x7dd3fc : 0xfde047);
      const { pivot, mesh, mat } = addBillboard(anim.tex, p.x, 0.03, p.z, width, p.height, 0.16, {
        emissiveColor: flashColor,
        castShadow: false,
      });
      pivot.visible = false;

      const timing = p.throw || { windupSec: 0.35, releaseSec: 0.55, landSec: 1.08, spawnSec: 1.22 };
      pokemonBySide[sideKey] = {
        ...anim,
        side: sideKey,
        id: p.id,
        pivot,
        mesh,
        mat,
        baseX: p.x,
        baseY: 0.03,
        baseZ: p.z,
        flashColor,
        spawnSec: timing.spawnSec,
        animOffsetMs: p.animOffsetMs || 0,
      };
      sidePositions[sideKey] = new THREE.Vector3(p.x, 0.03, p.z);

      teamRings[sideKey] = createTeamRing(
        scene,
        p.x,
        p.z,
        p.ringRadius || 1.35,
        hexToInt(p.ringColor, sideKey === 'left' ? 0x38bdf8 : 0xf59e0b),
        (p.animOffsetMs || 0) * 0.01,
        timing.spawnSec
      );

      const tr = trainersBySide[sideKey];
      if (tr) {
        const launchOrigin = new THREE.Vector3(
          tr.startX + tr.handOffset.x,
          tr.baseY + tr.handOffset.y,
          tr.startZ + tr.handOffset.z
        );
        vfx.createPokeballEvent(p, launchOrigin, tr.throwDir, timing, idx * 77);
      }
    })
  );

  const lookTarget = new THREE.Vector3(0, 1.35, -0.3);

  function computePokemonPose(sideKey, sec, sp) {
    let sm = 1;
    let ox = 0;
    let oy = 0;
    let tz = 0;
    let emH = sp.flashColor;
    let emP = Math.pow(1 - clamp01((sec - sp.spawnSec) / 0.48), 2) * 3;
    const dirToEnemy = sideKey === 'left' ? 1 : -1;

    for (const ev of compiled.events) {
      if (ev.type === 'item_proc') {
        if ((ev.side || ev.target) === sideKey && sec >= ev.fxStart && sec <= ev.fxEnd) {
          const u = clamp01((sec - ev.fxStart) / Math.max(0.05, ev.fxEnd - ev.fxStart));
          emH = hexToInt(ev.color, ev.variant === 'sash' ? 0xfacc15 : 0x4ade80);
          emP = Math.max(emP, Math.sin(u * Math.PI) * (1.1 + Math.sin(sec * 22) * 0.35));
        }
        continue;
      }
      if (ev.type !== 'move') continue;

      const actor = ev.actor || 'left';
      const target = ev.target || (actor === 'left' ? 'right' : 'left');

      // Attacker animation
      if (actor === sideKey) {
        if (ev.vfx === 'ground_slam') {
          const jS = ev.jumpSec ?? ev.slamSec - 0.32;
          const sS = ev.slamSec ?? jS + 0.32;
          if (sec >= jS && sec < sS) {
            const j = clamp01((sec - jS) / Math.max(0.05, sS - jS));
            oy += Math.sin(j * Math.PI) * 1.25;
            ox += dirToEnemy * 0.42 * Math.sin(j * Math.PI);
            tz += dirToEnemy * (j < 0.5 ? 0.15 : -0.2) * Math.sin(j * Math.PI);
          } else if (sec >= sS && sec < sS + 0.22) {
            oy -= 0.08 * Math.sin(clamp01((sec - sS) / 0.22) * Math.PI);
          }
        } else if (ev.vfx === 'dragon_charge') {
          const rS = ev.rushSec ?? ev.chargeSec ?? ev.startSec;
          const hS = ev.hits?.[0]?.hitSec ?? rS + 0.32;
          const eS = ev.endSec ?? hS + 0.9;
          if (sec >= rS && sec < hS) {
            const u = clamp01((sec - rS) / Math.max(0.05, hS - rS));
            const rush = easeInOutCubic(u);
            ox += dirToEnemy * lerp(-0.32, 1.55, rush);
            oy += Math.sin(u * Math.PI) * 0.42;
            tz += -dirToEnemy * lerp(-0.1, 0.24, rush);
            emH = hexToInt(ev.color, 0x6366f1);
            emP = Math.max(emP, 0.8 + rush * 1.4);
          } else if (sec >= hS && sec < eS) {
            const ret = easeOutCubic(clamp01((sec - hS) / Math.max(0.12, (eS - hS) * 0.55)));
            ox += dirToEnemy * lerp(1.55, 0, ret);
            tz += -dirToEnemy * lerp(0.24, 0, ret);
            emH = hexToInt(ev.color, 0x6366f1);
            emP = Math.max(emP, (1 - ret) * 1.6);
          }
        } else if (ev.vfx === 'beam' || ev.vfx === 'projectile_burst') {
          const cS = ev.chargeSec ?? ev.fireSec ?? ev.startSec;
          const eS = ev.endSec ?? cS + 1.4;
          if (sec >= cS && sec < eS) {
            const th = clamp01((sec - cS) / 0.22) * (1 - clamp01((sec - (eS - 0.22)) / 0.22));
            ox += dirToEnemy * 0.38 * th;
            tz += -dirToEnemy * 0.09 * th;
          }
        } else if (ev.vfx === 'slash_flurry' && Array.isArray(ev.hits)) {
          for (const h of ev.hits) {
            const s = h.slashStart ?? h.hitSec - 0.18;
            const e = h.slashEnd ?? h.hitSec + 0.55;
            if (sec >= s && sec <= e) {
              const u = clamp01((sec - s) / Math.max(0.05, e - s));
              const lunge = Math.sin(u * Math.PI);
              ox += dirToEnemy * 1.05 * lunge;
              oy += Math.sin(u * Math.PI) * 0.28;
              tz += -dirToEnemy * 0.18 * lunge;
            }
          }
        } else if (ev.vfx === 'stat_boost') {
          const fS = ev.fxStart ?? ev.startSec;
          const fE = ev.fxEnd ?? fS + 1.65;
          if (sec >= fS && sec <= fE) {
            const u = clamp01((sec - fS) / Math.max(0.05, fE - fS));
            oy += Math.abs(Math.sin(u * Math.PI * 3)) * 0.24 * Math.sin(u * Math.PI);
            emH = hexToInt(ev.color, 0xf59e0b);
            emP = Math.max(emP, Math.sin(u * Math.PI) * 1.15);
          }
        } else if (ev.vfx === 'heal_or_sash') {
          const fS = ev.fxStart ?? ev.startSec;
          const fE = ev.fxEnd ?? fS + 1.55;
          if (sec >= fS && sec <= fE) {
            const u = clamp01((sec - fS) / Math.max(0.05, fE - fS));
            emH = hexToInt(ev.color, 0x22d3ee);
            emP = Math.max(emP, Math.sin(u * Math.PI) * (1.05 + Math.sin(sec * 20) * 0.3));
          }
        }
      }

      // Target hit reactions & mid-move procs
      if (target === sideKey && Array.isArray(ev.hits)) {
        for (const h of ev.hits) {
          const hitSec = h.hitSec;
          if (h.ko) {
            const faintStart = h.faintStartSec ?? hitSec + 1.0;
            const faintDone = h.faintDoneSec ?? faintStart + 0.72;
            // Stay planted in place taking damage for 1.0s before fainting!
            if (sec >= hitSec && sec < faintStart) {
              const el = sec - hitSec;
              const d = 1 - clamp01(el / Math.max(0.1, faintStart - hitSec));
              ox += Math.sin(el * 76) * 0.13 * d;
              tz += Math.sin(el * 38) * 0.08 * d;
              emH = 0xef4444;
              emP = Math.max(emP, (0.35 + d * 2.4) * (Math.sin(el * 44) > -0.25 ? 1 : 0.25));
            } else if (sec >= faintStart && sec < faintDone) {
              const f = clamp01((sec - faintStart) / Math.max(0.05, faintDone - faintStart));
              oy -= easeInOutCubic(f) * 2.3;
              tz += -dirToEnemy * f * 0.45;
              sm *= 1 - f * 0.65;
              emH = 0xef4444;
              emP = Math.sin(f * Math.PI) * 2.4;
            }
          } else if (sec >= hitSec && sec < hitSec + 0.85) {
            const el = sec - hitSec;
            const d = 1 - clamp01(el / 0.85);
            ox += -dirToEnemy * 0.5 * Math.sin(clamp01(el / 0.65) * Math.PI) + Math.sin(el * 68) * 0.18 * d;
            oy += Math.sin(clamp01(el / 0.32) * Math.PI) * 0.36;
            tz += -dirToEnemy * 0.16 * d;
            emH = hexToInt(ev.color, 0xfb923c);
            emP = Math.max(emP, d * 2.6 * (Math.sin(el * 44) > -0.2 ? 1 : 0.25));
          }

          if (h.afterProc && (h.afterProc.side || target) === sideKey) {
            const ap = h.afterProc;
            if (sec >= ap.fxStart && sec <= ap.fxEnd) {
              const u = clamp01((sec - ap.fxStart) / Math.max(0.05, ap.fxEnd - ap.fxStart));
              emH = hexToInt(ap.color, ap.variant === 'sash' ? 0xfacc15 : 0x4ade80);
              emP = Math.max(emP, Math.sin(u * Math.PI) * (1.05 + Math.sin(sec * 22) * 0.35));
            }
          }
        }
      }
    }

    return { sm, ox, oy, tz, emH, emP };
  }

  function setProgress(rawT) {
    const t = clamp01(rawT);
    const sec = t * compiled.durationSec;

    // Camera sweep (exact V9.3 framing & 16:9 / 9:16 responsive branch)
    const sweepT = clamp01(
      (sec - compiled.camera.sweepStartSec) / Math.max(0.01, compiled.camera.sweepEndSec - compiled.camera.sweepStartSec)
    );
    const e = easeInOutCubic(sweepT);
    const postT = clamp01(
      (sec - compiled.camera.sweepEndSec) / Math.max(0.01, compiled.durationSec - compiled.camera.sweepEndSec)
    );
    const isP = camera.aspect < 1;

    const fov = lerp(isP ? 30 : 18, isP ? 47 : 36, e);
    const dist = lerp(isP ? 36.5 : 22.5, isP ? 22 : 16.5, e) + Math.sin(postT * Math.PI) * 0.55;
    const orb = lerp(0, 0.52, e) + Math.sin(postT * Math.PI * 1.5) * 0.05;
    const pitch = lerp(0.055, 0.58, e) - Math.sin(postT * Math.PI) * 0.015;

    let dShift = 0;
    if (compiled.intro.moveset) {
      const ms = compiled.intro.moveset;
      dShift =
        (easeOutCubic(clamp01((sec - ms.inSec) / 0.5)) - easeInOutCubic(clamp01((sec - ms.outSec) / 0.45))) * -0.42;
    }

    let shX = 0;
    let shY = 0;
    for (const sk of compiled.shakes) {
      if (sec >= sk.startSec && sec < sk.startSec + sk.dur) {
        const dt = sec - sk.startSec;
        const a = Math.pow(1 - dt / sk.dur, 1.35) * sk.mag;
        shX += (Math.sin(dt * 56) + Math.sin(dt * 91) * 0.5) * a;
        shY += (Math.cos(dt * 69) + Math.sin(dt * 107) * 0.5) * a * 0.85;
      }
    }

    const tgt = new THREE.Vector3(lookTarget.x + shX * 0.45, lookTarget.y + dShift + shY * 0.45, lookTarget.z);
    const hz = Math.cos(pitch) * dist;
    camera.fov = fov;
    camera.position.set(tgt.x + Math.sin(orb) * hz + shX, tgt.y + Math.sin(pitch) * dist + shY, tgt.z + Math.cos(orb) * hz);
    camera.lookAt(tgt);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // During freeze_callout, slow down sprite animation cadence cleanly to emphasize the tactical freeze
    const activeFreeze = getActiveFreezeCalloutAt(compiled, sec);
    const spriteTime = activeFreeze ? activeFreeze.startSec + (sec - activeFreeze.startSec) * 0.25 : sec;

    // Trainers
    for (const sideKey of ['left', 'right']) {
      const tr = trainersBySide[sideKey];
      if (!tr) continue;
      let sx = 0;
      let tz = 0;
      let hy = 0;
      const tw = compiled.sides[sideKey].pokemon.throw;
      if (tw) {
        if (sec >= tw.windupSec && sec < tw.releaseSec) {
          const w = easeInOutCubic(clamp01((sec - tw.windupSec) / Math.max(0.01, tw.releaseSec - tw.windupSec)));
          sx += -tr.throwDir * 0.34 * w;
          tz += tr.throwDir * 0.14 * w;
        } else if (sec >= tw.releaseSec && sec < tw.releaseSec + 0.16) {
          const l = easeOutCubic(clamp01((sec - tw.releaseSec) / 0.16));
          sx += lerp(-tr.throwDir * 0.34, tr.throwDir * 0.55, l);
          tz += lerp(tr.throwDir * 0.14, -tr.throwDir * 0.18, l);
          hy += Math.sin(l * Math.PI) * 0.16;
        } else if (sec >= tw.releaseSec + 0.16 && sec < tw.releaseSec + 0.48) {
          const r = easeOutCubic(clamp01((sec - (tw.releaseSec + 0.16)) / 0.32));
          sx += lerp(tr.throwDir * 0.55, 0, r);
          tz += lerp(-tr.throwDir * 0.18, 0, r);
        }
      }
      for (const sh of compiled.shouts[sideKey]) {
        if (sec >= sh.startSec && sec < sh.startSec + 0.42) {
          const p = Math.sin(clamp01((sec - sh.startSec) / 0.42) * Math.PI);
          sx += tr.throwDir * 0.22 * p;
          tz += -tr.throwDir * 0.09 * p;
          hy += p * 0.1;
        }
      }
      const bx = tr.moveTo ? lerp(tr.startX, tr.moveTo.x, e) : tr.startX;
      const bz = tr.moveTo ? lerp(tr.startZ, tr.moveTo.z, e) : tr.startZ;
      const wy =
        tr.moveTo && tr.walkBob > 0
          ? Math.abs(Math.sin(sweepT * Math.PI * (tr.walkSteps || 7))) * tr.walkBob * Math.sin(sweepT * Math.PI)
          : 0;
      tr.pivot.position.set(bx + sx, tr.baseY + hy + wy, bz);
      tr.mesh.rotation.z = tz;
      if (advanceSprite(tr, spriteTime)) {
        const b = Math.sin(spriteTime * 4.4 + tr.animOffsetMs) * 0.032;
        tr.mesh.scale.set(1 - b * 0.5, 1 + b, 1);
      }
    }

    // Pokéball throws
    vfx.updatePokeballEvents(sec);

    // Pokémon sprites + team rings
    for (const sideKey of ['left', 'right']) {
      const sp = pokemonBySide[sideKey];
      const r = teamRings[sideKey];
      if (!sp) continue;
      const faint = compiled.faintInfo[sideKey];
      const se = sec - sp.spawnSec;
      const gone = se < 0 || (faint && sec >= faint.faintDoneSec);

      if (gone) {
        sp.pivot.visible = sp.mesh.castShadow = false;
        if (r) r.group.visible = false;
        continue;
      }

      sp.pivot.visible = sp.mesh.castShadow = true;
      const popT = clamp01(se / 0.42);
      const stretch = Math.sin(popT * Math.PI) * 0.18;
      const pose = computePokemonPose(sideKey, sec, sp);
      const sm = lerp(0.12, 1, easeOutBack(popT)) * pose.sm;

      sp.pivot.position.set(sp.baseX + pose.ox, sp.baseY + pose.oy, sp.baseZ);
      sp.mesh.rotation.z = pose.tz;
      sp.mat.emissive.setHex(pose.emH);
      sp.mat.emissiveIntensity = pose.emP;
      const b = advanceSprite(sp, spriteTime) ? Math.sin(spriteTime * 4.4 + sp.animOffsetMs) * 0.032 : 0;
      sp.mesh.scale.set(sm * (1 - stretch * 0.45) * (1 - b * 0.5), sm * (1 + stretch) * (1 + b), 1);

      if (r) {
        if (se < 0.04) {
          r.group.visible = false;
        } else {
          r.group.visible = true;
          const rIn = easeOutCubic(clamp01((se - 0.04) / 0.45));
          const pu = 1 + Math.sin(sec * 3.8 + r.phase) * 0.035;
          r.group.scale.setScalar(lerp(0.15, 1, rIn));
          r.ring.scale.set(pu, pu, 1);
          r.ringMat.opacity = rIn * (0.3 + Math.sin(sec * 3.8 + r.phase) * 0.08);
          r.fillMat.opacity = rIn * 0.08;
        }
      }
    }

    // Move & Item VFX archetypes
    vfx.updateMoveVfx(sec, compiled, sidePositions);

    // Orient Y-billboards toward camera + update flames/dust
    for (const b of billboards) {
      b.rotation.y = Math.atan2(camera.position.x - b.position.x, camera.position.z - b.position.z);
    }
    chamber.update(evaluateEnvTimeAt(compiled, sec));

    const blur = compiled.camera.tiltShiftBlurPx * (window.innerHeight / 1080) * lerp(0.55, 1.0, e);
    post.setBlur(blur);
    post.composer.render();

    // Update HTML/CSS Platinum HUD
    hud.update(sec, camera, trainersBySide, pokemonBySide, portraitDataUrls);

    const lbl = document.getElementById('phaseLabel');
    if (lbl) lbl.textContent = getPhaseLabelAt(compiled, sec);
  }

  // --- Wire Interactive Playback & Audio Sync ---
  const scrubber = document.getElementById('scrubber');
  const playBtn = document.getElementById('playBtn');
  const muteBtn = document.getElementById('muteBtn');
  const battleAudio = createBattleAudioEngine({
    durationSec: compiled.durationSec,
    sfxCues: compiled.sfxCues,
    cutinDuckWindows: compiled.cutinDuckWindows,
    bgmFile: compiled.bgmFile,
  });

  window.__battleAudio = battleAudio;
  window.__battleMeta = {
    id: compiled.id,
    title: compiled.title,
    durationSec: compiled.durationSec,
    battlePath,
    sfxCount: compiled.sfxCues.length,
    cutinCount: compiled.cutins.length,
    freezeCalloutCount: compiled.freezeCallouts.length,
  };

  let playing = false;
  let startTime = 0;
  let playSeq = 0;

  function updatePlayLabel() {
    if (playBtn) {
      playBtn.textContent = playing ? 'Pause Battle' : `Play ${compiled.durationSec.toFixed(0)}s Battle`;
    }
  }
  updatePlayLabel();

  scrubber.addEventListener('input', (ev) => {
    playing = false;
    playSeq += 1;
    const t = parseFloat(ev.target.value);
    battleAudio.seek(t * compiled.durationSec);
    updatePlayLabel();
    setProgress(t);
  });

  muteBtn.addEventListener('click', () => {
    const nextMuted = battleAudio.setMuted(!battleAudio.isMuted());
    muteBtn.setAttribute('aria-pressed', String(nextMuted));
    muteBtn.textContent = nextMuted ? 'SFX Off' : 'SFX On';
  });

  playBtn.addEventListener('click', async () => {
    if (playing) {
      playing = false;
      playSeq += 1;
      battleAudio.stop();
      updatePlayLabel();
      return;
    }
    const seq = ++playSeq;
    let startT = parseFloat(scrubber.value);
    if (startT >= 0.995) {
      startT = 0;
      scrubber.value = '0';
      setProgress(0);
    }
    playing = true;
    updatePlayLabel();
    const startSec = startT * compiled.durationSec;
    await battleAudio.startFrom(startSec);
    if (!playing || seq !== playSeq) return;
    startTime = performance.now() - startSec * 1000;
    requestAnimationFrame(tick);
  });

  function tick(now) {
    if (!playing) return;
    const t = Math.min((now - startTime) / (compiled.durationSec * 1000), 1);
    scrubber.value = t.toFixed(4);
    setProgress(t);
    battleAudio.update(t * compiled.durationSec);
    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      playing = false;
      battleAudio.stop();
      updatePlayLabel();
    }
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    post.setSize(window.innerWidth, window.innerHeight);
    setProgress(parseFloat(scrubber.value));
  });

  // Initial deterministic frame & Playwright export hook
  setProgress(0);
  window.__renderFrame = (frameIndex, totalFrames = Math.round(compiled.durationSec * 60)) => {
    const hudBar = document.getElementById('hud');
    if (hudBar) hudBar.style.display = 'none';
    setProgress(frameIndex / Math.max(1, totalFrames - 1));
  };

  battleAudio.prefetch();
}

boot().catch((err) => {
  console.error('Arena boot failed:', err);
  const lbl = document.getElementById('phaseLabel');
  if (lbl) lbl.textContent = `Error: ${err.message}`;
});
