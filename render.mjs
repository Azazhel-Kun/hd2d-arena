import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { compileBattle } from './src/timeline.js';

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [k, v] = arg.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  })
);

const ROOT_DIR = process.cwd();
const BATTLE_ARG = args.battle || 'battles/qf4_garchomp_vs_haxorus.json';
const BATTLE_FULL = path.resolve(ROOT_DIR, BATTLE_ARG);
if (!fs.existsSync(BATTLE_FULL)) {
  console.error(`Battle JSON not found: ${BATTLE_FULL}`);
  process.exit(1);
}

const rawBattle = JSON.parse(fs.readFileSync(BATTLE_FULL, 'utf8'));
const compiledBattle = compileBattle(rawBattle);
const BATTLE_REL = path.relative(ROOT_DIR, BATTLE_FULL).split(path.sep).join('/');

const ASPECT = args.aspect || '16:9';
const FPS = Number(args.fps || 60);
const FULL_DURATION = Number(args.duration || compiledBattle.durationSec || 25);
const START_SEC = Math.max(0, Number(args.start || 0));
const END_SEC = Math.min(FULL_DURATION, Number(args.end || FULL_DURATION));
const CLIP_DURATION = Math.max(0.1, Number((END_SEC - START_SEC).toFixed(3)));
const TOTAL_FRAMES = Math.round(FPS * CLIP_DURATION);
const IS_SLICE = START_SEC > 0.001 || END_SEC < FULL_DURATION - 0.001;

const OUT_FILE = path.resolve(args.out || `output/${compiledBattle.id}.mp4`);
const NO_BGM = args['no-bgm'] === 'true';
const BGM_VOLUME = Number(args['bgm-vol'] || 0.34);

const SFX_DIRS = [
  path.resolve(ROOT_DIR, 'assets/audio/sfx'),
  path.resolve(ROOT_DIR, 'assets/audio'),
];

const { width, height } =
  ASPECT === '9:16' ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 };

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
};

// =========================================================================
// EXACT FILENAME MAPPING TO LOCAL SFX PACK (1v1 + 6v6 Episode 1 Cries)
// =========================================================================
const SFX_FILE_MAP = {
  ball_throw:     ['Battle throw.wav', 'ball_throw.mp3', 'ball_throw.wav'],
  ball_bounce:    ['Battle ball drop.wav'],
  ball_open:      ['Battle recall.wav', 'Battle jump to ball.wav'],
  cry_garchomp:   ['cry_garchomp.ogg', 'cry_garchomp.wav'],
  cry_empoleon:   ['cry_empoleon.ogg', 'cry_empoleon.wav'],
  cry_staraptor:  ['cry_staraptor.ogg', 'cry_staraptor.wav', 'cry_staravia.ogg'],
  cry_haxorus:    ['cry_haxorus.ogg', 'cry_haxorus.wav'],
  cry_milotic:    ['cry_milotic.ogg', 'cry_milotic.wav'],
  cry_dragonite:  ['cry_dragonite.ogg', 'cry_dragonite.wav'],
  cry_metagross:  ['cry_metagross.ogg', 'cry_metagross.wav'],
  cry_gardevoir:  ['cry_gardevoir.ogg', 'cry_gardevoir.wav'],
  cry_charizard:  ['cry_charizard.ogg', 'cry_charizard.wav'],
  cry_volcarona:  ['cry_volcarona.ogg', 'cry_volcarona.wav'],
  cry_gyarados:   ['cry_gyarados.ogg', 'cry_gyarados.wav'],
  cry_aerodactyl: ['cry_aerodactyl.ogg', 'cry_aerodactyl.wav'],
  cry_wailord:    ['cry_wailord.ogg', 'cry_wailord.wav'],
  cry_tentacruel: ['cry_tentacruel.ogg', 'cry_tentacruel.wav'],
  cry_ludicolo:   ['cry_ludicolo.ogg', 'cry_ludicolo.wav'],
  cry_whiscash:   ['cry_whiscash.ogg', 'cry_whiscash.wav'],
  ui_cursor:      ['GUI sel cursor.wav', 'se_gui_vsrecorder_cursor.wav'],
  ui_confirm:     ['GUI sel decision.wav', 'se_gui_choose.wav'],
  cutin:          ['se_gui_battle_swoosh.wav', 'Cut.wav'],
  dragon_rush:    ['se_gui_battle_swoosh.wav', 'Rock Smash.wav'],
  rock_smash:     ['Rock Smash.wav'],
  ice_beam:       ['ice_beam.wav', 'ice_beam.mp3', 'ice_beam.ogg'],
  thunder:        ['thunder.wav', 'thunder.ogg', 'thunder.mp3'],
  hit_normal:     ['Battle damage nor.wav'],
  hit_super:      ['Battle damage super.wav'],
  hit_crit:       ['Cut.wav', 'Battle damage nor.wav'],
  faint:          ['Pkmn faint.wav'],
  potion:         ['Pkmn healing.wav'],
  stat_up:        ['Pkmn exp full.wav', 'se_gui_battle_ready.wav'],
  sash_proc:      ['se_gui_battle_ready.wav', 'Item get.wav'],
  intimidate:     ['se_gui_battle_ready.wav', 'Battle damage weak.wav'],
  stat_drop:      ['Battle damage weak.wav', 'GUI sel cancel.wav'],
  victory_chime:  ['Evolution success.wav', 'Item get.wav'],
  low_hp:         ['low_hp.wav', 'low_hp.mp3', 'low_hp.ogg'],
};

// Slice timeline cues cleanly into [START_SEC, END_SEC]
const SFX_CUES = compiledBattle.sfxCues
  .filter((c) => c.t >= START_SEC - 0.001 && c.t < END_SEC)
  .map((c) => ({ ...c, t: Math.max(0, Number((c.t - START_SEC).toFixed(3))) }));

const CUTIN_DUCK_WINDOWS = compiledBattle.cutinDuckWindows
  .map(([s, e]) => [Math.max(0, s - START_SEC), Math.min(CLIP_DURATION, e - START_SEC)])
  .filter(([s, e]) => e > s);

const RUMBLE_TIMES = compiledBattle.rumbleTimes
  .filter((t) => t >= START_SEC && t < END_SEC)
  .map((t) => t - START_SEC);

const WEATHER_WINDOWS = (compiledBattle.weatherTimeline || [])
  .map((w) => ({
    type: w.type,
    start: Math.max(0, w.startSec - START_SEC),
    end: Math.min(CLIP_DURATION, w.endSec - START_SEC),
    onsetInClip: w.startSec >= START_SEC && w.startSec < END_SEC,
  }))
  .filter((w) => w.end > w.start);

function findExternalBgm() {
  if (NO_BGM) return null;
  const candidates = [
    args.bgm,
    compiledBattle.bgmFile ? `assets/audio/${compiledBattle.bgmFile}` : null,
    compiledBattle.bgmFile ? `assets/audio/sfx/${compiledBattle.bgmFile}` : null,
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

function buildDuckExpr(baseVol, windows) {
  if (!windows || windows.length === 0) return String(baseVol);
  const terms = windows.map(([s, e]) => `between(t,${s.toFixed(2)},${e.toFixed(2)})`).join('+');
  return `${baseVol}*(1-0.42*min(1,${terms}))`;
}

// =========================================================================
// SUB-RUMBLE + AMBIENT RAIN BED + FALLBACK SYNTH CUES
// =========================================================================
function generateAccentBedWav(wavPath, durationSec, missingCues, rumbleTimes, weatherWindows) {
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
    const i0 = Math.floor(t0 * SR);
    const len = Math.floor(dur * SR);
    const aN = Math.max(1, Math.floor(atk * SR));
    const rN = Math.max(1, Math.floor(rel * SR));
    let ph = 0;
    for (let i = 0; i < len; i++) {
      ph += (f0 * Math.pow(Math.max(1, f1) / Math.max(1, f0), i / len)) / SR;
      const env = i < aN ? i / aN : i > len - rN ? Math.max(0, (len - i) / rN) : 1;
      mix(i0 + i, osc(wave, ph) * amp * env, pan);
    }
  };
  const addNoise = (t0, dur, amp, pan = 0, lp = 0.25, atk = 0.005, rel = 0.08) => {
    const i0 = Math.floor(t0 * SR);
    const len = Math.floor(dur * SR);
    const aN = Math.max(1, Math.floor(atk * SR));
    const rN = Math.max(1, Math.floor(rel * SR));
    let prev = 0;
    for (let i = 0; i < len; i++) {
      prev += lp * (rand() * 2 - 1 - prev);
      const env = i < aN ? i / aN : i > len - rN ? Math.max(0, (len - i) / rN) : 1;
      mix(i0 + i, prev * amp * env, pan);
    }
  };

  // Ambient stereo rain patter during active Rain Dance weather windows
  for (const w of weatherWindows) {
    if (w.type !== 'rain') continue;
    const i0 = Math.floor(w.start * SR);
    const i1 = Math.min(totalSamples, Math.floor(w.end * SR));
    const fadeN = Math.floor(0.75 * SR);
    let lpL = 0;
    let lpR = 0;
    let hpL = 0;
    let hpR = 0;
    for (let i = i0; i < i1; i++) {
      const envIn = Math.min(1, (i - i0) / Math.max(1, fadeN));
      const envOut = Math.min(1, (i1 - i) / Math.max(1, fadeN));
      const env = Math.min(envIn, envOut);
      lpL += 0.28 * (rand() * 2 - 1 - lpL);
      lpR += 0.28 * (rand() * 2 - 1 - lpR);
      hpL += 0.025 * (lpL - hpL);
      hpR += 0.025 * (lpR - hpR);
      L[i] += (lpL - hpL) * 0.075 * env;
      R[i] += (lpR - hpR) * 0.075 * env;
    }
    if (w.onsetInClip) {
      addNoise(w.start, 1.35, 0.22, 0, 0.055, 0.08, 0.9);
      addTone(w.start + 0.05, 0.9, 82, 34, 0.2, 'sine', 0, 0.06, 0.65);
    }
  }

  for (const slamT of rumbleTimes) {
    if (slamT >= 0 && slamT < durationSec) {
      addTone(slamT, 0.72, 95, 26, 0.42, 'sine', 0, 0.004, 0.52);
      addNoise(slamT, 1.05, 0.3, 0, 0.07, 0.01, 0.55);
    }
  }

  for (const c of missingCues) {
    if (c.slot === 'ice_beam') {
      for (let k = 0; k < 5; k++) addTone(c.t - 0.28 + k * 0.05, 0.22, 920 + k * 240, 1480 + k * 260, 0.11, 'sine', -0.4, 0.005, 0.14);
      addTone(c.t, 1.25, 1320, 980, 0.16, 'saw', 0, 0.02, 0.28);
      addTone(c.t, 1.25, 1980, 1580, 0.14, 'triangle', 0, 0.02, 0.28);
      addNoise(c.t, 1.25, 0.24, 0, 0.68, 0.02, 0.28);
      [1318.5, 1760, 2093, 2637].forEach((f, idx) => addTone(c.t + 0.25 + idx * 0.022, 0.42, f, f * 0.96, 0.12, 'triangle', 0.4, 0.003, 0.32));
    } else if (c.slot === 'thunder') {
      addNoise(c.t, 0.95, 0.36, c.pan || 0, 0.48, 0.004, 0.55);
      addTone(c.t, 0.55, 140, 32, 0.36, 'saw', c.pan || 0, 0.005, 0.4);
      for (let k = 0; k < 6; k++) {
        addTone(c.t + k * 0.06, 0.09, 1800 + k * 210, 620, 0.12, 'square', (k % 2 ? 0.35 : -0.35), 0.002, 0.05);
      }
    } else if (c.slot === 'low_hp') {
      for (let k = 0; k < 2; k++) {
        addTone(c.t + k * 0.4, 0.1, 1046.5, 1046.5, 0.11, 'square', c.pan, 0.003, 0.015);
        addTone(c.t + k * 0.4 + 0.12, 0.1, 880.0, 880.0, 0.11, 'square', c.pan, 0.003, 0.015);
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
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      const relPath = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      const fullPath = path.resolve(rootDir, relPath);
      if (!fullPath.startsWith(rootDir) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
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
    if (stream.write(buffer)) {
      stream.off('error', reject);
      resolve();
    } else {
      stream.once('drain', () => {
        stream.off('error', reject);
        resolve();
      });
    }
  });
}

async function main() {
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });

  const externalBgm = findExternalBgm();
  const realCues = [];
  const missingCues = [];
  const foundMap = new Map();
  const missingSlots = new Set();

  for (const cue of SFX_CUES) {
    if (cue.t >= CLIP_DURATION) continue;
    const file = findGameSfxFile(cue.slot);
    if (file) {
      realCues.push({ ...cue, file });
      foundMap.set(cue.slot, path.basename(file));
    } else {
      missingCues.push(cue);
      missingSlots.add(cue.slot);
    }
  }

  console.log(`--- Tournament Battle Render Plan: ${compiledBattle.title} ---`);
  console.log(
    `Battle JSON: ${BATTLE_REL} | Arena: ${compiledBattle.arena} | Window: ${START_SEC}s -> ${END_SEC}s (${CLIP_DURATION}s @ ${FPS}fps, ${SFX_CUES.length} cues, ${WEATHER_WINDOWS.length} weather windows)`
  );
  console.log(`BGM: ${externalBgm ? path.relative(ROOT_DIR, externalBgm) : 'None found'}`);
  console.log(`Real Game SFX (${foundMap.size} slots): ${[...foundMap.entries()].map(([k, v]) => `${k}=${v}`).join(', ')}`);
  if (missingSlots.size > 0) console.log(`Synth Accent Slots (${missingSlots.size}): ${[...missingSlots].join(', ')}`);

  if (args['dry-run'] === 'true') {
    console.log(`Dry run complete. Target URL query: ?battle=${encodeURIComponent(BATTLE_REL)}`);
    return;
  }

  const sliceTag = IS_SLICE ? `_${Math.round(START_SEC)}_${Math.round(END_SEC)}` : '';
  const tempWav = path.resolve(path.dirname(OUT_FILE), `_${compiledBattle.id}${sliceTag}_bed.wav`);
  generateAccentBedWav(tempWav, CLIP_DURATION, missingCues, RUMBLE_TIMES, WEATHER_WINDOWS);

  const { server, url } = await startStaticServer(ROOT_DIR);
  const targetUrl = `${url}?battle=${encodeURIComponent(BATTLE_REL)}`;
  console.log(`Rendering ${TOTAL_FRAMES} frames (${width}x${height} @ ${FPS}fps) from ${targetUrl} -> ${OUT_FILE}`);

  const ffmpegArgs = ['-y', '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(FPS), '-i', '-', '-i', tempWav];
  const filterParts = [];
  const mixInputs = ['[1:a]'];
  let nextIdx = 2;

  if (externalBgm) {
    ffmpegArgs.push('-stream_loop', '-1', '-i', externalBgm);
    const bgmIdx = nextIdx++;
    const duckExpr = buildDuckExpr(BGM_VOLUME, CUTIN_DUCK_WINDOWS);
    const fadeIn = START_SEC <= 0.01 ? ',afade=t=in:st=0:d=0.25' : '';
    const fadeOut =
      END_SEC >= FULL_DURATION - 0.1
        ? `,afade=t=out:st=${Math.max(0, CLIP_DURATION - 1.5).toFixed(2)}:d=1.5`
        : '';

    filterParts.push(
      `[${bgmIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=start=${START_SEC}:end=${END_SEC},asetpts=PTS-STARTPTS,volume='${duckExpr}':eval=frame${fadeIn}${fadeOut}[bgm]`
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

  ffmpegArgs.push(
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart',
    OUT_FILE
  );

  const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffmpegLog = '';
  ffmpeg.stderr.on('data', (c) => { ffmpegLog += c.toString(); });
  const ffmpegDone = new Promise((res, rej) => {
    ffmpeg.on('error', rej);
    ffmpeg.on('close', (code) => (code === 0 ? res() : rej(new Error(`FFmpeg exited with code ${code}:\n${ffmpegLog}`))));
  });

  const browser = await chromium.launch({
    channel: 'chromium',
    headless: true,
    args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  try {
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
    page.on('pageerror', (err) => { throw new Error(`Browser pageerror: ${err.message}`); });
    page.on('console', (msg) => { if (msg.type() === 'error') console.error(`[browser] ${msg.text()}`); });

    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof window.__renderFrame === 'function', { timeout: 45000 });

    const startTime = Date.now();
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const targetSec = START_SEC + i / FPS;
      await page.evaluate(
        ([sec, f, tot]) =>
          new Promise((r) => {
            if (typeof window.__renderFrameSec === 'function') window.__renderFrameSec(sec);
            else window.__renderFrame(f, tot);
            requestAnimationFrame(() => r());
          }),
        [targetSec, i, TOTAL_FRAMES]
      );
      await writeFrame(ffmpeg.stdin, await page.screenshot({ type: 'png' }));
      if ((i + 1) % 30 === 0 || i === TOTAL_FRAMES - 1) {
        process.stdout.write(
          `\rProgress: ${i + 1}/${TOTAL_FRAMES} (${(((i + 1) / TOTAL_FRAMES) * 100).toFixed(0)}%) - ${((Date.now() - startTime) / 1000).toFixed(1)}s`
        );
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