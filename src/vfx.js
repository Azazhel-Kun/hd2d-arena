import * as THREE from 'three';
import { clamp01, lerp, easeInCubic, easeOutCubic, easeOutBack, mulberry32, hexToInt } from './math.js';
import { makePixelTexture } from './environment.js';

/**
 * Generates crisp 32x32 pixel-art ball textures for:
 * - 'pokeball'   (red/white)
 * - 'ultraball'  (charcoal/black with iconic yellow 'H' bands)
 * - 'masterball' (purple with magenta corner pads + white 'M')
 */
function createBallTextures() {
  const makeTex = (ballStyle) =>
    makePixelTexture(32, 32, (ctx) => {
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const dx = x - 15.5;
          const dy = y - 15.5;
          const r = Math.hypot(dx, dy);
          if (r > 14.8) continue;
          if (r > 12.9 || Math.abs(dy) < 2.1) {
            ctx.fillStyle = '#0f172a';
          } else if (dy < 0) {
            if (ballStyle === 'masterball') {
              const leftPad = Math.hypot((dx + 7.2) * 1.05, (dy + 6.4) * 1.15) < 4.1;
              const rightPad = Math.hypot((dx - 7.2) * 1.05, (dy + 6.4) * 1.15) < 4.1;
              if (leftPad || rightPad) {
                ctx.fillStyle = dy < -7.5 ? '#f472b6' : '#db2777';
              } else {
                ctx.fillStyle = dy < -7 && dx < -1 ? '#a855f7' : dy < -4 ? '#7e22ce' : '#6b21a8';
              }
            } else if (ballStyle === 'ultraball') {
              const isBand = Math.abs(Math.abs(dx) - 6.8) < 2.1 || (dy < -7.6 && Math.abs(dx) < 8.5 && dy > -10.8);
              if (isBand) {
                ctx.fillStyle = dy < -8 ? '#fef08a' : '#eab308';
              } else {
                ctx.fillStyle = dy < -7 && dx < -1 ? '#475569' : '#1e293b';
              }
            } else {
              const spec = Math.hypot((dx + 5.2) * 0.9, (dy + 7.2) * 1.35) < 3.1;
              ctx.fillStyle = spec ? '#fca5a5' : dy < -6 && dx < 1 ? '#ef4444' : '#dc2626';
            }
          } else {
            ctx.fillStyle = dy > 6.5 ? '#cbd5e1' : '#f8fafc';
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }

      if (ballStyle === 'masterball') {
        ctx.fillStyle = '#ffffff';
        const mPixels = [
          [12, 5], [12, 6], [12, 7], [12, 8], [12, 9], [12, 10],
          [13, 6], [14, 7], [15, 8], [16, 8], [17, 7], [18, 6],
          [19, 5], [19, 6], [19, 7], [19, 8], [19, 9], [19, 10],
        ];
        for (const [mx, my] of mPixels) ctx.fillRect(mx, my, 1, 1);
      }

      for (let y = 10; y < 22; y++) {
        for (let x = 10; x < 22; x++) {
          const r = Math.hypot(x - 15.5, y - 15.5);
          if (r <= 4.7) {
            ctx.fillStyle = r > 3.1 ? '#0f172a' : r > 1.7 ? '#ffffff' : '#e2e8f0';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

  return {
    pokeball: makeTex('pokeball'),
    ultraball: makeTex('ultraball'),
    masterball: makeTex('masterball'),
  };
}

function createSharedVfxTextures() {
  const glowWhiteTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.32, 'rgba(220,244,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const beamVertTex = (() => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  // Rushing vertical water texture (two independent instances so Waterfall scrolls down & Water Spout scrolls up)
  const makeWaterColumnTex = (seed) =>
    makePixelTexture(
      32,
      64,
      (ctx, w, h) => {
        const r = mulberry32(seed);
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 2) {
          const baseCol = (x / 2) % 3 === 0 ? '#0369a1' : (x / 2) % 3 === 1 ? '#0ea5e9' : '#2563eb';
          ctx.fillStyle = baseCol;
          ctx.fillRect(x, 0, 2, h);
        }
        for (let i = 0; i < 44; i++) {
          const sx = Math.floor(r() * 16) * 2;
          const sy = Math.floor(r() * 32) * 2;
          const sh = 6 + Math.floor(r() * 14) * 2;
          ctx.fillStyle = r() > 0.42 ? '#bae6fd' : '#ffffff';
          ctx.fillRect(sx, sy, 2, sh);
        }
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 36; i++) {
          ctx.fillRect(Math.floor(r() * 16) * 2, Math.floor(r() * 32) * 2, 2, 4);
        }
      },
      2,
      2
    );

  const waterfallTex = makeWaterColumnTex(3201);
  const waterSpoutTex = makeWaterColumnTex(3299);

  const sigilTex = makePixelTexture(48, 48, (ctx) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(24, 24);
      ctx.lineTo(24 + Math.cos(a) * 20, 24 + Math.sin(a) * 20);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(24, 24, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(21, 21, 6, 6);
  });

  const frostDecalTex = makePixelTexture(64, 64, (ctx) => {
    const r = mulberry32(5588);
    for (let y = 0; y < 64; y += 2) {
      for (let x = 0; x < 64; x += 2) {
        const dx = x - 31;
        const dy = y - 31;
        const ang = Math.atan2(dy, dx);
        const d = Math.hypot(dx, dy);
        if (d < 23 + Math.sin(ang * 7) * 5 + Math.cos(ang * 11) * 3) {
          ctx.fillStyle = d < 12 ? '#ffffff' : d < 18 ? '#e2e8f0' : r() > 0.35 ? '#cbd5e1' : '#f8fafc';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
  });

  const crystalTex = makePixelTexture(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 10, h);
    ctx.fillRect(0, 0, w, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 2, 4, h - 4);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(w - 6, 0, 6, h);
  });

  const fissureTex = makePixelTexture(128, 32, (ctx) => {
    const pts = [
      [0, 16], [18, 11], [34, 22], [52, 9],
      [72, 23], [92, 12], [110, 20], [128, 16],
    ];
    const st = (c, lw) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    };
    st('#1e1b4b', 10);
    st('#e2e8f0', 6);
    st('#ffffff', 2);
  });

  const rockTex = makePixelTexture(32, 32, (ctx, w, h) => {
    const r = mulberry32(6601);
    ctx.fillStyle = '#5c4d42';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      const o = (y / 8) % 2 ? 8 : 0;
      for (let x = -8; x < w; x += 16) {
        ctx.fillStyle = r() > 0.5 ? '#756457' : '#4a3d33';
        ctx.fillRect(x + o + 1, y + 1, 14, 6);
        ctx.fillStyle = '#948274';
        ctx.fillRect(x + o + 1, y + 1, 14, 1);
        ctx.fillStyle = '#2d241e';
        ctx.fillRect(x + o, y + 7, 16, 1);
      }
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, h - 4, w, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, h - 2, w - 8, 2);
  });

  const boulderTex = makePixelTexture(32, 32, (ctx, w, h) => {
    const r = mulberry32(7731);
    ctx.fillStyle = '#5c361a';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        const v = r();
        ctx.fillStyle = v > 0.7 ? '#8c5327' : v > 0.35 ? '#6e3f1d' : '#422510';
        ctx.fillRect(x, y, 4, 4);
        if (v > 0.8) {
          ctx.fillStyle = '#b46d34';
          ctx.fillRect(x, y, 4, 1);
        }
      }
    }
    const cracks = [
      [4, 2], [6, 6], [10, 10], [14, 14], [19, 13], [24, 17], [28, 22],
      [14, 14], [12, 20], [8, 25], [6, 29],
    ];
    ctx.fillStyle = '#2a1508';
    for (const [cx, cy] of cracks) ctx.fillRect(cx - 1, cy - 1, 4, 4);
    ctx.fillStyle = '#f97316';
    for (const [cx, cy] of cracks) ctx.fillRect(cx, cy, 2, 2);
    ctx.fillStyle = '#fde047';
    for (let i = 1; i < cracks.length; i += 2) ctx.fillRect(cracks[i][0], cracks[i][1], 1, 1);
  });

  const waterWaveTex = makePixelTexture(64, 48, (ctx, w, h) => {
    const r = mulberry32(4419);
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const u = y / h;
        const ripple = Math.sin((x / w) * Math.PI * 6 + u * 5) * 0.08;
        const band = u + ripple;
        if (band < 0.2) ctx.fillStyle = r() > 0.25 ? '#ffffff' : '#e0f2fe';
        else if (band < 0.34) ctx.fillStyle = r() > 0.45 ? '#bae6fd' : '#38bdf8';
        else if (band < 0.68) ctx.fillStyle = r() > 0.5 ? '#0284c7' : '#2563eb';
        else ctx.fillStyle = r() > 0.4 ? '#1d4ed8' : '#1e3a8a';
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 42; i++) {
      ctx.fillRect(Math.floor(r() * 32) * 2, Math.floor(r() * 10) * 2, 2, 2);
    }
  });

  const starburstTex = makePixelTexture(64, 64, (ctx) => {
    ctx.save();
    ctx.translate(32, 32);
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      const len = i % 2 === 0 ? 30 : 21;
      const halfW = i % 2 === 0 ? 4 : 3;
      ctx.fillStyle = i % 2 === 0 ? '#e2e8f0' : '#93c5fd';
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(halfW, 0);
      ctx.lineTo(0, len);
      ctx.lineTo(-halfW, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -len * 0.72);
      ctx.lineTo(halfW * 0.45, 0);
      ctx.lineTo(0, len * 0.72);
      ctx.lineTo(-halfW * 0.45, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  });

  const slashArcTex = makePixelTexture(64, 64, (ctx) => {
    ctx.save();
    ctx.translate(32, 32);
    for (let i = 0; i < 64; i++) {
      const u = i / 63;
      const x = lerp(-28, 28, u);
      const y = -Math.sin(u * Math.PI) * 14;
      const th = Math.max(1, Math.round(Math.sin(u * Math.PI) * 7));
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(Math.round(x), Math.round(y - th), 2, th * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x), Math.round(y - th * 0.45), 2, Math.max(1, Math.round(th * 0.9)));
    }
    ctx.restore();
  });

  const plusTex = makePixelTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(6, 2, 4, 12);
    ctx.fillRect(2, 6, 12, 4);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(7, 3, 2, 10);
    ctx.fillRect(3, 7, 10, 2);
  });

  const sitrusBerryTex = makePixelTexture(24, 24, (ctx) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(9, 2, 7, 4);
    ctx.fillRect(6, 6, 12, 15);
    ctx.fillRect(5, 8, 14, 11);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(10, 3, 5, 2);
    ctx.fillStyle = '#86efac';
    ctx.fillRect(11, 3, 2, 1);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(7, 7, 10, 13);
    ctx.fillRect(6, 9, 12, 9);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(7, 8, 6, 10);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(8, 9, 3, 4);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(13, 12, 4, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 9, 2, 2);
  });

  const focusSashTex = makePixelTexture(24, 24, (ctx) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(3, 7, 18, 9);
    ctx.fillRect(15, 14, 6, 8);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(4, 8, 16, 7);
    ctx.fillRect(16, 15, 4, 6);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(4, 10, 16, 3);
    ctx.fillRect(17, 16, 2, 4);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(9, 9, 6, 5);
  });

  const shieldHexTex = makePixelTexture(64, 64, (ctx) => {
    const cx = 32;
    const cy = 32;
    const drawHex = (r, fill, stroke, lw) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    };
    drawHex(28, 'rgba(56, 189, 248, 0.28)', '#e0f2fe', 3.5);
    drawHex(22, 'rgba(125, 211, 252, 0.2)', '#38bdf8', 2);
    drawHex(14, 'rgba(253, 224, 71, 0.22)', '#fde047', 2);
    drawHex(6, 'rgba(255, 255, 255, 0.7)', '#ffffff', 1.5);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
      ctx.lineTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28);
      ctx.stroke();
    }
  });

  return {
    glowWhiteTex,
    beamVertTex,
    waterfallTex,
    waterSpoutTex,
    sigilTex,
    frostDecalTex,
    crystalTex,
    fissureTex,
    rockTex,
    boulderTex,
    waterWaveTex,
    starburstTex,
    slashArcTex,
    plusTex,
    sitrusBerryTex,
    focusSashTex,
    shieldHexTex,
  };
}

function getMoveMeta(ev) {
  const label = String(
    ev.move || ev.moveName || ev.name || ev.label || ev.title || ev.callout?.move || ev.cutin?.move || ''
  ).toLowerCase();
  const type = String(ev.moveType || ev.element || ev.callout?.type || ev.cutin?.type || '').toLowerCase();
  return { label, type };
}

/**
 * Reusable V8 VFX subsystem:
 * - Poké Ball / Ultra Ball / Master Ball throws
 * - 10 move VFX archetypes:
 *   "beam", "ground_slam", "dragon_charge", "slash_flurry",
 *   "projectile_burst", "stat_boost", "heal_or_sash", "thunder_bolt",
 *   "waterfall_drop", "water_spout"
 */
export function createVfxSystem(scene, billboards, addBillboard) {
  const ballTextures = createBallTextures();
  const tex = createSharedVfxTextures();
  const pokeballEvents = [];

  // =========================================================================
  // POKEBALL / ULTRA BALL / MASTER BALL THROWS
  // =========================================================================
  function createPokeballEvent(pokeCfg, launchOrigin, throwDir, timing, seedOffset) {
    const startPos = launchOrigin.clone();
    const endPos = new THREE.Vector3(pokeCfg.x, 0.36, pokeCfg.z);
    const ballTex = ballTextures[pokeCfg.ballType] || ballTextures.pokeball;
    const flashColor = hexToInt(pokeCfg.flashColor, 0x7dd3fc);

    const { pivot: ballPivot, mesh: ballMesh } = addBillboard(
      ballTex, startPos.x, startPos.y, startPos.z, 0.72, 0.72, 0,
      { centered: true, unlit: true, castShadow: false }
    );
    ballPivot.visible = false;

    const ballShadowMat = new THREE.MeshBasicMaterial({ color: 0x050811, transparent: true, opacity: 0.48, depthWrite: false });
    const ballShadow = new THREE.Mesh(new THREE.CircleGeometry(0.35, 16), ballShadowMat);
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.visible = false;
    scene.add(ballShadow);

    const trailDots = Array.from({ length: 7 }, () => {
      const tMat = new THREE.MeshBasicMaterial({
        map: tex.glowWhiteTex, color: flashColor, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const tMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), tMat);
      const tPivot = new THREE.Group();
      tPivot.add(tMesh);
      tPivot.visible = false;
      scene.add(tPivot);
      billboards.push(tPivot);
      return { pivot: tPivot, mesh: tMesh, mat: tMat };
    });

    const { pivot: flashPivot, mesh: flashMesh, mat: flashMat } = addBillboard(
      tex.glowWhiteTex, pokeCfg.x, 1.15, pokeCfg.z, 1, 1, 0,
      { centered: true, unlit: true, additive: true, castShadow: false }
    );
    flashPivot.visible = false;

    const pillarMat = new THREE.MeshBasicMaterial({
      map: tex.beamVertTex, color: flashColor, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 6.2, 20, 1, true), pillarMat);
    pillar.position.set(pokeCfg.x, 3.1, pokeCfg.z);
    pillar.visible = false;
    scene.add(pillar);

    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 28), waveMat);
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(pokeCfg.x, 0.06, pokeCfg.z);
    wave.visible = false;
    scene.add(wave);

    const flashLight = new THREE.PointLight(flashColor, 0, 14, 1.6);
    flashLight.position.set(pokeCfg.x, 1.6, pokeCfg.z);
    scene.add(flashLight);

    const rand = mulberry32(4100 + seedOffset);
    const sparkVel = [];
    const sparkPos = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      sparkVel.push([Math.cos(a) * (1.6 + rand() * 2.4), 1.2 + rand() * 3, Math.sin(a) * (1.6 + rand() * 2.4)]);
    }
    const sparkGeom = new THREE.BufferGeometry();
    sparkGeom.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xffffff, size: 0.24, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(sparkGeom, sparkMat);
    sparks.visible = false;
    scene.add(sparks);

    pokeballEvents.push({
      trainerDir: throwDir, timing, startPos, endPos, ballPivot, ballMesh, ballShadow, ballShadowMat,
      trailDots, flashPivot, flashMesh, flashMat, pillar, pillarMat, wave, waveMat, flashLight,
      sparks, sparkGeom, sparkMat, sparkVel,
    });
  }

  const evalBallArc = (ev, u) => ({
    x: lerp(ev.startPos.x, ev.endPos.x, u),
    y: lerp(ev.startPos.y, ev.endPos.y, u) + Math.sin(u * Math.PI) * 3.05,
    z: lerp(ev.startPos.z, ev.endPos.z, u),
  });

  function updatePokeballEvents(sec) {
    for (const ev of pokeballEvents) {
      const { releaseSec: rel, landSec: land, spawnSec: spawn } = ev.timing;
      if (sec >= rel && sec < spawn) {
        ev.ballPivot.visible = ev.ballShadow.visible = true;
        if (sec < land) {
          const u = clamp01((sec - rel) / Math.max(0.01, land - rel));
          const p = evalBallArc(ev, u);
          ev.ballPivot.position.set(p.x, p.y, p.z);
          ev.ballMesh.rotation.z = -ev.trainerDir * u * Math.PI * 5.5;
          ev.ballMesh.scale.setScalar(1);
          ev.ballShadow.position.set(p.x, 0.05, p.z);
          const sc = Math.max(0.42, 1 - (p.y - 0.35) * 0.14);
          ev.ballShadow.scale.setScalar(sc);
          ev.ballShadowMat.opacity = 0.45 * sc;
          ev.trailDots.forEach((td, i) => {
            const tu = u - (i + 1) * 0.045;
            if (tu > 0) {
              const tp = evalBallArc(ev, tu);
              td.pivot.visible = true;
              td.pivot.position.set(tp.x, tp.y, tp.z);
              const f = 1 - (i + 1) / 8;
              td.mesh.scale.setScalar(0.35 + f * 0.8);
              td.mat.opacity = f * 0.72;
            } else {
              td.pivot.visible = false;
            }
          });
        } else {
          const bu = clamp01((sec - land) / Math.max(0.01, spawn - land));
          ev.ballPivot.position.set(ev.endPos.x, ev.endPos.y + Math.sin(bu * Math.PI * 0.78) * 0.85, ev.endPos.z);
          ev.ballMesh.rotation.z = -ev.trainerDir * (Math.PI * 5.5 + bu * 1.4);
          ev.ballMesh.scale.setScalar(1 + bu * 0.35);
          ev.ballShadow.position.set(ev.endPos.x, 0.05, ev.endPos.z);
          ev.ballShadowMat.opacity = 0.35 * (1 - bu);
          ev.trailDots.forEach((td) => (td.pivot.visible = false));
        }
      } else {
        ev.ballPivot.visible = ev.ballShadow.visible = false;
        ev.trailDots.forEach((td) => (td.pivot.visible = false));
      }

      const be = sec - spawn;
      if (be >= 0 && be < 0.78) {
        const bT = clamp01(be / 0.52);
        const fo = Math.pow(1 - bT, 2);
        const pT = clamp01(be / 0.44);
        const wT = clamp01(be / 0.55);
        const sT = clamp01(be / 0.75);
        ev.flashPivot.visible = bT < 1;
        ev.flashMesh.scale.setScalar(lerp(0.5, 5.2, easeOutCubic(bT)));
        ev.flashMat.opacity = fo * 0.95;
        ev.pillar.visible = pT < 1;
        ev.pillar.scale.set(lerp(0.3, 1.35, easeOutCubic(pT)), 1, lerp(0.3, 1.35, easeOutCubic(pT)));
        ev.pillarMat.opacity = Math.pow(1 - pT, 1.8) * 0.82;
        ev.wave.visible = wT < 1;
        ev.wave.scale.setScalar(lerp(0.25, 2.5, easeOutCubic(wT)));
        ev.waveMat.opacity = Math.pow(1 - wT, 1.6) * 0.85;
        ev.flashLight.intensity = fo * 14;
        ev.sparks.visible = true;
        ev.sparkMat.opacity = Math.pow(1 - sT, 1.4);
        const pa = ev.sparkGeom.attributes.position;
        for (let i = 0; i < ev.sparkVel.length; i++) {
          const [vx, vy, vz] = ev.sparkVel[i];
          pa.setXYZ(i, ev.endPos.x + vx * be * 0.85, Math.max(0.08, 0.95 + vy * be - 3.6 * be * be), ev.endPos.z + vz * be * 0.85);
        }
        pa.needsUpdate = true;
      } else {
        ev.flashPivot.visible = ev.pillar.visible = ev.wave.visible = ev.sparks.visible = false;
        ev.flashLight.intensity = 0;
      }
    }
  }

  // =========================================================================
  // ARCHETYPE 1: "beam" (Ice Beam -> crystals | Hyper Beam -> energy blast)
  // =========================================================================
  const beamPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const sigilMat = new THREE.MeshBasicMaterial({
      map: tex.sigilTex, color: 0xa5f3fc, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const sigil = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), sigilMat);
    group.add(sigil);

    const chargeMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0x67e8f9, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const chargePivot = new THREE.Group();
    const chargeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), chargeMat);
    chargePivot.add(chargeMesh);
    group.add(chargePivot);
    billboards.push(chargePivot);

    const mkBeam = (r1, r2, col, op) => {
      const mat = new THREE.MeshBasicMaterial({
        color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, 1, 12, 1, true), mat);
      group.add(mesh);
      return { mesh, mat };
    };
    const halo = mkBeam(0.45, 0.58, 0x0ea5e9, 0.38);
    const outer = mkBeam(0.24, 0.34, 0x22d3ee, 0.8);
    const core = mkBeam(0.11, 0.14, 0xffffff, 0.98);

    const helixMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const helixGeom = new THREE.OctahedronGeometry(0.18, 0);
    const helixNodes = Array.from({ length: 28 }, (_, i) => {
      const mesh = new THREE.Mesh(helixGeom, helixMat);
      group.add(mesh);
      return { mesh, uBase: i / 28, strand: i % 2 };
    });

    const decalMat = new THREE.MeshBasicMaterial({
      map: tex.frostDecalTex, color: 0x67e8f9, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), decalMat);
    decal.rotation.x = -Math.PI / 2;
    group.add(decal);

    const waveMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 32), waveMat);
    wave.rotation.x = -Math.PI / 2;
    group.add(wave);

    const wave2Mat = new THREE.MeshBasicMaterial({
      color: 0xfef08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const wave2 = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.0, 32), wave2Mat);
    wave2.rotation.x = -Math.PI / 2;
    group.add(wave2);

    const blastOuterMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const blastOuter = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 2), blastOuterMat);
    group.add(blastOuter);

    const blastCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const blastCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.78, 1), blastCoreMat);
    group.add(blastCore);

    const randBlast = mulberry32(5599);
    const upVec = new THREE.Vector3(0, 1, 0);
    const blastStreaks = Array.from({ length: 12 }, (_, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xfef08a : 0xf59e0b, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.9, 0.13), mat);
      const az = (i / 12) * Math.PI * 2 + (randBlast() - 0.5) * 0.25;
      const el = 0.2 + randBlast() * 0.72;
      const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
      mesh.quaternion.setFromUnitVectors(upVec, dir);
      group.add(mesh);
      return { mesh, mat, dir, delay: (i % 3) * 0.045, speed: 3.4 + randBlast() * 1.8 };
    });

    const impactMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xa5f3fc, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const impactPivot = new THREE.Group();
    const impactMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), impactMat);
    impactPivot.add(impactMesh);
    group.add(impactPivot);
    billboards.push(impactPivot);

    const crystalMat = new THREE.MeshStandardMaterial({
      map: tex.crystalTex, color: 0x67e8f9, emissive: 0x38bdf8, emissiveIntensity: 0.9,
      roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.9,
    });
    const rand = mulberry32(5501);
    const crystals = [];
    for (let i = 0; i < 11; i++) {
      const ang = (i / 11) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const rad = i % 3 === 0 ? 0.55 + rand() * 0.35 : 0.95 + rand() * 0.65;
      const h = i % 3 === 0 ? 2.1 + rand() * 1.15 : 0.75 + rand() * 1.15;
      const bw = 0.24 + rand() * 0.32;
      const g = new THREE.BoxGeometry(bw, h, bw);
      g.translate(0, h / 2, 0);
      const mesh = new THREE.Mesh(g, crystalMat);
      const lean = 0.28 + rand() * 0.48;
      mesh.rotation.set(Math.sin(ang) * lean, rand() * Math.PI, -Math.cos(ang) * lean);
      group.add(mesh);
      crystals.push({ mesh, ox: Math.cos(ang) * rad, oz: Math.sin(ang) * rad, delay: (i % 4) * 0.035 });
    }

    const shardVel = [];
    const shardPos = new Float32Array(38 * 3);
    for (let i = 0; i < 38; i++) {
      const a = rand() * Math.PI * 2;
      const sp = 2 + rand() * 3.8;
      shardVel.push([Math.cos(a) * sp, 1 + rand() * 3.4, Math.sin(a) * sp]);
    }
    const shardGeom = new THREE.BufferGeometry();
    shardGeom.setAttribute('position', new THREE.BufferAttribute(shardPos, 3));
    const shardMat = new THREE.PointsMaterial({
      color: 0xe0f2fe, size: 0.3, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const shards = new THREE.Points(shardGeom, shardMat);
    group.add(shards);

    const light = new THREE.PointLight(0x38bdf8, 0, 18, 1.5);
    scene.add(light);

    return {
      group, sigil, sigilMat, chargePivot, chargeMesh, chargeMat,
      halo, outer, core, helixNodes, helixMat, decal, decalMat,
      wave, waveMat, wave2, wave2Mat, blastOuter, blastOuterMat, blastCore, blastCoreMat, blastStreaks,
      impactPivot, impactMesh, impactMat, crystals, crystalMat, shards, shardGeom, shardMat, shardVel, light,
    };
  })();

  function renderBeam(sec, ev, fromPos, toPos) {
    const chargeSec = ev.chargeSec ?? ev.startSec;
    const fireSec = ev.fireSec ?? chargeSec + 0.28;
    const hitSec = ev.hits?.[0]?.hitSec ?? fireSec + 0.26;
    const endSec = ev.endSec ?? hitSec + 1.15;
    if (sec < chargeSec || sec > endSec + 0.55) return false;

    const mainColor = hexToInt(ev.color, 0x06b6d4);
    const accentColor = hexToInt(ev.accentColor, 0xbae6fd);
    const { label, type } = getMoveMeta(ev);
    const redCh = (mainColor >> 16) & 0xff;
    const blueCh = mainColor & 0xff;
    const isIceBeam =
      ev.crystals === true ||
      type === 'ice' ||
      label.includes('ice') ||
      label.includes('blizzard') ||
      label.includes('frost') ||
      (ev.crystals !== false && !label.includes('hyper') && !label.includes('solar') && blueCh > redCh + 40);

    const oxOff = typeof ev.originXOff === 'number' ? ev.originXOff : 0.7;
    const oy = typeof ev.originY === 'number' ? ev.originY : 1.65;
    const ozOff = typeof ev.originZOff === 'number' ? ev.originZOff : 0;
    const origin = new THREE.Vector3(fromPos.x + (toPos.x > fromPos.x ? oxOff : -oxOff), oy, fromPos.z + ozOff);
    const target = new THREE.Vector3(toPos.x, 1.5, toPos.z);
    const vec = new THREE.Vector3().subVectors(target, origin);
    const len = Math.max(0.1, vec.length());
    const dir = vec.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const perp1 = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
    const perp2 = dir.clone().cross(perp1).normalize();

    const p = beamPool;
    p.group.visible = true;
    p.sigilMat.color.setHex(accentColor);
    p.chargeMat.color.setHex(mainColor);
    p.halo.mat.color.setHex(mainColor);
    p.outer.mat.color.setHex(accentColor);
    p.helixMat.color.setHex(accentColor);
    p.decalMat.color.setHex(mainColor);
    p.waveMat.color.setHex(mainColor);
    p.wave2Mat.color.setHex(accentColor);
    p.blastOuterMat.color.setHex(mainColor);
    p.impactMat.color.setHex(accentColor);
    p.crystalMat.color.setHex(accentColor);
    p.crystalMat.emissive.setHex(mainColor);
    p.shardMat.color.setHex(accentColor);
    p.light.color.setHex(mainColor);

    p.sigil.position.copy(origin);
    p.sigil.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    p.chargePivot.position.copy(origin);
    p.decal.position.set(target.x, 0.052, target.z);
    p.wave.position.set(target.x, 0.065, target.z);
    p.wave2.position.set(target.x, 0.075, target.z);
    p.impactPivot.position.copy(target);

    const hideImpactFx = () => {
      p.decal.visible = p.wave.visible = p.wave2.visible = p.impactMesh.visible = p.shards.visible = false;
      p.blastOuter.visible = p.blastCore.visible = false;
      p.crystals.forEach((c) => (c.mesh.visible = false));
      p.blastStreaks.forEach((s) => (s.mesh.visible = false));
    };

    if (sec < fireSec) {
      const cu = clamp01((sec - chargeSec) / Math.max(0.01, fireSec - chargeSec));
      p.sigil.visible = true;
      p.sigil.scale.setScalar(lerp(0.25, 1.35, easeOutBack(cu)));
      p.sigil.rotation.z = cu * Math.PI * 2.2;
      p.sigilMat.opacity = cu * 0.95;
      p.chargeMesh.scale.setScalar(lerp(0.25, 1.8, easeOutCubic(cu)));
      p.chargeMat.opacity = cu;
      p.halo.mesh.visible = p.outer.mesh.visible = p.core.mesh.visible = false;
      p.helixNodes.forEach((n) => (n.mesh.visible = false));
      hideImpactFx();
      p.light.position.copy(origin);
      p.light.intensity = cu * 11;
      return true;
    }

    const travelT = clamp01((sec - fireSec) / Math.max(0.01, hitSec - fireSec));
    const fadeStart = endSec - 0.32;
    const bf = sec < fadeStart ? 1 : 1 - clamp01((sec - fadeStart) / 0.32);
    const curLen = Math.max(0.05, len * easeOutCubic(travelT));
    const mid = origin.clone().addScaledVector(dir, curLen * 0.5);
    const pulse = 1 + Math.sin(sec * 48) * 0.18;

    p.sigil.visible = bf > 0.02;
    p.sigil.rotation.z = (sec - chargeSec) * 9;
    p.sigil.scale.setScalar(1.25 * bf * pulse);
    p.sigilMat.opacity = 0.85 * bf;
    p.chargeMesh.scale.setScalar(1.45 * bf * pulse);
    p.chargeMat.opacity = 0.92 * bf;

    const showB = bf > 0.01;
    const girth = isIceBeam ? 1.0 : 1.24;
    for (const b of [p.halo, p.outer, p.core]) {
      b.mesh.visible = showB;
      b.mesh.position.copy(mid);
      b.mesh.quaternion.copy(quat);
      b.mesh.scale.set(pulse * bf * girth, curLen, pulse * bf * girth);
    }
    p.halo.mat.opacity = 0.38 * bf;
    p.outer.mat.opacity = 0.82 * bf;
    p.core.mat.opacity = 0.98 * bf;
    p.helixMat.opacity = 0.9 * bf;

    for (const n of p.helixNodes) {
      const u = ((sec - fireSec) * 2.8 + n.uBase) % 1;
      if (u <= travelT && showB) {
        const th = u * Math.PI * 10 + (n.strand ? Math.PI : 0) - (sec - fireSec) * 14;
        const rad = 0.44 * (0.65 + u * 0.55);
        n.mesh.visible = true;
        n.mesh.position
          .copy(origin)
          .addScaledVector(dir, u * len)
          .addScaledVector(perp1, Math.cos(th) * rad)
          .addScaledVector(perp2, Math.sin(th) * rad);
        n.mesh.rotation.set(th, th * 0.7, 0);
        n.mesh.scale.setScalar((0.75 + Math.sin(u * Math.PI) * 0.65) * bf);
      } else {
        n.mesh.visible = false;
      }
    }

    const he = sec - hitSec;
    if (he >= 0) {
      const impF = 1 - clamp01((sec - (endSec - 0.15)) / 0.45);
      const fwT = clamp01(he / 0.55);
      const sT = clamp01(he / 1.05);

      p.impactMesh.visible = impF > 0.01;
      p.impactMesh.scale.setScalar((1.15 + Math.sin(sec * 42) * 0.16) * impF);
      p.impactMat.opacity = 0.95 * impF;
      p.wave.visible = fwT < 1;
      p.wave.scale.setScalar(lerp(0.3, isIceBeam ? 4.4 : 5.6, easeOutCubic(fwT)));
      p.waveMat.opacity = Math.pow(1 - fwT, 1.45) * 0.92;

      if (isIceBeam) {
        const fdOut = 1 - clamp01((sec - (endSec + 0.05)) / 0.48);
        const cOut = 1 - clamp01((sec - endSec) / 0.35);
        p.decal.visible = fdOut > 0.01;
        p.decal.scale.setScalar(lerp(0.2, 1.05, easeOutCubic(clamp01(he / 0.28))));
        p.decalMat.opacity = 0.78 * fdOut;
        p.crystalMat.opacity = 0.9 * cOut;

        for (const c of p.crystals) {
          const ct = he - c.delay;
          c.mesh.visible = ct >= 0 && cOut > 0.01;
          if (c.mesh.visible) {
            c.mesh.position.set(target.x + c.ox, 0.02, target.z + c.oz);
            c.mesh.scale.setScalar(Math.max(0.001, easeOutBack(clamp01(ct / 0.2)) * cOut));
          }
        }
        p.wave2.visible = p.blastOuter.visible = p.blastCore.visible = false;
        p.blastStreaks.forEach((s) => (s.mesh.visible = false));
      } else {
        p.decal.visible = false;
        p.crystals.forEach((c) => (c.mesh.visible = false));

        const fw2 = clamp01((he - 0.14) / 0.62);
        p.wave2.visible = he >= 0.14 && fw2 < 1;
        if (p.wave2.visible) {
          p.wave2.scale.setScalar(lerp(0.45, 6.8, easeOutCubic(fw2)));
          p.wave2Mat.opacity = Math.pow(1 - fw2, 1.5) * 0.88;
        }

        const bEnv = impF;
        const bGrow = easeOutCubic(clamp01(he / 0.24));
        const bPulse = 1 + Math.sin(sec * 50) * 0.12;
        p.blastOuter.visible = p.blastCore.visible = bEnv > 0.02;
        if (p.blastOuter.visible) {
          p.blastOuter.position.copy(target);
          p.blastOuter.rotation.set(sec * 3.5, sec * 5.2, 0);
          p.blastOuter.scale.setScalar(lerp(0.4, 1.55, bGrow) * bPulse * (0.45 + bEnv * 0.55));
          p.blastOuterMat.opacity = 0.52 * bEnv;

          p.blastCore.position.copy(target);
          p.blastCore.rotation.set(-sec * 4.2, sec * 6.0, 0);
          p.blastCore.scale.setScalar(lerp(0.35, 1.25, bGrow) * bPulse * (0.4 + bEnv * 0.6));
          p.blastCoreMat.opacity = 0.88 * bEnv;
        }

        for (let i = 0; i < p.blastStreaks.length; i++) {
          const st = p.blastStreaks[i];
          const su = (he - st.delay) / 0.62;
          st.mesh.visible = su >= 0 && su < 1;
          if (st.mesh.visible) {
            const dist = 0.5 + easeOutCubic(su) * st.speed;
            st.mesh.position.copy(target).addScaledVector(st.dir, dist);
            st.mesh.scale.set(1 - su * 0.45, lerp(0.55, 1.45, Math.sin(su * Math.PI)), 1 - su * 0.45);
            st.mat.color.setHex(i % 2 === 0 ? accentColor : mainColor);
            st.mat.opacity = Math.sin(su * Math.PI) * 0.95;
          }
        }
      }

      p.shards.visible = sT < 1;
      p.shardMat.opacity = Math.pow(1 - sT, 1.3);
      const pa = p.shardGeom.attributes.position;
      for (let i = 0; i < p.shardVel.length; i++) {
        const [vx, vy, vz] = p.shardVel[i];
        pa.setXYZ(i, target.x + vx * he * 0.95, Math.max(0.1, target.y + vy * he - 4.2 * he * he), target.z + vz * he * 0.95);
      }
      pa.needsUpdate = true;
      p.light.position.copy(target);
      p.light.intensity = (isIceBeam ? 15 : 18) * impF;
    } else {
      hideImpactFx();
      p.light.position.copy(origin).addScaledVector(dir, curLen);
      p.light.intensity = 11.5;
    }
    return true;
  }

  // =========================================================================
  // ARCHETYPE 2: "ground_slam" (Earthquake amber)
  // =========================================================================
  const slamPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const waves = [0, 0.16, 0.32].map((delay, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xfef08a : 0xf59e0b, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 36), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, delay, isCore: i === 0 };
    });

    const fissureMat = new THREE.MeshBasicMaterial({
      map: tex.fissureTex, color: 0xf59e0b, transparent: true, opacity: 0, depthWrite: false,
    });
    const fissure = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 1.8), fissureMat);
    fissure.rotation.x = -Math.PI / 2;
    group.add(fissure);

    const blockMat = new THREE.MeshStandardMaterial({
      map: tex.rockTex, color: 0xffffff, emissive: 0xf59e0b, emissiveIntensity: 0.35, roughness: 0.9,
    });
    const rand = mulberry32(6602);
    const pillars = [];
    for (let i = 0; i < 15; i++) {
      const u = i / 14;
      const hs = 0.78 + rand() * 0.62 + (u > 0.72 ? 0.35 : 0);
      const pg = new THREE.Group();
      const jx = (rand() - 0.5) * 1.1;
      const jz = (rand() - 0.5) * 2.2;
      const altZ = -0.75 - rand() * 0.95;
      [[0.74, 0.52, 0.26], [0.54, 0.48, 0.74], [0.32, 0.38, 1.14]].forEach(([w, h, y], j) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h * hs, w), blockMat);
        m.position.set(j ? (rand() - 0.5) * 0.08 : 0, y * hs, j ? (rand() - 0.5) * 0.08 : 0);
        m.rotation.y = rand() * 1.1;
        m.castShadow = true;
        pg.add(m);
      });
      group.add(pg);
      pillars.push({ group: pg, u, jx, jz, altZ, delay: u * 0.32 });
    }

    const dg = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const debris = [];
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(dg, blockMat);
      const a = rand() * Math.PI * 2;
      const sp = 1.5 + rand() * 3.1;
      group.add(mesh);
      debris.push({
        mesh, atOrigin: i < 10, ox: (rand() - 0.5) * 1.4, oz: (rand() - 0.5) * 1.4,
        vx: Math.cos(a) * sp, vy: 3.2 + rand() * 3.5, vz: Math.sin(a) * sp,
        delay: i < 10 ? 0 : 0.25, rx: (rand() - 0.5) * 8, rz: (rand() - 0.5) * 8,
      });
    }

    const light = new THREE.PointLight(0xf59e0b, 0, 22, 1.5);
    light.position.set(0, 1.8, 0.45);
    scene.add(light);

    return { group, waves, fissure, fissureMat, blockMat, pillars, debris, light };
  })();

  function renderGroundSlam(sec, ev, fromPos, toPos) {
    const slamSec = ev.slamSec ?? ev.startSec;
    const endSec = ev.endSec ?? slamSec + 1.45;
    const el = sec - slamSec;
    if (el < 0 || sec > endSec + 0.35) return false;

    const mainColor = hexToInt(ev.color, 0xf59e0b);
    const accentColor = hexToInt(ev.accentColor, 0xfef08a);
    const p = slamPool;
    p.group.visible = true;
    p.fissureMat.color.setHex(mainColor);
    p.blockMat.emissive.setHex(mainColor);
    p.blockMat.emissiveIntensity = mainColor === 0xf59e0b ? 0.28 : 0.55;
    p.light.color.setHex(mainColor);

    const gf = 1 - clamp01((sec - (endSec - 0.25)) / 0.55);
    for (const w of p.waves) {
      w.mat.color.setHex(w.isCore ? accentColor : mainColor);
      const wt = clamp01((el - w.delay) / 0.72);
      w.mesh.visible = el >= w.delay && wt < 1;
      if (w.mesh.visible) {
        w.mesh.position.set(fromPos.x, 0.06, fromPos.z);
        w.mesh.scale.setScalar(lerp(0.35, 8.4, easeOutCubic(wt)));
        w.mat.opacity = Math.pow(1 - wt, 1.5) * 0.92;
      }
    }

    const fIn = easeOutCubic(clamp01(el / 0.26));
    p.fissure.visible = gf > 0.01;
    p.fissure.scale.set(fIn, 1, 1);
    p.fissure.position.set(lerp(fromPos.x, (fromPos.x + toPos.x) * 0.5, fIn), 0.055, (fromPos.z + toPos.z) * 0.5);
    p.fissureMat.opacity = 0.95 * gf;

    const dirSign = toPos.x >= fromPos.x ? 1 : -1;
    for (const pil of p.pillars) {
      const st = el - pil.delay;
      pil.group.visible = st >= 0 && gf > 0.01;
      if (pil.group.visible) {
        const bx = lerp(fromPos.x + dirSign * 0.5, toPos.x + dirSign * 0.5, pil.u) + pil.jx;
        let bz = lerp(fromPos.z, toPos.z, pil.u) + pil.jz;
        if (Math.abs(bx - toPos.x) < 1.25 && bz > toPos.z - 0.25 && bz < toPos.z + 1.8) bz = pil.altZ;
        pil.group.position.set(bx, 0.02, bz);
        pil.group.scale.set(1, Math.max(0.001, easeOutBack(clamp01(st / 0.16)) * (1 - clamp01((st - 0.65) / 0.38))), 1);
      }
    }

    for (const d of p.debris) {
      const dt = el - d.delay;
      const y = 0.12 + d.vy * dt - 6.8 * dt * dt;
      d.mesh.visible = dt >= 0 && dt <= 1.1 && y >= 0.05;
      if (d.mesh.visible) {
        const baseX = d.atOrigin ? fromPos.x : toPos.x;
        const baseZ = d.atOrigin ? fromPos.z : toPos.z;
        d.mesh.position.set(baseX + d.ox + d.vx * dt, y, baseZ + d.oz + d.vz * dt);
        d.mesh.rotation.set(d.rx * dt, 0, d.rz * dt);
      }
    }

    p.light.intensity = Math.max(0, (1 - clamp01(el / 0.95)) * 14);
    return true;
  }

  // =========================================================================
  // ARCHETYPE 3: "slash_flurry" (Dual Chop / Outrage / Meteor Mash / Thunder Fang)
  // =========================================================================
  const slashPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const blades = [0, 1, 2].map((i) => {
      const mat = new THREE.MeshBasicMaterial({
        map: tex.slashArcTex, color: i === 2 ? 0xffffff : 0xa855f7, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), mat);
      pivot.add(mesh);
      group.add(pivot);
      billboards.push(pivot);
      return { pivot, mesh, mat, idx: i };
    });

    const flashMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xe879f9, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const flashPivot = new THREE.Group();
    const flashMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), flashMat);
    flashPivot.add(flashMesh);
    group.add(flashPivot);
    billboards.push(flashPivot);

    const cometGroup = new THREE.Group();
    cometGroup.visible = false;
    group.add(cometGroup);

    const cometCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const cometCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 1), cometCoreMat);
    cometGroup.add(cometCore);

    const cometTailMat = new THREE.MeshBasicMaterial({
      map: tex.beamVertTex, color: 0xe2e8f0, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const cometTailGeom = new THREE.ConeGeometry(0.68, 4.4, 12, 1, true);
    cometTailGeom.translate(0, -2.2, 0);
    const cometTail = new THREE.Mesh(cometTailGeom, cometTailMat);
    cometGroup.add(cometTail);

    const starburstMat = new THREE.MeshBasicMaterial({
      map: tex.starburstTex, color: 0xf8fafc, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const starburstPivot = new THREE.Group();
    const starburstMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), starburstMat);
    starburstPivot.add(starburstMesh);
    starburstPivot.visible = false;
    group.add(starburstPivot);
    billboards.push(starburstPivot);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.0, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    const craterRingMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const craterRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 1.0, 32), craterRingMat);
    craterRing.rotation.x = -Math.PI / 2;
    craterRing.visible = false;
    group.add(craterRing);

    // Jagged 3D lightning bolts + crackling rings for Electric melee hits (Thunder Fang!)
    const elecBolts = Array.from({ length: 4 }, (_, bi) => {
      const bGroup = new THREE.Group();
      const segs = [];
      const bRand = mulberry32(9301 + bi * 313);
      for (let s = 0; s < 5; s++) {
        const outerMat = new THREE.MeshBasicMaterial({
          color: 0xfacc15, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        const coreMat = new THREE.MeshBasicMaterial({
          color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        const outer = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.16), outerMat);
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.07), coreMat);
        const jagX = (s % 2 === 0 ? 1 : -1) * (0.14 + bRand() * 0.22);
        const jagZ = (bRand() - 0.5) * 0.24;
        outer.position.set(jagX, 3.1 - s * 0.62, jagZ);
        outer.rotation.z = (s % 2 === 0 ? -1 : 1) * (0.34 + bRand() * 0.24);
        core.position.copy(outer.position);
        core.rotation.copy(outer.rotation);
        bGroup.add(outer);
        bGroup.add(core);
        segs.push({ outerMat, coreMat });
      }
      bGroup.visible = false;
      group.add(bGroup);
      return { group: bGroup, segs, angle: (bi / 4) * Math.PI * 2 + 0.35, rad: bi === 0 ? 0.12 : 0.68 };
    });
    const elecRings = [0, 1].map((i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xfef08a : 0xfacc15, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.86, 10), mat);
      mesh.visible = false;
      group.add(mesh);
      return { mesh, mat, idx: i };
    });

    const rand = mulberry32(8123);
    const sparkVel = [];
    const sparkPos = new Float32Array(30 * 3);
    for (let i = 0; i < 30; i++) {
      const a = rand() * Math.PI * 2;
      const sp = 2.2 + rand() * 3.8;
      sparkVel.push([Math.cos(a) * sp, 0.8 + rand() * 3.0, Math.sin(a) * sp]);
    }
    const sparkGeom = new THREE.BufferGeometry();
    sparkGeom.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xf5d0fe, size: 0.28, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(sparkGeom, sparkMat);
    group.add(sparks);

    const light = new THREE.PointLight(0xa855f7, 0, 16, 1.6);
    scene.add(light);

    return {
      group, blades, flashPivot, flashMesh, flashMat,
      cometGroup, cometCore, cometCoreMat, cometTail, cometTailMat,
      starburstPivot, starburstMesh, starburstMat,
      ring, ringMat, craterRing, craterRingMat,
      elecBolts, elecRings,
      sparks, sparkGeom, sparkMat, sparkVel, light,
    };
  })();

  function renderSlashFlurry(sec, ev, toPos, fromPos) {
    const hits = Array.isArray(ev.hits) ? ev.hits : [];
    const { label, type } = getMoveMeta(ev);
    const mainColor = hexToInt(ev.color, 0xa855f7);
    const accentColor = hexToInt(ev.accentColor, 0xf472b6);
    const isElectric = label.includes('thunder') || type === 'electric';
    const isMeteor =
      label.includes('meteor') ||
      label.includes('mash') ||
      type === 'steel' ||
      mainColor === 0x94a3b8 ||
      mainColor === 0xcbd5e1 ||
      mainColor === 0x64748b;

    let activeHit = null;
    let activeIdx = 0;
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      const s = h.slashStart ?? h.hitSec - (isMeteor ? 0.34 : 0.18);
      const e = h.slashEnd ?? h.hitSec + (isMeteor ? 0.85 : 0.62);
      if (sec >= s && sec <= e) {
        activeHit = { s, e, hitSec: h.hitSec };
        activeIdx = i;
        break;
      }
    }
    if (!activeHit) return false;

    const p = slashPool;
    p.group.visible = true;
    const isAirSlash = label.includes('air slash');
    const u = clamp01((sec - activeHit.s) / Math.max(0.05, activeHit.e - activeHit.s));
    const flipAngle = activeIdx % 2 === 0 ? 1 : -1;

    p.flashPivot.position.set(toPos.x, 1.65, toPos.z + 0.25);
    p.flashMat.color.setHex(isMeteor ? 0xf8fafc : isAirSlash ? 0xe0f2fe : accentColor);
    const flashEnv = Math.sin(clamp01((sec - activeHit.s) / (isMeteor ? 0.48 : 0.35)) * Math.PI);
    p.flashMesh.scale.setScalar(lerp(0.5, isMeteor ? 2.1 : isAirSlash ? 1.95 : 1.65, easeOutCubic(u)));
    p.flashMat.opacity = flashEnv * 0.96;

    const bladeConfigs = isAirSlash
      ? [
          { delay: 0.0, rot: 0.72 * flipAngle, yOff: 2.05, col: 0x38bdf8 },
          { delay: 0.09, rot: -0.68 * flipAngle, yOff: 1.5, col: 0xffffff },
          { delay: 0.16, rot: 0.18 * flipAngle, yOff: 1.82, col: 0x7dd3fc },
        ]
      : [
          { delay: 0.0, rot: 0.65 * flipAngle, yOff: 1.9, col: mainColor },
          { delay: 0.11, rot: -0.75 * flipAngle, yOff: 1.45, col: accentColor },
          { delay: 0.18, rot: 0.25 * flipAngle, yOff: 1.7, col: 0xffffff },
        ];
    p.blades.forEach((b, idx) => {
      const cfg = bladeConfigs[idx];
      const bu = clamp01((u - cfg.delay) / 0.56);
      if (bu <= 0 || bu >= 1) {
        b.pivot.visible = false;
        return;
      }
      b.pivot.visible = true;
      b.pivot.position.set(toPos.x + lerp(-0.68 * flipAngle, 0.68 * flipAngle, bu), cfg.yOff, toPos.z + 0.36 + idx * 0.05);
      b.mesh.rotation.z = cfg.rot + lerp(-0.62, 0.62, bu) * flipAngle;
      b.mesh.scale.set(
        lerp(0.6, isMeteor ? 1.55 : isAirSlash ? 1.62 : 1.35, easeOutCubic(bu)),
        lerp(0.45, isAirSlash ? 1.32 : 1.15, Math.sin(bu * Math.PI)),
        1
      );
      b.mat.color.setHex(cfg.col);
      b.mat.opacity = Math.sin(bu * Math.PI) * 0.98;
    });

    const he = sec - activeHit.hitSec;

    if (isMeteor) {
      const dirX = fromPos && toPos.x < fromPos.x ? -1 : 1;
      const cometStart = new THREE.Vector3(toPos.x - dirX * 3.1, 5.4, toPos.z - 0.5);
      const cometEnd = new THREE.Vector3(toPos.x, 1.45, toPos.z + 0.15);
      const cometDir = new THREE.Vector3().subVectors(cometEnd, cometStart).normalize();
      const cometQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), cometDir);

      const cu = clamp01((sec - activeHit.s) / Math.max(0.08, activeHit.hitSec - activeHit.s + 0.06));
      const cometFade = sec <= activeHit.hitSec + 0.04 ? 1 : 1 - clamp01((sec - (activeHit.hitSec + 0.04)) / 0.18);
      p.cometGroup.visible = cometFade > 0.02;
      if (p.cometGroup.visible) {
        p.cometGroup.position.lerpVectors(cometStart, cometEnd, easeOutCubic(cu));
        p.cometGroup.quaternion.copy(cometQuat);
        p.cometCore.rotation.y = sec * 18;
        p.cometCoreMat.opacity = 0.98 * cometFade;
        p.cometTailMat.color.setHex(0xe2e8f0);
        p.cometTailMat.opacity = 0.88 * cometFade;
      }

      if (he >= -0.03 && he < 0.72) {
        const sbu = clamp01((he + 0.03) / 0.72);
        p.starburstPivot.visible = true;
        p.starburstPivot.position.set(toPos.x, 1.65, toPos.z + 0.35);
        p.starburstMesh.rotation.z = sbu * 1.15;
        p.starburstMesh.scale.setScalar(lerp(0.35, 1.85, easeOutBack(clamp01(sbu * 2.4))) * (1 - sbu * 0.25));
        p.starburstMat.opacity = Math.pow(1 - sbu, 1.25) * 0.98;
      } else {
        p.starburstPivot.visible = false;
      }

      if (he >= 0 && he < 0.75) {
        const cru = clamp01(he / 0.75);
        p.craterRing.visible = true;
        p.craterRing.position.set(toPos.x, 0.09, toPos.z);
        p.craterRing.scale.setScalar(lerp(0.45, 5.8, easeOutCubic(cru)));
        p.craterRingMat.color.setHex(0xf8fafc);
        p.craterRingMat.opacity = Math.pow(1 - cru, 1.35) * 0.92;
      } else {
        p.craterRing.visible = false;
      }
    } else {
      p.cometGroup.visible = false;
      p.starburstPivot.visible = false;
      p.craterRing.visible = false;
    }

    // Thunder Fang jagged lightning discharge + crackling electric rings on impact
    if (isElectric && he >= -0.06 && he <= 0.62) {
      const eu = clamp01((he + 0.06) / 0.68);
      const flicker = 0.62 + Math.abs(Math.sin(sec * 78)) * 0.38;
      const eEnv = Math.pow(1 - eu, 1.1) * flicker;
      p.elecBolts.forEach((eb, bi) => {
        eb.group.visible = true;
        const a = eb.angle + Math.floor(sec * 22) * 0.7;
        eb.group.position.set(toPos.x + Math.cos(a) * eb.rad, 0.08 + (bi % 2) * 0.22, toPos.z + Math.sin(a) * eb.rad + 0.25);
        eb.group.rotation.y = a + bi * 0.9;
        eb.group.rotation.z = bi === 0 ? 0 : (bi % 2 === 0 ? 0.28 : -0.28);
        eb.group.scale.setScalar(lerp(0.85, 1.38, easeOutCubic(Math.min(1, eu * 2.2))));
        eb.segs.forEach((sg) => {
          sg.outerMat.opacity = eEnv * 0.95;
          sg.coreMat.opacity = eEnv;
        });
      });
      p.elecRings.forEach((er, ri) => {
        er.mesh.visible = true;
        er.mesh.position.set(toPos.x, 1.25 + ri * 0.72, toPos.z + 0.28);
        er.mesh.rotation.set(ri === 0 ? Math.PI * 0.44 : -Math.PI * 0.36, sec * (ri === 0 ? 9 : -11), sec * 7);
        er.mesh.scale.setScalar(lerp(0.55, 2.15 + ri * 0.35, easeOutCubic(eu)));
        er.mat.opacity = eEnv * 0.92;
      });
    } else {
      p.elecBolts.forEach((eb) => (eb.group.visible = false));
      p.elecRings.forEach((er) => (er.mesh.visible = false));
    }

    p.ring.position.set(toPos.x, 0.08, toPos.z);
    p.ringMat.color.setHex(isMeteor ? 0x94a3b8 : mainColor);
    p.ring.scale.setScalar(lerp(0.4, isMeteor ? 4.8 : 3.8, easeOutCubic(u)));
    p.ringMat.opacity = Math.pow(1 - u, 1.5) * 0.9;

    p.sparks.visible = he >= -0.05 && he <= 0.78;
    if (p.sparks.visible) {
      const st = clamp01((he + 0.05) / 0.78);
      p.sparkMat.color.setHex(isMeteor ? 0xe0f2fe : accentColor);
      p.sparkMat.size = isMeteor ? 0.35 : 0.28;
      p.sparkMat.opacity = Math.pow(1 - st, 1.3);
      const pa = p.sparkGeom.attributes.position;
      const dt = Math.max(0, he + 0.05);
      const mult = isMeteor ? 1.25 : 0.95;
      for (let i = 0; i < p.sparkVel.length; i++) {
        const [vx, vy, vz] = p.sparkVel[i];
        pa.setXYZ(i, toPos.x + vx * dt * mult, Math.max(0.12, 1.55 + vy * dt - 4.0 * dt * dt), toPos.z + vz * dt * mult);
      }
      pa.needsUpdate = true;
    }

    p.light.color.setHex(isMeteor ? 0xe2e8f0 : mainColor);
    p.light.position.set(toPos.x, 1.8, toPos.z + 0.3);
    p.light.intensity = Math.sin(u * Math.PI) * (isMeteor ? 18 : 14);
    return true;
  }

  // =========================================================================
  // ARCHETYPE 4: "projectile_burst" (Surf wave / Boulders / Energy Orbs)
  // =========================================================================
  const projPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const orbGeom = new THREE.OctahedronGeometry(0.28, 1);
    const orbs = Array.from({ length: 5 }, (_, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(orbGeom, mat);
      group.add(mesh);
      return { mesh, mat, delay: i * 0.075, arcH: 0.75 + (i % 3) * 0.55, zOff: ((i % 3) - 1) * 0.45 };
    });

    const boulderGeom = new THREE.DodecahedronGeometry(0.38, 0);
    const boulderMat = new THREE.MeshStandardMaterial({
      map: tex.boulderTex, color: 0xffffff, emissive: 0xd97706, emissiveIntensity: 0.32, roughness: 0.85, metalness: 0.05,
    });
    const boulders = Array.from({ length: 6 }, (_, i) => {
      const mesh = new THREE.Mesh(boulderGeom, boulderMat);
      mesh.castShadow = true;
      mesh.visible = false;
      group.add(mesh);
      return { mesh, delay: i * 0.065, arcH: 0.95 + (i % 3) * 0.65, zOff: ((i % 3) - 1) * 0.62, scale: 0.82 + (i % 3) * 0.24 };
    });

    const surfWaveGroup = new THREE.Group();
    surfWaveGroup.visible = false;
    group.add(surfWaveGroup);

    const makeCurvedWaveGeom = (width, height) => {
      const g = new THREE.PlaneGeometry(width, height, 14, 10);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const u = (vy + height * 0.5) / height;
        const y = u * height;
        const z = Math.sin(u * Math.PI * 0.85) * 0.95 + Math.pow(u, 2.2) * 0.65 - Math.pow(vx / (width * 0.5), 2) * 0.45;
        pos.setXYZ(i, vx, y, z);
      }
      g.computeVertexNormals();
      return g;
    };

    const surfMainMat = new THREE.MeshBasicMaterial({
      map: tex.waterWaveTex, color: 0x7dd3fc, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    const surfMain = new THREE.Mesh(makeCurvedWaveGeom(4.4, 2.65), surfMainMat);
    surfWaveGroup.add(surfMain);

    const surfBackMat = new THREE.MeshBasicMaterial({
      map: tex.waterWaveTex, color: 0x38bdf8, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const surfBack = new THREE.Mesh(makeCurvedWaveGeom(4.0, 2.15), surfBackMat);
    surfBack.position.set(0, 0.04, -0.58);
    surfWaveGroup.add(surfBack);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.0, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    const ring2Mat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.0, 32), ring2Mat);
    ring2.rotation.x = -Math.PI / 2;
    ring2.visible = false;
    group.add(ring2);

    const impactMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xbae6fd, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const impactPivot = new THREE.Group();
    const impactMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), impactMat);
    impactPivot.add(impactMesh);
    impactPivot.visible = false;
    group.add(impactPivot);
    billboards.push(impactPivot);

    const randSplash = mulberry32(6142);
    const splashVel = [];
    const splashPos = new Float32Array(40 * 3);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + (randSplash() - 0.5) * 0.3;
      const sp = 1.8 + randSplash() * 4.2;
      splashVel.push([Math.cos(a) * sp, 1.6 + randSplash() * 3.8, Math.sin(a) * sp]);
    }
    const splashGeom = new THREE.BufferGeometry();
    splashGeom.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
    const splashMat = new THREE.PointsMaterial({
      color: 0xe0f2fe, size: 0.36, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const splash = new THREE.Points(splashGeom, splashMat);
    splash.visible = false;
    group.add(splash);

    const sludgeBallMat = new THREE.MeshStandardMaterial({
      color: 0x7e22ce, emissive: 0xa855f7, emissiveIntensity: 0.95, roughness: 0.22, metalness: 0.1,
    });
    const sludgeBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 2), sludgeBallMat);
    sludgeBall.visible = false;
    group.add(sludgeBall);

    const sludgeHaloMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xc084fc, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const sludgeHaloPivot = new THREE.Group();
    const sludgeHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), sludgeHaloMat);
    sludgeHaloPivot.add(sludgeHaloMesh);
    sludgeHaloPivot.visible = false;
    group.add(sludgeHaloPivot);
    billboards.push(sludgeHaloPivot);

    const sludgePuddleMat = new THREE.MeshBasicMaterial({
      map: tex.frostDecalTex, color: 0x9333ea, transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide,
    });
    const sludgePuddle = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), sludgePuddleMat);
    sludgePuddle.rotation.x = -Math.PI / 2;
    sludgePuddle.visible = false;
    group.add(sludgePuddle);

    const randBubble = mulberry32(8321);
    const bubbleGeom = new THREE.SphereGeometry(0.19, 10, 10);
    const sludgeBubbles = Array.from({ length: 14 }, (_, i) => {
      const ang = (i / 14) * Math.PI * 2 + randBubble() * 0.35;
      const rad = 0.45 + randBubble() * 1.15;
      const mat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xa855f7 : 0xd946ef,
        emissive: i % 2 === 0 ? 0x7e22ce : 0xc026d3,
        emissiveIntensity: 0.85,
        roughness: 0.18,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(bubbleGeom, mat);
      mesh.visible = false;
      group.add(mesh);
      return {
        mesh, mat, ang, rad,
        delay: randBubble() * 0.38,
        speed: 1.55 + randBubble() * 1.4,
        maxScale: 0.65 + randBubble() * 0.9,
      };
    });

    const light = new THREE.PointLight(0xf59e0b, 0, 16, 1.5);
    scene.add(light);

    return {
      group, orbs, boulders, surfWaveGroup, surfMainMat, surfBackMat,
      ring, ringMat, ring2, ring2Mat, impactPivot, impactMesh, impactMat,
      splash, splashGeom, splashMat, splashVel,
      sludgeBall, sludgeBallMat, sludgeHaloPivot, sludgeHaloMesh, sludgeHaloMat,
      sludgePuddle, sludgePuddleMat, sludgeBubbles, light,
    };
  })();

  function renderProjectileBurst(sec, ev, fromPos, toPos) {
    const fireSec = ev.fireSec ?? ev.startSec;
    const hitSec = ev.hits?.[0]?.hitSec ?? fireSec + 0.38;
    const endSec = ev.endSec ?? hitSec + 0.85;
    if (sec < fireSec || sec > endSec + 0.35) return false;

    const mainColor = hexToInt(ev.color, 0xf59e0b);
    const accentColor = hexToInt(ev.accentColor, 0xfef08a);
    const { label, type } = getMoveMeta(ev);

    const isSurf =
      label.includes('surf') ||
      label.includes('hydro') ||
      label.includes('wave') ||
      (type === 'water' && !label.includes('pulse') && !label.includes('gun') && !label.includes('waterfall') && !label.includes('water spout'));

    const isSludge =
      !isSurf &&
      (label.includes('sludge') || label.includes('poison') || type === 'poison');

    const isRock =
      !isSurf &&
      !isSludge &&
      (label.includes('ancient') ||
        label.includes('rock') ||
        label.includes('stone') ||
        type === 'rock' ||
        mainColor === 0xd97706 ||
        mainColor === 0xb45309 ||
        mainColor === 0x92400e);

    const p = projPool;
    p.group.visible = true;
    const travelDur = Math.max(0.18, hitSec - fireSec);
    const he = sec - hitSec;

    // Reset single-ball sludge meshes by default
    p.sludgeBall.visible = false;
    p.sludgeHaloPivot.visible = false;
    p.sludgePuddle.visible = false;
    p.sludgeBubbles.forEach((b) => (b.mesh.visible = false));

    if (isSludge) {
      p.orbs.forEach((o) => (o.mesh.visible = false));
      p.boulders.forEach((b) => (b.mesh.visible = false));
      p.surfWaveGroup.visible = false;

      // 1 single bulbous toxic sludge projectile arcing from attacker to target
      const flyU = (sec - fireSec) / travelDur;
      if (flyU >= 0 && flyU <= 1.02) {
        const cu = clamp01(flyU);
        const bx = lerp(fromPos.x, toPos.x, cu);
        const by = 1.48 + Math.sin(cu * Math.PI) * 1.55;
        const bz = lerp(fromPos.z, toPos.z, cu);
        const wobble = 1 + Math.sin(sec * 26) * 0.12;
        p.sludgeBall.visible = true;
        p.sludgeBall.position.set(bx, by, bz);
        p.sludgeBall.rotation.set(sec * 8, sec * 11, sec * 5);
        p.sludgeBall.scale.set(1.12 * wobble, 0.94 / wobble, 1.12 * wobble);

        p.sludgeHaloPivot.visible = true;
        p.sludgeHaloPivot.position.set(bx, by, bz);
        p.sludgeHaloMesh.scale.setScalar(1.0 + Math.sin(cu * Math.PI) * 0.35);
        p.sludgeHaloMat.opacity = 0.85;
      }

      // Toxic Impact Burst + Lingering Bubbling Poison After-Effect VFX
      const afterDur = Math.max(1.05, endSec + 0.3 - hitSec);
      if (he >= 0 && he <= afterDur) {
        const au = clamp01(he / afterDur);
        const fadeOut = 1 - clamp01((au - 0.62) / 0.38);

        // Toxic splatter puddle decal lingering on the arena floor
        p.sludgePuddle.visible = true;
        p.sludgePuddle.position.set(toPos.x, 0.068, toPos.z);
        p.sludgePuddle.rotation.z = he * 0.45;
        p.sludgePuddle.scale.setScalar(lerp(0.35, 1.15, easeOutCubic(clamp01(he / 0.28))));
        p.sludgePuddleMat.opacity = 0.72 * fadeOut;

        // Dual expanding purple impact shockwave rings
        const r1u = clamp01(he / 0.62);
        p.ring.visible = r1u < 1;
        if (p.ring.visible) {
          p.ring.position.set(toPos.x, 0.085, toPos.z);
          p.ring.scale.setScalar(lerp(0.45, 4.6, easeOutCubic(r1u)));
          p.ringMat.color.setHex(0xa855f7);
          p.ringMat.opacity = Math.pow(1 - r1u, 1.35) * 0.92;
        }
        const r2u = clamp01((he - 0.14) / 0.7);
        p.ring2.visible = he >= 0.14 && r2u < 1;
        if (p.ring2.visible) {
          p.ring2.position.set(toPos.x, 0.095, toPos.z);
          p.ring2.scale.setScalar(lerp(0.4, 3.8, easeOutCubic(r2u)));
          p.ring2Mat.color.setHex(0xe879f9);
          p.ring2Mat.opacity = Math.pow(1 - r2u, 1.4) * 0.8;
        }

        // Initial purple sludge splash flash + droplets
        const impU = clamp01(he / 0.46);
        p.impactPivot.visible = impU < 1;
        if (p.impactPivot.visible) {
          p.impactPivot.position.set(toPos.x, 1.55, toPos.z + 0.3);
          p.impactMesh.scale.setScalar(lerp(0.55, 1.65, easeOutCubic(impU)));
          p.impactMat.color.setHex(0xd946ef);
          p.impactMat.opacity = Math.pow(1 - impU, 1.3) * 0.9;
        }

        const spU = clamp01(he / 0.75);
        p.splash.visible = spU < 1;
        if (p.splash.visible) {
          p.splashMat.color.setHex(0xc084fc);
          p.splashMat.size = 0.38;
          p.splashMat.opacity = Math.pow(1 - spU, 1.25);
          const pa = p.splashGeom.attributes.position;
          for (let i = 0; i < p.splashVel.length; i++) {
            const [vx, vy, vz] = p.splashVel[i];
            pa.setXYZ(i, toPos.x + vx * he * 0.82, Math.max(0.1, 1.35 + vy * he - 5.6 * he * he), toPos.z + vz * he * 0.82);
          }
          pa.needsUpdate = true;
        }

        // 14 bubbling toxic poison globs rising & popping as lingering after-effect VFX
        for (const bb of p.sludgeBubbles) {
          const be = he - bb.delay;
          if (be <= 0) continue;
          const bu = clamp01(be / 0.72);
          if (bu >= 1) continue;
          bb.mesh.visible = true;
          const swirl = bb.ang + bu * 1.4;
          const bx = toPos.x + Math.cos(swirl) * bb.rad * lerp(0.85, 1.18, bu);
          const by = 0.25 + bu * bb.speed * 1.55;
          const bz = toPos.z + Math.sin(swirl) * bb.rad * lerp(0.85, 1.18, bu);
          bb.mesh.position.set(bx, by, bz);
          const popScale = bu < 0.82 ? lerp(0.25, bb.maxScale, easeOutBack(clamp01(bu / 0.35))) : lerp(bb.maxScale, bb.maxScale * 1.45, (bu - 0.82) / 0.18);
          bb.mesh.scale.setScalar(popScale);
          bb.mat.opacity = (bu < 0.82 ? 0.92 : (1 - (bu - 0.82) / 0.18) * 0.92) * fadeOut;
        }
      } else {
        p.ring.visible = p.ring2.visible = p.impactPivot.visible = p.splash.visible = false;
      }

      p.light.color.setHex(0xa855f7);
      p.light.position.set(he >= 0 ? toPos.x : lerp(fromPos.x, toPos.x, clamp01(flyU)), 1.85, toPos.z + 0.4);
      p.light.intensity = he >= 0 ? 15 * (1 - clamp01(he / afterDur)) : 12;
      return true;
    }

    if (sec > endSec) return false;

    if (isSurf) {
      p.orbs.forEach((o) => (o.mesh.visible = false));
      p.boulders.forEach((b) => (b.mesh.visible = false));

      const waveU = clamp01((sec - fireSec) / Math.max(0.22, travelDur + 0.14));
      const crashFade = he < 0.22 ? 1 : 1 - clamp01((he - 0.22) / 0.52);
      const dx = toPos.x - fromPos.x;
      const dz = toPos.z - fromPos.z;
      const yaw = Math.atan2(dx, dz);

      p.surfWaveGroup.visible = crashFade > 0.02;
      if (p.surfWaveGroup.visible) {
        const swell = he >= 0 ? 1 + Math.sin(clamp01(he / 0.32) * Math.PI) * 0.32 : lerp(0.55, 1.05, easeOutCubic(waveU));
        p.surfWaveGroup.position.set(
          lerp(fromPos.x, toPos.x + Math.sign(dx || 1) * 0.6, easeOutCubic(waveU)),
          0.02,
          lerp(fromPos.z, toPos.z, easeOutCubic(waveU))
        );
        p.surfWaveGroup.rotation.y = yaw;
        p.surfWaveGroup.scale.set(lerp(0.65, 1.25, waveU), swell, lerp(0.7, 1.25, waveU));
        p.surfMainMat.opacity = 0.9 * crashFade;
        p.surfBackMat.opacity = 0.58 * crashFade;
      }

      if (he >= -0.04 && he < 0.78) {
        const ru = clamp01((he + 0.04) / 0.78);
        p.ring.visible = true;
        p.ring.position.set(toPos.x, 0.08, toPos.z);
        p.ring.scale.setScalar(lerp(0.5, 5.4, easeOutCubic(ru)));
        p.ringMat.color.setHex(0x38bdf8);
        p.ringMat.opacity = Math.pow(1 - ru, 1.35) * 0.92;

        const r2u = clamp01((he - 0.12) / 0.66);
        p.ring2.visible = he >= 0.12 && r2u < 1;
        if (p.ring2.visible) {
          p.ring2.position.set(toPos.x, 0.09, toPos.z);
          p.ring2.scale.setScalar(lerp(0.6, 6.4, easeOutCubic(r2u)));
          p.ring2Mat.color.setHex(0xe0f2fe);
          p.ring2Mat.opacity = Math.pow(1 - r2u, 1.4) * 0.85;
        }

        const impU = clamp01((he + 0.04) / 0.55);
        p.impactPivot.visible = impU < 1;
        p.impactPivot.position.set(toPos.x, 1.55, toPos.z + 0.3);
        p.impactMesh.scale.setScalar(lerp(0.5, 1.75, easeOutCubic(impU)));
        p.impactMat.color.setHex(0xbae6fd);
        p.impactMat.opacity = Math.pow(1 - impU, 1.35) * 0.9;

        p.splash.visible = true;
        p.splashMat.color.setHex(0xf0f9ff);
        p.splashMat.size = 0.42;
        p.splashMat.opacity = Math.pow(1 - ru, 1.25);
        const dt = Math.max(0, he + 0.04);
        const pa = p.splashGeom.attributes.position;
        for (let i = 0; i < p.splashVel.length; i++) {
          const [vx, vy, vz] = p.splashVel[i];
          pa.setXYZ(i, toPos.x + vx * dt * 0.95, Math.max(0.1, 0.95 + vy * dt * 1.15 - 5.2 * dt * dt), toPos.z + vz * dt * 0.95);
        }
        pa.needsUpdate = true;
      } else {
        p.ring.visible = p.ring2.visible = p.impactPivot.visible = p.splash.visible = false;
      }

      p.light.color.setHex(0x38bdf8);
      p.light.position.set(he >= 0 ? toPos.x : (fromPos.x + toPos.x) * 0.5, 1.9, toPos.z);
      p.light.intensity = crashFade > 0.02 || (he >= 0 && he < 0.65) ? 15 : 0;
      return true;
    }

    p.surfWaveGroup.visible = false;
    p.ring2.visible = false;

    let activeCount = 0;
    if (isRock) {
      p.orbs.forEach((o) => (o.mesh.visible = false));
      p.boulders.forEach((b, i) => {
        const u = (sec - (fireSec + b.delay)) / travelDur;
        if (u < 0 || u > 1.06) {
          b.mesh.visible = false;
          return;
        }
        activeCount++;
        const cu = clamp01(u);
        b.mesh.visible = true;
        b.mesh.position.set(
          lerp(fromPos.x, toPos.x, cu),
          1.25 + Math.sin(cu * Math.PI) * b.arcH,
          lerp(fromPos.z, toPos.z, cu) + Math.sin(cu * Math.PI) * b.zOff
        );
        b.mesh.rotation.set(sec * 7 + i * 1.3, sec * 9 + i, sec * 4);
        b.mesh.scale.setScalar(b.scale * lerp(0.7, 1.15, Math.sin(cu * Math.PI)));
      });
    } else {
      p.boulders.forEach((b) => (b.mesh.visible = false));
      p.orbs.forEach((o, i) => {
        const u = (sec - (fireSec + o.delay)) / travelDur;
        if (u < 0 || u > 1.05) {
          o.mesh.visible = false;
          return;
        }
        activeCount++;
        const cu = clamp01(u);
        o.mesh.visible = true;
        o.mesh.position.set(
          lerp(fromPos.x, toPos.x, cu),
          1.55 + Math.sin(cu * Math.PI) * o.arcH,
          lerp(fromPos.z, toPos.z, cu) + Math.sin(cu * Math.PI) * o.zOff
        );
        o.mesh.rotation.set(sec * 10 + i, sec * 12, 0);
        o.mesh.scale.setScalar(lerp(0.65, 1.25, Math.sin(cu * Math.PI)));
        o.mat.color.setHex(i % 2 === 0 ? mainColor : accentColor);
        o.mat.opacity = 0.95;
      });
    }

    if (he >= 0 && he < 0.68) {
      const ru = clamp01(he / 0.68);
      p.ring.visible = true;
      p.ring.position.set(toPos.x, 0.08, toPos.z);
      p.ring.scale.setScalar(lerp(0.4, 4.4, easeOutCubic(ru)));
      p.ringMat.color.setHex(isRock ? 0xf59e0b : mainColor);
      p.ringMat.opacity = Math.pow(1 - ru, 1.4) * 0.9;

      const impU = clamp01(he / 0.42);
      p.impactPivot.visible = impU < 1;
      p.impactPivot.position.set(toPos.x, 1.55, toPos.z + 0.25);
      p.impactMesh.scale.setScalar(lerp(0.4, 1.35, easeOutCubic(impU)));
      p.impactMat.color.setHex(isRock ? 0xfbbf24 : accentColor);
      p.impactMat.opacity = Math.pow(1 - impU, 1.4) * 0.82;

      p.splash.visible = true;
      p.splashMat.color.setHex(isRock ? 0xf97316 : accentColor);
      p.splashMat.size = isRock ? 0.34 : 0.28;
      p.splashMat.opacity = Math.pow(1 - ru, 1.35);
      const pa = p.splashGeom.attributes.position;
      for (let i = 0; i < p.splashVel.length; i++) {
        const [vx, vy, vz] = p.splashVel[i];
        pa.setXYZ(i, toPos.x + vx * he * 0.85, Math.max(0.1, 1.4 + vy * he - 5.2 * he * he), toPos.z + vz * he * 0.85);
      }
      pa.needsUpdate = true;
    } else {
      p.ring.visible = p.impactPivot.visible = p.splash.visible = false;
    }

    p.light.color.setHex(isRock ? 0xf59e0b : mainColor);
    p.light.position.set(he >= 0 ? toPos.x : (fromPos.x + toPos.x) * 0.5, 1.8, toPos.z);
    p.light.intensity = activeCount > 0 || (he >= 0 && he < 0.48) ? 13 : 0;
    return true;
  }

  // =========================================================================
  // ARCHETYPE 5: "stat_boost" (Dragon Dance / Rain Dance / Thunder Wave)
  // =========================================================================
  const statPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const rings = [0, 0.25, 0.5, 0.75].map((phase, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: idx % 2 === 0 ? 0xf59e0b : 0xc084fc, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.38, 6), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, phase, isAccent: idx % 2 === 1 };
    });

    const columnMat = new THREE.MeshBasicMaterial({
      map: tex.beamVertTex, color: 0xf59e0b, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const column = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 3.8, 18, 1, true), columnMat);
    group.add(column);

    const rand = mulberry32(9311);
    const sparkData = Array.from({ length: 22 }, (_, i) => ({
      ang: (i / 22) * Math.PI * 2, rad: 0.7 + rand() * 0.75, phase: rand(), speed: 1.4 + rand() * 0.9,
    }));
    const sparkPos = new Float32Array(22 * 3);
    const sparkGeom = new THREE.BufferGeometry();
    sparkGeom.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfef08a, size: 0.26, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(sparkGeom, sparkMat);
    group.add(sparks);

    const light = new THREE.PointLight(0xf59e0b, 0, 15, 1.5);
    scene.add(light);

    return { group, rings, column, columnMat, sparks, sparkGeom, sparkMat, sparkData, light };
  })();

  function renderStatBoost(sec, ev, targetPos) {
    const startSec = ev.fxStart ?? ev.startSec;
    const endSec = ev.fxEnd ?? startSec + 1.65;
    if (sec < startSec || sec > endSec) return false;

    const mainColor = hexToInt(ev.color, 0xf59e0b);
    const accentColor = hexToInt(ev.accentColor, 0xc084fc);
    const isDown = ev.direction === 'down';
    const u = clamp01((sec - startSec) / Math.max(0.05, endSec - startSec));
    const env = Math.sin(u * Math.PI);

    const p = statPool;
    p.group.visible = true;
    p.column.position.set(targetPos.x, 1.9, targetPos.z);
    p.columnMat.color.setHex(mainColor);
    p.columnMat.opacity = env * 0.36;
    p.column.rotation.y = sec * 4.5;

    for (const r of p.rings) {
      const ru = (u * 2.4 + r.phase) % 1;
      const y = isDown ? 3.55 - ru * 3.4 : 0.15 + ru * 3.4;
      r.mesh.position.set(targetPos.x, y, targetPos.z);
      r.mesh.rotation.z = (isDown ? -1 : 1) * ru * 3.4;
      r.mesh.scale.setScalar(isDown ? 0.85 + ru * 0.35 : 1.15 - ru * 0.32);
      r.mat.color.setHex(r.isAccent ? accentColor : mainColor);
      r.mat.opacity = Math.sin(ru * Math.PI) * 0.9 * env;
    }

    p.sparkMat.color.setHex(accentColor);
    p.sparkMat.opacity = env * 0.92;
    const pa = p.sparkGeom.attributes.position;
    for (let i = 0; i < p.sparkData.length; i++) {
      const sd = p.sparkData[i];
      const su = (u * sd.speed + sd.phase) % 1;
      const ang = sd.ang + su * Math.PI * 3 * (isDown ? -1 : 1);
      const y = isDown ? 3.5 - su * 3.3 : 0.2 + su * 3.3;
      pa.setXYZ(i, targetPos.x + Math.cos(ang) * sd.rad, y, targetPos.z + Math.sin(ang) * sd.rad);
    }
    pa.needsUpdate = true;

    p.light.color.setHex(mainColor);
    p.light.position.set(targetPos.x, 1.85, targetPos.z);
    p.light.intensity = env * 13;
    return true;
  }

  // =========================================================================
  // ARCHETYPE 6: "heal_or_sash" (Sitrus Berry / Focus Sash / Recover / Full Restore)
  // =========================================================================
  const itemPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const rings = [0, 0.33, 0.66].map((phase) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x4ade80, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.4, 32), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, phase };
    });

    const rand = mulberry32(9901);
    const crosses = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2 + rand() * 0.4;
      const r = 0.55 + rand() * 1.1;
      const { pivot, mesh, mat } = addBillboard(tex.plusTex, 0, 0.2, 0, 0.42, 0.42, 0, {
        centered: true, unlit: true, transparent: true, castShadow: false,
      });
      pivot.visible = false;
      return { pivot, mesh, mat, ox: Math.cos(a) * r, oz: Math.sin(a) * r, phase: rand(), speed: 1.5 + rand() * 0.9 };
    });

    const domeMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15, wireframe: true, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1.65, 1), domeMat);
    dome.visible = false;
    group.add(dome);

    const icon = addBillboard(tex.sitrusBerryTex, 0, 2.5, 0, 0.95, 0.95, 0, {
      centered: true, unlit: true, transparent: true, castShadow: false,
    });
    icon.pivot.visible = false;

    const light = new THREE.PointLight(0x4ade80, 0, 15, 1.5);
    scene.add(light);

    return { group, rings, crosses, dome, domeMat, icon, light };
  })();

  function renderHealOrSash(sec, ev, targetPos) {
    const startSec = ev.fxStart ?? ev.startSec;
    const endSec = ev.fxEnd ?? startSec + 1.55;
    if (sec < startSec || sec > endSec) return false;

    const isSash = ev.variant === 'sash';
    const mainColor = hexToInt(ev.color, isSash ? 0xfacc15 : 0x4ade80);
    const u = clamp01((sec - startSec) / Math.max(0.05, endSec - startSec));
    const env = Math.sin(u * Math.PI);

    const p = itemPool;
    p.group.visible = true;
    p.light.color.setHex(mainColor);
    p.light.position.set(targetPos.x, 1.85, targetPos.z);
    p.light.intensity = env * 13;

    const showItemIcon = ev.hideIcon !== true && ev.variant !== 'move_heal';
    p.icon.pivot.visible = showItemIcon && u < 0.85;
    if (p.icon.pivot.visible) {
      p.icon.mat.map = isSash ? tex.focusSashTex : tex.sitrusBerryTex;
      const iu = clamp01(u / 0.25);
      const fade = 1 - clamp01((u - 0.62) / 0.23);
      p.icon.pivot.position.set(targetPos.x, 2.85 + easeOutCubic(u) * 0.55, targetPos.z + 0.42);
      p.icon.mesh.scale.setScalar(Math.max(0.01, easeOutBack(iu) * fade));
      p.icon.mat.opacity = Math.min(1, iu * 2) * fade;
    }

    if (isSash) {
      p.dome.visible = true;
      p.dome.position.set(targetPos.x, 1.5, targetPos.z);
      p.dome.rotation.y = sec * 2.8;
      p.dome.rotation.x = Math.sin(sec * 3) * 0.2;
      p.dome.scale.setScalar(lerp(0.65, 1.32, easeOutCubic(u)));
      p.domeMat.color.setHex(mainColor);
      p.domeMat.opacity = env * 0.82;

      p.rings.forEach((r) => {
        const ru = (u * 2.0 + r.phase) % 1;
        r.mesh.visible = true;
        r.mesh.position.set(targetPos.x, 0.14 + ru * 2.4, targetPos.z);
        r.mesh.scale.setScalar(lerp(0.6, 1.55, ru));
        r.mat.color.setHex(mainColor);
        r.mat.opacity = Math.sin(ru * Math.PI) * 0.85 * env;
      });
      p.crosses.forEach((c) => (c.pivot.visible = false));
    } else {
      p.dome.visible = false;
      p.rings.forEach((r) => {
        const ru = (u * 2.2 + r.phase) % 1;
        r.mesh.visible = true;
        r.mesh.position.set(targetPos.x, 0.12 + ru * 3.3, targetPos.z);
        r.mesh.scale.setScalar(1 - ru * 0.2);
        r.mat.color.setHex(mainColor);
        r.mat.opacity = Math.sin(ru * Math.PI) * 0.85 * env;
      });
      p.crosses.forEach((c) => {
        const cu = (u * c.speed + c.phase) % 1;
        c.pivot.visible = true;
        c.pivot.position.set(targetPos.x + c.ox + Math.sin(cu * Math.PI * 2) * 0.14, 0.25 + cu * 3.4, targetPos.z + c.oz);
        c.mesh.scale.setScalar(0.6 + Math.sin(cu * Math.PI) * 0.65);
        c.mat.opacity = Math.sin(cu * Math.PI) * env;
      });
    }
    return true;
  }

  // =========================================================================
  // ARCHETYPE 7: "dragon_charge" (Draconic Energy Arrow + Spinning Aura Rings)
  // =========================================================================
  const dragonPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    // Sleek layered draconic arrow / spearhead oriented along +Y (rotated to charge dir)
    const arrowGroup = new THREE.Group();
    const arrowOuterMat = new THREE.MeshBasicMaterial({
      color: 0x818cf8, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const arrowOuter = new THREE.Mesh(new THREE.ConeGeometry(0.72, 2.55, 6, 1, true), arrowOuterMat);
    arrowOuter.position.y = 0.2;
    arrowGroup.add(arrowOuter);

    const arrowCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const arrowCore = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.15, 6), arrowCoreMat);
    arrowCore.position.y = 0.35;
    arrowGroup.add(arrowCore);

    // Swept-back draconic energy chevron fins
    const finMat = new THREE.MeshBasicMaterial({
      color: 0xe879f9, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const finGeom = new THREE.ConeGeometry(0.42, 1.85, 4, 1, true);
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(finGeom, finMat);
      fin.position.set(side * 0.52, -0.45, 0);
      fin.rotation.z = side * 0.32;
      arrowGroup.add(fin);
    }
    group.add(arrowGroup);

    // 6 spinning draconic aura rings trailing along the charge path
    const auraRings = Array.from({ length: 6 }, (_, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x6366f1 : 0xe879f9,
        transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const rad = 0.65 + (i / 6) * 0.68;
      const mesh = new THREE.Mesh(new THREE.RingGeometry(rad * 0.72, rad, 8), mat);
      group.add(mesh);
      return { mesh, mat, idx: i, trailLag: i * 0.11 };
    });

    // 14 orbiting draconic crystal shards spiraling around the charge vector
    const shardGeom = new THREE.OctahedronGeometry(0.18, 0);
    const orbitShards = Array.from({ length: 14 }, (_, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xf0abfc : i % 2 === 0 ? 0x818cf8 : 0xc026d3,
        transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(shardGeom, mat);
      group.add(mesh);
      return { mesh, mat, phase: (i / 14) * Math.PI * 2, lag: (i / 14) * 0.42, rad: 0.45 + (i % 3) * 0.28 };
    });

    const leadGlowMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xe879f9, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const leadGlowPivot = new THREE.Group();
    const leadGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), leadGlowMat);
    leadGlowPivot.add(leadGlowMesh);
    group.add(leadGlowPivot);
    billboards.push(leadGlowPivot);

    const impactArcs = [0, 1].map((i) => {
      const mat = new THREE.MeshBasicMaterial({
        map: tex.slashArcTex, color: i === 0 ? 0xe879f9 : 0xffffff, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), mat);
      pivot.add(mesh);
      group.add(pivot);
      billboards.push(pivot);
      return { pivot, mesh, mat, rotBase: i === 0 ? 0.6 : -0.7 };
    });

    const shockRings = [0, 1, 2, 3].map((i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x818cf8 : 0xc026d3, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.08, 32), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, isImpact: i >= 2, delay: (i % 2) * 0.14 };
    });

    const rand = mulberry32(7419);
    const streaks = Array.from({ length: 16 }, (_, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xf43f5e : i % 2 === 0 ? 0xa855f7 : 0x6366f1,
        transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.8 + rand() * 1.1, 0.1 + rand() * 0.07, 0.1), mat);
      group.add(mesh);
      return { mesh, mat, yOff: 0.7 + rand() * 2.1, zOff: (rand() - 0.5) * 1.8, delay: (i / 16) * 0.24, speed: 1.05 + rand() * 0.35 };
    });

    const impactMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xe879f9, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const impactPivot = new THREE.Group();
    const impactMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 5.0), impactMat);
    impactPivot.add(impactMesh);
    group.add(impactPivot);
    billboards.push(impactPivot);

    const sparkVel = [];
    const sparkPos = new Float32Array(36 * 3);
    for (let i = 0; i < 36; i++) {
      const a = rand() * Math.PI * 2;
      const sp = 2.4 + rand() * 4.4;
      sparkVel.push([Math.cos(a) * sp, 1.0 + rand() * 3.6, Math.sin(a) * sp]);
    }
    const sparkGeom = new THREE.BufferGeometry();
    sparkGeom.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xf0abfc, size: 0.32, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(sparkGeom, sparkMat);
    group.add(sparks);

    const light = new THREE.PointLight(0x8b5cf6, 0, 22, 1.5);
    scene.add(light);

    return {
      group, arrowGroup, arrowOuterMat, arrowCoreMat, finMat,
      auraRings, orbitShards, leadGlowPivot, leadGlowMesh, leadGlowMat,
      impactArcs, shockRings, streaks, impactPivot, impactMesh, impactMat,
      sparks, sparkGeom, sparkMat, sparkVel, light,
    };
  })();

  function renderDragonCharge(sec, ev, fromPos, toPos) {
    const rushSec = ev.rushSec ?? ev.chargeSec ?? ev.startSec;
    if (typeof rushSec !== 'number' || !Number.isFinite(rushSec)) return false;
    const chargeSec = ev.chargeSec ?? ev.startSec ?? rushSec;
    const hitSec = ev.hits?.[0]?.hitSec ?? rushSec + 0.68;
    const endSec = ev.endSec ?? hitSec + 1.05;
    if (sec < chargeSec || sec > endSec + 0.25) return false;

    const mainColor = hexToInt(ev.color, 0x6366f1);
    const accentColor = hexToInt(ev.accentColor, 0xe879f9);
    const p = dragonPool;
    p.group.visible = true;

    const skyH = 11.5;
    const u = clamp01((sec - rushSec) / Math.max(0.08, hitSec - rushSec));
    const isAscending = sec >= rushSec && u < 0.44;
    const isDiving = sec >= rushSec && u >= 0.56 && sec <= hitSec + 0.14;
    const diveU = clamp01((u - 0.58) / 0.42);
    const ascU = clamp01(u / 0.44);

    const upQuat = new THREE.Quaternion(); // +Y default
    const downQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0));
    const flatRingQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));

    p.arrowOuterMat.color.setHex(mainColor);
    p.finMat.color.setHex(accentColor);
    p.leadGlowMat.color.setHex(accentColor);
    p.impactMat.color.setHex(accentColor);
    p.sparkMat.color.setHex(accentColor);
    p.light.color.setHex(mainColor);

    const curX = isDiving ? toPos.x : fromPos.x + (toPos.x - fromPos.x) * 0.16 * easeInCubic(ascU);
    const curZ = isDiving ? toPos.z : fromPos.z;
    const curY = isDiving
      ? lerp(skyH, 1.1, diveU * diveU)
      : isAscending
        ? lerp(1.5, skyH, easeInCubic(ascU))
        : skyH;

    const diveFade = sec <= hitSec + 0.06
      ? (isDiving ? clamp01((u - 0.56) / 0.08) : isAscending ? clamp01(u / 0.12) * (1 - clamp01((u - 0.34) / 0.10)) : 0)
      : 1 - clamp01((sec - (hitSec + 0.06)) / 0.24);

    // Vertical draconic meteor cone pointing straight UP on takeoff and STRAIGHT DOWN during dive-slam
    p.arrowGroup.visible = diveFade > 0.02;
    if (p.arrowGroup.visible) {
      p.arrowGroup.position.set(curX, curY + (isDiving ? 0.35 : 0.4), curZ);
      p.arrowGroup.quaternion.copy(isDiving ? downQuat : upQuat);
      p.arrowGroup.rotateY(sec * 9.5);
      const arrowScale = isDiving ? lerp(0.95, 1.55, diveU) : lerp(0.7, 1.1, ascU);
      p.arrowGroup.scale.set(arrowScale, lerp(1.0, 1.65, isDiving ? diveU : ascU), arrowScale);
      p.arrowOuterMat.opacity = diveFade * 0.68;
      p.arrowCoreMat.opacity = diveFade * 0.92;
      p.finMat.opacity = diveFade * 0.78;
    }

    p.leadGlowPivot.visible = diveFade > 0.02;
    if (p.leadGlowPivot.visible) {
      p.leadGlowPivot.position.set(curX, curY, curZ);
      p.leadGlowMesh.scale.setScalar((0.9 + Math.sin(sec * 38) * 0.14) * (isDiving ? 1.35 : 1.0));
      p.leadGlowMat.opacity = diveFade * 0.75;
    }

    // Horizontal sonic-boom pressure rings stacked along the vertical takeoff / dive column
    for (const r of p.auraRings) {
      const active = (isDiving || isAscending) && diveFade > 0.02;
      r.mesh.visible = active;
      if (active) {
        const yTrail = isDiving
          ? curY + 0.6 + r.idx * 1.35
          : Math.max(0.25, curY - 0.5 - r.idx * 1.05);
        r.mesh.position.set(curX, yTrail, curZ);
        r.mesh.quaternion.copy(flatRingQuat);
        r.mesh.rotateZ(sec * (r.idx % 2 === 0 ? 9.5 : -11.5) + r.idx);
        r.mesh.scale.setScalar(lerp(0.8, 1.65, r.idx / 6));
        r.mat.color.setHex(r.idx % 2 === 0 ? mainColor : accentColor);
        r.mat.opacity = diveFade * (0.85 - r.idx * 0.1);
      }
    }

    // Orbiting wind/draconic shards spiraling vertically around the dive column
    for (const sh of p.orbitShards) {
      sh.mesh.visible = isDiving && diveFade > 0.02;
      if (sh.mesh.visible) {
        const ang = sh.phase + sec * 14;
        const sy = curY + sh.lag * 6.5;
        sh.mesh.position.set(
          toPos.x + Math.cos(ang) * (sh.rad + 0.35),
          sy,
          toPos.z + Math.sin(ang) * (sh.rad + 0.35)
        );
        sh.mesh.rotation.set(sec * 9, sec * 11, sh.phase);
        sh.mesh.scale.setScalar(0.85 + Math.sin(diveU * Math.PI) * 0.55);
        sh.mat.opacity = diveFade * 0.88;
      }
    }

    // Vertical wind streaks plunging down from the sky during dive-slam
    for (const st of p.streaks) {
      if (!isDiving || diveFade <= 0.02) {
        st.mesh.visible = false;
        continue;
      }
      const su = (diveU * 1.45 - st.delay * 0.85) * st.speed;
      if (su < 0 || su > 1.1) {
        st.mesh.visible = false;
        continue;
      }
      const cu = clamp01(su);
      st.mesh.visible = true;
      st.mesh.position.set(
        toPos.x + Math.cos(st.delay * 28) * (0.4 + Math.abs(st.zOff) * 0.75),
        lerp(skyH + 1.5, 0.35, cu),
        toPos.z + Math.sin(st.delay * 28) * (0.4 + Math.abs(st.zOff) * 0.75)
      );
      st.mesh.rotation.set(0, 0, Math.PI / 2);
      st.mat.opacity = Math.sin(cu * Math.PI) * 0.9;
    }

    // Ground shockwave rings: launch burst at fromPos + huge crater slam burst at toPos
    for (const sr of p.shockRings) {
      const baseT = sr.isImpact ? hitSec + sr.delay : rushSec + sr.delay;
      const su = (sec - baseT) / 0.72;
      sr.mesh.visible = su >= 0 && su < 1;
      if (sr.mesh.visible) {
        const pos = sr.isImpact ? toPos : fromPos;
        sr.mesh.position.set(pos.x, 0.07, pos.z);
        sr.mesh.scale.setScalar(lerp(0.45, sr.isImpact ? 6.6 : 3.8, easeOutCubic(su)));
        sr.mat.opacity = Math.pow(1 - su, 1.4) * 0.94;
      }
    }

    const he = sec - hitSec;
    if (he >= 0) {
      const impU = clamp01(he / 0.55);
      const spU = clamp01(he / 0.98);
      p.impactPivot.visible = impU < 1;
      p.impactPivot.position.set(toPos.x, 1.45, toPos.z + 0.28);
      p.impactMesh.scale.setScalar(lerp(0.65, 2.05, easeOutCubic(impU)));
      p.impactMat.opacity = Math.pow(1 - impU, 1.3) * 0.96;

      p.impactArcs.forEach((arc, i) => {
        const au = clamp01((he - i * 0.06) / 0.38);
        arc.pivot.visible = he >= i * 0.06 && au < 1;
        if (arc.pivot.visible) {
          arc.pivot.position.set(toPos.x, 1.55 - i * 0.25, toPos.z + 0.35);
          arc.mesh.rotation.z = arc.rotBase + lerp(-0.5, 0.5, au);
          arc.mesh.scale.setScalar(lerp(0.75, 1.65, easeOutCubic(au)));
          arc.mat.opacity = Math.sin(au * Math.PI) * 0.96;
        }
      });

      p.sparks.visible = spU < 1;
      p.sparkMat.opacity = Math.pow(1 - spU, 1.25);
      const pa = p.sparkGeom.attributes.position;
      for (let i = 0; i < p.sparkVel.length; i++) {
        const [vx, vy, vz] = p.sparkVel[i];
        pa.setXYZ(i, toPos.x + vx * he * 1.05, Math.max(0.1, 1.1 + vy * he - 4.2 * he * he), toPos.z + vz * he * 1.05);
      }
      pa.needsUpdate = true;
      p.light.position.set(toPos.x, 1.8, toPos.z);
      p.light.intensity = Math.max(0, (1 - impU) * 18);
    } else {
      p.impactPivot.visible = false;
      p.impactArcs.forEach((arc) => (arc.pivot.visible = false));
      p.sparks.visible = false;
      p.light.position.set(curX, Math.min(8, curY), curZ);
      p.light.intensity = diveFade * 12;
    }
    return true;
  }

  // =========================================================================
  // ARCHETYPE 8: "thunder_bolt" (True Vertical Storm Lightning Strike)
  // =========================================================================
  const thunderPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const cloudMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xfacc15, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const cloudPivot = new THREE.Group();
    const cloudMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 3.2), cloudMat);
    cloudPivot.add(cloudMesh);
    group.add(cloudPivot);
    billboards.push(cloudPivot);

    const segCount = 9;
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const mainSegs = Array.from({ length: segCount }, () => {
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1, 6), outerMat);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1, 6), coreMat);
      group.add(outer, core);
      return { outer, core };
    });

    const forkMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const forks = Array.from({ length: 4 }, () => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 1, 5), forkMat);
      group.add(mesh);
      return mesh;
    });

    const rings = [0, 0.12].map((delay, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xffffff : 0xfacc15, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.62, 1.0, 28), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, delay };
    });

    const impactMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xfef08a, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const impactPivot = new THREE.Group();
    const impactMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), impactMat);
    impactPivot.add(impactMesh);
    group.add(impactPivot);
    billboards.push(impactPivot);

    const rand = mulberry32(31415);
    const sparkVel = [];
    const sparkPos = new Float32Array(34 * 3);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const sp = 2.4 + rand() * 4.5;
      sparkVel.push([Math.cos(a) * sp, 1.4 + rand() * 3.8, Math.sin(a) * sp]);
    }
    const sparkGeom = new THREE.BufferGeometry();
    sparkGeom.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfef9c3, size: 0.34, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(sparkGeom, sparkMat);
    group.add(sparks);

    const light = new THREE.PointLight(0xfacc15, 0, 24, 1.5);
    scene.add(light);

    return {
      group, cloudPivot, cloudMesh, cloudMat, mainSegs, outerMat, coreMat,
      forks, forkMat, rings, impactPivot, impactMesh, impactMat, sparks, sparkGeom, sparkMat, sparkVel, light,
    };
  })();

  const upAxis = new THREE.Vector3(0, 1, 0);
  function orientCylinderBetween(mesh, a, b, radiusScale = 1) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(0.05, dir.length());
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(upAxis, dir.normalize());
    mesh.scale.set(radiusScale, len, radiusScale);
  }

  function renderThunderBolt(sec, ev, toPos) {
    const chargeSec = ev.chargeSec ?? ev.startSec;
    const strikeSec = ev.strikeSec ?? ev.fireSec ?? chargeSec + 0.24;
    const hitSec = ev.hits?.[0]?.hitSec ?? strikeSec + 0.08;
    const endSec = ev.endSec ?? hitSec + 0.95;
    if (sec < chargeSec || sec > endSec + 0.3) return false;

    const mainColor = hexToInt(ev.color, 0xfacc15);
    const accentColor = hexToInt(ev.accentColor, 0xfef9c3);
    const p = thunderPool;
    p.group.visible = true;

    const skyY = 10.6;
    const groundY = 0.22;

    p.cloudPivot.position.set(toPos.x, skyY - 1.2, toPos.z);
    p.cloudMat.color.setHex(mainColor);
    p.outerMat.color.setHex(mainColor);
    p.forkMat.color.setHex(accentColor);
    p.impactMat.color.setHex(accentColor);
    p.sparkMat.color.setHex(accentColor);
    p.light.color.setHex(mainColor);

    if (sec < strikeSec) {
      const cu = clamp01((sec - chargeSec) / Math.max(0.05, strikeSec - chargeSec));
      p.cloudPivot.visible = true;
      p.cloudMesh.scale.setScalar(lerp(0.4, 1.45, easeOutCubic(cu)));
      p.cloudMat.opacity = cu * 0.78;
      p.mainSegs.forEach((s) => { s.outer.visible = s.core.visible = false; });
      p.forks.forEach((f) => (f.visible = false));
      p.rings.forEach((r) => (r.mesh.visible = false));
      p.impactPivot.visible = p.sparks.visible = false;
      p.light.position.set(toPos.x, 7.2, toPos.z);
      p.light.intensity = cu * 10;
      return true;
    }

    const se = sec - strikeSec;
    const boltDur = Math.max(0.35, endSec - strikeSec - 0.15);
    const bu = clamp01(se / boltDur);
    const descendU = clamp01(se / 0.1);
    const flicker = 0.65 + 0.35 * (Math.floor(sec * 42) % 2);
    const fade = (1 - Math.pow(bu, 1.5)) * flicker;

    p.cloudPivot.visible = fade > 0.04;
    p.cloudMesh.scale.setScalar(1.4 + Math.sin(sec * 50) * 0.18);
    p.cloudMat.opacity = fade * 0.92;

    const frameSeed = Math.floor(sec * 24) * 97 + 13;
    const jRand = mulberry32(frameSeed);
    const n = p.mainSegs.length;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const frac = i / n;
      const y = lerp(skyY, groundY, frac);
      const jitterAmp = i === 0 || i === n ? 0 : Math.sin(frac * Math.PI) * 0.85;
      pts.push(
        new THREE.Vector3(
          toPos.x + (jRand() - 0.5) * 2 * jitterAmp,
          y,
          toPos.z + (jRand() - 0.5) * 1.4 * jitterAmp
        )
      );
    }

    const activeSegs = Math.max(1, Math.ceil(descendU * n));
    p.outerMat.opacity = fade * 0.78;
    p.coreMat.opacity = fade * 0.98;
    const thick = lerp(1.25, 0.55, bu);

    for (let i = 0; i < n; i++) {
      const seg = p.mainSegs[i];
      if (i < activeSegs && fade > 0.04) {
        seg.outer.visible = seg.core.visible = true;
        orientCylinderBetween(seg.outer, pts[i], pts[i + 1], thick);
        orientCylinderBetween(seg.core, pts[i], pts[i + 1], thick);
      } else {
        seg.outer.visible = seg.core.visible = false;
      }
    }

    p.forkMat.opacity = fade * 0.82;
    p.forks.forEach((f, idx) => {
      const vIdx = 2 + idx * 2;
      if (descendU > 0.5 && fade > 0.08 && pts[vIdx]) {
        const start = pts[vIdx];
        const side = idx % 2 === 0 ? 1 : -1;
        const end = new THREE.Vector3(
          start.x + side * (0.9 + jRand() * 1.1),
          start.y - (1.1 + jRand() * 0.9),
          start.z + (jRand() - 0.5) * 0.9
        );
        f.visible = true;
        orientCylinderBetween(f, start, end, 0.85);
      } else {
        f.visible = false;
      }
    });

    const he = sec - hitSec;
    if (he >= 0) {
      const impU = clamp01(he / 0.65);
      p.impactPivot.visible = impU < 1;
      p.impactPivot.position.set(toPos.x, 1.45, toPos.z + 0.25);
      p.impactMesh.scale.setScalar(lerp(0.6, 1.85, easeOutCubic(impU)));
      p.impactMat.opacity = Math.pow(1 - impU, 1.35) * 0.95;

      for (const r of p.rings) {
        const ru = clamp01((he - r.delay) / 0.62);
        r.mesh.visible = he >= r.delay && ru < 1;
        if (r.mesh.visible) {
          r.mesh.position.set(toPos.x, 0.08, toPos.z);
          r.mesh.scale.setScalar(lerp(0.45, 5.2, easeOutCubic(ru)));
          r.mat.opacity = Math.pow(1 - ru, 1.45) * 0.92;
        }
      }

      const spU = clamp01(he / 0.88);
      p.sparks.visible = spU < 1;
      p.sparkMat.opacity = Math.pow(1 - spU, 1.25);
      const pa = p.sparkGeom.attributes.position;
      for (let i = 0; i < p.sparkVel.length; i++) {
        const [vx, vy, vz] = p.sparkVel[i];
        pa.setXYZ(i, toPos.x + vx * he * 0.92, Math.max(0.1, 1.15 + vy * he - 4.5 * he * he), toPos.z + vz * he * 0.92);
      }
      pa.needsUpdate = true;

      p.light.position.set(toPos.x, 2.2, toPos.z);
      p.light.intensity = Math.max(0, (1 - impU) * 20);
    } else {
      p.impactPivot.visible = p.sparks.visible = false;
      p.rings.forEach((r) => (r.mesh.visible = false));
      p.light.position.set(toPos.x, 5.5, toPos.z);
      p.light.intensity = 16;
    }

    return true;
  }

  // =========================================================================
  // ARCHETYPE 9: "waterfall_drop" (Heavy Vertical Waterfall Crashing From Top)
  // =========================================================================
  const waterfallPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const topVortexMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const topVortex = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.75, 28), topVortexMat);
    topVortex.rotation.x = -Math.PI / 2;
    group.add(topVortex);

    const topGlowMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0x7dd3fc, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const topGlowPivot = new THREE.Group();
    const topGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.8), topGlowMat);
    topGlowPivot.add(topGlowMesh);
    group.add(topGlowPivot);
    billboards.push(topGlowPivot);

    const outerColGeom = new THREE.CylinderGeometry(1.18, 1.48, 1, 20, 1, true);
    outerColGeom.translate(0, -0.5, 0);
    const outerColMat = new THREE.MeshBasicMaterial({
      map: tex.waterfallTex, color: 0x7dd3fc, transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide,
    });
    const outerCol = new THREE.Mesh(outerColGeom, outerColMat);
    group.add(outerCol);

    const innerColGeom = new THREE.CylinderGeometry(0.56, 0.78, 1, 14, 1, true);
    innerColGeom.translate(0, -0.5, 0);
    const innerColMat = new THREE.MeshBasicMaterial({
      map: tex.waterfallTex, color: 0xf0f9ff, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const innerCol = new THREE.Mesh(innerColGeom, innerColMat);
    group.add(innerCol);

    const fallRings = [0, 0.2, 0.4, 0.6, 0.8].map((phase, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: idx % 2 === 0 ? 0xe0f2fe : 0x38bdf8, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.55, 24), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, phase };
    });

    const splashRings = [0, 0.14].map((delay, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xffffff : 0x38bdf8, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.15, 32), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, delay };
    });

    const baseGlowMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xbae6fd, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const baseGlowPivot = new THREE.Group();
    const baseGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.6), baseGlowMat);
    baseGlowPivot.add(baseGlowMesh);
    group.add(baseGlowPivot);
    billboards.push(baseGlowPivot);

    const rand = mulberry32(4821);
    const dropVel = [];
    const dropPos = new Float32Array(44 * 3);
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const sp = 2.0 + rand() * 4.4;
      dropVel.push([Math.cos(a) * sp, 2.2 + rand() * 4.2, Math.sin(a) * sp]);
    }
    const dropGeom = new THREE.BufferGeometry();
    dropGeom.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
    const dropMat = new THREE.PointsMaterial({
      color: 0xe0f2fe, size: 0.42, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const drops = new THREE.Points(dropGeom, dropMat);
    group.add(drops);

    const light = new THREE.PointLight(0x38bdf8, 0, 20, 1.5);
    scene.add(light);

    return {
      group, topVortex, topVortexMat, topGlowPivot, topGlowMesh, topGlowMat,
      outerCol, outerColMat, innerCol, innerColMat, fallRings,
      splashRings, baseGlowPivot, baseGlowMesh, baseGlowMat,
      drops, dropGeom, dropMat, dropVel, light,
    };
  })();

  function renderWaterfallDrop(sec, ev, toPos) {
    const chargeSec = ev.chargeSec ?? ev.startSec;
    const dropSec = ev.dropSec ?? ev.fireSec ?? chargeSec + 0.16;
    const hitSec = ev.hits?.[0]?.hitSec ?? dropSec + 0.22;
    const endSec = ev.endSec ?? hitSec + 0.92;
    if (sec < chargeSec || sec > endSec + 0.25) return false;

    const p = waterfallPool;
    p.group.visible = true;
    const skyY = 8.4;

    tex.waterfallTex.offset.set(0, (sec * 3.8) % 1);

    p.topVortex.position.set(toPos.x, skyY, toPos.z);
    p.topGlowPivot.position.set(toPos.x, skyY - 0.3, toPos.z);

    if (sec < dropSec) {
      const cu = clamp01((sec - chargeSec) / Math.max(0.05, dropSec - chargeSec));
      p.topVortex.visible = p.topGlowPivot.visible = true;
      p.topVortex.scale.setScalar(lerp(0.25, 1.25, easeOutBack(cu)));
      p.topVortex.rotation.z = sec * 6;
      p.topVortexMat.opacity = cu * 0.9;
      p.topGlowMesh.scale.setScalar(lerp(0.35, 1.3, easeOutCubic(cu)));
      p.topGlowMat.opacity = cu * 0.78;
      p.outerCol.visible = p.innerCol.visible = false;
      p.fallRings.forEach((r) => (r.mesh.visible = false));
      p.splashRings.forEach((r) => (r.mesh.visible = false));
      p.baseGlowPivot.visible = p.drops.visible = false;
      p.light.position.set(toPos.x, skyY - 1.5, toPos.z);
      p.light.intensity = cu * 10;
      return true;
    }

    const fallU = clamp01((sec - dropSec) / Math.max(0.08, hitSec - dropSec));
    const fadeStart = endSec - 0.3;
    const fadeOut = sec < fadeStart ? 1 : 1 - clamp01((sec - fadeStart) / 0.35);
    const curHeight = Math.max(0.1, skyY * easeOutCubic(fallU));
    const pulse = 1 + Math.sin(sec * 34) * 0.08;

    p.topVortex.visible = p.topGlowPivot.visible = fadeOut > 0.02;
    p.topVortex.rotation.z = sec * 9;
    p.topVortex.scale.setScalar(1.25 * fadeOut);
    p.topVortexMat.opacity = 0.85 * fadeOut;
    p.topGlowMesh.scale.setScalar(1.35 * fadeOut);
    p.topGlowMat.opacity = 0.75 * fadeOut;

    p.outerCol.visible = p.innerCol.visible = fadeOut > 0.02;
    if (p.outerCol.visible) {
      p.outerCol.position.set(toPos.x, skyY, toPos.z);
      p.outerCol.rotation.y = sec * 2.8;
      p.outerCol.scale.set(pulse * lerp(0.8, 1.08, fallU) * fadeOut, curHeight, pulse * lerp(0.8, 1.08, fallU) * fadeOut);
      p.outerColMat.opacity = 0.88 * fadeOut;

      p.innerCol.position.set(toPos.x, skyY, toPos.z);
      p.innerCol.rotation.y = -sec * 4.2;
      p.innerCol.scale.set(pulse * fadeOut, curHeight, pulse * fadeOut);
      p.innerColMat.opacity = 0.72 * fadeOut;
    }

    for (const r of p.fallRings) {
      const ru = ((sec - dropSec) * 2.6 + r.phase) % 1;
      const ry = skyY - ru * curHeight;
      r.mesh.visible = fadeOut > 0.02 && ry > 0.08;
      if (r.mesh.visible) {
        r.mesh.position.set(toPos.x, ry, toPos.z);
        r.mesh.rotation.z = sec * 5;
        r.mesh.scale.setScalar(lerp(0.85, 1.35, ru) * fadeOut);
        r.mat.opacity = Math.sin(ru * Math.PI) * 0.82 * fadeOut;
      }
    }

    const he = sec - hitSec;
    if (he >= 0) {
      const impU = clamp01(he / 0.78);
      p.baseGlowPivot.visible = fadeOut > 0.02;
      p.baseGlowPivot.position.set(toPos.x, 1.1, toPos.z + 0.35);
      p.baseGlowMesh.scale.setScalar(lerp(0.65, 1.55, easeOutCubic(clamp01(he / 0.32))) * fadeOut);
      p.baseGlowMat.opacity = 0.9 * fadeOut;

      for (const sr of p.splashRings) {
        const sru = clamp01((he - sr.delay) / 0.72);
        sr.mesh.visible = he >= sr.delay && sru < 1;
        if (sr.mesh.visible) {
          sr.mesh.position.set(toPos.x, 0.085, toPos.z);
          sr.mesh.scale.setScalar(lerp(0.6, 5.2, easeOutCubic(sru)));
          sr.mat.opacity = Math.pow(1 - sru, 1.35) * 0.92;
        }
      }

      p.drops.visible = impU < 1;
      p.dropMat.opacity = Math.pow(1 - impU, 1.25);
      const pa = p.dropGeom.attributes.position;
      for (let i = 0; i < p.dropVel.length; i++) {
        const [vx, vy, vz] = p.dropVel[i];
        pa.setXYZ(i, toPos.x + vx * he * 0.95, Math.max(0.1, 0.45 + vy * he * 1.1 - 6.0 * he * he), toPos.z + vz * he * 0.95);
      }
      pa.needsUpdate = true;

      p.light.position.set(toPos.x, 1.8, toPos.z);
      p.light.intensity = 16 * fadeOut;
    } else {
      p.baseGlowPivot.visible = p.drops.visible = false;
      p.splashRings.forEach((r) => (r.mesh.visible = false));
      p.light.position.set(toPos.x, skyY - curHeight * 0.5, toPos.z);
      p.light.intensity = 12;
    }

    return true;
  }

  // =========================================================================
  // ARCHETYPE 10: "water_spout" (High-Pressure Geyser Erupting From Ground)
  // =========================================================================
  const spoutPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const sealRings = [0, 1].map((i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xe0f2fe : 0x0284c7, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.65 + i * 0.55, 0.98 + i * 0.65, 32), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat };
    });

    const outerJetGeom = new THREE.CylinderGeometry(1.55, 1.15, 1, 20, 1, true);
    outerJetGeom.translate(0, 0.5, 0);
    const outerJetMat = new THREE.MeshBasicMaterial({
      map: tex.waterSpoutTex, color: 0x38bdf8, transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide,
    });
    const outerJet = new THREE.Mesh(outerJetGeom, outerJetMat);
    group.add(outerJet);

    const innerJetGeom = new THREE.CylinderGeometry(0.75, 0.58, 1, 16, 1, true);
    innerJetGeom.translate(0, 0.5, 0);
    const innerJetMat = new THREE.MeshBasicMaterial({
      map: tex.waterSpoutTex, color: 0xffffff, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const innerJet = new THREE.Mesh(innerJetGeom, innerJetMat);
    group.add(innerJet);

    const riseRings = [0, 0.16, 0.33, 0.5, 0.66, 0.83].map((phase, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: idx % 2 === 0 ? 0xffffff : 0x7dd3fc, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.48, 24), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, phase };
    });

    const baseHaloMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xbae6fd, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const baseHaloPivot = new THREE.Group();
    const baseHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 3.4), baseHaloMat);
    baseHaloPivot.add(baseHaloMesh);
    group.add(baseHaloPivot);
    billboards.push(baseHaloPivot);

    const crownHaloMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xe0f2fe, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const crownHaloPivot = new THREE.Group();
    const crownHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.4), crownHaloMat);
    crownHaloPivot.add(crownHaloMesh);
    group.add(crownHaloPivot);
    billboards.push(crownHaloPivot);

    const shockRings = [0, 0.15].map((delay, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xbae6fd : 0x0284c7, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.05, 32), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, delay };
    });

    const rand = mulberry32(5193);
    const fountainVel = [];
    const fountainPos = new Float32Array(48 * 3);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const sp = 1.2 + rand() * 3.8;
      fountainVel.push([Math.cos(a) * sp, 6.2 + rand() * 4.6, Math.sin(a) * sp]);
    }
    const fountainGeom = new THREE.BufferGeometry();
    fountainGeom.setAttribute('position', new THREE.BufferAttribute(fountainPos, 3));
    const fountainMat = new THREE.PointsMaterial({
      color: 0xf0f9ff, size: 0.44, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const fountain = new THREE.Points(fountainGeom, fountainMat);
    group.add(fountain);

    const light = new THREE.PointLight(0x0ea5e9, 0, 22, 1.5);
    scene.add(light);

    return {
      group, sealRings, outerJet, outerJetMat, innerJet, innerJetMat,
      riseRings, baseHaloPivot, baseHaloMesh, baseHaloMat,
      crownHaloPivot, crownHaloMesh, crownHaloMat,
      shockRings, fountain, fountainGeom, fountainMat, fountainVel, light,
    };
  })();

  function renderWaterSpout(sec, ev, toPos) {
    const chargeSec = ev.chargeSec ?? ev.startSec;
    const eruptSec = ev.eruptSec ?? ev.fireSec ?? chargeSec + 0.18;
    const hitSec = ev.hits?.[0]?.hitSec ?? eruptSec + 0.16;
    const endSec = ev.endSec ?? hitSec + 1.0;
    if (sec < chargeSec || sec > endSec + 0.25) return false;

    const p = spoutPool;
    p.group.visible = true;
    const maxHeight = 9.0;

    tex.waterSpoutTex.offset.set(0, ((-sec * 4.4) % 1 + 1) % 1);

    if (sec < eruptSec) {
      const cu = clamp01((sec - chargeSec) / Math.max(0.05, eruptSec - chargeSec));
      p.sealRings.forEach((sr, i) => {
        sr.mesh.visible = true;
        sr.mesh.position.set(toPos.x, 0.065 + i * 0.01, toPos.z);
        sr.mesh.scale.setScalar(lerp(0.3, 1.35, easeOutCubic(cu)) * (1 + Math.sin(sec * 36) * 0.07));
        sr.mat.opacity = cu * 0.92;
      });
      p.baseHaloPivot.visible = true;
      p.baseHaloPivot.position.set(toPos.x, 0.4, toPos.z + 0.25);
      p.baseHaloMesh.scale.setScalar(lerp(0.3, 1.1, cu));
      p.baseHaloMat.opacity = cu * 0.72;

      p.outerJet.visible = p.innerJet.visible = p.crownHaloPivot.visible = p.fountain.visible = false;
      p.riseRings.forEach((r) => (r.mesh.visible = false));
      p.shockRings.forEach((r) => (r.mesh.visible = false));
      p.light.position.set(toPos.x, 0.8, toPos.z);
      p.light.intensity = cu * 11;
      return true;
    }

    const riseU = clamp01((sec - eruptSec) / Math.max(0.1, hitSec - eruptSec + 0.12));
    const fadeStart = endSec - 0.32;
    const fadeOut = sec < fadeStart ? 1 : 1 - clamp01((sec - fadeStart) / 0.36);
    const curHeight = Math.max(0.15, maxHeight * easeOutCubic(riseU));
    const pulse = 1 + Math.sin(sec * 38) * 0.09;

    p.sealRings.forEach((sr, i) => {
      sr.mesh.visible = fadeOut > 0.02;
      sr.mesh.position.set(toPos.x, 0.07 + i * 0.01, toPos.z);
      sr.mesh.scale.setScalar((1.3 + i * 0.25) * pulse * fadeOut);
      sr.mat.opacity = 0.85 * fadeOut;
    });

    p.outerJet.visible = p.innerJet.visible = fadeOut > 0.02;
    if (p.outerJet.visible) {
      p.outerJet.position.set(toPos.x, 0.02, toPos.z);
      p.outerJet.rotation.y = sec * 3.4;
      p.outerJet.scale.set(pulse * lerp(0.85, 1.15, riseU) * fadeOut, curHeight, pulse * lerp(0.85, 1.15, riseU) * fadeOut);
      p.outerJetMat.opacity = 0.9 * fadeOut;

      p.innerJet.position.set(toPos.x, 0.02, toPos.z);
      p.innerJet.rotation.y = -sec * 4.8;
      p.innerJet.scale.set(pulse * fadeOut, curHeight, pulse * fadeOut);
      p.innerJetMat.opacity = 0.78 * fadeOut;
    }

    for (const r of p.riseRings) {
      const ru = ((sec - eruptSec) * 2.8 + r.phase) % 1;
      const ry = 0.12 + ru * curHeight;
      r.mesh.visible = fadeOut > 0.02 && ry <= curHeight;
      if (r.mesh.visible) {
        r.mesh.position.set(toPos.x, ry, toPos.z);
        r.mesh.rotation.z = -sec * 6;
        r.mesh.scale.setScalar(lerp(0.85, 1.65, ru) * fadeOut);
        r.mat.opacity = Math.sin(ru * Math.PI) * 0.85 * fadeOut;
      }
    }

    p.baseHaloPivot.visible = fadeOut > 0.02;
    p.baseHaloPivot.position.set(toPos.x, 0.95, toPos.z + 0.35);
    p.baseHaloMesh.scale.setScalar(1.35 * pulse * fadeOut);
    p.baseHaloMat.opacity = 0.88 * fadeOut;

    p.crownHaloPivot.visible = fadeOut > 0.02 && riseU > 0.35;
    p.crownHaloPivot.position.set(toPos.x, curHeight - 0.3, toPos.z + 0.2);
    p.crownHaloMesh.scale.setScalar(lerp(0.7, 1.45, riseU) * fadeOut);
    p.crownHaloMat.opacity = 0.78 * fadeOut;

    const ee = sec - eruptSec;
    for (const sr of p.shockRings) {
      const sru = clamp01((ee - sr.delay) / 0.78);
      sr.mesh.visible = ee >= sr.delay && sru < 1;
      if (sr.mesh.visible) {
        sr.mesh.position.set(toPos.x, 0.085, toPos.z);
        sr.mesh.scale.setScalar(lerp(0.55, 5.8, easeOutCubic(sru)));
        sr.mat.opacity = Math.pow(1 - sru, 1.35) * 0.92;
      }
    }

    const fU = clamp01(ee / 1.05);
    p.fountain.visible = fU < 1;
    if (p.fountain.visible) {
      p.fountainMat.opacity = Math.pow(1 - fU, 1.15);
      const pa = p.fountainGeom.attributes.position;
      for (let i = 0; i < p.fountainVel.length; i++) {
        const [vx, vy, vz] = p.fountainVel[i];
        pa.setXYZ(i, toPos.x + vx * ee * 0.92, Math.max(0.1, 0.25 + vy * ee - 9.2 * ee * ee), toPos.z + vz * ee * 0.92);
      }
      pa.needsUpdate = true;
    }

    p.light.position.set(toPos.x, 2.2, toPos.z);
    p.light.intensity = 18 * fadeOut;
    return true;
  }

  // =========================================================================
  // ARCHETYPE 11: RED STAT-DEBUFF VFX (Intimidate / Stat Drop Downward Aura)
  // =========================================================================
  const debuffPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    // 3 glowing crimson rings sweeping downward around the debuffed Pokémon
    const rings = [0, 1, 2].map((i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xff2d3c : i === 1 ? 0xef4444 : 0xfca5a5,
        transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(1.05 + i * 0.16, 1.38 + i * 0.18, 24), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, delay: i * 0.18 };
    });

    // Pulsing crimson pressure ring on the ground
    const groundMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 2.05, 32), groundMat);
    groundRing.rotation.x = -Math.PI / 2;
    group.add(groundRing);

    // 18 falling vertical crimson energy streaks surrounding the target
    const r = mulberry32(424242);
    const streakGeom = new THREE.PlaneGeometry(0.14, 0.85);
    const streaks = Array.from({ length: 18 }, (_, i) => {
      const ang = (i / 18) * Math.PI * 2 + r() * 0.25;
      const rad = 0.85 + r() * 0.95;
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfca5a5 : 0xff2d3c,
        transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(streakGeom, mat);
      group.add(mesh);
      return { mesh, mat, ang, rad, phase: r(), speed: 1.55 + r() * 0.65 };
    });

    // Downward crimson aura column glow
    const colGeom = new THREE.CylinderGeometry(1.42, 1.68, 3.4, 20, 1, true);
    colGeom.translate(0, 1.7, 0);
    const colMat = new THREE.MeshBasicMaterial({
      color: 0xff2d3c, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const colMesh = new THREE.Mesh(colGeom, colMat);
    group.add(colMesh);

    const light = new THREE.PointLight(0xff2d3c, 0, 13, 1.5);
    scene.add(light);

    return { group, rings, groundRing, groundMat, streaks, colMesh, colMat, light };
  })();

  function renderStatDebuff(sec, startSec, toPos) {
    const dur = 1.28;
    const e = sec - startSec;
    if (e < 0 || e > dur) return false;
    const u = clamp01(e / dur);
    const env = Math.sin(u * Math.PI);
    const p = debuffPool;
    p.group.visible = true;

    // Crimson aura column pulsing downward
    p.colMesh.position.set(toPos.x, 0.08, toPos.z);
    p.colMesh.rotation.y = -e * 2.8;
    p.colMesh.scale.set(1 + Math.sin(e * 18) * 0.06, 1 - u * 0.12, 1 + Math.sin(e * 18) * 0.06);
    p.colMat.opacity = env * 0.34;

    // Ground crimson ring expanding & pressing down
    p.groundRing.position.set(toPos.x, 0.09, toPos.z);
    p.groundRing.scale.setScalar(lerp(1.45, 0.85, easeOutCubic(u)));
    p.groundMat.opacity = env * 0.78;

    // 3 crimson rings descending from top to ground
    for (const rg of p.rings) {
      const ru = clamp01((e - rg.delay) / 0.78);
      rg.mesh.visible = e >= rg.delay && ru < 1;
      if (rg.mesh.visible) {
        const y = lerp(3.45, 0.18, easeOutCubic(ru));
        rg.mesh.position.set(toPos.x, y, toPos.z);
        rg.mesh.scale.setScalar(lerp(1.22, 0.82, ru));
        rg.mat.opacity = Math.sin(ru * Math.PI) * 0.94;
      }
    }

    // 18 falling crimson streaks around the Pokémon
    for (const st of p.streaks) {
      const su = (e * st.speed + st.phase) % 1;
      st.mesh.visible = env > 0.04;
      if (st.mesh.visible) {
        const y = lerp(3.6, 0.25, su);
        st.mesh.position.set(
          toPos.x + Math.cos(st.ang) * st.rad,
          y,
          toPos.z + Math.sin(st.ang) * st.rad
        );
        st.mesh.rotation.y = -st.ang + Math.PI / 2;
        st.mat.opacity = Math.sin(su * Math.PI) * env * 0.92;
      }
    }

    p.light.position.set(toPos.x, 2.0, toPos.z + 0.6);
    p.light.intensity = env * 16;
    return true;
  }

  // =========================================================================
  // ARCHETYPE 12: "outrage_barrage" (Long-Range Multi Red Bomb/Hit Bursts)
  // =========================================================================
  const outragePool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    // Attacker crimson rage aura rings (long-range dragon fury)
    const auraRings = [0, 0.33, 0.66].map((phase) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff2d3c, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 24), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, phase };
    });

    // 8 staggered small crimson-red bomb/hit explosions popping across the target
    const r = mulberry32(99117);
    const outerGeom = new THREE.IcosahedronGeometry(0.68, 2);
    const coreGeom = new THREE.IcosahedronGeometry(0.36, 1);
    const ringGeom = new THREE.RingGeometry(0.35, 0.72, 20);
    const bombs = Array.from({ length: 8 }, (_, i) => {
      const ox = (r() - 0.5) * 2.15;
      const oy = 0.75 + r() * 2.15;
      const oz = (r() - 0.5) * 1.1 + 0.35;
      const outerMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff2d3c : 0xdc2626, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const outer = new THREE.Mesh(outerGeom, outerMat);
      group.add(outer);

      const coreMat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : 0xfde047, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const core = new THREE.Mesh(coreGeom, coreMat);
      group.add(core);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf97316, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      group.add(ring);

      const flashMat = new THREE.MeshBasicMaterial({
        map: tex.glowWhiteTex, color: 0xff4d4d, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const flashPivot = new THREE.Group();
      const flashMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), flashMat);
      flashPivot.add(flashMesh);
      group.add(flashPivot);
      billboards.push(flashPivot);

      return {
        ox, oy, oz,
        delay: i * 0.088,
        scale: 0.78 + r() * 0.52,
        outer, outerMat, core, coreMat, ring, ringMat, flashPivot, flashMesh, flashMat,
      };
    });

    // Ground shockwave under target
    const groundMat = new THREE.MeshBasicMaterial({
      color: 0xff2d3c, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.05, 32), groundMat);
    groundRing.rotation.x = -Math.PI / 2;
    group.add(groundRing);

    // 36 fiery red/orange blast embers
    const emberVel = [];
    const emberPos = new Float32Array(36 * 3);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + (r() - 0.5) * 0.35;
      const sp = 2.0 + r() * 4.2;
      emberVel.push([Math.cos(a) * sp, 1.4 + r() * 3.8, Math.sin(a) * sp]);
    }
    const emberGeom = new THREE.BufferGeometry();
    emberGeom.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      color: 0xfca5a5, size: 0.34, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const embers = new THREE.Points(emberGeom, emberMat);
    group.add(embers);

    const light = new THREE.PointLight(0xff2d3c, 0, 20, 1.4);
    scene.add(light);

    return { group, auraRings, bombs, groundRing, groundMat, embers, emberGeom, emberMat, emberVel, light };
  })();

  function renderOutrageBarrage(sec, ev, fromPos, toPos) {
    const startSec = ev.startSec ?? 0;
    const hitSec = ev.hits?.[0]?.hitSec ?? startSec + 0.25;
    const endSec = ev.endSec ?? hitSec + 1.08;
    if (sec < startSec || sec > endSec + 0.2) return false;

    const p = outragePool;
    p.group.visible = true;
    const totalU = clamp01((sec - startSec) / Math.max(0.2, endSec - startSec));
    const env = Math.sin(totalU * Math.PI);

    // Attacker crimson fury aura (ranged casting pose)
    for (const ar of p.auraRings) {
      const au = (totalU * 2.6 + ar.phase) % 1;
      ar.mesh.visible = env > 0.04;
      ar.mesh.position.set(fromPos.x, 0.15 + au * 3.1, fromPos.z);
      ar.mesh.scale.setScalar(lerp(0.85, 1.45, au));
      ar.mat.opacity = Math.sin(au * Math.PI) * 0.85 * env;
    }

    // 8 staggered red mini-bomb explosions popping across the target
    const barrageStart = Math.max(startSec + 0.08, hitSec - 0.14);
    let maxBombPulse = 0;
    for (const b of p.bombs) {
      const be = sec - (barrageStart + b.delay);
      const bDur = 0.42;
      if (be < 0 || be > bDur) {
        b.outer.visible = b.core.visible = b.ring.visible = b.flashPivot.visible = false;
        continue;
      }
      const bu = clamp01(be / bDur);
      const pop = easeOutBack(clamp01(bu / 0.34));
      const fade = 1 - clamp01((bu - 0.3) / 0.7);
      maxBombPulse = Math.max(maxBombPulse, fade);

      const bx = toPos.x + b.ox;
      const by = b.oy;
      const bz = toPos.z + b.oz;

      b.outer.visible = true;
      b.outer.position.set(bx, by, bz);
      b.outer.rotation.set(sec * 9, sec * 7, 0);
      b.outer.scale.setScalar(b.scale * lerp(0.25, 1.35, pop) * lerp(1.0, 1.25, bu));
      b.outerMat.opacity = fade * 0.88;

      b.core.visible = bu < 0.72;
      b.core.position.set(bx, by, bz);
      b.core.scale.setScalar(b.scale * lerp(0.2, 1.15, pop) * (1 - bu * 0.4));
      b.coreMat.opacity = (1 - clamp01(bu / 0.72)) * 0.98;

      b.ring.visible = true;
      b.ring.position.set(bx, by, bz + 0.15);
      b.ring.scale.setScalar(b.scale * lerp(0.35, 2.35, easeOutCubic(bu)));
      b.ringMat.opacity = Math.pow(1 - bu, 1.35) * 0.9;

      b.flashPivot.visible = true;
      b.flashPivot.position.set(bx, by, bz + 0.2);
      b.flashMesh.scale.setScalar(b.scale * lerp(0.4, 1.55, easeOutCubic(bu)));
      b.flashMat.opacity = Math.pow(1 - bu, 1.45) * 0.92;
    }

    const he = sec - barrageStart;
    if (he >= 0 && he < 1.05) {
      const ru = clamp01(he / 0.92);
      p.groundRing.visible = ru < 1;
      p.groundRing.position.set(toPos.x, 0.085, toPos.z);
      p.groundRing.scale.setScalar(lerp(0.6, 5.2, easeOutCubic(ru)));
      p.groundMat.opacity = Math.pow(1 - ru, 1.35) * 0.85;

      const eu = clamp01(he / 1.02);
      p.embers.visible = eu < 1;
      p.emberMat.opacity = Math.pow(1 - eu, 1.2);
      const pa = p.emberGeom.attributes.position;
      for (let i = 0; i < p.emberVel.length; i++) {
        const [vx, vy, vz] = p.emberVel[i];
        pa.setXYZ(i, toPos.x + vx * he * 0.85, Math.max(0.12, 1.55 + vy * he - 4.4 * he * he), toPos.z + vz * he * 0.85);
      }
      pa.needsUpdate = true;
    } else {
      p.groundRing.visible = p.embers.visible = false;
    }

    p.light.position.set(toPos.x, 2.0, toPos.z + 0.6);
    p.light.intensity = 10 * env + maxBombPulse * 14;
    return true;
  }

  // =========================================================================
  // ARCHETYPE 13: BLOCKED STATUS / IMMUNITY ENERGY SHIELD VFX
  // =========================================================================
  const shieldPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    // Hexagonal translucent energy barrier facing the incoming effect
    const hexMat = new THREE.MeshBasicMaterial({
      map: tex.shieldHexTex, color: 0x7dd3fc, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const hexDisc = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 2.85), hexMat);
    group.add(hexDisc);

    // Outer golden-cyan hexagonal rim frame
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xfde047, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const hexRim = new THREE.Mesh(new THREE.RingGeometry(1.28, 1.5, 6), rimMat);
    group.add(hexRim);

    // Protective 3D geodesic energy barrier dome around the defender
    const domeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1.72, 1), domeMat);
    group.add(dome);

    // 2 expanding deflect impact ripples across the shield face
    const ripples = [0, 0.18].map((delay, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xffffff : 0x38bdf8, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.68, 6), mat);
      group.add(mesh);
      return { mesh, mat, delay };
    });

    // 24 outward-deflecting cyan/gold shield sparks
    const r = mulberry32(737373);
    const sparkVel = [];
    const sparkPos = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (r() - 0.5) * 0.28;
      const sp = 1.6 + r() * 2.8;
      sparkVel.push([Math.cos(a) * sp * 0.45, Math.sin(a) * sp, (r() - 0.5) * 2.2]);
    }
    const sparkGeom = new THREE.BufferGeometry();
    sparkGeom.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xe0f2fe, size: 0.3, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(sparkGeom, sparkMat);
    group.add(sparks);

    const light = new THREE.PointLight(0x38bdf8, 0, 14, 1.5);
    scene.add(light);

    return { group, hexDisc, hexMat, hexRim, rimMat, dome, domeMat, ripples, sparks, sparkGeom, sparkMat, sparkVel, light };
  })();

  function renderBlockedShield(sec, startSec, dur, targetPos, facingDir) {
    const e = sec - startSec;
    if (e < 0 || e > dur) return false;
    const u = clamp01(e / dur);
    const pop = easeOutBack(clamp01(e / 0.24));
    const fadeOut = 1 - clamp01((u - 0.68) / 0.32);
    const pulse = 1 + Math.sin(e * 26) * 0.05;

    const p = shieldPool;
    p.group.visible = true;

    // Position the barrier directly in front of the defending Pokémon toward the opponent
    const sx = targetPos.x + facingDir * 0.95;
    const sy = 1.65;
    const sz = targetPos.z + 0.55;
    const yaw = facingDir > 0 ? 0.52 : -0.52;

    p.hexDisc.position.set(sx, sy, sz);
    p.hexDisc.rotation.set(0, yaw, Math.sin(e * 4) * 0.08);
    p.hexDisc.scale.setScalar(lerp(0.35, 1.15, pop) * pulse);
    p.hexMat.opacity = 0.92 * fadeOut;

    p.hexRim.position.set(sx, sy, sz + 0.04);
    p.hexRim.rotation.set(0, yaw, e * 0.75);
    p.hexRim.scale.setScalar(lerp(0.35, 1.18, pop) * pulse);
    p.rimMat.opacity = 0.88 * fadeOut;

    p.dome.position.set(targetPos.x, 1.55, targetPos.z);
    p.dome.rotation.set(e * 0.5, e * 1.1, 0);
    p.dome.scale.setScalar(lerp(0.5, 1.08, pop));
    p.domeMat.opacity = 0.34 * fadeOut;

    for (const rp of p.ripples) {
      const ru = clamp01((e - rp.delay) / 0.65);
      rp.mesh.visible = e >= rp.delay && ru < 1;
      if (rp.mesh.visible) {
        rp.mesh.position.set(sx, sy, sz + 0.08);
        rp.mesh.rotation.set(0, yaw, ru * 0.6);
        rp.mesh.scale.setScalar(lerp(0.45, 2.5, easeOutCubic(ru)));
        rp.mat.opacity = Math.pow(1 - ru, 1.35) * 0.92;
      }
    }

    const spU = clamp01(e / 0.82);
    p.sparks.visible = spU < 1;
    if (p.sparks.visible) {
      p.sparkMat.opacity = Math.pow(1 - spU, 1.3);
      const pa = p.sparkGeom.attributes.position;
      for (let i = 0; i < p.sparkVel.length; i++) {
        const [vx, vy, vz] = p.sparkVel[i];
        pa.setXYZ(i, sx + vx * e + facingDir * e * 1.1, sy + vy * e * 0.85, sz + vz * e * 0.7);
      }
      pa.needsUpdate = true;
    }

    p.light.position.set(sx, sy + 0.3, sz + 0.5);
    p.light.intensity = 14 * fadeOut * pulse;
    return true;
  }

  // =========================================================================
  // ARCHETYPE 14: 3D CELEBRATION CONFETTI (Winner Announcement Shower)
  // =========================================================================
  const confettiPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const palette = [0xfde047, 0x38bdf8, 0xffffff, 0xff2d3c, 0x4ade80, 0xc084fc, 0xfbbf24];
    const r = mulberry32(20260777);
    const geom = new THREE.PlaneGeometry(0.16, 0.28);
    const pieces = Array.from({ length: 150 }, (_, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geom, mat);
      group.add(mesh);
      const isBurst = i < 55;
      return {
        mesh,
        mat,
        isBurst,
        bx: (r() - 0.5) * 9.5,
        by: 5.2 + r() * 4.5,
        bz: (r() - 0.5) * 5.6 + 0.6,
        vx: (r() - 0.5) * (isBurst ? 6.2 : 1.1),
        vy: isBurst ? 4.4 + r() * 4.2 : -(1.25 + r() * 1.45),
        vz: (r() - 0.5) * (isBurst ? 3.8 : 0.8),
        swayAmp: 0.25 + r() * 0.55,
        swayFreq: 2.2 + r() * 3.4,
        phase: r() * Math.PI * 2,
        rxSpd: (r() - 0.5) * 9.0,
        rySpd: (r() - 0.5) * 8.5,
        rzSpd: (r() - 0.5) * 7.5,
        scale: 0.72 + r() * 0.75,
        delay: isBurst ? r() * 0.22 : r() * 2.8,
      };
    });

    const light = new THREE.PointLight(0xfde047, 0, 16, 1.5);
    scene.add(light);

    return { group, pieces, light };
  })();

  function renderWinnerConfetti(sec, startSec, centerX) {
    const e = sec - startSec;
    if (e < 0) return false;
    const p = confettiPool;
    p.group.visible = true;
    const fadeIn = clamp01(e / 0.25);

    for (const c of p.pieces) {
      const t = e - c.delay;
      if (t < 0) {
        c.mesh.visible = false;
        continue;
      }
      c.mesh.visible = true;
      let x, y, z;
      if (c.isBurst) {
        const drag = 1 - Math.exp(-t * 1.15);
        x = centerX + c.vx * drag * 1.15 + Math.sin(t * c.swayFreq + c.phase) * c.swayAmp;
        y = Math.max(0.12, 1.2 + c.vy * t - 2.35 * t * t);
        z = 0.2 + c.vz * drag;
        if (y <= 0.14 && t > 2.2) {
          const lt = (t - 2.2) % 3.6;
          x = centerX + c.bx + Math.sin(lt * c.swayFreq + c.phase) * c.swayAmp;
          y = 6.6 - lt * 1.85;
          z = c.bz;
        }
      } else {
        const cycle = 4.6;
        const lt = t % cycle;
        x = centerX + c.bx + Math.sin(lt * c.swayFreq + c.phase) * c.swayAmp;
        y = 6.8 - lt * Math.abs(c.vy);
        z = c.bz + Math.cos(lt * c.swayFreq * 0.7 + c.phase) * 0.28;
      }
      c.mesh.position.set(x, y, z);
      c.mesh.rotation.set(t * c.rxSpd + c.phase, t * c.rySpd, t * c.rzSpd);
      c.mesh.scale.setScalar(c.scale);
      const yFade = y < 0.45 ? clamp01((y - 0.08) / 0.37) : 1;
      c.mat.opacity = 0.94 * fadeIn * yFade;
    }

    p.light.position.set(centerX, 4.2, 2.2);
    p.light.intensity = fadeIn * (8.5 + Math.sin(e * 6) * 1.8);
    return true;
  }

    // =========================================================================
    // ARCHETYPE 12: "thunder_wave" (Dragonite Shout Wave + Paralysis Lightning Cage)
    // =========================================================================
  const thunderWavePool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    // 5 expanding golden shout/pulse wave rings traveling from Dragonite to target
    const shoutRings = Array.from({ length: 5 }, (_, i) => {
      const outerMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xfacc15 : 0xfef08a, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const outer = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.92, 18), outerMat);
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const inner = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.82, 18), innerMat);
      const pivot = new THREE.Group();
      pivot.add(outer);
      pivot.add(inner);
      group.add(pivot);
      return { pivot, outerMat, innerMat, idx: i, delay: i * 0.085 };
    });

    // Bright shout-burst flare right at Dragonite's mouth/chest
    const originMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xfef08a, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const originPivot = new THREE.Group();
    const originMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), originMat);
    originPivot.add(originMesh);
    group.add(originPivot);
    billboards.push(originPivot);

    // 4 jagged golden paralysis lightning arcs snapping around the target
    const parBolts = Array.from({ length: 4 }, (_, bi) => {
      const bGroup = new THREE.Group();
      const segs = [];
      const bRand = mulberry32(6151 + bi * 211);
      for (let s = 0; s < 5; s++) {
        const oMat = new THREE.MeshBasicMaterial({
          color: 0xfacc15, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        const cMat = new THREE.MeshBasicMaterial({
          color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        const oMesh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.64, 0.13), oMat);
        const cMesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.62, 0.055), cMat);
        const jx = (s % 2 === 0 ? 1 : -1) * (0.14 + bRand() * 0.18);
        const jz = (bRand() - 0.5) * 0.2;
        oMesh.position.set(jx, 2.6 - s * 0.52, jz);
        oMesh.rotation.z = (s % 2 === 0 ? -1 : 1) * (0.36 + bRand() * 0.22);
        cMesh.position.copy(oMesh.position);
        cMesh.rotation.copy(oMesh.rotation);
        bGroup.add(oMesh);
        bGroup.add(cMesh);
        segs.push({ oMat, cMat });
      }
      bGroup.visible = false;
      group.add(bGroup);
      return { group: bGroup, segs, angle: (bi / 4) * Math.PI * 2 };
    });

    // 3 tight crackling electric paralysis rings wrapping the target
    const parRings = [0, 1, 2].map((i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 1 ? 0xffffff : 0xfacc15, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.18, 12), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      group.add(mesh);
      return { mesh, mat, idx: i };
    });

    const twRand = mulberry32(4421);
    const sparkData = Array.from({ length: 28 }, () => ({
      ang: twRand() * Math.PI * 2,
      rad: 0.65 + twRand() * 1.15,
      yBase: 0.4 + twRand() * 2.2,
      speed: 5 + twRand() * 7,
    }));
    const sparkPos = new Float32Array(28 * 3);
    const sparkGeom = new THREE.BufferGeometry();
    sparkGeom.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfef08a, size: 0.28, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(sparkGeom, sparkMat);
    group.add(sparks);

    const light = new THREE.PointLight(0xfacc15, 0, 18, 1.5);
    scene.add(light);

    return { group, shoutRings, originPivot, originMesh, originMat, parBolts, parRings, sparks, sparkGeom, sparkMat, sparkData, light };
  })();

  function renderThunderWave(sec, ev, fromPos, toPos) {
    const startSec = ev.fxStart ?? ev.startSec;
    const endSec = ev.fxEnd ?? startSec + 1.85;
    if (sec < startSec || sec > endSec) return false;

    const p = thunderWavePool;
    p.group.visible = true;
    const dur = Math.max(0.2, endSec - startSec);
    const u = clamp01((sec - startSec) / dur);

    const dirVec = new THREE.Vector3(toPos.x - fromPos.x, 0, toPos.z - fromPos.z);
    const dir = dirVec.clone().normalize();
    const ringQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);

    // Phase 1: Expanding shout wave rings blasting out of Dragonite toward target
    const shoutActive = u < 0.64;
    p.originPivot.visible = shoutActive;
    if (shoutActive) {
      const ou = clamp01(u / 0.46);
      const pulse = 0.65 + Math.abs(Math.sin(sec * 36)) * 0.35;
      p.originPivot.position.set(fromPos.x + dir.x * 0.72, 2.08, fromPos.z + dir.z * 0.72 + 0.15);
      p.originMesh.scale.setScalar(lerp(0.6, 1.45, Math.sin(ou * Math.PI)) * pulse);
      p.originMat.opacity = Math.sin(ou * Math.PI) * 0.92;
    }

    for (const sr of p.shoutRings) {
      const ru = (u - sr.delay) / 0.44;
      if (ru <= 0 || ru >= 1) {
        sr.pivot.visible = false;
        continue;
      }
      sr.pivot.visible = true;
      const travel = easeOutCubic(ru);
      const sx = lerp(fromPos.x + dir.x * 0.65, toPos.x, travel);
      const sz = lerp(fromPos.z + dir.z * 0.65, toPos.z, travel);
      const sy = lerp(2.05, 1.45, travel);
      sr.pivot.position.set(sx, sy, sz);
      sr.pivot.quaternion.copy(ringQuat);
      sr.pivot.rotateZ(sec * (sr.idx % 2 === 0 ? 7.5 : -9.0) + sr.idx);
      sr.pivot.scale.setScalar(lerp(0.32, 2.05, travel));
      const fade = Math.sin(ru * Math.PI);
      sr.outerMat.opacity = fade * 0.92;
      sr.innerMat.opacity = fade * 0.96;
    }

    // Phase 2: Paralysis static cage & jagged lightning arcs snapping around target
    const hitStart = 0.34;
    if (u >= hitStart) {
      const pu = clamp01((u - hitStart) / (1 - hitStart));
      const pEnv = Math.sin(pu * Math.PI);
      const flick = 0.58 + Math.abs(Math.sin(sec * 72)) * 0.42;

      p.parBolts.forEach((pb, bi) => {
        pb.group.visible = true;
        const a = pb.angle + sec * 3.8 + Math.floor(sec * 18) * 0.45;
        pb.group.position.set(toPos.x + Math.cos(a) * 0.92, 0.18 + Math.sin(sec * 28 + bi) * 0.2, toPos.z + Math.sin(a) * 0.92);
        pb.group.rotation.y = a + bi;
        pb.group.scale.setScalar(0.9 + flick * 0.25);
        pb.segs.forEach((sg) => {
          sg.oMat.opacity = pEnv * flick * 0.95;
          sg.cMat.opacity = pEnv * flick;
        });
      });

      p.parRings.forEach((pr, ri) => {
        pr.mesh.visible = true;
        const y = 0.45 + ri * 0.85 + Math.sin(sec * 24 + ri * 2.1) * 0.22;
        pr.mesh.position.set(toPos.x, y, toPos.z);
        pr.mesh.rotation.z = sec * (ri % 2 === 0 ? 11 : -13);
        pr.mesh.scale.setScalar(lerp(1.25, 0.85, pu) * (0.92 + Math.sin(sec * 42 + ri) * 0.12));
        pr.mat.opacity = pEnv * flick * 0.9;
      });

      p.sparks.visible = true;
      p.sparkMat.opacity = pEnv * flick * 0.95;
      const pa = p.sparkGeom.attributes.position;
      for (let i = 0; i < p.sparkData.length; i++) {
        const sd = p.sparkData[i];
        const a = sd.ang + sec * sd.speed;
        pa.setXYZ(i, toPos.x + Math.cos(a) * sd.rad, sd.yBase + Math.sin(sec * 20 + i) * 0.35, toPos.z + Math.sin(a) * sd.rad);
      }
      pa.needsUpdate = true;

      p.light.position.set(toPos.x, 1.75, toPos.z);
      p.light.intensity = pEnv * flick * 16;
    } else {
      p.parBolts.forEach((pb) => (pb.group.visible = false));
      p.parRings.forEach((pr) => (pr.mesh.visible = false));
      p.sparks.visible = false;
      p.light.position.set(fromPos.x, 2.0, fromPos.z);
      p.light.intensity = Math.sin(clamp01(u / hitStart) * Math.PI) * 14;
    }
    return true;
  }

  // =========================================================================
  // ARCHETYPE 13: "mega_evolve" (Rainbow Mega Evolution DNA Helix + Burst Sphere)
  // =========================================================================
  const megaPool = (() => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0xf472b6, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 2), sphereMat);
    group.add(sphere);

    const coreMat = new THREE.MeshBasicMaterial({
      map: tex.glowWhiteTex, color: 0xffffff, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const corePivot = new THREE.Group();
    const coreMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), coreMat);
    corePivot.add(coreMesh);
    group.add(corePivot);
    billboards.push(corePivot);

    const rainbowCols = [0xf43f5e, 0xf59e0b, 0xfacc15, 0x4ade80, 0x38bdf8, 0xa855f7];
    const rings = rainbowCols.map((col, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: col, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.18, 28), mat);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
      return { mesh, mat, idx: i };
    });

    const mRand = mulberry32(9817);
    const shardVel = [];
    const shardPos = new Float32Array(42 * 3);
    for (let i = 0; i < 42; i++) {
      const a = mRand() * Math.PI * 2;
      const sp = 2.6 + mRand() * 5.2;
      shardVel.push([Math.cos(a) * sp, 1.2 + mRand() * 4.2, Math.sin(a) * sp]);
    }
    const shardGeom = new THREE.BufferGeometry();
    shardGeom.setAttribute('position', new THREE.BufferAttribute(shardPos, 3));
    const shardMat = new THREE.PointsMaterial({
      color: 0xfef08a, size: 0.36, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const shards = new THREE.Points(shardGeom, shardMat);
    group.add(shards);

    const light = new THREE.PointLight(0xf472b6, 0, 24, 1.4);
    scene.add(light);

    return { group, sphere, sphereMat, corePivot, coreMesh, coreMat, rings, shards, shardGeom, shardMat, shardVel, light };
  })();

  function renderMegaEvolve(sec, ev, targetPos) {
    const startSec = ev.startSec ?? 0;
    const swapSec = ev.swapSec ?? startSec + 1.05;
    const endSec = ev.endSec ?? startSec + 2.05;
    if (sec < startSec || sec > endSec) return false;

    const p = megaPool;
    p.group.visible = true;
    const preU = clamp01((sec - startSec) / Math.max(0.1, swapSec - startSec));
    const postU = clamp01((sec - swapSec) / Math.max(0.1, endSec - swapSec));

    if (sec < swapSec) {
      p.sphere.visible = true;
      p.sphere.position.set(targetPos.x, 1.75, targetPos.z);
      p.sphere.rotation.set(sec * 3.8, sec * 5.2, sec * 2.4);
      const sc = lerp(0.35, 1.38, easeOutCubic(preU));
      p.sphere.scale.setScalar(sc);
      p.sphereMat.opacity = Math.sin(preU * Math.PI * 0.88) * 0.58;
      p.sphereMat.color.setHSL((sec * 0.85) % 1, 0.9, 0.65);

      p.corePivot.visible = true;
      p.corePivot.position.set(targetPos.x, 1.75, targetPos.z + 0.3);
      p.coreMesh.scale.setScalar(lerp(0.4, 1.65, preU * preU));
      p.coreMat.opacity = preU * 0.95;

      p.rings.forEach((r, i) => {
        r.mesh.visible = true;
        const ru = (preU * 2.4 + i / 6) % 1;
        r.mesh.position.set(targetPos.x, 0.15 + ru * 3.6, targetPos.z);
        r.mesh.rotation.z = sec * (i % 2 === 0 ? 8 : -9);
        r.mesh.scale.setScalar(lerp(1.9, 0.55, ru));
        r.mat.opacity = Math.sin(ru * Math.PI) * 0.92;
      });
      p.shards.visible = false;
      p.light.color.setHSL((sec * 0.85) % 1, 0.95, 0.62);
      p.light.position.set(targetPos.x, 2.0, targetPos.z);
      p.light.intensity = 6 + preU * 14;
    } else {
      // Shatter burst!
      p.sphere.visible = postU < 0.35;
      if (p.sphere.visible) {
        const bu = clamp01(postU / 0.35);
        p.sphere.position.set(targetPos.x, 1.75, targetPos.z);
        p.sphere.scale.setScalar(lerp(1.35, 3.2, easeOutCubic(bu)));
        p.sphereMat.opacity = (1 - bu) * 0.72;
      }
      p.corePivot.visible = postU < 0.55;
      p.corePivot.position.set(targetPos.x, 1.75, targetPos.z + 0.35);
      p.coreMesh.scale.setScalar(lerp(1.7, 2.8, easeOutCubic(postU)));
      p.coreMat.opacity = Math.max(0, 1 - postU * 1.9);

      p.rings.forEach((r, i) => {
        const ru = clamp01((postU - i * 0.04) / 0.65);
        r.mesh.visible = ru > 0 && ru < 1;
        if (r.mesh.visible) {
          r.mesh.position.set(targetPos.x, 0.12 + i * 0.28, targetPos.z);
          r.mesh.scale.setScalar(lerp(0.8, 5.4 + i * 0.35, easeOutCubic(ru)));
          r.mat.opacity = Math.pow(1 - ru, 1.4) * 0.95;
        }
      });

      p.shards.visible = postU < 0.95;
      p.shardMat.opacity = Math.pow(1 - postU, 1.25);
      p.shardMat.color.setHSL((sec * 1.1) % 1, 0.95, 0.75);
      const dt = sec - swapSec;
      const pa = p.shardGeom.attributes.position;
      for (let i = 0; i < p.shardVel.length; i++) {
        const [vx, vy, vz] = p.shardVel[i];
        pa.setXYZ(i, targetPos.x + vx * dt, Math.max(0.12, 1.65 + vy * dt - 4.0 * dt * dt), targetPos.z + vz * dt);
      }
      pa.needsUpdate = true;
      p.light.color.setHex(0xffffff);
      p.light.position.set(targetPos.x, 2.0, targetPos.z);
      p.light.intensity = Math.max(0, (1 - postU * 1.2) * 22);
    }
    return true;
  }

  function resetAllMovePools() {
    beamPool.group.visible = false;
    beamPool.light.intensity = 0;
    slamPool.group.visible = false;
    slamPool.light.intensity = 0;
    dragonPool.group.visible = false;
    dragonPool.light.intensity = 0;
    slashPool.group.visible = false;
    slashPool.light.intensity = 0;
    projPool.group.visible = false;
    projPool.light.intensity = 0;
    statPool.group.visible = false;
    statPool.light.intensity = 0;
    itemPool.group.visible = false;
    itemPool.icon.pivot.visible = false;
    itemPool.crosses.forEach((c) => (c.pivot.visible = false));
    itemPool.light.intensity = 0;
    thunderPool.group.visible = false;
    thunderPool.light.intensity = 0;
    waterfallPool.group.visible = false;
    waterfallPool.light.intensity = 0;
    spoutPool.group.visible = false;
    spoutPool.light.intensity = 0;
    debuffPool.group.visible = false;
    debuffPool.light.intensity = 0;
    outragePool.group.visible = false;
    outragePool.light.intensity = 0;
    shieldPool.group.visible = false;
    shieldPool.light.intensity = 0;
    confettiPool.group.visible = false;
    confettiPool.light.intensity = 0;
    thunderWavePool.group.visible = false;
    thunderWavePool.light.intensity = 0;
    megaPool.group.visible = false;
    megaPool.light.intensity = 0;
  }

  function updateMoveVfx(sec, compiled, sidePositions) {
    resetAllMovePools();
    let shieldTriggered = false;

    for (const ev of compiled.events) {
      if (ev.type === 'mega_evolve') {
        const tgt = sidePositions[ev.side || 'left'];
        if (tgt) renderMegaEvolve(sec, ev, tgt);
        continue;
      }
      if (ev.type === 'item_proc') {
        const tgt = sidePositions[ev.side || ev.target || 'left'];
        if (tgt) renderHealOrSash(sec, ev, tgt);
        continue;
      }
      if (ev.type === 'ability') {
        const effectStr = String(ev.effect || '').toUpperCase();
        const isBlocked = Boolean(ev.blocked) || /BLOCK|IMMUN|PREVENT|PROTECT/.test(effectStr);
        if (isBlocked && !shieldTriggered) {
          const defSide = ev.side || 'right';
          const tgtPos = sidePositions[defSide];
          const facingDir = defSide === 'left' ? 1 : -1;
          if (tgtPos && renderBlockedShield(sec, (ev.startSec ?? 0) + 0.14, 1.55, tgtPos, facingDir)) {
            shieldTriggered = true;
          }
        }
        continue;
      }
      if (ev.type !== 'move') continue;
      const fromPos = sidePositions[ev.actor || 'left'];
      const toPos = sidePositions[ev.target || (ev.actor === 'left' ? 'right' : 'left')];
      if (!fromPos || !toPos) continue;

      const { label } = getMoveMeta(ev);
      if (ev.vfx === 'outrage_barrage' || label.includes('outrage')) {
        renderOutrageBarrage(sec, ev, fromPos, toPos);
      } else if (ev.vfx === 'waterfall_drop' || label.includes('waterfall')) {
        renderWaterfallDrop(sec, ev, toPos);
      } else if (ev.vfx === 'water_spout' || label.includes('water spout')) {
        renderWaterSpout(sec, ev, toPos);
      } else if (ev.vfx === 'thunder_bolt' || (ev.vfx === 'beam' && label === 'thunder')) {
        renderThunderBolt(sec, ev, toPos);
      } else if (ev.vfx === 'beam') {
        renderBeam(sec, ev, fromPos, toPos);
      } else if (ev.vfx === 'ground_slam') {
        renderGroundSlam(sec, ev, fromPos, toPos);
      } else if (ev.vfx === 'dragon_charge') {
        renderDragonCharge(sec, ev, fromPos, toPos);
      } else if (ev.vfx === 'slash_flurry') {
        renderSlashFlurry(sec, ev, toPos, fromPos);
      } else if (ev.vfx === 'projectile_burst') {
        renderProjectileBurst(sec, ev, fromPos, toPos);
      } else if (ev.vfx === 'thunder_wave' || label.includes('thunder wave')) {
        renderThunderWave(sec, ev, fromPos, toPos);
      } else if (ev.vfx === 'stat_boost') {
        renderStatBoost(sec, ev, toPos);
      } else if (ev.vfx === 'heal_or_sash') {
        renderHealOrSash(sec, ev, toPos);
      }

      if (Array.isArray(ev.hits)) {
        for (const h of ev.hits) {
          if (h.immune && !shieldTriggered) {
            const defSide = ev.target || (ev.actor === 'left' ? 'right' : 'left');
            const facingDir = defSide === 'left' ? 1 : -1;
            if (renderBlockedShield(sec, (h.hitSec ?? ev.startSec) - 0.08, 1.3, toPos, facingDir)) {
              shieldTriggered = true;
            }
          }
          if (h.afterProc) {
            const pTgt = sidePositions[h.afterProc.side || ev.target || 'left'];
            if (pTgt) renderHealOrSash(sec, h.afterProc, pTgt);
          }
        }
      }
    }

    // Trigger vivid red downward VFX on every stat debuff (Intimidate, stat drops, etc.)
    if (compiled.statChanges) {
      for (const sideKey of ['left', 'right']) {
        const list = compiled.statChanges[sideKey] || [];
        const tgtPos = sidePositions[sideKey];
        if (!tgtPos) continue;
        for (const sc of list) {
          if (typeof sc.delta === 'number' && sc.delta < 0) {
            if (renderStatDebuff(sec, sc.startSec, tgtPos)) break;
          }
        }
      }
    }

    // 3D Celebration Confetti Shower during Winner Announcement
    if (compiled.winnerBanner && compiled.winnerBanner.confetti) {
      const winSide = compiled.winnerBanner.side || 'right';
      const centerX = winSide === 'right' ? 5.05 : -5.05;
      renderWinnerConfetti(sec, compiled.winnerBanner.startSec - 0.12, centerX);
    }
  }

  return {
    createPokeballEvent,
    updatePokeballEvents,
    updateMoveVfx,
  };
}