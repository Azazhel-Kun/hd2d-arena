import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mulberry32 } from './math.js';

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
        if(uVignette>0.0){ vec2 c=vUv-0.5; s.rgb*=clamp(1.0-dot(c,c)*uVignette,0.68,1.0); } gl_FragColor=s; }`,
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

/**
 * Builds the exact V9.3 Sinnoh Champion Chamber with procedural pixel textures,
 * fluted pillars, raised dais, animated torch braziers, light cones, shadows, and drifting dust.
 */
export function buildChampionChamber(scene, addBillboard) {
  scene.background = new THREE.Color(0x131928);
  scene.fog = new THREE.FogExp2(0x131928, 0.015);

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
    for (const [cx, cy] of [
      [20, 20],
      [s - 20, 20],
      [20, s - 20],
      [s - 20, s - 20],
    ]) {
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

  const flameFrames = [0, 1, 2].map((f) =>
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
    [-10.4, -8.5],
    [10.4, -8.5],
    [-10.4, -1.5],
    [10.4, -1.5],
    [-10.4, 5.5],
    [10.4, 5.5],
    [-5.2, -11.4],
    [5.2, -11.4],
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
    [-6.6, 0, -6.9],
    [6.6, 0, -6.9],
    [-7.8, 0, 4.8],
    [7.8, 0, 4.8],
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

  const bc = document.createElement('canvas');
  bc.width = 32;
  bc.height = 128;
  const bctx = bc.getContext('2d');
  const bg = bctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, 'rgba(190,226,255,0)');
  bg.addColorStop(0.28, 'rgba(190,226,255,0.13)');
  bg.addColorStop(0.75, 'rgba(255,232,185,0.05)');
  bg.addColorStop(1, 'rgba(255,232,185,0)');
  bctx.fillStyle = bg;
  bctx.fillRect(0, 0, 32, 128);
  const bm = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(bc),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (const bx of [-5.8, 0, 5.8]) {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(1, 3.6, 17, 24, 1, true), bm);
    cone.position.set(bx, 7.6, -5.8);
    cone.rotation.x = 0.34;
    scene.add(cone);
  }

  scene.add(new THREE.HemisphereLight(0x88b2e8, 0x1b2033, 0.95));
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
  scene.add(new THREE.Points(pGeom, new THREE.PointsMaterial({ color: 0xfde68a, size: 0.13, transparent: true, opacity: 0.72 })));

  return {
    update(sec) {
      const fi = Math.floor(sec * 10) % 3;
      for (const f of flameRefs) {
        f.flameMesh.material.map = flameFrames[(fi + Math.abs(Math.floor(f.offset))) % 3];
        f.glow.intensity = 6.2 + Math.sin(sec * 10 + f.offset) * 0.9;
      }
      const a = pGeom.attributes.position;
      for (let i = 0; i < count; i++) {
        const [bx, by, bz, ph] = base[i];
        a.setXYZ(i, bx + Math.sin(sec * 1.2 + ph) * 0.4, (by + sec * 0.18) % 8.5, bz + Math.cos(sec * 1.2 + ph) * 0.25);
      }
      a.needsUpdate = true;
    },
  };
}
