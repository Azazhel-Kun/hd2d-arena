import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mulberry32, lerp, clamp01 } from './math.js';

export function makePixelTexture(w, h, drawFn, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = rx > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = ry > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

export function createTiltShiftComposer(renderer, scene, camera, cameraCfg) {
  const TiltShiftShader = {
    uniforms: {
      tDiffuse: { value: null },
      uDirection: { value: new THREE.Vector2(1 / window.innerWidth, 0) },
      uFocusY: { value: cameraCfg.focusY },
      uFocusBand: { value: cameraCfg.focusBand },
      uMaxBlur: { value: cameraCfg.tiltShiftBlurPx },
      uVignette: { value: 0 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uDirection; uniform float uFocusY,uFocusBand,uMaxBlur,uVignette; varying vec2 vUv;
      void main(){ float d=max(0.0,abs(vUv.y-uFocusY)-uFocusBand), b=smoothstep(0.0,0.36,d)*uMaxBlur; vec4 s;
        if(b<0.001){ s=texture2D(tDiffuse,vUv); } else { vec2 k=uDirection*b;
          s=texture2D(tDiffuse,vUv)*0.15528+(texture2D(tDiffuse,clamp(vUv+k,0.001,0.999))+texture2D(tDiffuse,clamp(vUv-k,0.001,0.999)))*0.14421
           +(texture2D(tDiffuse,clamp(vUv+k*2.0,0.001,0.999))+texture2D(tDiffuse,clamp(vUv-k*2.0,0.001,0.999)))*0.11552
           +(texture2D(tDiffuse,clamp(vUv+k*3.0,0.001,0.999))+texture2D(tDiffuse,clamp(vUv-k*3.0,0.001,0.999)))*0.07980
           +(texture2D(tDiffuse,clamp(vUv+k*4.0,0.001,0.999))+texture2D(tDiffuse,clamp(vUv-k*4.0,0.001,0.999)))*0.04755
           +(texture2D(tDiffuse,clamp(vUv+k*5.0,0.001,0.999))+texture2D(tDiffuse,clamp(vUv-k*5.0,0.001,0.999)))*0.02444
           +(texture2D(tDiffuse,clamp(vUv+k*6.0,0.001,0.999))+texture2D(tDiffuse,clamp(vUv-k*6.0,0.001,0.999)))*0.01084; }
        if(uVignette>0.0){ vec2 c=vUv-0.5; s.rgb*=clamp(1.0-dot(c,c)*uVignette,0.72,1.0); } gl_FragColor=s; }`,
  };

  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType })
  );
  composer.addPass(new RenderPass(scene, camera));
  const tiltShiftH = new ShaderPass(TiltShiftShader);
  const tiltShiftV = new ShaderPass(TiltShiftShader);
  tiltShiftV.uniforms.uVignette.value = cameraCfg.vignette;
  composer.addPass(tiltShiftH);
  composer.addPass(tiltShiftV);
  composer.addPass(new OutputPass());

  const setSize = (w, h) => {
    composer.setSize(w, h);
    tiltShiftH.uniforms.uDirection.value.set(1 / w, 0);
    tiltShiftV.uniforms.uDirection.value.set(0, 1 / h);
  };
  setSize(window.innerWidth, window.innerHeight);

  return {
    composer,
    setBlur(blur) {
      tiltShiftH.uniforms.uMaxBlur.value = blur;
      tiltShiftV.uniforms.uMaxBlur.value = blur;
    },
    setSize,
  };
}

// =========================================================================
// SHARED PIXEL FLAMES & DETERMINISTIC 3D RAIN WEATHER SYSTEM
// =========================================================================
function createFlameFrames() {
  return [0, 1, 2].map((f) =>
    makePixelTexture(32, 40, (ctx) => {
      const sh = f === 1 ? 2 : f === 2 ? -2 : 0;
      const b = (c, cx, cy, rx, ry) => {
        ctx.fillStyle = c;
        for (let y = -ry; y <= ry; y += 2) {
          for (let x = -rx; x <= rx; x += 2) {
            if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) ctx.fillRect(cx + x, cy + y, 2, 2);
          }
        }
      };
      b('#c2410c', 16, 26, 10, 11);
      b('#ea580c', 16 + sh * 0.5, 22, 8, 12);
      b('#f97316', 16 + sh, 14, 5, 9);
      b('#facc15', 16 + sh * 0.5, 24, 5, 8);
      b('#fef9c3', 16, 28, 3, 4);
    })
  );
}

function attachRainWeather(scene) {
  const rainRand = mulberry32(4049);
  const rainCount = 260;
  const rainDrops = Array.from({ length: rainCount }, () => ({
    x: (rainRand() - 0.5) * 24,
    y0: rainRand() * 15,
    z: -10 + rainRand() * 20,
    speed: 14 + rainRand() * 8,
    len: 0.85 + rainRand() * 0.55,
  }));
  const rainPos = new Float32Array(rainCount * 2 * 3);
  const rainGeom = new THREE.BufferGeometry();
  rainGeom.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const rainLines = new THREE.LineSegments(rainGeom, rainMat);
  rainLines.visible = false;
  scene.add(rainLines);

  const rippleGroup = new THREE.Group();
  rippleGroup.visible = false;
  scene.add(rippleGroup);
  const ripples = Array.from({ length: 18 }, () => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.28, 18), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((rainRand() - 0.5) * 12.2, 0.048, (rainRand() - 0.5) * 10.6);
    rippleGroup.add(mesh);
    return { mesh, mat, phase: rainRand(), rate: 1.15 + rainRand() * 0.75 };
  });

  return {
    update(sec, rainAmt) {
      if (rainAmt > 0.01) {
        rainLines.visible = true;
        rainMat.opacity = 0.52 * rainAmt;
        const rp = rainGeom.attributes.position;
        for (let i = 0; i < rainCount; i++) {
          const d = rainDrops[i];
          const yTop = (((d.y0 - sec * d.speed) % 15) + 15) % 15;
          const xTop = d.x + (15 - yTop) * 0.08;
          rp.setXYZ(i * 2, xTop, yTop, d.z);
          rp.setXYZ(i * 2 + 1, xTop + d.len * 0.14, yTop - d.len, d.z);
        }
        rp.needsUpdate = true;

        rippleGroup.visible = true;
        for (const r of ripples) {
          const u = (sec * r.rate + r.phase) % 1;
          r.mesh.scale.setScalar(lerp(0.35, 2.35, u));
          r.mat.opacity = Math.sin(u * Math.PI) * 0.38 * rainAmt;
        }
      } else {
        rainLines.visible = false;
        rippleGroup.visible = false;
      }
    },
  };
}

// =========================================================================
// ARENA 1: LANCE'S INDIGO PLATEAU DRAGON CHAMBER (V7 Warm Lit Matte Bricks)
// =========================================================================
function buildDragonStatue(stoneMat, darkMat, goldMat, eyeMat, facingSign) {
  const g = new THREE.Group();

  const p1 = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.65, 3.1), darkMat);
  p1.position.y = 0.325;
  p1.castShadow = p1.receiveShadow = true;
  g.add(p1);

  const pTrim = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.16, 3.22), goldMat);
  pTrim.position.y = 0.72;
  g.add(pTrim);

  const p2 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.0, 2.3), stoneMat);
  p2.position.y = 1.3;
  p2.castShadow = p2.receiveShadow = true;
  g.add(p2);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.9, 1.5), stoneMat);
  body.position.set(0, 2.75, -0.1);
  body.rotation.x = 0.12;
  body.castShadow = true;
  g.add(body);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.2, 6), darkMat);
  tail.position.set(-facingSign * 0.55, 2.1, -1.25);
  tail.rotation.set(-0.95, 0, facingSign * 0.4);
  g.add(tail);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.65, 0.9), stoneMat);
  neck.position.set(0, 4.25, 0.28);
  neck.rotation.x = 0.28;
  neck.castShadow = true;
  g.add(neck);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.26, 1.18), goldMat);
  collar.position.set(0, 3.58, 0.12);
  g.add(collar);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 5.2, 0.72);
  headGroup.rotation.x = 0.18;

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.78, 1.15), stoneMat);
  skull.castShadow = true;
  headGroup.add(skull);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.9), darkMat);
  snout.position.set(0, -0.1, 0.85);
  headGroup.add(snout);

  for (const sx of [-0.36, 0.36]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.15, 5), goldMat);
    horn.position.set(sx, 0.58, -0.45);
    horn.rotation.set(-0.82, 0, -sx * 0.55);
    headGroup.add(horn);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.14), eyeMat);
    eye.position.set(sx * 1.15, 0.1, 0.46);
    headGroup.add(eye);
  }
  g.add(headGroup);

  for (const wx of [-1, 1]) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(wx * 0.72, 3.35, -0.35);
    wingPivot.rotation.set(-0.22, -wx * 0.45, -wx * 0.26);

    const spar = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.24, 0.24), goldMat);
    spar.position.set(wx * 1.25, 0.95, 0);
    spar.rotation.z = wx * 0.48;
    wingPivot.add(spar);

    const mem1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.9, 0.16), darkMat);
    mem1.position.set(wx * 0.92, 0.25, -0.04);
    mem1.rotation.z = wx * 0.24;
    mem1.castShadow = true;
    wingPivot.add(mem1);

    const mem2 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.5, 0.14), stoneMat);
    mem2.position.set(wx * 2.1, 0.65, -0.06);
    mem2.rotation.z = wx * 0.48;
    mem2.castShadow = true;
    wingPivot.add(mem2);

    g.add(wingPivot);
  }

  return g;
}

function buildIndigoDragonChamber(scene, addBillboard) {
  const baseBgColor = new THREE.Color(0x1b121b);
  const rainBgColor = new THREE.Color(0x101c30);
  const curBgColor = baseBgColor.clone();
  scene.background = curBgColor;
  scene.fog = new THREE.FogExp2(0x1b121b, 0.0135);

  const flameFrames = createFlameFrames();
  const rainWeather = attachRainWeather(scene);

  // Dark Cooled Volcanic Crust with Glowing Ember Veins
  const lavaTex = makePixelTexture(
    64,
    64,
    (ctx, w, h) => {
      const r = mulberry32(8801);
      ctx.fillStyle = '#180b0e';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        const off = (y / 8) % 2 ? 4 : 0;
        for (let x = -4; x < w; x += 8) {
          ctx.fillStyle = r() > 0.5 ? '#231217' : '#1b0d11';
          ctx.fillRect(x + off + 1, y + 1, 6, 6);
        }
      }
      const drawVein = (pts, col, lw) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.stroke();
      };
      const v1 = [[0, 14], [14, 18], [26, 10], [42, 20], [56, 12], [64, 14]];
      const v2 = [[10, 0], [18, 22], [12, 40], [24, 54], [10, 64]];
      const v3 = [[0, 46], [20, 42], [38, 52], [54, 44], [64, 46]];
      for (const v of [v1, v2, v3]) {
        drawVein(v, '#991b1b', 5);
        drawVein(v, '#ea580c', 3);
        drawVein(v, '#fb923c', 1.4);
      }
    },
    10,
    10
  );

  // Warm Burgundy-Slate Stone Brick Texture (Outer Octagonal Deck — crisp & readable)
  const basaltBrickTex = makePixelTexture(
    64,
    64,
    (ctx, w, h) => {
      const r = mulberry32(8802);
      ctx.fillStyle = '#2d2028';
      ctx.fillRect(0, 0, w, h);
      for (let ty = 0; ty < 2; ty++) {
        for (let tx = 0; tx < 2; tx++) {
          const ox = tx * 32;
          const oy = ty * 32;
          ctx.fillStyle = (tx + ty) % 2 ? '#3b2933' : '#33232c';
          ctx.fillRect(ox + 2, oy + 2, 28, 28);
          ctx.fillStyle = '#4e3744';
          ctx.fillRect(ox + 2, oy + 2, 28, 2);
          ctx.fillRect(ox + 2, oy + 2, 2, 28);
          ctx.fillStyle = '#1b1218';
          ctx.fillRect(ox, oy + 30, 32, 2);
          ctx.fillRect(ox + 30, oy, 2, 32);
        }
      }
      for (let i = 0; i < 85; i++) {
        ctx.fillStyle = r() > 0.5 ? '#47323e' : '#241820';
        ctx.fillRect(Math.floor(r() * 32) * 2, Math.floor(r() * 32) * 2, 2, 2);
      }
    },
    7,
    7
  );

  // Warm Crimson-Slate Matte Brick Battle Court (matches V4 richness without floor glare)
  const dragonCourtTex = makePixelTexture(256, 256, (ctx, s) => {
    const r = mulberry32(8803);
    ctx.fillStyle = '#332029';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      for (let x = 0; x < s; x += 32) {
        ctx.fillStyle = ((x + y) / 32) % 2 ? '#412833' : '#38222c';
        ctx.fillRect(x + 2, y + 2, 28, 28);
        ctx.fillStyle = '#563745';
        ctx.fillRect(x + 2, y + 2, 28, 2);
        ctx.fillRect(x + 2, y + 2, 2, 28);
        ctx.fillStyle = '#1e1218';
        ctx.fillRect(x, y + 30, 32, 2);
        ctx.fillRect(x + 30, y, 2, 32);
      }
    }
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = r() > 0.5 ? '#4e313e' : '#26171e';
      ctx.fillRect(Math.floor(r() * 128) * 2, Math.floor(r() * 128) * 2, 2, 2);
    }

    // Antique Gold & Crimson Octagonal Trim
    const drawOct = (rad, color, lw) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = s / 2 + Math.cos(a) * rad;
        const py = s / 2 + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    };
    drawOct(116, '#d9ab4e', 5);
    drawOct(106, '#b91c1c', 3);

    // Center Indigo Poké-Ring
    ctx.strokeStyle = '#1a0f15';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 60, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#d9ab4e';
    ctx.fillRect(28, s / 2 - 2, s - 56, 4);
    ctx.strokeStyle = '#e5bc63';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 60, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#38222c';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 8, 0, Math.PI * 2);
    ctx.fill();
  });

  // Warm Slate-Obsidian Brick Wall Texture
  const wallTex = makePixelTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#241b25';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        const off = (y / 16) % 2 ? 16 : 0;
        for (let x = -16; x < w; x += 32) {
          ctx.fillStyle = '#322533';
          ctx.fillRect(x + off + 2, y + 2, 28, 12);
          ctx.fillStyle = '#423244';
          ctx.fillRect(x + off + 2, y + 2, 28, 2);
          ctx.fillStyle = '#171018';
          ctx.fillRect(x + off, y + 14, 32, 2);
          ctx.fillRect(x + off + 30, y, 2, 16);
        }
      }
      ctx.fillStyle = '#caa04b';
      ctx.fillRect(0, h - 18, w, 4);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(0, h - 12, w, 2);
    },
    4,
    2
  );

  // Crimson & Gold Johto Champion Tapestry Texture
  const bannerTex = makePixelTexture(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#6b1422';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#921c2e';
    ctx.fillRect(8, 0, w - 16, h);
    ctx.fillStyle = '#d9ab4e';
    ctx.fillRect(4, 0, 4, h);
    ctx.fillRect(w - 8, 0, 4, h);
    ctx.fillStyle = '#e5be63';
    for (let y = 14; y < h - 16; y += 26) {
      ctx.fillRect(20, y, 24, 4);
      ctx.fillRect(14, y + 4, 8, 4);
      ctx.fillRect(42, y + 4, 8, 4);
      ctx.fillRect(26, y + 8, 12, 8);
    }
  });

  // Grand Rear Indigo Winged Dragon Crest Emblem
  const crestTex = makePixelTexture(96, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1a1420';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d9ab4e';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    const g = ctx.createLinearGradient(0, 12, 0, h - 12);
    g.addColorStop(0, '#7f1d2b');
    g.addColorStop(0.5, '#4c0f1b');
    g.addColorStop(1, '#210a14');
    ctx.fillStyle = g;
    ctx.fillRect(10, 10, w - 20, h - 20);

    ctx.strokeStyle = '#e5be63';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2, 18);
    ctx.lineTo(w - 16, h / 2);
    ctx.lineTo(w / 2, h - 18);
    ctx.lineTo(16, h / 2);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = '#f2cf78';
    ctx.beginPath();
    ctx.moveTo(46, 62);
    ctx.lineTo(18, 38);
    ctx.lineTo(22, 60);
    ctx.lineTo(30, 56);
    ctx.lineTo(28, 72);
    ctx.lineTo(44, 70);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(50, 62);
    ctx.lineTo(78, 38);
    ctx.lineTo(74, 60);
    ctx.lineTo(66, 56);
    ctx.lineTo(68, 72);
    ctx.lineTo(52, 70);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(48, 34);
    ctx.lineTo(56, 60);
    ctx.lineTo(48, 92);
    ctx.lineTo(40, 60);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(48, 59, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Tapered Obelisk Rune Texture
  const obeliskTex = makePixelTexture(32, 128, (ctx, w, h) => {
    ctx.fillStyle = '#2f2434';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#403247';
    ctx.fillRect(2, 0, 6, h);
    ctx.fillStyle = '#19131d';
    ctx.fillRect(w - 6, 0, 6, h);
    for (let y = 16; y < h - 16; y += 24) {
      ctx.fillStyle = '#d4aa50';
      ctx.fillRect(10, y, 12, 3);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(14, y + 6, 4, 8);
    }
  });

  // Matte-balanced stone & muted antique gold (readable without plastic shine)
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4b3b4a, roughness: 0.74, metalness: 0.1 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x2b212e, roughness: 0.82, metalness: 0.12 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a94e, roughness: 0.46, metalness: 0.52 });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.84, metalness: 0.05 });
  const obeliskMat = new THREE.MeshStandardMaterial({ map: obeliskTex, roughness: 0.72, metalness: 0.12 });
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.9, side: THREE.DoubleSide });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  // 1. Sunken Volcanic Obsidian Trench (y = -1.15)
  const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTex, color: 0xe6bfae });
  const lavaSea = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), lavaMat);
  lavaSea.rotation.x = -Math.PI / 2;
  lavaSea.position.y = -1.15;
  scene.add(lavaSea);

  // 2. Elevated Octagonal Matte-Brick Battle Island (top surface sits cleanly at y = 0.0)
  const islandRadius = 10.6;
  const islandBody = new THREE.Mesh(
    new THREE.CylinderGeometry(islandRadius, islandRadius + 1.15, 1.35, 8),
    new THREE.MeshStandardMaterial({ map: basaltBrickTex, roughness: 0.78, metalness: 0.06 })
  );
  islandBody.rotation.y = Math.PI / 8;
  islandBody.position.y = -0.675;
  islandBody.receiveShadow = true;
  scene.add(islandBody);

  // Open-Ended Outer Bevel Skirt + Thin Antique-Gold Edge Inlay (never covers the brick deck!)
  const rimSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(islandRadius + 0.16, islandRadius + 0.28, 0.24, 8, 1, true),
    goldMat
  );
  rimSkirt.rotation.y = Math.PI / 8;
  rimSkirt.position.y = -0.12;
  scene.add(rimSkirt);

  const topTrimGroup = new THREE.Group();
  topTrimGroup.rotation.y = Math.PI / 8;
  const topTrimRing = new THREE.Mesh(new THREE.RingGeometry(islandRadius - 0.22, islandRadius + 0.16, 8), goldMat);
  topTrimRing.rotation.x = -Math.PI / 2;
  topTrimRing.position.y = 0.008;
  topTrimGroup.add(topTrimRing);
  scene.add(topTrimGroup);

  const magmaLip = new THREE.Mesh(
    new THREE.CylinderGeometry(islandRadius + 0.34, islandRadius + 0.38, 0.1, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xc2410c })
  );
  magmaLip.rotation.y = Math.PI / 8;
  magmaLip.position.y = -0.28;
  scene.add(magmaLip);

  // 3. Inlaid Octagonal Matte-Brick Battle Court (y = 0.02 top, zero glare)
  const courtDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(7.9, 7.9, 0.04, 8),
    new THREE.MeshStandardMaterial({ map: dragonCourtTex, roughness: 0.78, metalness: 0.05 })
  );
  courtDisc.rotation.y = Math.PI / 8;
  courtDisc.position.y = 0.004;
  courtDisc.receiveShadow = true;
  scene.add(courtDisc);

  // Subtle amber court side trim strips
  for (const sx of [-7.75, 7.75]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 8.8), new THREE.MeshBasicMaterial({ color: 0xea8b24 }));
    rail.position.set(sx, 0.026, 0);
    scene.add(rail);
  }

  // 4. Rear Stone Causeway & Elevated Dragon Master Throne Dais
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.35, 5.4), darkStoneMat);
  bridge.position.set(0, -0.68, -10.4);
  bridge.receiveShadow = true;
  scene.add(bridge);

  const bridgeCarpet = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.6), bannerMat);
  bridgeCarpet.rotation.x = -Math.PI / 2;
  bridgeCarpet.position.set(0, 0.03, -10.3);
  bridgeCarpet.receiveShadow = true;
  scene.add(bridgeCarpet);

  for (let i = 0; i < 5; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 0.65), stoneMat);
    step.position.set(0, 0.18 + i * 0.36, -11.4 - i * 0.56);
    step.castShadow = step.receiveShadow = true;
    scene.add(step);
  }

  const dais = new THREE.Mesh(new THREE.BoxGeometry(22, 3.1, 6.4), wallMat);
  dais.position.set(0, 0.4, -15.2);
  dais.castShadow = dais.receiveShadow = true;
  scene.add(dais);

  const daisCap = new THREE.Mesh(new THREE.BoxGeometry(22.3, 0.2, 6.6), goldMat);
  daisCap.position.set(0, 2.02, -15.2);
  scene.add(daisCap);

  // 5. Twin 3D Carved Dragon Statues flanking the rear dais
  const leftDragon = buildDragonStatue(stoneMat, darkStoneMat, goldMat, eyeMat, 1);
  leftDragon.position.set(-7.1, 0.0, -11.3);
  leftDragon.rotation.y = 0.42;
  scene.add(leftDragon);

  const rightDragon = buildDragonStatue(stoneMat, darkStoneMat, goldMat, eyeMat, -1);
  rightDragon.position.set(7.1, 0.0, -11.3);
  rightDragon.rotation.y = -0.42;
  scene.add(rightDragon);

  // 6. Tapered Obsidian Rune Obelisks
  for (const [ox, oz] of [
    [-12.4, -5.8], [12.4, -5.8],
    [-12.6, 2.8], [12.6, 2.8],
    [-11.8, -12.6], [11.8, -12.6],
  ]) {
    const obBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 2.4), darkStoneMat);
    obBase.position.set(ox, -0.5, oz);
    scene.add(obBase);

    const obShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 1.05, 13.5, 4), obeliskMat);
    obShaft.rotation.y = Math.PI / 4;
    obShaft.position.set(ox, 6.9, oz);
    obShaft.castShadow = obShaft.receiveShadow = true;
    scene.add(obShaft);

    const obTip = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 4), goldMat);
    obTip.rotation.y = Math.PI / 4;
    obTip.position.set(ox, 14.45, oz);
    scene.add(obTip);
  }

  // 7. Rear Walls + Tapestries + Winged Dragon Crest
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(48, 22, 1.4), wallMat);
  backWall.position.set(0, 9.8, -18.2);
  backWall.receiveShadow = true;
  scene.add(backWall);

  for (const sx of [-20, 20]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 22, 48), wallMat);
    sideWall.position.set(sx, 9.8, -1);
    scene.add(sideWall);
  }

  const rearCrest = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 7.8), new THREE.MeshBasicMaterial({ map: crestTex }));
  rearCrest.position.set(0, 7.2, -17.35);
  scene.add(rearCrest);

  for (const sx of [-5.8, 5.8, -12.4, 12.4]) {
    const tap = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 8.4), bannerMat);
    tap.position.set(sx, 7.3, -17.35);
    scene.add(tap);
    const rod = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.24, 0.28), goldMat);
    rod.position.set(sx, 11.6, -17.3);
    scene.add(rod);
  }

  // 8. Corner Torch Braziers (warm V4-style illumination)
  const flameRefs = [];
  for (const [bx, by, bz] of [
    [-6.6, 0, -6.9], [6.6, 0, -6.9],
    [-7.6, 0, 5.1], [7.6, 0, 5.1],
    [-4.2, 2.0, -13.6], [4.2, 2.0, -13.6],
  ]) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 1.5, 6), darkStoneMat);
    ped.position.set(bx, by + 0.75, bz);
    ped.castShadow = ped.receiveShadow = true;
    scene.add(ped);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.58, 0.42, 6), goldMat);
    bowl.position.set(bx, by + 1.62, bz);
    scene.add(bowl);
    const { mesh: flameMesh } = addBillboard(flameFrames[0], bx, by + 1.78, bz, 1.28, 1.6, 0.08, {
      unlit: true,
      castShadow: false,
    });
    const glow = new THREE.PointLight(0xff9238, 6.4, 15, 1.75);
    glow.position.set(bx, by + 2.55, bz);
    scene.add(glow);
    flameRefs.push({ flameMesh, glow, offset: bx * 0.7 + bz * 0.3 });
  }

  // Warm Rim Underglow from the Volcanic Chasm
  const lavaLights = [
    [-11.2, 0.1, -1.5],
    [11.2, 0.1, -1.5],
    [0, 0.1, -11.2],
  ].map(([lx, ly, lz]) => {
    const l = new THREE.PointLight(0xea580c, 5.0, 16, 1.7);
    l.position.set(lx, ly, lz);
    scene.add(l);
    return l;
  });

  // Dedicated Front Fill Lights for Lance, Wallace & Active Pokémon (keeps dark outfits crisp even in Rain)
  const charFillLights = [
    [-6.2, 3.8, 3.4, 0xffe4c4, 4.4],
    [6.2, 3.8, 3.4, 0xe8f4ff, 4.2],
    [0.0, 4.4, 5.0, 0xfff0d8, 4.0],
  ].map(([cx, cy, cz, col, baseInt]) => {
    const l = new THREE.PointLight(col, baseInt, 16, 1.5);
    l.position.set(cx, cy, cz);
    scene.add(l);
    return { light: l, baseInt, baseCol: new THREE.Color(col), rainCol: new THREE.Color(0xcce6ff) };
  });

  // Soft Overhead Volumetric Light Cones
  const bc = document.createElement('canvas');
  bc.width = 32;
  bc.height = 128;
  const bctx = bc.getContext('2d');
  const bg = bctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, 'rgba(220,235,255,0)');
  bg.addColorStop(0.28, 'rgba(235,230,215,0.11)');
  bg.addColorStop(0.75, 'rgba(255,220,180,0.05)');
  bg.addColorStop(1, 'rgba(255,220,180,0)');
  bctx.fillStyle = bg;
  bctx.fillRect(0, 0, 32, 128);
  const bm = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(bc),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (const bx of [-5.6, 0, 5.6]) {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(1, 3.6, 17, 24, 1, true), bm);
    cone.position.set(bx, 7.6, -5.8);
    cone.rotation.x = 0.34;
    scene.add(cone);
  }

  // V4-Level Rich Warm Lighting Rig (keeps stage & trainers vivid)
  const hemi = new THREE.HemisphereLight(0xffd2b8, 0x261a28, 1.08);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe9c8, 2.28);
  key.position.set(9, 22, 13);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 60;
  key.shadow.camera.left = key.shadow.camera.bottom = -18;
  key.shadow.camera.right = key.shadow.camera.top = 18;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xf59e0b, 0.85);
  rim.position.set(-10, 11, -14);
  scene.add(rim);

  const baseHemiSky = new THREE.Color(0xffd2b8);
  const rainHemiSky = new THREE.Color(0x93c5fd);
  const baseKeyCol = new THREE.Color(0xffe9c8);
  const rainKeyCol = new THREE.Color(0xc7e2ff);
  const baseRimCol = new THREE.Color(0xf59e0b);
  const rainRimCol = new THREE.Color(0x38bdf8);

  // Subtle Drifting Gold & Ember Dust Motes
  const rand = mulberry32(9102);
  const count = 90;
  const base = [];
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * 20;
    const y = 0.5 + rand() * 7.5;
    const z = -9.5 + rand() * 17;
    base.push([x, y, z, rand() * Math.PI * 2, 0.2 + rand() * 0.25]);
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
  }
  const pGeom = new THREE.BufferGeometry();
  pGeom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xfde68a,
    size: 0.13,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  scene.add(new THREE.Points(pGeom, emberMat));

  return {
    update(sec, weatherState = null) {
      const rainAmt = weatherState && weatherState.type === 'rain' ? clamp01(weatherState.intensity ?? 1) : 0;

      lavaTex.offset.set(sec * 0.015, sec * 0.01);
      const lavaPulse = 0.9 + Math.sin(sec * 2.4) * 0.1;
      lavaLights.forEach((l, i) => {
        l.intensity = (4.8 + Math.sin(sec * 3.1 + i * 2.1) * 0.75) * lerp(1, 0.68, rainAmt);
      });
      lavaMat.color.setRGB(
        lerp(0.95, 0.7, rainAmt) * lavaPulse,
        lerp(0.78, 0.62, rainAmt) * lavaPulse,
        lerp(0.7, 0.68, rainAmt)
      );

      // Keep Rain atmospheric but clearly lit (never murky)
      curBgColor.copy(baseBgColor).lerp(rainBgColor, rainAmt * 0.72);
      scene.fog.color.copy(curBgColor);
      scene.fog.density = lerp(0.0135, 0.019, rainAmt);
      hemi.color.copy(baseHemiSky).lerp(rainHemiSky, rainAmt * 0.65);
      hemi.intensity = lerp(1.08, 0.96, rainAmt);
      key.color.copy(baseKeyCol).lerp(rainKeyCol, rainAmt * 0.55);
      key.intensity = lerp(2.28, 1.88, rainAmt);
      rim.color.copy(baseRimCol).lerp(rainRimCol, rainAmt * 0.82);
      rim.intensity = lerp(0.85, 1.25, rainAmt);
      bm.opacity = lerp(1, 0.38, rainAmt);
      emberMat.opacity = lerp(0.68, 0.22, rainAmt);

      for (const cf of charFillLights) {
        cf.light.color.copy(cf.baseCol).lerp(cf.rainCol, rainAmt * 0.55);
        cf.light.intensity = cf.baseInt * lerp(1.0, 1.12, rainAmt);
      }

      const fi = Math.floor(sec * 10) % 3;
      for (const f of flameRefs) {
        f.flameMesh.material.map = flameFrames[(fi + Math.abs(Math.floor(f.offset))) % 3];
        f.glow.intensity = (6.4 + Math.sin(sec * 10 + f.offset) * 0.85) * lerp(1, 0.78, rainAmt);
      }

      const a = pGeom.attributes.position;
      for (let i = 0; i < count; i++) {
        const [bx, by, bz, ph, spd] = base[i];
        a.setXYZ(i, bx + Math.sin(sec * 1.2 + ph) * 0.4, (by + sec * spd) % 8.5, bz + Math.cos(sec * 1.2 + ph) * 0.25);
      }
      a.needsUpdate = true;

      rainWeather.update(sec, rainAmt);
    },
  };
}

// =========================================================================
// ARENA 2: CYNTHIA'S SINNOH CHAMPION CHAMBER (Original V3 Layout Preserved)
// =========================================================================
function buildSinnohChamber(scene, addBillboard) {
  const baseBgColor = new THREE.Color(0x131928);
  const rainBgColor = new THREE.Color(0x0b1628);
  const curBgColor = baseBgColor.clone();
  scene.background = curBgColor;
  scene.fog = new THREE.FogExp2(0x131928, 0.015);

  const flameFrames = createFlameFrames();
  const rainWeather = attachRainWeather(scene);

  const hallTex = makePixelTexture(
    64,
    64,
    (ctx, w, h) => {
      const r = mulberry32(701);
      ctx.fillStyle = '#242c40';
      ctx.fillRect(0, 0, w, h);
      for (let ty = 0; ty < 2; ty++) {
        for (let tx = 0; tx < 2; tx++) {
          const ox = tx * 32;
          const oy = ty * 32;
          ctx.fillStyle = (tx + ty) % 2 ? '#293248' : '#222a3d';
          ctx.fillRect(ox + 2, oy + 2, 28, 28);
          ctx.fillStyle = '#343f59';
          ctx.fillRect(ox + 2, oy + 2, 28, 2);
          ctx.fillRect(ox + 2, oy + 2, 2, 28);
          ctx.fillStyle = '#181e2d';
          ctx.fillRect(ox, oy + 30, 32, 2);
          ctx.fillRect(ox + 30, oy, 2, 32);
        }
      }
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = r() > 0.5 ? '#2f3a54' : '#1b2233';
        ctx.fillRect(Math.floor(r() * 32) * 2, Math.floor(r() * 32) * 2, 2, 2);
      }
    },
    14,
    14
  );

  const courtTex = makePixelTexture(256, 256, (ctx, s) => {
    const r = mulberry32(702);
    ctx.fillStyle = '#2d3750';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      for (let x = 0; x < s; x += 32) {
        ctx.fillStyle = ((x + y) / 32) % 2 ? '#313c57' : '#2a334a';
        ctx.fillRect(x + 2, y + 2, 28, 28);
        ctx.fillStyle = '#1f2638';
        ctx.fillRect(x, y + 30, 32, 2);
        ctx.fillRect(x + 30, y, 2, 32);
      }
    }
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = r() > 0.5 ? '#3b4866' : '#232b40';
      ctx.fillRect(Math.floor(r() * 128) * 2, Math.floor(r() * 128) * 2, 2, 2);
    }
    ctx.strokeStyle = '#d9b25f';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, s - 20, s - 20);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, s - 40, s - 40);
    ctx.fillStyle = '#f3d27a';
    for (const [cx, cy] of [[20, 20], [s - 20, 20], [20, s - 20], [s - 20, s - 20]]) {
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
    }
    ctx.strokeStyle = '#181e2c';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f0cc75';
    ctx.fillRect(22, s / 2 - 3, s - 44, 6);
    ctx.strokeStyle = '#f0cc75';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2d3750';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 9, 0, Math.PI * 2);
    ctx.fill();
  });

  const pillarTex = makePixelTexture(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#3a455e';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = '#273045';
      ctx.fillRect(x, 0, 2, h);
      ctx.fillStyle = '#4e5c7a';
      ctx.fillRect(x + 2, 0, 3, h);
    }
    for (const y of [10, 18, h - 22, h - 14]) {
      ctx.fillStyle = '#caa04b';
      ctx.fillRect(0, y, w, 4);
      ctx.fillStyle = '#f5d98a';
      ctx.fillRect(0, y, w, 2);
    }
  });

  const wallTex = makePixelTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#1f2638';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        const off = (y / 16) % 2 ? 16 : 0;
        for (let x = -16; x < w; x += 32) {
          ctx.fillStyle = '#273046';
          ctx.fillRect(x + off + 2, y + 2, 28, 12);
          ctx.fillStyle = '#313c57';
          ctx.fillRect(x + off + 2, y + 2, 28, 2);
          ctx.fillStyle = '#151a26';
          ctx.fillRect(x + off, y + 14, 32, 2);
          ctx.fillRect(x + off + 30, y, 2, 16);
        }
      }
      ctx.fillStyle = '#b58d3e';
      ctx.fillRect(0, h - 20, w, 4);
    },
    3,
    2
  );

  const carpetTex = makePixelTexture(
    64,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#6e1d30';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8c263e';
      ctx.fillRect(8, 0, w - 16, h);
      ctx.fillStyle = '#e5be63';
      ctx.fillRect(4, 0, 4, h);
      ctx.fillRect(w - 8, 0, 4, h);
      for (let y = 8; y < h; y += 24) {
        ctx.fillStyle = '#b53953';
        ctx.fillRect(24, y, 16, 12);
        ctx.fillStyle = '#e5be63';
        ctx.fillRect(28, y + 4, 8, 4);
      }
    },
    1,
    2
  );

  const emblemTex = makePixelTexture(96, 128, (ctx, w, h) => {
    ctx.fillStyle = '#181e2e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d9b25f';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    const g = ctx.createLinearGradient(0, 12, 0, h - 12);
    g.addColorStop(0, '#3b5284');
    g.addColorStop(0.5, '#253559');
    g.addColorStop(1, '#19223a');
    ctx.fillStyle = g;
    ctx.fillRect(12, 14, w - 24, h - 28);
    ctx.strokeStyle = '#f2cf78';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w / 2, 24);
    ctx.lineTo(w - 20, h / 2);
    ctx.lineTo(w / 2, h - 24);
    ctx.lineTo(20, h / 2);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x45516d, roughness: 0.5, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xdcb45c, roughness: 0.32, metalness: 0.72 });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8 });
  const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.55, metalness: 0.15 });

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(76, 76),
    new THREE.MeshStandardMaterial({ map: hallTex, roughness: 0.42, metalness: 0.18 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.38, metalness: 0.15 })
  );
  court.rotation.x = -Math.PI / 2;
  court.position.y = 0.025;
  court.receiveShadow = true;
  scene.add(court);

  for (const sx of [-7.55, 7.55]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 14.2), new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
    s.position.set(sx, 0.025, 0);
    scene.add(s);
  }

  const dais = new THREE.Mesh(new THREE.BoxGeometry(24, 2.2, 7.5), wallMat);
  dais.position.set(0, 1.1, -13.2);
  dais.castShadow = dais.receiveShadow = true;
  scene.add(dais);

  const dt = new THREE.Mesh(new THREE.BoxGeometry(24.3, 0.18, 7.7), goldMat);
  dt.position.set(0, 2.24, -13.2);
  scene.add(dt);

  for (let i = 0; i < 6; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.36, 0.68), stoneMat);
    st.position.set(0, 0.18 + i * 0.36, -7.2 - i * 0.56);
    st.castShadow = st.receiveShadow = true;
    scene.add(st);
  }

  const cMat = new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.9 });
  const cs = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 4.4), cMat);
  cs.position.set(0, 1.24, -8.7);
  cs.rotation.x = -Math.PI / 2 + 0.57;
  cs.receiveShadow = true;
  scene.add(cs);

  const ct = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 5.5), cMat);
  ct.position.set(0, 2.35, -13.0);
  ct.rotation.x = -Math.PI / 2;
  ct.receiveShadow = true;
  scene.add(ct);

  const bw = new THREE.Mesh(new THREE.BoxGeometry(44, 20, 1.4), wallMat);
  bw.position.set(0, 10, -16.8);
  bw.receiveShadow = true;
  scene.add(bw);

  for (const sx of [-18.5, 18.5]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(1.4, 20, 48), wallMat);
    sw.position.set(sx, 10, -1);
    sw.receiveShadow = true;
    scene.add(sw);
  }

  const crest = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 7.6), new THREE.MeshBasicMaterial({ map: emblemTex }));
  crest.position.set(0, 6.7, -15.95);
  scene.add(crest);

  for (const sx of [-7.5, 7.5]) {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(2.8, 7.2, 0.35), stoneMat);
    wf.position.set(sx, 6.5, -16);
    scene.add(wf);
    const wg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 6.4), new THREE.MeshBasicMaterial({ color: 0x38588f }));
    wg.position.set(sx, 6.5, -15.78);
    scene.add(wg);
  }

  for (const [px, pz] of [
    [-10.4, -8.5], [10.4, -8.5],
    [-10.4, -1.5], [10.4, -1.5],
    [-10.4, 5.5], [10.4, 5.5],
    [-5.2, -11.4], [5.2, -11.4],
  ]) {
    const by = pz < -10 ? 2.3 : 0;
    const h = pz < -10 ? 12.5 : 14.5;
    const pl = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 2.1), stoneMat);
    pl.position.set(px, by + 0.45, pz);
    pl.castShadow = pl.receiveShadow = true;
    scene.add(pl);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, h, 12), pillarMat);
    sh.position.set(px, by + 0.9 + h / 2, pz);
    sh.castShadow = sh.receiveShadow = true;
    scene.add(sh);
    const cp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 2.2), goldMat);
    cp.position.set(px, by + 0.9 + h, pz);
    scene.add(cp);
  }

  const flameRefs = [];
  for (const [bx, by, bz] of [
    [-6.6, 0, -6.9], [6.6, 0, -6.9],
    [-7.8, 0, 4.8], [7.8, 0, 4.8],
  ]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 1.15), stoneMat);
    st.position.set(bx, by + 0.775, bz);
    st.castShadow = st.receiveShadow = true;
    scene.add(st);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 1.4), goldMat);
    bl.position.set(bx, by + 1.65, bz);
    scene.add(bl);
    const { mesh: flameMesh } = addBillboard(flameFrames[0], bx, by + 1.72, bz, 1.25, 1.55, 0.08, {
      unlit: true,
      castShadow: false,
    });
    const glow = new THREE.PointLight(0xff9b3d, 6.5, 14, 1.8);
    glow.position.set(bx, by + 2.5, bz);
    scene.add(glow);
    flameRefs.push({ flameMesh, glow, offset: bx * 0.7 + bz * 0.3 });
  }

  const hemi = new THREE.HemisphereLight(0x88b2e8, 0x1b2033, 0.95);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe6ba, 2.15);
  key.position.set(9, 22, 13);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 60;
  key.shadow.camera.left = key.shadow.camera.bottom = -18;
  key.shadow.camera.right = key.shadow.camera.top = 18;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x67e8f9, 0.75);
  rim.position.set(-10, 11, -14);
  scene.add(rim);

  const rand = mulberry32(777);
  const count = 85;
  const base = [];
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * 20;
    const y = 0.5 + rand() * 7.5;
    const z = -9.5 + rand() * 17;
    base.push([x, y, z, rand() * Math.PI * 2]);
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
  }
  const pGeom = new THREE.BufferGeometry();
  pGeom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xfde68a, size: 0.13, transparent: true, opacity: 0.72 });
  scene.add(new THREE.Points(pGeom, dustMat));

  return {
    update(sec, weatherState = null) {
      const rainAmt = weatherState && weatherState.type === 'rain' ? clamp01(weatherState.intensity ?? 1) : 0;
      curBgColor.copy(baseBgColor).lerp(rainBgColor, rainAmt * 0.72);
      scene.fog.color.copy(curBgColor);
      scene.fog.density = lerp(0.015, 0.022, rainAmt);
      dustMat.opacity = lerp(0.72, 0.2, rainAmt);

      const fi = Math.floor(sec * 10) % 3;
      for (const f of flameRefs) {
        f.flameMesh.material.map = flameFrames[(fi + Math.abs(Math.floor(f.offset))) % 3];
        f.glow.intensity = (6.2 + Math.sin(sec * 10 + f.offset) * 0.9) * lerp(1, 0.78, rainAmt);
      }
      const a = pGeom.attributes.position;
      for (let i = 0; i < count; i++) {
        const [bx, by, bz, ph] = base[i];
        a.setXYZ(i, bx + Math.sin(sec * 1.2 + ph) * 0.4, (by + sec * 0.18) % 8.5, bz + Math.cos(sec * 1.2 + ph) * 0.25);
      }
      a.needsUpdate = true;
      rainWeather.update(sec, rainAmt);
    },
  };
}

export function buildChampionChamber(scene, addBillboard, arenaId = 'sinnoh_chamber') {
  if (arenaId === 'indigo_dragon_chamber') {
    return buildIndigoDragonChamber(scene, addBillboard);
  }
  return buildSinnohChamber(scene, addBillboard);
}