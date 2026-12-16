import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('C:\\hd2d-arena\\package.json');
const { chromium } = require('playwright');

const ROOT = 'C:\\hd2d-arena';
const OUT_DIR = 'C:\\hd2d-arena\\output\\vs_concepts_v3';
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
  const filePath = path.join(ROOT, urlPath === '/' ? 'scratch/vs_10_v3.html' : urlPath.replace(/^\/+/, ''));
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
  '11_tarot_arcana',
  '12_f1_starting_grid',
  '13_imax_cinema_poster',
  '14_grandmaster_chess',
  '15_retro_ds_console',
  '16_spiderverse_comic',
  '17_stadium_jumbotron',
  '18_monochrome_liquid_gold',
  '19_heraldic_war_banners',
  '20_playoffs_split_shutter',
];

for (let i = 0; i < names.length; i++) {
  await page.goto(`http://127.0.0.1:${port}/scratch/vs_10_v3.html?style=${11 + i}`, { waitUntil: 'networkidle' });
  const out = path.join(OUT_DIR, `${names[i]}.png`);
  await page.screenshot({ path: out, type: 'png' });
  console.log(`Rendered ${names[i]}.png`);
}

await browser.close();
server.close();
