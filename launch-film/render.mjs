// Gemini Paper Studio Launch Film Renderer (Headless Chromium GPU, 1920x1080, parallel --jobs K)
// Usage:
//   node launch-film/render.mjs --vo vo-est
//   node launch-film/render.mjs --vo vo-est --stills 5,20,40 --sheet --out launch-film/preview/s
//   node launch-film/render.mjs --vo vo --pipe launch-film/exports/video-v1.mp4 --jobs 3 --preset fast --blur 4 --force
import { createRequire } from 'node:module';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LF = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(LF, '..');
const PS = path.join(ROOT, 'paper-studio');
const require = createRequire(path.join(ROOT, 'scripts/gtv2/package.json'));
const { chromium } = require('playwright-core');
const FF = path.join(ROOT, 'node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
const EXE = process.env.GT_CHROME || path.join(
  process.env.HOME,
  'Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
);

const argv = process.argv.slice(2);
const opt = (k, d) => {
  const i = argv.indexOf('--' + k);
  return i >= 0 ? argv[i + 1] : d;
};

if (opt('pipe') && !argv.includes('--force')) {
  const target = path.resolve(ROOT, opt('pipe'));
  if (existsSync(target)) {
    console.error(`[launch-render] ${opt('pipe')} exists — pass --force to overwrite`);
    process.exit(2);
  }
}

const film = opt('film', 'film.js');
const voDir = opt('vo', 'vo');
const FPS = Number(opt('fps', 30));
const PIPE = !!opt('pipe');
const JOBS = PIPE ? Math.max(1, Math.min(4, Math.round(Number(opt('jobs', process.env.RENDER_JOBS || 3))) || 1)) : 1;
const metaPath = () => {
  const m = opt('meta', 'sfx.json');
  return path.isAbsolute(m) ? m : path.join(LF, m);
};

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8',
};

const mapPath = (p) => {
  if (p.includes('..')) return null;
  if (p.startsWith('/lf/')) return path.join(LF, p.slice(4));
  if (p.startsWith('/assets/')) return path.join(ROOT, p.slice(1));
  if (p.startsWith('/ps/')) return path.join(PS, p.slice(4));
  if (p.startsWith('/gtv2/node_modules/')) return path.join(ROOT, 'scripts/gtv2', p.slice(6));
  return null;
};

async function openWorker() {
  const browser = await chromium.launch({
    executablePath: EXE,
    args: [
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--font-render-hinting=none',
      '--disable-lcd-text',
      '--force-color-profile=srgb',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
    ],
  });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.error('[console]', m.text().slice(0, 500));
  });

  await page.route('http://lf.local/**', async (route) => {
    const f = mapPath(decodeURIComponent(new URL(route.request().url()).pathname));
    if (!f) return route.fulfill({ status: 404, body: 'nf' });
    try {
      return route.fulfill({
        status: 200,
        body: await readFile(f),
        headers: { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' },
      });
    } catch {
      return route.fulfill({ status: 404, body: 'nf ' + f });
    }
  });

  await page.goto(`http://lf.local/lf/stage.html?film=${encodeURIComponent(film)}&vo=${encodeURIComponent(voDir)}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 180000 });
  const err = await page.evaluate(() => window.__error);
  if (err) {
    await browser.close();
    throw new Error(err);
  }
  const info = await page.evaluate(() => window.__info);
  const cdp = await page.context().newCDPSession(page);

  const shot = async () => {
    const r = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
    return Buffer.from(r.data, 'base64');
  };

  const seek = async (t) =>
    page.evaluate(async (ts) => {
      const dirty = window.__seek(ts);
      if (window.__waitImages) await window.__waitImages();
      return dirty;
    }, t);

  // Warm-up GPU compositor
  for (let i = 0; i < 2; i++) {
    await seek(i * 0.5);
    await shot();
  }
  await seek(0);
  return { browser, page, info, shot, seek };
}

const workers = await Promise.all(Array.from({ length: JOBS }, openWorker)).catch((e) => {
  console.error(String(e.message || e));
  process.exit(1);
});
const W0 = workers[0];
const info = W0.info;
const closeAll = () => Promise.all(workers.map((w) => w.browser.close().catch(() => {})));

try {
  if (argv.includes('--check') || opt('stills')) {
    const { seek, shot } = W0;
    let ts;
    if (opt('stills')) {
      ts = opt('stills').split(',').map(Number);
    } else {
      const every = Number(opt('every', 15));
      ts = [];
      for (let t = 1; t < info.duration; t += every) ts.push(+t.toFixed(2));
    }
    const prefix = path.resolve(ROOT, opt('out', 'launch-film/preview/s'));
    await mkdir(path.dirname(prefix), { recursive: true });
    const files = [];
    const t0 = Date.now();
    for (const t of ts) {
      const f = `${prefix}_${t.toFixed(2)}s.png`;
      await seek(t);
      await writeFile(f, await shot());
      files.push(f);
      console.log('still', path.relative(ROOT, f));
    }
    console.log(`${ts.length} stills in ${((Date.now() - t0) / 1000).toFixed(1)}s; duration ${info.duration.toFixed(2)}s`);

    if (argv.includes('--check') || argv.includes('--sheet')) {
      for (let i = 0; i < files.length; i += 12) {
        const grp = files.slice(i, i + 12);
        const out = `${prefix}_sheet${String(i / 12 + 1).padStart(2, '0')}.png`;
        const inputs = grp.flatMap((f) => ['-i', f]);
        const cols = 3;
        const rows = Math.ceil(grp.length / cols);
        const lay = grp.map((_, k) => `${(k % cols) * 640}_${Math.floor(k / cols) * 360}`).join('|');
        const fc =
          grp.map((_, k) => `[${k}:v]scale=640:360[v${k}]`).join(';') +
          ';' +
          grp.map((_, k) => `[v${k}]`).join('') +
          `xstack=inputs=${grp.length}:layout=${lay}:fill=black[o]`;
        await new Promise((res, rej) =>
          spawn(FF, ['-y', '-v', 'error', ...inputs, '-filter_complex', fc, '-map', '[o]', out], { stdio: 'inherit' }).on(
            'close',
            (c) => (c ? rej(new Error('sheet')) : res())
          )
        );
        console.log('sheet', path.relative(ROOT, out), rows, 'rows');
      }
    }
  } else if (PIPE) {
    const from = Number(opt('from', 0));
    const to = Number(opt('to', info.duration));
    const out = path.resolve(ROOT, opt('pipe'));
    await mkdir(path.dirname(out), { recursive: true });
    const n = Math.round((to - from) * FPS);

    const ff = spawn(
      FF,
      [
        '-y', '-loglevel', 'error',
        '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
        '-c:v', 'libx264', '-preset', opt('preset', 'fast'), '-crf', opt('crf', '21'), '-tune', opt('tune', 'animation'),
        '-x264-params', 'keyint=300:min-keyint=30:aq-mode=3', '-pix_fmt', 'yuv420p', '-threads', '4',
        '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart',
        out,
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] }
    );
    const ffDone = new Promise((r) => ff.on('close', r));
    const put = async (b) => {
      if (!ff.stdin.write(b)) await new Promise((r) => ff.stdin.once('drain', r));
    };

    const CH = JOBS === 1 ? n : Math.max(1, Math.round(Number(opt('chunk', 30))));
    const chunks = [];
    for (let s = 0; s < n; s += CH) chunks.push([s, Math.min(n, s + CH)]);
    const slot = Array.from({ length: n }, () => {
      let r;
      const p = new Promise((x) => (r = x));
      return { p, r };
    });
    let failed = null;
    let fail;
    const failP = new Promise((_, rej) => (fail = rej));
    failP.catch(() => {});

    let written = 0;
    const AHEAD = (JOBS + 1) * CH;
    let waiters = [];
    const wake = () => {
      const w = waiters;
      waiters = [];
      w.forEach((f) => f());
    };

    let nextChunk = 0;
    let caps = 0;
    async function run(W) {
      while (nextChunk < chunks.length && !failed) {
        const [s, e] = chunks[nextChunk++];
        while (s - written > AHEAD && !failed) await new Promise((r) => waiters.push(r));
        if (failed) return;
        for (let i = s; i < e; i++) {
          const t = from + i / FPS;
          await W.seek(t);
          const buf = await W.shot();
          caps++;
          slot[i].r(buf);
        }
      }
    }

    const t0 = Date.now();
    const runs = workers.map((W) => run(W).catch((e) => { failed = e; fail(e); wake(); }));
    try {
      for (let i = 0; i < n; i++) {
        const b = await Promise.race([slot[i].p, failP]);
        await put(b);
        slot[i] = null;
        written = i + 1;
        if (waiters.length) wake();
        if (i % 150 === 0) console.log(`frame ${i}/${n}  captured ${caps}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
      }
      await Promise.all(runs);
      if (failed) throw failed;
    } catch (e) {
      failed = failed || e;
      wake();
      ff.kill('SIGKILL');
      throw e;
    }
    ff.stdin.end();
    const code = await ffDone;
    if (code) throw new Error('ffmpeg exited ' + code);
    console.log(`video ${path.relative(ROOT, out)}: ${n} frames, ${((Date.now() - t0) / 1000).toFixed(1)}s, ${JOBS} job${JOBS > 1 ? 's' : ''}`);
    if (!argv.includes('--no-meta')) {
      await writeFile(
        metaPath(),
        JSON.stringify({ duration: info.duration, music: info.music, sfx: info.sfx, subs: info.subs, chapters: info.chapters }, null, 1)
      );
    }
  } else {
    console.log(JSON.stringify({ duration: info.duration, sfx: info.sfx.length, chapters: (info.chapters || []).length }));
  }
} finally {
  await closeAll();
}
