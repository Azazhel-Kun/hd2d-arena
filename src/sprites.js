import * as THREE from 'three';

export function detectMime(b) {
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) return 'image/webp';
  return null;
}

function makeFallbackPixelSprite(label = 'PKMN', accent = '#38bdf8') {
  const cw = 48;
  const ch = 48;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(10, 8, 28, 36);
  ctx.fillStyle = accent;
  ctx.fillRect(12, 10, 24, 32);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(16, 16, 4, 4);
  ctx.fillRect(28, 16, 4, 4);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(18, 18, 2, 2);
  ctx.fillRect(30, 18, 2, 2);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(14, 28, 20, 4);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cw;
  outCanvas.height = ch;
  const octx = outCanvas.getContext('2d');
  octx.imageSmoothingEnabled = false;
  octx.drawImage(c, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return {
    tex,
    aspect: 1,
    frames: [c],
    cumMs: [100],
    totalMs: 100,
    frameCount: 1,
    outCanvas,
    octx,
    lastFrameIdx: 0,
    portraitUrl: c.toDataURL(),
    label,
  };
}

const spriteBytesCache = new Map();

async function fetchSpriteBytes(url, timeoutMs = 6000) {
  if (spriteBytesCache.has(url)) {
    const cached = spriteBytesCache.get(url);
    return cached ? cached.slice(0) : null;
  }
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    if (!resp.ok) {
      spriteBytesCache.set(url, null);
      return null;
    }
    const buf = await resp.arrayBuffer();
    spriteBytesCache.set(url, buf);
    return buf.slice(0);
  } catch {
    spriteBytesCache.set(url, null);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Decodes APNG/GIF/PNG/WebP sprites deterministically via ImageDecoder, crops
 * tightly to opaque bounds, preserves NearestFilter pixel fidelity, and exports
 * a crisp portrait data URL for Disgaea-style cut-ins.
 */
export async function loadSpriteSources(sources, flipX = false, fallbackLabel = 'SPRITE', fallbackAccent = '#38bdf8') {
  const list = Array.isArray(sources) ? sources : [];
  for (const url of list) {
    try {
      const buf = await fetchSpriteBytes(url);
      if (!buf) continue;
      const mime = detectMime(new Uint8Array(buf));
      if (!mime) continue;

      const dec = new ImageDecoder({ data: buf, type: mime });
      await dec.tracks.ready;
      const fc = dec.tracks.selectedTrack.frameCount;
      const raw = [];
      const cumMs = [];
      let totalMs = 0;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -1;
      let maxY = -1;

      for (let i = 0; i < fc; i++) {
        const { image } = await dec.decode({ frameIndex: i });
        const w = image.displayWidth;
        const h = image.displayHeight;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(image, 0, 0);
        const dur = Math.max(16, (image.duration || 50000) / 1000);
        image.close();
        const { data } = ctx.getImageData(0, 0, w, h);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] > 20) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        totalMs += dur;
        cumMs.push(totalMs);
        raw.push(c);
      }
      dec.close();

      if (maxX < minX) {
        minX = 0;
        minY = 0;
        maxX = raw[0].width - 1;
        maxY = raw[0].height - 1;
      }
      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;
      const frames = raw.map((src) => {
        const c = document.createElement('canvas');
        c.width = cw;
        c.height = ch;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        if (flipX) {
          ctx.translate(cw, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(src, minX, minY, cw, ch, 0, 0, cw, ch);
        return c;
      });

      const outCanvas = document.createElement('canvas');
      outCanvas.width = cw;
      outCanvas.height = ch;
      const octx = outCanvas.getContext('2d');
      octx.imageSmoothingEnabled = false;
      octx.drawImage(frames[0], 0, 0);

      const tex = new THREE.CanvasTexture(outCanvas);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.SRGBColorSpace;

      return {
        tex,
        aspect: cw / ch,
        frames,
        cumMs,
        totalMs,
        frameCount: fc,
        outCanvas,
        octx,
        lastFrameIdx: 0,
        portraitUrl: frames[0].toDataURL(),
      };
    } catch {
      // Try next fallback URL
    }
  }
  return makeFallbackPixelSprite(fallbackLabel, fallbackAccent);
}

/**
 * Advances an animated pixel sprite strictly from deterministic `sec`.
 * Returns `true` for static 1-frame sprites (so idle breathing can apply).
 */
export function advanceSprite(sp, sec) {
  if (sp.frameCount <= 1) return true;
  const ms = (sec * 1000 + (sp.animOffsetMs || 0)) % sp.totalMs;
  let idx = 0;
  while (idx < sp.frameCount - 1 && ms >= sp.cumMs[idx]) idx++;
  if (idx !== sp.lastFrameIdx) {
    sp.octx.clearRect(0, 0, sp.outCanvas.width, sp.outCanvas.height);
    sp.octx.drawImage(sp.frames[idx], 0, 0);
    sp.tex.needsUpdate = true;
    sp.lastFrameIdx = idx;
  }
  return false;
}

export function createBillboardFactory(scene, billboards) {
  return function addBillboard(tex, x, y, z, w, h, tiltBack = 0.14, opt = {}) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const geom = new THREE.PlaneGeometry(w, h);
    if (!opt.centered) geom.translate(0, h / 2, 0);
    const mat = opt.unlit
      ? new THREE.MeshBasicMaterial({
          map: tex,
          alphaTest: opt.additive ? 0 : 0.4,
          transparent: Boolean(opt.transparent || opt.additive),
          depthWrite: !opt.additive,
          blending: opt.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
          side: THREE.DoubleSide,
          color: opt.color ?? 0xffffff,
        })
      : new THREE.MeshStandardMaterial({
          map: tex,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
          roughness: 0.85,
          emissive: new THREE.Color(opt.emissiveColor ?? 0),
          emissiveIntensity: 0,
        });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -tiltBack;
    mesh.castShadow = opt.castShadow ?? true;
    pivot.add(mesh);
    scene.add(pivot);
    billboards.push(pivot);
    return { pivot, mesh, mat };
  };
}

export function createTeamRing(scene, x, z, radius, colorHex, phase, spawnSec) {
  const group = new THREE.Group();
  group.position.set(x, 0.04, z);
  group.visible = false;
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.84, radius, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);

  const fillMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fill = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.84, 28), fillMat);
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = -0.002;
  group.add(fill);

  scene.add(group);
  return { group, ring, ringMat, fillMat, phase, spawnSec };
}
