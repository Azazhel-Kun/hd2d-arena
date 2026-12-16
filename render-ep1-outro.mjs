import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT_DIR = process.cwd();
const BASE_DURATION = 68.598;

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [k, v] = arg.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  })
);

const AUDIO_ARG = args['no-audio'] === 'true' ? null : (args.audio || 'assets/audio/outro_script.mp3');
const AUDIO_PATH = AUDIO_ARG ? path.resolve(ROOT_DIR, AUDIO_ARG) : null;
const HAS_AUDIO = Boolean(AUDIO_PATH && fs.existsSync(AUDIO_PATH));

function probeAudioDuration(filePath) {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
      { encoding: 'utf8' }
    ).trim();
    const val = Number(out);
    return Number.isFinite(val) && val > 5 ? Number(val.toFixed(3)) : null;
  } catch {
    return null;
  }
}

const PROBED_DUR = !args.duration && HAS_AUDIO ? probeAudioDuration(AUDIO_PATH) : null;
const FULL_DURATION = Number(args.duration || PROBED_DUR || BASE_DURATION);
const T_SCALE = FULL_DURATION / BASE_DURATION;

const FPS = Number(args.fps || 60);
const START_SEC = Math.max(0, Number(args.start || 0));
const END_SEC = Math.min(FULL_DURATION, Number(args.end || FULL_DURATION));
const CLIP_DURATION = Math.max(0.1, Number((END_SEC - START_SEC).toFixed(3)));
const TOTAL_FRAMES = Math.round(FPS * CLIP_DURATION);
const OUT_FILE = path.resolve(ROOT_DIR, args.out || 'output/ep1_04_closing.mp4');

const BGM_ARG = args['no-bgm'] === 'true' ? null : (args.bgm || 'assets/audio/intro_bgm.wav');
const BGM_PATH = BGM_ARG ? path.resolve(ROOT_DIR, BGM_ARG) : null;
const HAS_BGM = Boolean(BGM_PATH && fs.existsSync(BGM_PATH));
const BGM_VOL = Number(args['bgm-vol'] || (HAS_AUDIO ? 0.058 : 0.14));

const USE_LOSSLESS_PIPE = args['lossless-pipe'] === 'true';
const PIPE_VCODEC = USE_LOSSLESS_PIPE ? 'png' : 'mjpeg';
const SHOT_OPTS = USE_LOSSLESS_PIPE ? { type: 'png' } : { type: 'jpeg', quality: 96 };

const SFX_FILES = {
  cursor: 'assets/audio/sfx/GUI sel cursor.wav',
  confirm: 'assets/audio/sfx/GUI sel decision.wav',
  swoosh: 'assets/audio/sfx/se_gui_battle_swoosh.wav',
  flip: 'assets/audio/sfx/se_gui_trainercard_flip.wav',
  open: 'assets/audio/sfx/se_gui_vsrecorder_open.wav',
  tick: 'assets/audio/sfx/se_gui_vsrecorder_cursor.wav',
  ready: 'assets/audio/sfx/se_gui_battle_ready.wav',
  page: 'assets/audio/sfx/se_townmap_page.wav',
  buzzer: 'assets/audio/sfx/GUI sel buzzer.wav',
  victory: 'assets/audio/sfx/Evolution success.wav',
};

// Exact audio-synced motion/hover SFX cues (base 68.598s = outro_script.mp3, auto-scaled by T_SCALE)
const BASE_SFX_CUES = [
  // Scene 1A: Live Milotic 5-KO Montage cuts (0.00-8.55s) + Clutch Katana Slash (6.55s)
  { t: 0.08, slot: 'swoosh', vol: 0.18, pan: 0.0 },
  { t: 1.71, slot: 'tick', vol: 0.15, pan: -0.25 },
  { t: 3.42, slot: 'tick', vol: 0.15, pan: 0.25 },
  { t: 5.13, slot: 'tick', vol: 0.16, pan: -0.2 },
  { t: 6.55, slot: 'swoosh', vol: 0.22, pan: 0.0 },
  { t: 6.84, slot: 'confirm', vol: 0.22, pan: 0.15 },

  // Scene 1B: MVP Spotlight Card (8.55-13.45s)
  { t: 8.55, slot: 'open', vol: 0.19, pan: 0.0 },
  { t: 9.05, slot: 'cursor', vol: 0.16, pan: -0.3 },
  { t: 10.45, slot: 'cursor', vol: 0.16, pan: 0.0 },
  { t: 11.80, slot: 'confirm', vol: 0.18, pan: 0.3 },

  // Scene 2: The 3 Turning Points (13.45-37.25s)
  { t: 13.48, slot: 'page', vol: 0.18, pan: 0.0 },
  { t: 15.75, slot: 'cursor', vol: 0.17, pan: -0.45 },
  { t: 20.90, slot: 'cursor', vol: 0.17, pan: 0.0 },
  { t: 27.15, slot: 'confirm', vol: 0.19, pan: 0.45 },

  // Scene 3: Bracket Advancement + 3-Beat Camera (37.25-52.45s)
  { t: 37.25, slot: 'open', vol: 0.18, pan: 0.0 },
  { t: 37.60, slot: 'swoosh', vol: 0.15, pan: -0.35 },
  { t: 39.30, slot: 'buzzer', vol: 0.17, pan: -0.45 },
  { t: 41.00, slot: 'swoosh', vol: 0.19, pan: -0.25 },
  { t: 42.35, slot: 'ready', vol: 0.22, pan: -0.1 },
  { t: 45.20, slot: 'swoosh', vol: 0.18, pan: -0.3 },
  { t: 48.00, slot: 'cursor', vol: 0.17, pan: -0.35 },
  { t: 50.10, slot: 'confirm', vol: 0.18, pan: -0.2 },

  // Scene 4: QF2 Teaser (Steven vs. Diantha) + CTA (52.45-68.60s)
  { t: 52.45, slot: 'swoosh', vol: 0.22, pan: 0.0 },
  { t: 52.68, slot: 'ready', vol: 0.20, pan: 0.0 },
  { t: 54.35, slot: 'cursor', vol: 0.15, pan: 0.35 },
  { t: 56.25, slot: 'cursor', vol: 0.15, pan: -0.35 },
  { t: 57.75, slot: 'cursor', vol: 0.15, pan: 0.35 },
  { t: 62.45, slot: 'tick', vol: 0.16, pan: -0.15 },
  { t: 64.10, slot: 'confirm', vol: 0.19, pan: 0.25 },
];

const MOTION_SFX_CUES = BASE_SFX_CUES.map((c) => ({ ...c, t: Number((c.t * T_SCALE).toFixed(3)) }));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = cleanUrl === '/' ? 'ep1_outro.html' : cleanUrl.replace(/^\/+/, '');
      const fullPath = path.resolve(rootDir, rel);
      if (!fullPath.startsWith(rootDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/ep1_outro.html?render=1&dur=${FULL_DURATION}` });
    });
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

function buildMotionSfxBedWav(outWavPath, startSec, clipDur) {
  const SR = 48000;
  const totalSamples = Math.ceil(clipDur * SR);
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);

  const decodedCache = new Map();
  function loadPcm(relPath) {
    if (decodedCache.has(relPath)) return decodedCache.get(relPath);
    const full = path.resolve(ROOT_DIR, relPath);
    if (!fs.existsSync(full)) {
      decodedCache.set(relPath, null);
      return null;
    }
    const raw = execFileSync('ffmpeg', [
      '-v', 'error', '-i', full, '-f', 'f32le', '-ac', '1', '-ar', String(SR), 'pipe:1',
    ], { maxBuffer: 16 * 1024 * 1024 });
    const f32 = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 4));
    decodedCache.set(relPath, f32);
    return f32;
  }

  let mixedCount = 0;
  for (const cue of MOTION_SFX_CUES) {
    const relT = cue.t - startSec;
    if (relT < -0.05 || relT >= clipDur) continue;
    const relFile = SFX_FILES[cue.slot];
    if (!relFile) continue;
    const samples = loadPcm(relFile);
    if (!samples) continue;

    const i0 = Math.max(0, Math.round(relT * SR));
    const p = (Math.max(-1, Math.min(1, cue.pan || 0)) + 1) * 0.5;
    const gL = Math.cos(p * Math.PI * 0.5) * cue.vol;
    const gR = Math.sin(p * Math.PI * 0.5) * cue.vol;
    const maxLen = Math.min(samples.length, Math.round(1.4 * SR));
    const fadeStart = Math.max(0, maxLen - Math.round(0.06 * SR));

    for (let i = 0; i < maxLen; i++) {
      const idx = i0 + i;
      if (idx >= totalSamples) break;
      const env = i > fadeStart ? (maxLen - i) / (maxLen - fadeStart) : 1;
      const v = samples[i] * env;
      L[idx] += v * gL;
      R[idx] += v * gR;
    }
    mixedCount++;
  }

  const dataBytes = totalSamples * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < totalSamples; i++) {
    const sL = Math.max(-0.98, Math.min(0.98, L[i]));
    const sR = Math.max(-0.98, Math.min(0.98, R[i]));
    buf.writeInt16LE(Math.round(sL * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(sR * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(outWavPath, buf);
  return mixedCount;
}

async function main() {
  console.log('--- Episode 1 Closing Sequence Render Plan (Style 03 Manga Ink & Gold) ---');
  console.log(`Window: ${START_SEC}s -> ${END_SEC}s (${CLIP_DURATION}s @ ${FPS}fps, ${TOTAL_FRAMES} frames)`);
  console.log(`Voiceover: ${HAS_AUDIO ? `${path.relative(ROOT_DIR, AUDIO_PATH)} (Anti-Boom Broadcast EQ)` : 'None (BGM + Motion SFX only)'}`);
  console.log(`BGM Bed: ${HAS_BGM ? `${path.relative(ROOT_DIR, BGM_PATH)} (vol=${BGM_VOL})` : 'Disabled'}`);
  console.log(`Motion SFX Cues: ${MOTION_SFX_CUES.length} subtle UI/hover cues`);
  console.log(`Output: ${path.relative(ROOT_DIR, OUT_FILE)}`);

  if (args['dry-run'] === 'true') {
    console.log('Dry run complete. Ready to render Episode 1 Closing Sequence.');
    return;
  }

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  const tempSfxWav = path.resolve(path.dirname(OUT_FILE), `_outro_sfx_${Math.round(START_SEC)}_${Math.round(END_SEC)}.wav`);
  const sfxCount = buildMotionSfxBedWav(tempSfxWav, START_SEC, CLIP_DURATION);
  console.log(`Pre-mixed ${sfxCount} subtle motion/hover SFX cues -> ${path.basename(tempSfxWav)}`);

  const ffArgs = ['-y', '-f', 'image2pipe', '-vcodec', PIPE_VCODEC, '-framerate', String(FPS), '-i', '-'];
  const filterParts = [];
  const mixInputs = [];
  let nextIdx = 1;

  if (HAS_AUDIO) {
    ffArgs.push('-i', AUDIO_PATH);
    const idx = nextIdx++;
    const antiBoomChain = [
      'aresample=48000',
      'aformat=sample_fmts=fltp:channel_layouts=stereo',
      `atrim=start=${START_SEC}:end=${END_SEC}`,
      'asetpts=PTS-STARTPTS',
      'highpass=f=95',
      'equalizer=f=165:t=q:w=1.2:g=-5.0',
      'equalizer=f=290:t=q:w=1.3:g=-2.5',
      'equalizer=f=3200:t=q:w=1.1:g=2.4',
      'acompressor=threshold=-18dB:ratio=3:attack=8:release=120:makeup=2dB',
    ].join(',');
    filterParts.push(`[${idx}:a]${antiBoomChain}[vo]`);
    mixInputs.push('[vo]');
  }

  if (HAS_BGM) {
    ffArgs.push('-stream_loop', '-1', '-i', BGM_PATH);
    const idx = nextIdx++;
    const fadeIn = START_SEC <= 0.05 ? ',afade=t=in:st=0:d=0.6' : '';
    const fadeOut =
      END_SEC >= FULL_DURATION - 0.1
        ? `,afade=t=out:st=${Math.max(0, CLIP_DURATION - 1.5).toFixed(2)}:d=1.5`
        : '';
    filterParts.push(
      `[${idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=start=${START_SEC}:end=${END_SEC},asetpts=PTS-STARTPTS,volume=${BGM_VOL}${fadeIn}${fadeOut}[bgm]`
    );
    mixInputs.push('[bgm]');
  }

  if (sfxCount > 0 && fs.existsSync(tempSfxWav)) {
    ffArgs.push('-i', tempSfxWav);
    const idx = nextIdx++;
    filterParts.push(`[${idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[sfx]`);
    mixInputs.push('[sfx]');
  }

  if (mixInputs.length === 1) {
    ffArgs.push('-filter_complex', filterParts.join(';'), '-map', '0:v:0', '-map', mixInputs[0]);
  } else if (mixInputs.length > 1) {
    filterParts.push(
      `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.94[aout]`
    );
    ffArgs.push('-filter_complex', filterParts.join(';'), '-map', '0:v:0', '-map', '[aout]');
  } else {
    ffArgs.push('-map', '0:v:0');
  }

  ffArgs.push(
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p',
    ...(mixInputs.length > 0 ? ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest'] : []),
    '-movflags', '+faststart',
    OUT_FILE
  );

  const ffmpeg = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ffmpeg.stderr.on('data', (d) => { ffErr += d.toString(); });
  const ffDone = new Promise((res, rej) => {
    ffmpeg.on('error', rej);
    ffmpeg.on('close', (code) => (code === 0 ? res() : rej(new Error(`FFmpeg failed (${code}):\n${ffErr}`))));
  });

  const { server, url } = await startStaticServer(ROOT_DIR);
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    await context.route('**/*', (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.startsWith('http://127.0.0.1:') || reqUrl.startsWith('data:') || reqUrl.startsWith('blob:')) {
        return route.continue();
      }
      return route.abort();
    });

    const page = await context.newPage();
    page.on('pageerror', (err) => { throw new Error(`Browser pageerror: ${err.message}`); });

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.__renderFrameSec === 'function' && window.__animReady === true, { timeout: 30000 });
    await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((res) => { img.onload = res; img.onerror = res; })
        )
      );
    });

    const t0 = Date.now();
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const sec = START_SEC + i / FPS;
      await page.evaluate(async (s) => {
        window.__renderFrameSec(s);
        const kImg = document.getElementById('ko-montage-img');
        if (kImg && !kImg.complete) {
          await new Promise((r) => { kImg.onload = r; kImg.onerror = r; });
        }
      }, sec);
      await writeFrame(ffmpeg.stdin, await page.screenshot(SHOT_OPTS));
      if ((i + 1) % 30 === 0 || i === TOTAL_FRAMES - 1) {
        process.stdout.write(
          `\rProgress: ${i + 1}/${TOTAL_FRAMES} (${(((i + 1) / TOTAL_FRAMES) * 100).toFixed(0)}%) - ${((Date.now() - t0) / 1000).toFixed(1)}s`
        );
      }
    }

    process.stdout.write('\nMuxing H.264 + Audio + Motion SFX...\n');
    ffmpeg.stdin.end();
    await ffDone;
    console.log(`Done: ${OUT_FILE}`);
  } finally {
    await browser.close();
    server.close();
    if (fs.existsSync(tempSfxWav)) fs.unlinkSync(tempSfxWav);
  }
}

main().catch((err) => {
  console.error('\nRender failed:', err);
  process.exit(1);
});
