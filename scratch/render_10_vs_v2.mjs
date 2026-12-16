import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('C:\\hd2d-arena\\package.json');
const { chromium } = require('playwright');

const ROOT = 'C:\\hd2d-arena';
const OUT_DIR = 'C:\\hd2d-arena\\output\\vs_concepts_v2';
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const filePath = path.join(ROOT, urlPath === '/' ? 'scratch/vs_10_v2.html' : urlPath.replace(/^\/+/, ''));
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

const names = [
  '01_worlds_broadcast',
  '02_elemental_vortex',
  '03_japanese_byobu',
  '04_ppv_tale_of_tape',
  '05_smash_paint_splash',
  '06_swiss_editorial',
  '07_p5_showtime_collage',
  '08_hd2d_octopath_diorama',
  '09_neon_tokyo_billboard',
  '10_monolith_pillars',
];

for (let i = 1; i <= 10; i++) {
  await page.goto(`http://127.0.0.1:${port}/scratch/vs_10_v2.html?style=${i}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__ready === true, { timeout: 15000 });
  const out = path.join(OUT_DIR, `${names[i - 1]}.png`);
  await page.screenshot({ path: out, type: 'png' });
  console.log(`Rendered ${names[i - 1]}.png`);
}

await browser.close();
server.close();
