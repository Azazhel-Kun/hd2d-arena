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

const EP = args.ep || 'ep1';
const OUT_FILE = path.resolve(ROOT_DIR, args.out || `output/${EP}_thumbnail.png`);
const YT_JPG_FILE = path.resolve(ROOT_DIR, args['yt-out'] || `output/${EP}_thumbnail_yt.jpg`);
const HOOK = args.hook ? `&hook=${encodeURIComponent(args.hook)}` : '';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = cleanUrl === '/' ? 'thumbnail.html' : cleanUrl.replace(/^\/+/, '');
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

const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${port}/thumbnail.html?ep=${encodeURIComponent(EP)}${HOOK}`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__thumbReady === true, { timeout: 15000 });

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
await page.screenshot({ path: OUT_FILE, type: OUT_FILE.toLowerCase().endsWith('.jpg') ? 'jpeg' : 'png' });

// Also render YouTube-native 1280x720 high-quality JPEG (<2MB upload spec!)
const ytPage = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await ytPage.goto(`http://127.0.0.1:${port}/thumbnail.html?ep=${encodeURIComponent(EP)}${HOOK}`, { waitUntil: 'networkidle' });
await ytPage.waitForFunction(() => window.__thumbReady === true, { timeout: 15000 });
await ytPage.evaluate(() => {
  document.body.style.transformOrigin = 'top left';
  document.body.style.transform = 'scale(0.6666667)';
});
await ytPage.waitForTimeout(50);
await ytPage.screenshot({ path: YT_JPG_FILE, type: 'jpeg', quality: 92 });

await browser.close();
server.close();
const pngKb = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
const jpgKb = (fs.statSync(YT_JPG_FILE).size / 1024).toFixed(1);
console.log(`Generated 1080p PNG: ${OUT_FILE} (${pngKb} KB)`);
console.log(`Generated YouTube 720p JPG: ${YT_JPG_FILE} (${jpgKb} KB)`);
