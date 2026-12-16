import * as THREE from 'three';
import { clamp01, lerp, easeInCubic, easeInOutCubic, easeOutCubic, easeOutBack, hexToInt } from './math.js';
import {
  compileBattle,
  getPhaseLabelAt,
  getActiveFreezeCalloutAt,
  evaluateEnvTimeAt,
  getActiveSlotAt,
  getSlotVisibilityAt,
  getMegaStateAt,
  getActiveWeatherAt,
  getTrainerActionWindowAt,
} from './timeline.js';
import { buildChampionChamber, createTiltShiftComposer } from './environment.js';
import { loadSpriteSources, advanceSprite, createBillboardFactory } from './sprites.js';
import { createVfxSystem } from './vfx.js';
import { createBattleHud } from './hud.js';
import { createBattleAudioEngine } from '../audioEngine.js';

const DEFAULT_BATTLE_PATH = 'battles/qf4_garchomp_vs_haxorus.json';
const KNOWN_BATTLES = [
  { path: 'battles/ep1_qf1_lance_vs_wallace_6v6.json', label: 'EP1 (6v6): Lance vs. Wallace' },
  { path: 'battles/ep2_qf2_steven_vs_diantha_6v6.json', label: 'EP2 (6v6): Steven vs. Diantha' },
  { path: 'battles/qf1_dragonite_vs_milotic.json', label: 'QF1 (1v1): Dragonite vs. Milotic' },
  { path: 'battles/qf2_metagross_vs_gardevoir.json', label: 'QF2 (1v1): Metagross vs. Gardevoir' },
  { path: 'battles/qf3_charizard_vs_volcarona.json', label: 'QF3 (1v1): Charizard vs. Volcarona' },
  { path: 'battles/qf4_garchomp_vs_haxorus.json', label: 'QF4 (1v1): Garchomp vs. Haxorus' },
  { path: 'battles/sf1_milotic_vs_metagross.json', label: 'SF1 (1v1): Milotic vs. Metagross' },
  { path: 'battles/sf2_garchomp_vs_charizard.json', label: 'SF2 (1v1): Garchomp vs. Charizard' },
  { path: 'battles/final_garchomp_vs_milotic.json', label: 'FINAL (1v1): Garchomp vs. Milotic' },
];

function getRequestedBattlePath() {
  const params = new URLSearchParams(window.location.search);
  const b = params.get('battle');
  if (b && /^[a-zA-Z0-9_./-]+\.json$/.test(b) && !b.includes('..')) {
    return b.replace(/^\/+/, '');
  }
  return DEFAULT_BATTLE_PATH;
}

/**
 * Measures the opaque pixel bounding box of a sprite texture so animated GIFs
 * with extra transparent margins match the idle PNG's exact height, aspect ratio,
 * and ground foot-line with zero size jump.
 */
function measureOpaqueBounds(imgOrCanvas) {
  if (!imgOrCanvas) return null;
  const w = imgOrCanvas.naturalWidth || imgOrCanvas.width || 0;
  const h = imgOrCanvas.naturalHeight || imgOrCanvas.height || 0;
  if (w <= 0 || h <= 0) return null;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(imgOrCanvas, 0, 0, w, h);
  let data;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return null;
  }

  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxY < minY || maxX < minX) return null;
  return {
    w,
    h,
    heightFrac: (maxY - minY + 1) / h,
    padBottomFrac: (h - 1 - maxY) / h,
  };
}

function createRecallBeam(scene) {
  const group = new THREE.Group();
  group.visible = false;
  const mat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.72, 1, 12, 1, true), mat);
  group.add(beam);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfecdd3,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.28, 1, 10, 1, true), coreMat);
  group.add(core);
  const light = new THREE.PointLight(0xf43f5e, 0, 12, 1.6);
  scene.add(light);
  scene.add(group);
  return { group, beam, core, mat, coreMat, light };
}

async function boot() {
  const battlePath = getRequestedBattlePath();
  const resp = await fetch(`./${battlePath}`);
  if (!resp.ok) {
    throw new Error(`Failed to load battle JSON (${resp.status}): ${battlePath}`);
  }
  const rawBattle = await resp.json();
  const compiled = compileBattle(rawBattle);
  document.title = `HD-2D Arena — ${compiled.title}`;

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
  const camera = new THREE.PerspectiveCamera(24, window.innerWidth / window.innerHeight, 0.1, 180);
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
  const chamber = buildChampionChamber(scene, addBillboard, compiled.arena);
  const vfx = createVfxSystem(scene, billboards, addBillboard);
  const hud = createBattleHud(compiled);

  const trainersBySide = {};
  const pokemonTeams = { left: [], right: [] };
  const recallBeams = { left: createRecallBeam(scene), right: createRecallBeam(scene) };
  const portraitDataUrls = {};
  const sidePositions = {};

  // --- Load Trainers (Static Idle Sprite + Pixel-Matched B2W2 Animated Action GIF) ---
  await Promise.all(
    ['left', 'right'].map(async (sideKey) => {
      const tr = compiled.sides[sideKey].trainer;
      const accentHex = sideKey === 'left' ? '#38bdf8' : '#f59e0b';
      const anim = await loadSpriteSources(tr.sources, Boolean(tr.flipX), tr.name, accentHex);

      let actionAnim = null;
      let actionScaleX = 1;
      let actionScaleY = 1;
      let actionOffsetY = 0;

      if (Array.isArray(tr.actionSources) && tr.actionSources.length > 0) {
        try {
          const loadedAct = await loadSpriteSources(tr.actionSources, Boolean(tr.flipX), tr.name, accentHex);
          if (loadedAct && loadedAct.frames && loadedAct.frames.length > 1) {
            actionAnim = loadedAct;
            advanceSprite(actionAnim, 0);

            const idleBounds = measureOpaqueBounds(anim.tex?.image);
            const actBounds = measureOpaqueBounds(actionAnim.tex?.image);
            if (idleBounds && actBounds && actBounds.heightFrac > 0.1) {
              const rawSy = idleBounds.heightFrac / actBounds.heightFrac;
              actionScaleY = Math.max(0.6, Math.min(1.85, rawSy));
              actionScaleX = actionScaleY * (actionAnim.aspect / Math.max(0.1, anim.aspect));
              const idleFootY = tr.height * idleBounds.padBottomFrac;
              const actFootY = tr.height * (0.5 - 0.5 * actionScaleY + actionScaleY * actBounds.padBottomFrac);
              actionOffsetY = idleFootY - actFootY;
            } else {
              actionScaleX = actionAnim.aspect / Math.max(0.1, anim.aspect);
            }
          }
        } catch (err) {
          console.warn(`Optional animated sprite not found for ${tr.name}; using static sprite.`, err);
        }
      }

      portraitDataUrls[tr.id] = anim.portraitUrl;
      portraitDataUrls[`${tr.id}_live`] = anim.portraitUrl;

      const width = tr.height * anim.aspect;
      const { pivot, mesh, mat } = addBillboard(anim.tex, tr.x, tr.y ?? 0.03, tr.z, width, tr.height, 0.14);
      const baseMeshY = mesh.position.y;
      trainersBySide[sideKey] = {
        ...anim,
        actionAnim,
        actionScaleX,
        actionScaleY,
        actionOffsetY,
        baseMeshY,
        usingActionTex: false,
        lastLiveFrameIdx: -1,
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

  // --- Load All Pokémon in Both Teams (No floor circles) ---
  await Promise.all(
    ['left', 'right'].map(async (sideKey, sideIdx) => {
      const team = compiled.sides[sideKey].team;
      const lead = team[0];
      sidePositions[sideKey] = new THREE.Vector3(lead.x, 0.03, lead.z);

      const loadedTeam = await Promise.all(
        team.map(async (p, slotIdx) => {
          const anim = await loadSpriteSources(p.sources, Boolean(p.flipX), p.name, p.ringColor || '#38bdf8');
          portraitDataUrls[p.id] = anim.portraitUrl;

          let megaAnim = null;
          let megaScaleX = 1;
          let megaScaleY = 1;
          let megaOffsetY = 0;
          if (p.mega && Array.isArray(p.mega.sources) && p.mega.sources.length > 0) {
            try {
              megaAnim = await loadSpriteSources(
                p.mega.sources,
                Boolean(p.flipX),
                p.mega.name || p.name,
                p.mega.ringColor || p.ringColor || '#f472b6'
              );
              advanceSprite(megaAnim, 0);
              portraitDataUrls[`${p.id}_mega`] = megaAnim.portraitUrl;
              const baseH = p.height || 3.1;
              const targetH = p.mega.height || baseH * 1.12;
              const idleB = measureOpaqueBounds(anim.tex?.image);
              const megaB = measureOpaqueBounds(megaAnim.tex?.image);
              if (idleB && megaB && megaB.heightFrac > 0.1) {
                megaScaleY = (targetH / baseH) * (idleB.heightFrac / megaB.heightFrac);
                megaScaleX = megaScaleY * (megaAnim.aspect / Math.max(0.1, anim.aspect));
                const idleFootY = baseH * idleB.padBottomFrac;
                const megaFootY = baseH * (0.5 - 0.5 * megaScaleY + megaScaleY * megaB.padBottomFrac);
                megaOffsetY = idleFootY - megaFootY;
              } else {
                megaScaleY = targetH / baseH;
                megaScaleX = megaScaleY * (megaAnim.aspect / Math.max(0.1, anim.aspect));
              }
            } catch (err) {
              console.warn(`Optional Mega sprite failed for ${p.name}:`, err);
            }
          }

          const width = p.height * anim.aspect;
          const flashColor = hexToInt(p.flashColor, sideKey === 'left' ? 0x7dd3fc : 0xfde047);
          const { pivot, mesh, mat } = addBillboard(anim.tex, p.x, 0.03, p.z, width, p.height, 0.16, {
            emissiveColor: flashColor,
            castShadow: false,
          });
          const baseMeshY = mesh.position.y;
          pivot.visible = false;
          return {
            ...anim,
            megaAnim,
            megaScaleX,
            megaScaleY,
            megaOffsetY,
            baseMeshY,
            usingMegaTex: false,
            side: sideKey,
            slotIdx,
            id: p.id,
            pivot,
            mesh,
            mat,
            baseX: p.x,
            baseY: 0.03,
            baseZ: p.z,
            flashColor,
            spawnSec: p.throw?.spawnSec ?? 1.22,
            animOffsetMs: p.animOffsetMs || 0,
          };
        })
      );
      pokemonTeams[sideKey] = loadedTeam;

      const tr = trainersBySide[sideKey];
      if (tr && lead.throw) {
        const launchOrigin = new THREE.Vector3(
          tr.startX + tr.handOffset.x,
          tr.baseY + tr.handOffset.y,
          tr.startZ + tr.handOffset.z
        );
        vfx.createPokeballEvent(lead, launchOrigin, tr.throwDir, lead.throw, sideIdx * 77);
      }
    })
  );

  // Register Pokéball throw events for all mid-battle switches
  compiled.switchEvents.forEach((sw, idx) => {
    const tr = trainersBySide[sw.side];
    const pokeCfg = compiled.sides[sw.side].team[sw.slotIdx];
    if (!tr || !pokeCfg) return;
    const tx = tr.moveTo ? tr.moveTo.x : tr.startX;
    const tz = tr.moveTo ? tr.moveTo.z : tr.startZ;
    const launchOrigin = new THREE.Vector3(tx + tr.handOffset.x, tr.baseY + tr.handOffset.y, tz + tr.handOffset.z);
    vfx.createPokeballEvent(
      pokeCfg,
      launchOrigin,
      tr.throwDir,
      { windupSec: sw.windupSec, releaseSec: sw.releaseSec, landSec: sw.landSec, spawnSec: sw.spawnSec },
      300 + idx * 53
    );
  });

  const lookTarget = new THREE.Vector3(0, 1.45, -0.3);

  function getTrainerCurrentPos(sideKey, sweepEase) {
    const tr = trainersBySide[sideKey];
    const bx = tr.moveTo ? lerp(tr.startX, tr.moveTo.x, sweepEase) : tr.startX;
    const bz = tr.moveTo ? lerp(tr.startZ, tr.moveTo.z, sweepEase) : tr.startZ;
    return { x: bx, y: tr.baseY, z: bz };
  }

  // =========================================================================
  // V8 DYNAMIC PBR CAMERA DIRECTOR (Extra Headroom for Taller Gyarados/Dragonite)
  // =========================================================================
  function getPresetCameraState(preset, cueU, sweepEase) {
    const pL = sidePositions.left;
    const pR = sidePositions.right;
    const trL = getTrainerCurrentPos('left', sweepEase);
    const trR = getTrainerCurrentPos('right', sweepEase);

    switch (preset) {
      case 'wide_center':
        return {
          pos: new THREE.Vector3(lerp(-0.6, 0.6, cueU), 9.2, lerp(15.8, 15.0, cueU)),
          look: new THREE.Vector3(0, 1.4, -0.35),
          fov: 35,
        };
      case 'trainer_left':
        return {
          pos: new THREE.Vector3(lerp(-4.8, -5.25, cueU), 2.55, lerp(8.3, 7.4, cueU)),
          look: new THREE.Vector3(lerp(trL.x + 0.25, trL.x + 0.1, cueU), 1.48, trL.z),
          fov: 31,
        };
      case 'trainer_right':
        return {
          pos: new THREE.Vector3(lerp(4.8, 5.25, cueU), 2.55, lerp(8.3, 7.4, cueU)),
          look: new THREE.Vector3(lerp(trR.x - 0.25, trR.x - 0.1, cueU), 1.48, trR.z),
          fov: 31,
        };
      case 'switch_left': {
        const u = easeInOutCubic(cueU);
        return {
          pos: new THREE.Vector3(lerp(-4.65, -5.05, u), 3.35, lerp(11.3, 10.35, u)),
          look: new THREE.Vector3(lerp(-4.95, -5.18, u), 1.85, -0.2),
          fov: 29.5,
        };
      }
      case 'switch_right': {
        const u = easeInOutCubic(cueU);
        return {
          pos: new THREE.Vector3(lerp(4.65, 5.05, u), 3.35, lerp(11.3, 10.35, u)),
          look: new THREE.Vector3(lerp(4.95, 5.18, u), 1.85, -0.2),
          fov: 29.5,
        };
      }
      case 'winner_right': {
        const u = easeInOutCubic(cueU);
        return {
          pos: new THREE.Vector3(lerp(5.25, 5.05, u), lerp(2.55, 2.38, u), lerp(11.6, 10.3, u)),
          look: new THREE.Vector3(5.05, 1.38, -0.18),
          fov: 31,
        };
      }
      case 'winner_left': {
        const u = easeInOutCubic(cueU);
        return {
          pos: new THREE.Vector3(lerp(-5.25, -5.05, u), lerp(2.55, 2.38, u), lerp(11.6, 10.3, u)),
          look: new THREE.Vector3(-5.05, 1.38, -0.18),
          fov: 31,
        };
      }
      case 'pan_left': {
        const u = easeInOutCubic(cueU);
        return {
          pos: new THREE.Vector3(lerp(-1.8, -3.1, u), lerp(7.8, 6.85, u), lerp(15.2, 14.1, u)),
          look: new THREE.Vector3(lerp(-1.6, -2.35, u), lerp(1.58, 1.72, u), lerp(0.05, 0.22, u)),
          fov: lerp(35, 32.5, u),
        };
      }
      case 'pan_right': {
        const u = easeInOutCubic(cueU);
        return {
          pos: new THREE.Vector3(lerp(1.8, 3.1, u), lerp(7.8, 6.85, u), lerp(15.2, 14.1, u)),
          look: new THREE.Vector3(lerp(1.6, 2.35, u), lerp(1.58, 1.72, u), lerp(0.05, 0.22, u)),
          fov: lerp(35, 32.5, u),
        };
      }
      case 'action_pan_left_to_right': {
        const u = easeInOutCubic(cueU);
        return {
          pos: new THREE.Vector3(lerp(-2.5, 2.55, u), lerp(7.35, 6.15, u), lerp(14.7, 13.35, u)),
          look: new THREE.Vector3(lerp(-1.95, 2.35, u), lerp(1.64, 1.7, u), lerp(0.15, 0.28, u)),
          fov: lerp(34.5, 31.5, u),
        };
      }
      case 'action_pan_right_to_left': {
        const u = easeInOutCubic(cueU);
        return {
          pos: new THREE.Vector3(lerp(2.5, -2.55, u), lerp(7.35, 6.15, u), lerp(14.7, 13.35, u)),
          look: new THREE.Vector3(lerp(1.95, -2.35, u), lerp(1.64, 1.7, u), lerp(0.15, 0.28, u)),
          fov: lerp(34.5, 31.5, u),
        };
      }
      case 'ots_left':
        return {
          pos: new THREE.Vector3(lerp(-7.8, -7.0, cueU), lerp(3.25, 3.55, cueU), lerp(6.4, 5.5, cueU)),
          look: new THREE.Vector3(lerp(1.5, 2.25, cueU), 1.68, pR.z - 0.12),
          fov: lerp(36, 34, cueU),
        };
      case 'ots_right':
        return {
          pos: new THREE.Vector3(lerp(7.8, 7.0, cueU), lerp(3.25, 3.55, cueU), lerp(6.4, 5.5, cueU)),
          look: new THREE.Vector3(lerp(-1.5, -2.25, cueU), 1.68, pL.z - 0.12),
          fov: lerp(36, 34, cueU),
        };
      case 'closeup_left':
        return {
          pos: new THREE.Vector3(lerp(-1.1, -1.5, cueU), 3.45, lerp(12.4, 11.7, cueU)),
          look: new THREE.Vector3(pL.x + 0.15, 2.02, pL.z - 0.1),
          fov: 32,
        };
      case 'closeup_right':
        return {
          pos: new THREE.Vector3(lerp(1.1, 1.5, cueU), 3.45, lerp(12.4, 11.7, cueU)),
          look: new THREE.Vector3(pR.x - 0.15, 2.02, pR.z - 0.1),
          fov: 32,
        };
      case 'weather_tilt':
        return {
          pos: new THREE.Vector3(lerp(-1.1, 1.1, cueU), lerp(3.15, 3.75, cueU), lerp(15.6, 14.8, cueU)),
          look: new THREE.Vector3(0, lerp(1.5, 3.05, easeInOutCubic(cueU)), -1.6),
          fov: 39,
        };
      case 'low_clash':
        return {
          pos: new THREE.Vector3(lerp(-1.4, 1.4, cueU), 2.7, lerp(15.2, 14.4, cueU)),
          look: new THREE.Vector3(0, 1.82, 0.15),
          fov: 36,
        };
      case 'victory_orbit': {
        const ang = lerp(-0.38, 0.46, easeInOutCubic(cueU));
        const d = lerp(15.8, 14.2, cueU);
        const pitch = 0.43;
        const hz = Math.cos(pitch) * d;
        return {
          pos: new THREE.Vector3(Math.sin(ang) * hz, 1.45 + Math.sin(pitch) * d, -0.2 + Math.cos(ang) * hz),
          look: new THREE.Vector3(0, 1.45, -0.2),
          fov: 35,
        };
      }
      default:
        return null;
    }
  }

  function computePokemonPose(sideKey, slotIdx, sec, sp, spawnSec, faint) {
    let sm = 1;
    let ox = 0;
    let oy = 0;
    let oz = 0;
    let tz = 0;
    let emH = sp.flashColor;
    let emP = Math.pow(1 - clamp01((sec - spawnSec) / 0.48), 2) * 3;
    const dirToEnemy = sideKey === 'left' ? 1 : -1;

    if (faint) {
      if (sec >= faint.faintStartSec && sec < faint.faintDoneSec) {
        const koRecallStart = faint.faintRecallStartSec ?? faint.faintStartSec;
        const staggerDur = Math.max(0.08, koRecallStart - faint.faintStartSec);
        const st = clamp01((sec - faint.faintStartSec) / staggerDur);
        oy -= easeOutCubic(st) * 0.24;
        tz += -dirToEnemy * easeOutCubic(st) * 0.18;
        if (sec < koRecallStart) {
          emH = 0xef4444;
          emP = Math.sin(st * Math.PI) * 1.85;
        }
      }
    }

    for (const ev of compiled.events) {
      if (ev.type === 'item_proc') {
        const tgtSide = ev.side || ev.target;
        const activeAtEv = getActiveSlotAt(compiled, tgtSide, ev.fxStart ?? ev.startSec ?? 0);
        if (tgtSide === sideKey && activeAtEv.slotIdx === slotIdx && sec >= ev.fxStart && sec <= ev.fxEnd) {
          const u = clamp01((sec - ev.fxStart) / Math.max(0.05, ev.fxEnd - ev.fxStart));
          emH = hexToInt(ev.color, ev.variant === 'sash' ? 0xfacc15 : 0x4ade80);
          emP = Math.max(emP, Math.sin(u * Math.PI) * (1.1 + Math.sin(sec * 22) * 0.35));
        }
        continue;
      }
      if (ev.type !== 'move') continue;

      const actor = ev.actor || 'left';
      const target = ev.target || (actor === 'left' ? 'right' : 'left');

      if (actor === sideKey && (ev.actorSlotIdx ?? 0) === slotIdx) {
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
          // Sky-jump out of frame -> off-screen apex -> vertical meteor dive-slam directly onto target -> arc bounce back
          const cS = ev.chargeSec ?? ev.startSec ?? ev.rushSec;
          const rS = ev.rushSec ?? cS + 0.12;
          const hS = ev.hits?.[0]?.hitSec ?? rS + 0.68;
          const eS = ev.endSec ?? hS + 1.05;
          const tgtPos = sidePositions[target] || { x: sp.baseX + dirToEnemy * 6.4, z: sp.baseZ };
          const dx = tgtPos.x - sp.baseX;
          const dz = tgtPos.z - sp.baseZ + 0.18;
          const skyH = 11.5;

          if (sec >= cS && sec < rS) {
            const c = clamp01((sec - cS) / Math.max(0.04, rS - cS));
            oy -= Math.sin(c * Math.PI) * 0.28;
            tz += dirToEnemy * 0.1 * Math.sin(c * Math.PI);
            emH = hexToInt(ev.color, 0x6366f1);
            emP = Math.max(emP, 0.7 * c);
          } else if (sec >= rS && sec < hS) {
            const u = clamp01((sec - rS) / Math.max(0.08, hS - rS));
            emH = hexToInt(ev.color, 0x6366f1);
            if (u < 0.44) {
              // Phase 1: Explosive sky-jump straight out of top of frame
              const ju = easeInCubic(u / 0.44);
              ox += dx * 0.16 * ju;
              oy += ju * skyH;
              tz += -dirToEnemy * 0.24 * ju;
              emP = Math.max(emP, 0.9 + ju * 1.1);
            } else if (u < 0.58) {
              // Phase 2: Split-second off-screen apex directly above target
              ox += dx;
              oz += dz;
              oy += skyH;
              tz += -dirToEnemy * 0.32;
              emP = Math.max(emP, 1.5);
            } else {
              // Phase 3: Supersonic dive-slam straight down on top of target
              const rawD = clamp01((u - 0.58) / 0.42);
              const du = rawD * rawD;
              ox += dx;
              oz += dz;
              oy += lerp(skyH, 0.38, du);
              tz += -dirToEnemy * lerp(0.32, 0.16, du);
              emP = Math.max(emP, 1.6 + du * 1.3);
            }
          } else if (sec >= hS && sec < eS) {
            const holdEnd = hS + 0.22;
            const bounceDur = Math.min(0.56, Math.max(0.28, (eS - holdEnd) * 0.78));
            emH = hexToInt(ev.color, 0x6366f1);
            if (sec < holdEnd) {
              const hu = clamp01((sec - hS) / 0.22);
              ox += dx;
              oz += dz;
              oy += 0.36 - Math.sin(hu * Math.PI) * 0.24;
              tz += -dirToEnemy * 0.16;
              emP = Math.max(emP, 2.0 * (1 - hu * 0.4));
            } else {
              const ret = easeInOutCubic(clamp01((sec - holdEnd) / bounceDur));
              ox += lerp(dx, 0, ret);
              oz += lerp(dz, 0, ret);
              oy += Math.sin(ret * Math.PI) * 2.55;
              tz += -dirToEnemy * lerp(0.16, 0, ret);
              emP = Math.max(emP, (1 - ret) * 1.2);
            }
          }
        } else if (ev.vfx === 'thunder_bolt') {
          const cS = ev.chargeSec ?? ev.startSec;
          const eS = ev.endSec ?? cS + 1.2;
          if (sec >= cS && sec < eS) {
            const u = clamp01((sec - cS) / Math.max(0.1, eS - cS));
            const env = Math.sin(u * Math.PI);
            oy += env * 0.32;
            tz += dirToEnemy * 0.08 * env;
            emH = hexToInt(ev.color, 0xfacc15);
            emP = Math.max(emP, env * 1.35);
          }
        } else if (ev.vfx === 'waterfall_drop' || ev.vfx === 'water_spout') {
          const cS = ev.chargeSec ?? ev.startSec;
          const eS = ev.endSec ?? cS + 1.2;
          if (sec >= cS && sec < eS) {
            const u = clamp01((sec - cS) / Math.max(0.1, eS - cS));
            const env = Math.sin(u * Math.PI);
            oy += env * 0.28;
            ox += dirToEnemy * 0.3 * env;
            tz += -dirToEnemy * 0.08 * env;
            emH = hexToInt(ev.color, 0x38bdf8);
            emP = Math.max(emP, env * 1.25);
          }
        } else if (ev.vfx === 'beam' || ev.vfx === 'projectile_burst') {
          const cS = ev.chargeSec ?? ev.fireSec ?? ev.startSec;
          const eS = ev.endSec ?? cS + 1.4;
          if (sec >= cS && sec < eS) {
            const th = clamp01((sec - cS) / 0.22) * (1 - clamp01((sec - (eS - 0.22)) / 0.22));
            ox += dirToEnemy * 0.38 * th;
            tz += -dirToEnemy * 0.09 * th;
          }
        } else if (ev.vfx === 'outrage_barrage') {
          const sS = ev.startSec ?? 0;
          const eS = ev.endSec ?? sS + 1.3;
          if (sec >= sS && sec <= eS) {
            const u = clamp01((sec - sS) / Math.max(0.1, eS - sS));
            const env = Math.sin(u * Math.PI);
            ox += dirToEnemy * 0.45 * env;
            oy += Math.abs(Math.sin(u * Math.PI * 4)) * 0.22 * env;
            tz += -dirToEnemy * 0.12 * env;
            emH = 0xff2d3c;
            emP = Math.max(emP, env * (1.55 + Math.sin(sec * 32) * 0.4));
          }
        } else if (ev.vfx === 'slash_flurry' && Array.isArray(ev.hits)) {
          const isMeleeDash =
            Boolean(ev.meleeDash) ||
            /air slash|thunder fang/i.test(String(ev.moveName || ''));
          for (const h of ev.hits) {
            const s = isMeleeDash ? (h.slashStart ?? h.hitSec - 0.28) - 0.16 : (h.slashStart ?? h.hitSec - 0.18);
            const hitSec = h.hitSec ?? s + 0.28;
            const e = h.slashEnd ?? hitSec + 0.58;
            if (sec >= s && sec <= e) {
              if (isMeleeDash) {
                if (sec < hitSec) {
                  const du = clamp01((sec - s) / Math.max(0.08, hitSec - s));
                  const dash = easeInOutCubic(du);
                  ox += dirToEnemy * lerp(0, 4.45, dash);
                  oy += Math.sin(du * Math.PI) * 1.15;
                  tz += -dirToEnemy * 0.24 * dash;
                  emH = hexToInt(ev.color, 0x38bdf8);
                  emP = Math.max(emP, dash * 1.25);
                } else {
                  const ru = clamp01((sec - hitSec) / Math.max(0.12, e - hitSec));
                  const hold = ru < 0.28 ? 1 : 1 - easeOutCubic((ru - 0.28) / 0.72);
                  ox += dirToEnemy * 4.45 * hold;
                  oy += Math.sin(clamp01((ru - 0.28) / 0.72) * Math.PI) * 0.65 * (ru >= 0.28 ? 1 : 0);
                  tz += -dirToEnemy * 0.2 * hold;
                }
              } else {
                const u = clamp01((sec - s) / Math.max(0.05, e - s));
                const lunge = Math.sin(u * Math.PI);
                ox += dirToEnemy * 1.05 * lunge;
                oy += Math.sin(u * Math.PI) * 0.28;
                tz += -dirToEnemy * 0.18 * lunge;
              }
            }
          }
        } else if (ev.vfx === 'thunder_wave') {
          const fS = ev.fxStart ?? ev.startSec;
          const fE = ev.fxEnd ?? fS + 1.85;
          if (sec >= fS && sec <= fE) {
            const u = clamp01((sec - fS) / Math.max(0.05, fE - fS));
            if (u < 0.16) {
              const inh = clamp01(u / 0.16);
              ox -= dirToEnemy * 0.24 * inh;
              oy += 0.18 * inh;
              tz += dirToEnemy * 0.12 * inh;
            } else if (u < 0.62) {
              const sh = Math.sin(clamp01((u - 0.16) / 0.46) * Math.PI);
              ox += dirToEnemy * 0.48 * sh;
              oy += 0.24 * sh + Math.abs(Math.sin(sec * 34)) * 0.08 * sh;
              tz += -dirToEnemy * 0.14 * sh;
              emH = 0xfacc15;
              emP = Math.max(emP, sh * (1.45 + Math.sin(sec * 40) * 0.35));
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

      if (target === sideKey && (ev.targetSlotIdx ?? 0) === slotIdx && ev.vfx === 'thunder_wave') {
        const fS = ev.fxStart ?? ev.startSec;
        const fE = ev.fxEnd ?? fS + 1.85;
        const hitAt = fS + (fE - fS) * 0.34;
        if (sec >= hitAt && sec <= fE) {
          const pu = clamp01((sec - hitAt) / Math.max(0.05, fE - hitAt));
          const env = Math.sin(pu * Math.PI);
          ox += Math.sin(sec * 82) * 0.18 * env;
          tz += Math.sin(sec * 64) * 0.09 * env;
          emH = 0xfacc15;
          emP = Math.max(emP, env * (1.6 + Math.abs(Math.sin(sec * 52)) * 0.6));
        }
      }

      if (target === sideKey && (ev.targetSlotIdx ?? 0) === slotIdx && Array.isArray(ev.hits)) {
        for (const h of ev.hits) {
          if (h.immune) continue;
          const hitSec = h.hitSec;
          if (h.ko) {
            const faintStart = h.faintStartSec ?? hitSec + 0.95;
            if (sec >= hitSec && sec < faintStart) {
              const sm = ev.slowMo && sec >= ev.slowMo.startSec && sec <= ev.slowMo.endSec ? ev.slowMo : null;
              const rawEl = sec - hitSec;
              const el = sm ? rawEl * (sm.factor ?? 0.26) : rawEl;
              const d = 1 - clamp01(rawEl / Math.max(0.1, faintStart - hitSec));
              ox += Math.sin(el * 76) * (sm ? 0.2 : 0.13) * d;
              tz += Math.sin(el * 38) * (sm ? 0.13 : 0.08) * d;
              oy += sm ? Math.sin(clamp01(rawEl / 0.5) * Math.PI) * 0.26 : 0;
              emH = 0xef4444;
              emP = Math.max(emP, (0.45 + d * 2.5) * (Math.sin(el * 44) > -0.25 ? 1 : 0.25));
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

    // Red stat-debuff emissive pulse & subtle flinch (Intimidate / stat drops)
    const scList = compiled.statChanges?.[sideKey] || [];
    for (const sc of scList) {
      if (typeof sc.delta === 'number' && sc.delta < 0 && sec >= sc.startSec && sec <= sc.startSec + 1.15) {
        const u = clamp01((sec - sc.startSec) / 1.15);
        const env = Math.sin(u * Math.PI);
        ox += Math.sin((sec - sc.startSec) * 42) * 0.08 * (1 - u);
        oy -= env * 0.08;
        emH = 0xff2d3c;
        emP = Math.max(emP, env * (1.25 + Math.sin(sec * 24) * 0.35));
      }
    }

    return { sm, ox, oy, oz, tz, emH, emP };
  }

  function renderAtSec(sec) {
    const sweepT = clamp01(
      (sec - compiled.camera.sweepStartSec) / Math.max(0.01, compiled.camera.sweepEndSec - compiled.camera.sweepStartSec)
    );
    const e = easeInOutCubic(sweepT);
    const postT = clamp01(
      (sec - compiled.camera.sweepEndSec) / Math.max(0.01, compiled.durationSec - compiled.camera.sweepEndSec)
    );
    const isP = camera.aspect < 1;

    // 1. Zoomed-Out Standoff (both Champions fully visible) -> 3D Wide Crane Sweep
    const startFov = isP ? 36 : 24;
    const startDist = isP ? 39.5 : 27.6;
    const wideDist = compiled.hasDualCubes ? 21.2 : 16.8;
    const wideOrb = compiled.hasDualCubes ? 0.18 : 0.52;

    let fov = lerp(startFov, isP ? 47 : 36, e);
    const dist = lerp(startDist, isP ? 22 : wideDist, e) + Math.sin(postT * Math.PI * 2) * (compiled.hasDualCubes ? 0.12 : 0.4);
    const orb = lerp(0, wideOrb, e) + Math.sin(postT * Math.PI * 2) * (compiled.hasDualCubes ? 0.01 : 0.05);
    const pitch = lerp(0.085, 0.52, e) - Math.sin(postT * Math.PI * 2) * (compiled.hasDualCubes ? 0.004 : 0.014);

    let dShift = 0;
    if (!compiled.hasDualCubes && compiled.intro.moveset) {
      const ms = compiled.intro.moveset;
      dShift =
        (easeOutCubic(clamp01((sec - ms.inSec) / 0.5)) - easeInOutCubic(clamp01((sec - ms.outSec) / 0.45))) * -0.42;
    }

    const baseLook = new THREE.Vector3(lookTarget.x, lookTarget.y + dShift, lookTarget.z);
    const hz = Math.cos(pitch) * dist;
    const basePos = new THREE.Vector3(
      baseLook.x + Math.sin(orb) * hz,
      baseLook.y + Math.sin(pitch) * dist,
      baseLook.z + Math.cos(orb) * hz
    );

    // 2. Dynamic PBR Multi-Angle Camera Cues
    let finalPos = basePos;
    let finalLook = baseLook;
    let activeCamPreset = null;

    const cuesAllowed =
      sec >= compiled.camera.sweepEndSec ||
      (compiled.camera.allowPreSweepCues && sec < compiled.camera.sweepStartSec);
    if (cuesAllowed && compiled.cameraCues.length > 0 && !isP) {
      let matchedCue = false;
      for (let ci = 0; ci < compiled.cameraCues.length; ci++) {
        const cue = compiled.cameraCues[ci];
        if (sec >= cue.startSec && sec <= cue.endSec) {
          matchedCue = true;
          const dur = Math.max(0.1, cue.endSec - cue.startSec);
          const cueU = clamp01((sec - cue.startSec) / dur);
          const st = getPresetCameraState(cue.preset, cueU, e);
          if (st) {
            activeCamPreset = cue.preset;
            const nextCue = compiled.cameraCues[ci + 1];
            const prevCue = compiled.cameraCues[ci - 1];
            const prevGap = prevCue ? cue.startSec - prevCue.endSec : 999;
            const nextGap = nextCue ? nextCue.startSec - cue.endSec : 999;
            const hasAdjacentPrev = prevCue && prevGap >= -0.05 && prevGap < 0.18;
            const hasAdjacentNext = nextCue && nextGap >= -0.05 && nextGap < 0.18;
            const hasBridgedPrev = prevCue && prevGap > 0 && prevGap <= 1.85 && !cue.cut;
            const hasBridgedNext = nextCue && nextGap > 0 && nextGap <= 1.85 && !nextCue.cut;

            if (cue.cut) {
              // Sharp action cut in, smooth glide out ONLY if returning to wide camera (not bridging to next cue)
              const cutOutDur = hasAdjacentNext || hasBridgedNext ? 0 : Math.min(0.36, dur * 0.25);
              const tOut = cutOutDur > 0.01 ? easeInOutCubic(clamp01((cue.endSec - sec) / cutOutDur)) : 1;
              finalPos = basePos.clone().lerp(st.pos, tOut);
              finalLook = baseLook.clone().lerp(st.look, tOut);
              fov = lerp(fov, st.fov, tOut);
            } else {
              const tIn =
                hasAdjacentPrev || hasBridgedPrev
                  ? 1
                  : easeInOutCubic(clamp01((sec - cue.startSec) / (cue.transitionSec ?? 0.44)));
              const tOut =
                hasAdjacentNext || hasBridgedNext
                  ? 1
                  : easeInOutCubic(clamp01((cue.endSec - sec) / (cue.outSec ?? 0.44)));
              const w = Math.min(tIn, tOut);
              finalPos = basePos.clone().lerp(st.pos, w);
              finalLook = baseLook.clone().lerp(st.look, w);
              fov = lerp(fov, st.fov, w);
            }
          }
          break;
        }
      }

      // Smoothly bridge short inter-cue gaps (<= 1.85s) with ONE continuous pan instead of bouncing to wide
      if (!matchedCue) {
        for (let ci = 0; ci < compiled.cameraCues.length - 1; ci++) {
          const prev = compiled.cameraCues[ci];
          const next = compiled.cameraCues[ci + 1];
          const gap = next.startSec - prev.endSec;
          if (sec > prev.endSec && sec < next.startSec && gap > 0 && gap <= 1.85 && !next.cut) {
            const stPrev = getPresetCameraState(prev.preset, 1, e);
            const stNext = getPresetCameraState(next.preset, 0, e);
            if (stPrev && stNext) {
              const gU = easeInOutCubic(clamp01((sec - prev.endSec) / gap));
              finalPos = stPrev.pos.clone().lerp(stNext.pos, gU);
              finalLook = stPrev.look.clone().lerp(stNext.look, gU);
              fov = lerp(stPrev.fov, stNext.fov, gU);
            }
            break;
          }
        }
      }
    }

    // 3. Deterministic Camera Shakes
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

    const tgt = new THREE.Vector3(finalLook.x + shX * 0.45, finalLook.y + shY * 0.45, finalLook.z);
    camera.fov = fov;
    camera.position.set(finalPos.x + shX, finalPos.y + shY, finalPos.z);
    camera.lookAt(tgt);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const activeFreeze = getActiveFreezeCalloutAt(compiled, sec);
    let activeSlowMo = null;
    for (const ev of compiled.events) {
      if (ev.slowMo && sec >= ev.slowMo.startSec && sec <= ev.slowMo.endSec) {
        activeSlowMo = ev.slowMo;
        break;
      }
    }
    const spriteTime = activeFreeze
      ? activeFreeze.startSec + (sec - activeFreeze.startSec) * 0.25
      : activeSlowMo
        ? activeSlowMo.startSec + (sec - activeSlowMo.startSec) * (activeSlowMo.factor ?? 0.26)
        : sec;

    // 4. Trainers (Pixel-matched B2W2 Animated GIF on callouts/switches/throws; static stance when idle)
    for (const sideKey of ['left', 'right']) {
      const tr = trainersBySide[sideKey];
      if (!tr) continue;
      let sx = 0;
      let tz = 0;
      let hy = 0;

      const allThrows = [];
      if (compiled.sides[sideKey].team[0].throw) allThrows.push(compiled.sides[sideKey].team[0].throw);
      for (const sw of compiled.switchEvents) {
        if (sw.side === sideKey) allThrows.push({ windupSec: sw.windupSec, releaseSec: sw.releaseSec });
      }

      for (const tw of allThrows) {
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

      const actWin = getTrainerActionWindowAt(compiled, sideKey, sec);
      if (tr.actionAnim && actWin) {
        if (!tr.usingActionTex) {
          tr.mat.map = tr.actionAnim.tex;
          tr.mat.needsUpdate = true;
          tr.usingActionTex = true;
        }
        const localT = Math.max(0, sec - actWin.startSec);
        advanceSprite(tr.actionAnim, localT);
        tr.mesh.scale.set(tr.actionScaleX, tr.actionScaleY, 1);
        tr.mesh.position.y = tr.baseMeshY + tr.actionOffsetY;

        if (tr.actionAnim.tex?.image instanceof HTMLCanvasElement) {
          const fIdx = tr.actionAnim.lastIdx ?? Math.floor(localT * 12);
          if (tr.lastLiveFrameIdx !== fIdx) {
            tr.lastLiveFrameIdx = fIdx;
            portraitDataUrls[`${tr.id}_live`] = tr.actionAnim.tex.image.toDataURL();
          }
        }
      } else {
        if (tr.usingActionTex) {
          tr.mat.map = tr.tex;
          tr.mat.needsUpdate = true;
          tr.usingActionTex = false;
          tr.lastLiveFrameIdx = -1;
          tr.mesh.position.y = tr.baseMeshY;
          portraitDataUrls[`${tr.id}_live`] = tr.portraitUrl;
        }
        const idleIsStatic = tr.actionAnim ? (advanceSprite(tr, 0), true) : advanceSprite(tr, spriteTime);
        if (idleIsStatic) {
          const b = Math.sin(spriteTime * 4.4 + tr.animOffsetMs) * 0.032;
          tr.mesh.scale.set(1 - b * 0.5, 1 + b, 1);
        }
      }
    }

    // 5. Pokéball Throws
    vfx.updatePokeballEvents(sec);

    // 6. All Team Pokémon Sprites + Recall Beams
    const activePokemonBySide = {};
    for (const sideKey of ['left', 'right']) {
      const teamSprites = pokemonTeams[sideKey];
      const rb = recallBeams[sideKey];
      const tr = trainersBySide[sideKey];

      rb.group.visible = false;
      rb.light.intensity = 0;

      for (let slotIdx = 0; slotIdx < teamSprites.length; slotIdx++) {
        const sp = teamSprites[slotIdx];
        const vis = getSlotVisibilityAt(compiled, sideKey, slotIdx, sec);
        if (!vis.visible) {
          sp.pivot.visible = sp.mesh.castShadow = false;
          continue;
        }

        activePokemonBySide[sideKey] = sp;
        sp.pivot.visible = sp.mesh.castShadow = true;
        const se = sec - vis.spawnSec;
        const popT = clamp01(se / 0.42);
        const stretch = Math.sin(popT * Math.PI) * 0.18;
        const pose = computePokemonPose(sideKey, slotIdx, sec, sp, vis.spawnSec, vis.faint);
        const megaSt = getMegaStateAt(compiled, sideKey, slotIdx, sec);
        let activeSpr = sp;
        let sxBase = 1;
        let syBase = 1;

        if (megaSt.isMega && sp.megaAnim) {
          if (!sp.usingMegaTex) {
            sp.mat.map = sp.megaAnim.tex;
            sp.mat.needsUpdate = true;
            sp.usingMegaTex = true;
          }
          activeSpr = sp.megaAnim;
          sxBase = sp.megaScaleX;
          syBase = sp.megaScaleY;
          sp.mesh.position.y = sp.baseMeshY + sp.megaOffsetY;
        } else if (sp.usingMegaTex) {
          sp.mat.map = sp.tex;
          sp.mat.needsUpdate = true;
          sp.usingMegaTex = false;
          sp.mesh.position.y = sp.baseMeshY;
        }

        let sm = lerp(0.12, 1, easeOutBack(popT)) * pose.sm;
        let emH = pose.emH;
        let emP = pose.emP;
        let megaOy = 0;

        if (megaSt.activeEvent) {
          const me = megaSt.activeEvent;
          const mu = clamp01((sec - me.startSec) / Math.max(0.1, me.endSec - me.startSec));
          const flashPeak = Math.exp(-Math.pow((sec - me.swapSec) / 0.24, 2));
          megaOy = Math.sin(mu * Math.PI) * 0.45;
          emH = sec < me.swapSec ? 0xf472b6 : 0xffffff;
          emP = Math.max(emP, 1.1 + flashPeak * 3.4);
          sm *= 1 + flashPeak * 0.14;
        }

        if (vis.recallProgress > 0) {
          const rp = vis.recallProgress;
          sm *= Math.max(0.02, 1 - easeInOutCubic(rp));
          emH = 0xf43f5e;
          emP = 1.6 + rp * 2.4;

          const startP = new THREE.Vector3(sp.baseX + pose.ox, sp.baseY + pose.oy + 1.35, sp.baseZ);
          const endP = new THREE.Vector3(
            tr.pivot.position.x + tr.handOffset.x,
            tr.pivot.position.y + tr.handOffset.y,
            tr.pivot.position.z + tr.handOffset.z
          );
          const vec = new THREE.Vector3().subVectors(endP, startP);
          const distR = Math.max(0.1, vec.length());
          const dirR = vec.clone().normalize();
          const midR = startP.clone().addScaledVector(dirR, distR * 0.5);

          rb.group.visible = true;
          rb.group.position.copy(midR);
          rb.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirR);
          const env = Math.sin(rp * Math.PI);
          rb.beam.scale.set(0.75 + env * 0.4, distR, 0.75 + env * 0.4);
          rb.core.scale.set(0.65 + env * 0.35, distR, 0.65 + env * 0.35);
          rb.mat.opacity = env * 0.72;
          rb.coreMat.opacity = env * 0.95;
          rb.light.position.copy(startP);
          rb.light.intensity = env * 12;
        }

        sp.pivot.position.set(sp.baseX + pose.ox, sp.baseY + pose.oy + megaOy, sp.baseZ + pose.oz);
        sp.mesh.castShadow = pose.oy < 9.5;
        sp.mesh.rotation.z = pose.tz;
        sp.mat.emissive.setHex(emH);
        sp.mat.emissiveIntensity = emP;
        const b = advanceSprite(activeSpr, spriteTime) ? Math.sin(spriteTime * 4.4 + sp.animOffsetMs) * 0.032 : 0;
        sp.mesh.scale.set(
          sxBase * sm * (1 - stretch * 0.45) * (1 - b * 0.5),
          syBase * sm * (1 + stretch) * (1 + b),
          1
        );
      }
    }

    // 7. Move & Item VFX + Y-Billboards + Weather Environment Update
    vfx.updateMoveVfx(sec, compiled, sidePositions);

    for (const b of billboards) {
      b.rotation.y = Math.atan2(camera.position.x - b.position.x, camera.position.z - b.position.z);
    }

    const activeWeather = getActiveWeatherAt(compiled, sec);
    chamber.update(evaluateEnvTimeAt(compiled, sec), activeWeather);

    const blurScale = activeCamPreset && activeCamPreset !== 'wide_center' && activeCamPreset !== 'victory_orbit' ? 0.52 : 1.0;
    const blur = compiled.camera.tiltShiftBlurPx * (window.innerHeight / 1080) * lerp(0.5, 1.0, e) * blurScale;
    post.setBlur(blur);
    post.composer.render();

    // 8. HTML/CSS V8 Broadcast HUD
    hud.update(sec, camera, trainersBySide, activePokemonBySide, portraitDataUrls);

    const lbl = document.getElementById('phaseLabel');
    if (lbl) lbl.textContent = getPhaseLabelAt(compiled, sec);
  }

  function setProgress(rawT) {
    renderAtSec(clamp01(rawT) * compiled.durationSec);
  }

  // --- Interactive Playback & Audio Sync ---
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
    arena: compiled.arena,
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

  // Deterministic render hooks for Playwright (full clip OR Act slice)
  const hudBarEl = document.getElementById('hud');
  const isRenderMode = new URLSearchParams(window.location.search).get('render') === '1';
  if (isRenderMode && hudBarEl) hudBarEl.style.display = 'none';

  setProgress(0);
  window.__renderFrame = (frameIndex, totalFrames = Math.round(compiled.durationSec * 60)) => {
    if (hudBarEl && hudBarEl.style.display !== 'none') hudBarEl.style.display = 'none';
    setProgress(frameIndex / Math.max(1, totalFrames - 1));
  };
  window.__renderFrameSec = (sec) => {
    if (hudBarEl && hudBarEl.style.display !== 'none') hudBarEl.style.display = 'none';
    renderAtSec(Math.max(0, Math.min(compiled.durationSec, sec)));
  };

  if (!isRenderMode) {
    battleAudio.prefetch();
  }
}

boot().catch((err) => {
  console.error('Arena boot failed:', err);
  const lbl = document.getElementById('phaseLabel');
  if (lbl) lbl.textContent = `Error: ${err.message}`;
});