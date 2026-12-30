import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 4000);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

let building = false;
let pending = false;

function rebuild() {
  return new Promise((resolve) => {
    if (building) {
      pending = true;
      resolve();
      return;
    }
    building = true;
    execFile(process.execPath, [path.join(ROOT, 'site', 'build.mjs'), '--incremental'], (err, stdout, stderr) => {
      building = false;
      if (err) console.error(stderr || err.message);
      else if (stdout) process.stdout.write(stdout);
      if (pending) {
        pending = false;
        rebuild().then(resolve);
      } else {
        resolve();
      }
    });
  });
}

await rebuild();

const server = http.createServer((req, res) => {
  const reqUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(PUBLIC_DIR, reqUrl);

  if (filePath.endsWith('/') || !path.extname(filePath)) {
    const idx = path.join(filePath, 'index.html');
    if (fs.existsSync(idx)) filePath = idx;
  }

  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    const notFound = path.join(PUBLIC_DIR, '404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.existsSync(notFound) ? fs.readFileSync(notFound) : '404 Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`⚡ Cyber Blog live at http://127.0.0.1:${PORT}`);
  console.log('👀 Watching source/_posts and site/ for changes...');
});

let timer = null;
const scheduleRebuild = () => {
  clearTimeout(timer);
  timer = setTimeout(rebuild, 120);
};

for (const dir of ['source/_posts', 'site']) {
  const target = path.join(ROOT, dir);
  if (fs.existsSync(target)) {
    fs.watch(target, { recursive: true }, scheduleRebuild);
  }
}
