import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT_DIR = process.cwd();
const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [k, v] = arg.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  })
);

const OUT_FILE = path.resolve(ROOT_DIR, args.out || 'output/dragonite_hyper_beam_cutin.png');
const TRANSPARENT_BG = args.transparent === 'true';

const qs = new URLSearchParams();
for (const key of ['pokemonName', 'moveName', 'trainerName', 'primaryColor', 'accentColor', 'spritePath', 'closeupPath', 'flipSprite', 'flipCloseup']) {
  if (args[key] !== undefined) qs.set(key, args[key]);
}
if (TRANSPARENT_BG) qs.set('transparentBg', 'true');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = cleanUrl === '/' ? 'cutin-card.html' : cleanUrl.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT_DIR, rel);
  if (!fullPath.startsWith(ROOT_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${port}/cutin-card.html?${qs.toString()}`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__cutinReady === true, { timeout: 15000 });

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
await page.screenshot({ path: OUT_FILE, type: 'png', omitBackground: TRANSPARENT_BG });

await browser.close();
server.close();
console.log(`Generated Persona 5 cut-in card: ${OUT_FILE} (transparentBg=${TRANSPARENT_BG})`);
