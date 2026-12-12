import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [k, v] = arg.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  })
);

const ASPECT = args.aspect || '16:9';
const FPS = Number(args.fps || 60);
const DURATION = Number(args.duration || 25);
const TOTAL_FRAMES = Math.round(FPS * DURATION);
const OUT_FILE = path.resolve(args.out || 'output/arena_sweep_v9_2.mp4');
const NO_BGM = args['no-bgm'] === 'true';
const BGM_VOLUME = Number(args['bgm-vol'] || 0.34);
const ROOT_DIR = process.cwd();
const SFX_DIRS = [
  path.resolve(ROOT_DIR, 'assets/audio/sfx'),
  path.resolve(ROOT_DIR, 'assets/audio'),
];

const { width, height } =
  ASPECT === '9:16' ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 };

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.json': 'application/json',
};

// =========================================================================
// EXACT FILENAME MAPPING TO YOUR sfx.zip PACK
// =========================================================================
const SFX_FILE_MAP = {
  ball_throw:    ['Battle throw.wav', 'ball_throw.mp3', 'ball_throw.wav'],
  ball_bounce:   ['Battle ball drop.wav'],
  ball_open:     ['Battle recall.wav', 'Battle jump to ball.wav'],
  cry_garchomp:  ['cry_garchomp.ogg', 'cry_garchomp.wav'],
  cry_empoleon:  ['cry_empoleon.ogg', 'cry_empoleon.wav'],
  cry_staraptor: ['cry_staraptor.ogg', 'cry_staraptor.wav', 'cry_staravia.ogg'],
  ui_cursor:     ['GUI sel cursor.wav', 'se_gui_vsrecorder_cursor.wav'],
  ui_confirm:    ['GUI sel decision.wav', 'se_gui_choose.wav'],
  cutin:         ['se_gui_battle_swoosh.wav', 'Cut.wav'],
  rock_smash:    ['Rock Smash.wav'],
  ice_beam:      ['ice_beam.wav', 'ice_beam.mp3', 'ice_beam.ogg'],
  hit_super:     ['Battle damage super.wav'],
  hit_crit:      ['Cut.wav', 'Battle damage nor.wav'],
  faint:         ['Pkmn faint.wav'],
  potion:        ['Pkmn healing.wav'],
  intimidate:    ['se_gui_battle_ready.wav', 'Battle damage weak.wav'],
  stat_drop:     ['Battle damage weak.wav', 'GUI sel cancel.wav'],
  low_hp:        ['low_hp.wav', 'low_hp.mp3', 'low_hp.ogg'],
};

// =========================================================================
// EXACT V9.2 TIMELINE CUES (Synced 1:1 with index.html CONFIG)
// =========================================================================
const SFX_CUES = [
  // Phase 1: Staggered Throws (Cynthia Ultra Ball, then Lucas Poké Ball)
  { slot: 'ball_throw',    t: 0.55,  pan:  0.55, vol: 0.90, maxDur: 0.65 },
  { slot: 'ball_bounce',   t: 1.08,  pan:  0.45, vol: 0.85, maxDur: 0.45 },
  { slot: 'ball_open',     t: 1.22,  pan:  0.45, vol: 0.95, maxDur: 0.70 },
  { slot: 'cry_garchomp',  t: 1.32,  pan:  0.45, vol: 1.00, maxDur: 1.30 },

  { slot: 'ball_throw',    t: 1.30,  pan: -0.55, vol: 0.90, maxDur: 0.65 },
  { slot: 'ball_bounce',   t: 1.83,  pan: -0.45, vol: 0.85, maxDur: 0.45 },
  { slot: 'ball_open',     t: 1.97,  pan: -0.45, vol: 0.95, maxDur: 0.70 },
  { slot: 'cry_empoleon',  t: 2.08,  pan: -0.45, vol: 1.00, maxDur: 1.30 },

  // Phase 3: HP Bars & Moveset Scan
  { slot: 'ui_cursor',     t: 5.40,  pan:  0.00, vol: 0.75, maxDur: 0.30 },
  { slot: 'ui_cursor',     t: 6.15,  pan:  0.00, vol: 0.70, maxDur: 0.25 },
  { slot: 'ui_cursor',     t: 6.85,  pan: -0.25, vol: 0.65, maxDur: 0.20 },
  { slot: 'ui_cursor',     t: 6.98,  pan: -0.08, vol: 0.65, maxDur: 0.20 },
  { slot: 'ui_cursor',     t: 7.11,  pan:  0.08, vol: 0.65, maxDur: 0.20 },
  { slot: 'ui_cursor',     t: 7.24,  pan:  0.25, vol: 0.65, maxDur: 0.20 },
  { slot: 'ui_confirm',    t: 7.37,  pan:  0.00, vol: 0.88, maxDur: 0.45 },

  // Phase 4 (Turn 1): Garchomp Strikes First — Earthquake #1
  { slot: 'cutin',         t: 8.50,  pan:  0.30, vol: 0.95, maxDur: 0.85 },
  { slot: 'rock_smash',    t: 9.62,  pan:  0.15, vol: 1.05, maxDur: 0.95 },
  { slot: 'hit_super',     t: 9.88,  pan: -0.45, vol: 1.00, maxDur: 0.95 },
  { slot: 'low_hp',        t: 10.55, pan: -0.35, vol: 0.48, maxDur: 0.85 },

  // Phase 5 (Turn 2): Empoleon Counterattacks — CRITICAL Ice Beam!
  { slot: 'cutin',         t: 12.35, pan: -0.30, vol: 0.95, maxDur: 0.85 },
  { slot: 'ice_beam',      t: 13.45, pan:  0.00, vol: 0.95, maxDur: 1.55 },
  { slot: 'hit_super',     t: 13.70, pan:  0.45, vol: 1.05, maxDur: 0.95 },
  { slot: 'hit_crit',      t: 13.72, pan:  0.45, vol: 0.95, maxDur: 0.75 },
  { slot: 'low_hp',        t: 14.38, pan:  0.35, vol: 0.48, maxDur: 0.85 },

  // Phase 6 (Turn 3): Garchomp Finishes Empoleon — Earthquake #2 KO!
  { slot: 'cutin',         t: 16.30, pan:  0.30, vol: 1.00, maxDur: 0.85 },
  { slot: 'rock_smash',    t: 17.35, pan:  0.15, vol: 1.10, maxDur: 0.95 },
  { slot: 'hit_super',     t: 17.60, pan: -0.45, vol: 1.05, maxDur: 0.95 },
  { slot: 'hit_crit',      t: 17.62, pan: -0.45, vol: 0.95, maxDur: 0.75 },
  { slot: 'cry_empoleon',  t: 18.08, pan: -0.45, vol: 0.82, maxDur: 0.95, pitchDown: true },
  { slot: 'faint',         t: 18.22, pan: -0.45, vol: 1.00, maxDur: 1.05 },

  // Phase 7: Cynthia Uses Hyper Potion on Garchomp
  { slot: 'potion',        t: 19.45, pan:  0.45, vol: 0.95, maxDur: 1.85 },

  // Phase 8: Lucas Sends Out Staraptor + Intimidate!
  { slot: 'ball_throw',    t: 21.85, pan: -0.55, vol: 0.90, maxDur: 0.65 },
  { slot: 'ball_bounce',   t: 22.35, pan: -0.45, vol: 0.85, maxDur: 0.45 },
  { slot: 'ball_open',     t: 22.48, pan: -0.45, vol: 0.95, maxDur: 0.70 },
  { slot: 'cry_staraptor', t: 22.58, pan: -0.45, vol: 1.00, maxDur: 1.25 },
  { slot: 'intimidate',    t: 23.05, pan: -0.20, vol: 0.90, maxDur: 0.75 },
  { slot: 'stat_drop',     t: 23.32, pan:  0.45, vol: 0.85, maxDur: 0.75 },
];

function findExternalBgm() {
  if (NO_BGM) return null;
  const candidates = [
    args.bgm,
    'assets/audio/cynthia_theme.mp3',
    'assets/audio/cynthia_theme.wav',
    'assets/audio/cynthia_theme.ogg',
    'assets/audio/platinum_bgm.mp3',
    'assets/audio/dpp_bgm.mp3',
    'assets/audio/sfx/dpp_bgm.mp3',
  ].filter(Boolean);
  for (const rel of candidates) {
    const full = path.resolve(ROOT_DIR, rel);
    if (fs.existsSync(full) && fs.statSync(full).size > 4096) return full;
  }
  return null;
}

function findGameSfxFile(slot) {
  const names = SFX_FILE_MAP[slot] || [];
  for (const dir of SFX_DIRS) {
    for (const fname of names) {
      const p = path.join(dir, fname);
      if (fs.existsSync(p) && fs.statSync(p).size > 256) return p;
    }
  }
  return null;
}

// =========================================================================
// SUB-RUMBLE + FALLBACK BED (Layers seismic bass on EQ & fills any missing cue)
// =========================================================================
function generateAccentBedWav(wavPath, durationSec, missingCues) {
  const SR = 48000;
  const totalSamples = Math.ceil(durationSec * SR);
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);

  let seed = 0x51a07c;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const mix = (idx, val, pan = 0) => {
    if (idx < 0 || idx >= totalSamples) return;
    const p = (Math.max(-1, Math.min(1, pan)) + 1) * 0.5;
    L[idx] += val * Math.cos(p * Math.PI * 0.5);
    R[idx] += val * Math.sin(p * Math.PI * 0.5);
  };
  const osc = (w, ph) => {
    const p = ph - Math.floor(ph);
    if (w === 'square') return p < 0.5 ? 1 : -1;
    if (w === 'triangle') return 1 - 4 * Math.abs(p - 0.5);
    if (w === 'saw') return 2 * p - 1;
    return Math.sin(p * Math.PI * 2);
  };
  const addTone = (t0, dur, f0, f1, amp, wave = 'sine', pan = 0, atk = 0.005, rel = 0.05) => {
    const i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
    const aN = Math.max(1, Math.floor(atk * SR)), rN = Math.max(1, Math.floor(rel * SR));
    let ph = 0;
    for (let i = 0; i < len; i++) {
      ph += (f0 * Math.pow(Math.max(1, f1) / Math.max(1, f0), i / len)) / SR;
      const env = i < aN ? i / aN : i > len - rN ? Math.max(0, (len - i) / rN) : 1;
      mix(i0 + i, osc(wave, ph) * amp * env, pan);
    }
  };
  const addNoise = (t0, dur, amp, pan = 0, lp = 0.25, atk = 0.005, rel = 0.08) => {
    const i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
    const aN = Math.max(1, Math.floor(atk * SR)), rN = Math.max(1, Math.floor(rel * SR));
    let prev = 0;
    for (let i = 0; i < len; i++) {
      prev += lp * ((rand() * 2 - 1) - prev);
      const env = i < aN ? i / aN : i > len - rN ? Math.max(0, (len - i) / rN) : 1;
      mix(i0 + i, prev * amp * env, pan);
    }
  };

  // Subtle low-end seismic sub-rumble layered under Rock Smash.wav for both Earthquakes
  for (const slamT of [9.62, 17.35]) {
    addTone(slamT, 0.72, 95, 26, 0.42, 'sine', 0, 0.004, 0.52);
    addNoise(slamT, 1.05, 0.30, 0, 0.07, 0.01, 0.55);
  }

  // Fill only missing slots (like ice_beam and low_hp)
  for (const c of missingCues) {
    if (c.slot === 'ice_beam') {
      for (let k = 0; k < 5; k++) addTone(c.t - 0.28 + k * 0.05, 0.22, 920 + k * 240, 1480 + k * 260, 0.11, 'sine', -0.4, 0.005, 0.14);
      addTone(c.t, 1.25, 1320, 980, 0.16, 'saw', 0, 0.02, 0.28);
      addTone(c.t, 1.25, 1980, 1580, 0.14, 'triangle', 0, 0.02, 0.28);
      addNoise(c.t, 1.25, 0.24, 0, 0.68, 0.02, 0.28);
      [1318.5, 1760, 2093, 2637].forEach((f, idx) => addTone(c.t + 0.25 + idx * 0.022, 0.42, f, f * 0.96, 0.12, 'triangle', 0.4, 0.003, 0.32));
    } else if (c.slot === 'low_hp') {
      for (let k = 0; k < 2; k++) {
        addTone(c.t + k * 0.40, 0.10, 1046.5, 1046.5, 0.11, 'square', c.pan, 0.003, 0.015);
        addTone(c.t + k * 0.40 + 0.12, 0.10, 880.0, 880.0, 0.11, 'square', c.pan, 0.003, 0.015);
      }
    }
  }

  const dataBytes = totalSamples * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataBytes, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < totalSamples; i++) {
    buf.writeInt16LE(Math.round(Math.tanh(L[i]) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.tanh(R[i]) * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(wavPath, buf);
}

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const relPath = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      const fullPath = path.resolve(rootDir, relPath);
      if (!fullPath.startsWith(rootDir) || !fs.existsSync(fullPath)) { res.writeHead(404); res.end('Not found'); return; }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` }));
  });
}

function writeFrame(stream, buffer) {
  return new Promise((resolve, reject) => {
    stream.once('error', reject);
    if (stream.write(buffer)) { stream.off('error', reject); resolve(); }
    else stream.once('drain', () => { stream.off('error', reject); resolve(); });
  });
}

async function main() {
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });

  const externalBgm = findExternalBgm();
  const realCues = [], missingCues = [], foundMap = new Map(), missingSlots = new Set();

  for (const cue of SFX_CUES) {
    if (cue.t >= DURATION) continue;
    const file = findGameSfxFile(cue.slot);
    if (file) {
      realCues.push({ ...cue, file });
      foundMap.set(cue.slot, path.basename(file));
    } else {
      missingCues.push(cue);
      missingSlots.add(cue.slot);
    }
  }

  console.log('--- V9.2 Audio Plan ---');
  console.log(`BGM: ${externalBgm ? path.relative(ROOT_DIR, externalBgm) : 'None found (drop dpp_bgm.mp3 or cynthia_theme.mp3 in assets/audio/)'}`);
  console.log(`Real Game SFX (${foundMap.size} slots): ${[...foundMap.entries()].map(([k, v]) => `${k}=${v}`).join(', ')}`);
  if (missingSlots.size > 0) console.log(`Synth Accent Slots (${missingSlots.size}): ${[...missingSlots].join(', ')}`);

  const tempWav = path.resolve(path.dirname(OUT_FILE), '_v9_2_bed.wav');
  generateAccentBedWav(tempWav, DURATION, missingCues);

  const { server, url } = await startStaticServer(ROOT_DIR);
  console.log(`Rendering ${TOTAL_FRAMES} frames (${width}x${height} @ ${FPS}fps) -> ${OUT_FILE}`);

  const ffmpegArgs = ['-y', '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(FPS), '-i', '-', '-i', tempWav];
  const filterParts = [], mixInputs = ['[1:a]'];
  let nextIdx = 2;

  if (externalBgm) {
    const fadeStart = Math.max(0, DURATION - 1.3).toFixed(2);
    ffmpegArgs.push('-stream_loop', '-1', '-i', externalBgm);
    const bgmIdx = nextIdx++;
    const duckExpr = `${BGM_VOLUME}*(1-0.42*(between(t,8.45,9.40)+between(t,12.30,13.25)+between(t,16.25,17.15)))`;
    filterParts.push(
      `[${bgmIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${DURATION},asetpts=PTS-STARTPTS,volume='${duckExpr}':eval=frame,afade=t=in:st=0:d=0.25,afade=t=out:st=${fadeStart}:d=1.3[bgm]`
    );
    mixInputs.push('[bgm]');
  }

  realCues.forEach((cue, i) => {
    ffmpegArgs.push('-i', cue.file);
    const idx = nextIdx++;
    const delayMs = Math.max(0, Math.round(cue.t * 1000));
    const p = (Math.max(-1, Math.min(1, cue.pan || 0)) + 1) * 0.5;
    const lGain = Math.cos(p * Math.PI * 0.5).toFixed(3);
    const rGain = Math.sin(p * Math.PI * 0.5).toFixed(3);
    const trimDur = cue.maxDur || 2.0;
    const fadeOutSt = Math.max(0, trimDur - 0.1).toFixed(2);
    const pitchFilter = cue.pitchDown ? ',asetrate=48000*0.78,aresample=48000' : '';

    filterParts.push(
      `[${idx}:a]aresample=48000${pitchFilter},aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${trimDur},asetpts=PTS-STARTPTS,afade=t=out:st=${fadeOutSt}:d=0.1,volume=${cue.vol},pan=stereo|c0=${lGain}*c0|c1=${rGain}*c1,adelay=${delayMs}|${delayMs}[sfx${i}]`
    );
    mixInputs.push(`[sfx${i}]`);
  });

  if (mixInputs.length === 1) {
    ffmpegArgs.push('-map', '0:v:0', '-map', '1:a:0');
  } else {
    filterParts.push(`${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]`);
    ffmpegArgs.push('-filter_complex', filterParts.join(';'), '-map', '0:v:0', '-map', '[aout]');
  }

  ffmpegArgs.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', OUT_FILE);

  const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffmpegLog = '';
  ffmpeg.stderr.on('data', (c) => { ffmpegLog += c.toString(); });
  const ffmpegDone = new Promise((res, rej) => {
    ffmpeg.on('error', rej);
    ffmpeg.on('close', (code) => (code === 0 ? res() : rej(new Error(`FFmpeg exited with code ${code}:\n${ffmpegLog}`))));
  });

  const browser = await chromium.launch({
    channel: 'chromium', headless: true,
    args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  try {
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
    page.on('pageerror', (err) => { throw new Error(`Browser pageerror: ${err.message}`); });
    page.on('console', (msg) => { if (msg.type() === 'error') console.error(`[browser] ${msg.text()}`); });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof window.__renderFrame === 'function', { timeout: 30000 });

    const startTime = Date.now();
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      await page.evaluate(([f, tot]) => new Promise((r) => { window.__renderFrame(f, tot); requestAnimationFrame(() => r()); }), [i, TOTAL_FRAMES]);
      await writeFrame(ffmpeg.stdin, await page.screenshot({ type: 'png' }));
      if ((i + 1) % 30 === 0 || i === TOTAL_FRAMES - 1) {
        process.stdout.write(`\rProgress: ${i + 1}/${TOTAL_FRAMES} (${(((i + 1) / TOTAL_FRAMES) * 100).toFixed(0)}%) - ${((Date.now() - startTime) / 1000).toFixed(1)}s`);
      }
    }

    process.stdout.write('\nMuxing H.264 + real Pokémon SFX...\n');
    ffmpeg.stdin.end();
    await ffmpegDone;
    console.log(`Done: ${OUT_FILE}`);
  } finally {
    await browser.close();
    server.close();
    if (fs.existsSync(tempWav)) fs.unlinkSync(tempWav);
  }
}

main().catch((err) => { console.error('\nRender failed:', err); process.exit(1); });