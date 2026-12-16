import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const ALL_STEPS = [
  { step: 'intro',    dur: 6.0, out: 'output/brackets/00_bracket_intro.mp4' },
  { step: 'to_qf2',   dur: 4.5, out: 'output/brackets/01_to_qf2.mp4' },
  { step: 'to_qf3',   dur: 4.5, out: 'output/brackets/02_to_qf3.mp4' },
  { step: 'to_qf4',   dur: 4.5, out: 'output/brackets/03_to_qf4.mp4' },
  { step: 'to_sf1',   dur: 5.0, out: 'output/brackets/04_to_sf1.mp4' },
  { step: 'to_sf2',   dur: 4.5, out: 'output/brackets/05_to_sf2.mp4' },
  { step: 'to_final', dur: 5.5, out: 'output/brackets/06_to_final.mp4' },
  { step: 'champion', dur: 6.5, out: 'output/brackets/07_bracket_champion.mp4' },
];

function parseArgs() {
  const args = { all: false, step: null, dur: null, fps: 60, out: null, bgm: null };
  for (const a of process.argv.slice(2)) {
    if (a === '--all') args.all = true;
    else if (a.startsWith('--step=')) args.step = a.slice(7);
    else if (a.startsWith('--dur=')) args.dur = parseFloat(a.slice(6));
    else if (a.startsWith('--fps=')) args.fps = parseInt(a.slice(6), 10);
    else if (a.startsWith('--out=')) args.out = a.slice(6);
    else if (a.startsWith('--bgm=')) args.bgm = a.slice(6);
  }
  return args;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.png':  'image/png',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.json': 'application/json',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const rel = cleanUrl === '/' ? 'bracket.html' : cleanUrl.replace(/^\/+/, '');
      const fullPath = path.join(ROOT, rel);
      if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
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
      resolve({ server, port });
    });
  });
}

async function renderClip(browser, port, job, fps, bgmPath) {
  const outPath = path.resolve(ROOT, job.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const url = `http://127.0.0.1:${port}/bracket.html?step=${job.step}&dur=${job.dur}&render=1`;
  await page.goto(url, { waitUntil: 'domcontentloaded' });

  // Wait for all sprite images to finish decoding + bounded font wait (offline-safe)
  await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((res) => { img.onload = res; img.onerror = res; })
      )
    );
    await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 800))]);
  });

  const totalFrames = Math.round(job.dur * fps);
  console.log(`\n=== Rendering ${job.out} (${job.step}, ${job.dur}s, ${totalFrames} frames @ ${fps}fps, pipe=mjpeg) ===`);

  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-r', String(fps),
    '-i', '-',
  ];

  const hasBgm = bgmPath && fs.existsSync(path.resolve(ROOT, bgmPath));
  if (hasBgm) {
    ffArgs.push(
      '-stream_loop', '-1',
      '-i', path.resolve(ROOT, bgmPath),
      '-t', String(job.dur),
      '-af', `volume=0.22,afade=t=in:st=0:d=0.4,afade=t=out:st=${Math.max(0, job.dur - 0.8)}:d=0.8`,
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest'
    );
  }

  ffArgs.push(
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '16',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    outPath
  );

  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', (d) => { ffErr += d.toString(); });

  for (let f = 0; f < totalFrames; f++) {
    await page.evaluate(([fi, tf]) => window.__renderFrame(fi, tf), [f, totalFrames]);
    const buf = await page.screenshot({ type: 'jpeg', quality: 96 });
    if (!ff.stdin.write(buf)) {
      await new Promise((res) => ff.stdin.once('drain', res));
    }
    if ((f + 1) % 30 === 0 || f === totalFrames - 1) {
      process.stdout.write(`\r  Frame ${f + 1}/${totalFrames} (${Math.round(((f + 1) / totalFrames) * 100)}%)`);
    }
  }

  ff.stdin.end();
  const code = await new Promise((res) => ff.on('close', res));
  await page.close();

  if (code !== 0) {
    console.error(`\nFFmpeg failed for ${job.out}:\n${ffErr}`);
    process.exit(1);
  }
  console.log(`\n  Done: ${outPath}`);
}

async function main() {
  const args = parseArgs();
  let jobs = [];

  if (args.all || !args.step) {
    jobs = ALL_STEPS;
  } else {
    const preset = ALL_STEPS.find((s) => s.step === args.step);
    jobs = [{
      step: args.step,
      dur: args.dur || preset?.dur || 4.5,
      out: args.out || preset?.out || `output/brackets/${args.step}.mp4`,
    }];
  }

  const { server, port } = await startStaticServer();
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });

  try {
    for (const job of jobs) {
      await renderClip(browser, port, job, args.fps, args.bgm);
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('\nAll bracket transition clips rendered!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});