// paper-studio renderer: headless Chromium (GPU), 1920x1080, each frame = __seek(t) + lossless screenshot.
// Frames where nothing changed are not re-captured (the previous image is reused) — holds cost almost nothing.
//   node paper-studio/engine/render.mjs --film papers/<id>/film.js --stills 3,12.5 [--out paper-studio/previews/<id>/s]
//   node paper-studio/engine/render.mjs --film papers/<id>/film.js --check [--every 4]        (contact sheets)
//   scripts/heavy.sh node paper-studio/engine/render.mjs --film papers/<id>/film.js --pipe paper-studio/exports/x.mp4 [--from a --to b] [--crf 21]
// --blur [N]   motion blur (180-degree shutter) for --pipe and --stills: in frames where a camera (DOM camera or a Stage3D
//              camera) moves more than --blur-min px (default 1.5) inside [t - 0.5/fps, t], 2..N sub-frames spread over
//              the shutter are rendered and averaged (N = 2 by default = scripts/gtv2's 2x-rate pairwise blend; N = 4..8
//              adds sub-frames for fast moves, ~6 px apart). Subtitles keep the frame's own time; held / still frames are
//              piped exactly as without the flag (and still reused). No flag: unchanged.
// ---- v4 (2026-11-28, render speed-up; report: paper-studio/upgrade-v4/render/报告.md). Every frame is pixel-identical to v3
//      except the very fast frames of --blur-fast below. Old commands work unchanged.
// --jobs K     --pipe: K headless browsers render 1-s chunks of the range side by side; one encoder (same x264 settings)
//              gets the frames in order, so the mp4 is the one a single page would make. Before a chunk, a worker replays
//              (seeks only, no capture, one call) every frame since its previous chunk, so a module that keeps state between
//              frames sees the same sequence as in a sequential render (--replay 0: only seek the frame before the chunk).
//              Default 3 (env RENDER_JOBS); --jobs 1 = one page, one pass (v3 loop). --chunk F = frames per chunk (30).
//              Motion-blur averaging runs beside the capture loop (at most 2 small ffmpeg blends at once) instead of stopping it.
// --blur-fast K  fast frames of page flights — where v3's N sub-frames land more than --blur-gap px apart (default 8, i.e.
//              half-frame motion > ~40 px at --blur 6; ~2 % of frames) and stack into N visible copies on page edges and
//              text (dreamrsi 2.3–2.75 s) — get up to K sub-frames over the same shutter instead, ~4 px apart: one continuous
//              smear (default K = 16). --blur-fast 0 = such frames are not blended (sharp); --blur-fast N (<= N) = exactly v3.
//              Frames with sub-frames <= --blur-gap px apart (all slower moves) are exactly v3.
// --out P      relative P now resolves inside paper-studio/ (previews/<id>/s -> paper-studio/previews/<id>/s); P starting
//              with paper-studio/ still resolves from the repo root (old commands); absolute P unchanged; the folder is printed.
// --meta F     sfx.json name for --pipe / --write-meta (absolute path allowed); --no-meta: --pipe writes no meta (test renders).
// --prof       --pipe: print where the time went (capture / seek / encoder wait / blend), summed over the workers.
// --tee F      --pipe (tests): also write the exact PNG stream the encoder gets to F (compare renders frame by frame).
import { createRequire } from 'node:module';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PS = path.resolve(HERE, '..');
const ROOT = path.resolve(PS, '..');
const require = createRequire(path.join(ROOT, 'scripts/gtv2/package.json'));
const { chromium } = require('playwright-core');
const FF = path.join(ROOT, 'node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
const EXE = process.env.GT_CHROME || path.join(process.env.HOME,
  'Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
if (opt('pipe') && !argv.includes('--force')) {   // never overwrite a delivered video by accident
  const { existsSync } = await import('node:fs');
  const target = path.resolve(ROOT, opt('pipe'));
  if (existsSync(target)) { console.error(`[render] ${opt('pipe')} exists — pass --force to overwrite`); process.exit(2); }
}
const film = opt('film'), FPS = Number(opt('fps', 30));
const paperDir = path.join(PS, path.dirname(film));
const pid = path.basename(paperDir);
const metaPath = () => { const m = opt('meta', 'sfx.json'); return path.isAbsolute(m) ? m : path.join(paperDir, m); };
const PIPE = !!opt('pipe');
const JOBS = PIPE ? Math.max(1, Math.min(4, Math.round(Number(opt('jobs', process.env.RENDER_JOBS || 3))) || 1)) : 1;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.ttf': 'font/ttf', '.woff': 'font/woff', '.otf': 'font/otf', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.css': 'text/css' };
const mapPath = p => p.startsWith('/ps/') ? path.join(PS, p.slice(4)) : p.startsWith('/assets/') ? path.join(ROOT, p.slice(1))
  : p.startsWith('/gtv2/node_modules/') ? path.join(ROOT, 'scripts/gtv2', p.slice(6)) : null;   // three / postprocessing (read-only)

// stills share the machine-wide render slots with gtv2 (keep the Mac cool); --pipe runs inside scripts/heavy.sh
if (!PIPE) {
  const { mkdirSync, writeFileSync, readFileSync, rmSync } = await import('node:fs');
  const SLOTS = Number(process.env.RENDER_SLOTS || 2);
  let mine = null;
  while (!mine) {
    for (let i = 0; i < SLOTS && !mine; i++) {
      const d = `/tmp/gtv2-render-slot-${i}`;
      try { mkdirSync(d); writeFileSync(`${d}/pid`, String(process.pid)); mine = d; }
      catch {
        let p = 0; try { p = Number(readFileSync(`${d}/pid`, 'utf8')); } catch {}
        let alive = false; if (p) { try { process.kill(p, 0); alive = true; } catch {} }
        if (!alive) { try { rmSync(d, { recursive: true, force: true }); } catch {} }
      }
    }
    if (!mine) await new Promise(r => setTimeout(r, 1500));
  }
  const release = () => { try { rmSync(mine, { recursive: true, force: true }); } catch {} };
  process.on('exit', release); process.on('SIGINT', () => process.exit(130)); process.on('SIGTERM', () => process.exit(143));
}

// ---- motion blur settings
const BLUR = argv.includes('--blur') ? Math.max(2, Math.min(8, Math.round(Number(opt('blur'))) || 2)) : 0;
const BLUR_MIN = Number(opt('blur-min', 1.5));
const BLUR_STEP = Number(opt('blur-step', 12));
const BLUR_FAST = Math.max(0, Math.min(32, Math.round(Number(opt('blur-fast', 16)))));
const BLUR_GAP = Number(opt('blur-gap', 8));
const REPLAY = opt('replay', '1') !== '0';
const FAST = [];   // times of the frames --blur-fast changed (printed with --prof)
const PROF = { capture: 0, seek: 0, motion: 0, encoderWait: 0, frameWait: 0, replay: 0 };
const now = () => performance.now();

/** one headless browser with the film loaded and warmed up; returns its seek / shot / shutter helpers */
async function openWorker() {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
    '--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb', '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.error('[console]', m.text().slice(0, 500)); });
  await page.route('http://ps.local/**', async route => {
    const f = mapPath(decodeURIComponent(new URL(route.request().url()).pathname));
    if (!f) return route.fulfill({ status: 404, body: 'nf' });
    try { return route.fulfill({ status: 200, body: await readFile(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); }
    catch { return route.fulfill({ status: 404, body: 'nf ' + f }); }
  });
  await page.goto(`http://ps.local/ps/engine/stage.html?film=${encodeURIComponent(film)}&vo=${opt('vo', 'vo')}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 180000 });
  const err = await page.evaluate(() => window.__error);
  if (err) { await browser.close(); throw new Error(err); }
  const info = await page.evaluate(() => window.__info);
  const cdp = await page.context().newCDPSession(page);
  const shot = async () => { const a = now(); const r = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true }); PROF.capture += now() - a; return Buffer.from(r.data, 'base64'); };
  const seek = async t => { const a = now(); const d = await page.evaluate(t => window.__seek(t), t); PROF.seek += now() - a; return d; };
  const seekSub = async (ts, t) => { const a = now(); const d = await page.evaluate(([a, b]) => window.__seekSub(a, b), [ts, t]); PROF.seek += now() - a; return d; };
  // warm-up: the first capture after load can come back before the GPU / backdrop filters are ready
  for (let i = 0; i < 3; i++) { await seek(i * 0.5); await shot(); }
  // 3D segments list a few lit moments in __info.warm: seeking them first compiles their shaders before frame 1
  for (const t of info.warm || []) { await seek(t); await shot(); }
  await page.evaluate(() => window.__seek(-1));
  if (BLUR) await page.evaluate(() => window.__motionInit?.());
  /** sub-frame times of frame t (180-degree shutter), or [t] when the cameras hold / cut */
  async function shutterTimes(t) {
    if (!BLUR) return [t];
    const a = now();
    const m = await page.evaluate(([a, b]) => (window.__motion ? window.__motion(a, b) : 0), [t - 0.5 / FPS, t]);
    PROF.motion += now() - a;
    if (!(m > BLUR_MIN)) return [t];
    let n = Math.min(BLUR, Math.max(2, Math.ceil(m / 6)));       // ~6 px between sub-frames, at most BLUR of them
    // 2026-11-01: very fast moves (page flips) spread N sub-frames 30–40 px apart -> N separate ghost copies (dreamrsi /
    // alphatensor hook). Shorten the shutter so sub-frames stay <= --blur-step px apart (default 12): a shorter but continuous smear.
    const span = (0.5 / FPS) * Math.min(1, ((n - 1) * BLUR_STEP) / m);
    // 2026-11-28 (v4): 8–12 px apart still stacks N copies on page edges and text (dreamrsi 2.3–2.75 s). Only in frames whose
    // sub-frames would be > --blur-gap px apart: more sub-frames over the same span, ~4 px apart (at most --blur-fast; 0 = no blend).
    // Only frames whose count hit the cap N (slower moves keep v3's own spacing, <= 12 px with 2–3 sub-frames).
    const smear = Math.min(m, (n - 1) * BLUR_STEP);                // px the picture travels during the (shortened) shutter
    const fast = n === BLUR && smear / (n - 1) > BLUR_GAP;
    if (fast && BLUR_FAST > n) { n = Math.min(BLUR_FAST, Math.ceil(smear / 4) + 1); FAST.push(+t.toFixed(3)); }
    else if (fast && BLUR_FAST < 2) { FAST.push(+t.toFixed(3)); return [t]; }
    return Array.from({ length: n }, (_, j) => t - span * (1 - j / (n - 1)));
  }
  return { browser, page, info, shot, seek, seekSub, shutterTimes, pos: -1 };   // pos: last frame index seeked in --pipe
}

/** average same-size PNGs with ffmpeg (tmix over an image stream) -> one PNG buffer */
function average(bufs) {
  return new Promise((res, rej) => {
    const ff = spawn(FF, ['-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-i', '-', '-vf', `tmix=frames=${bufs.length}`, '-frames:v', '1',
      '-f', 'image2pipe', '-c:v', 'png', '-compression_level', '1', '-'], { stdio: ['pipe', 'pipe', 'inherit'] });
    const out = []; ff.stdout.on('data', d => out.push(d));
    ff.on('close', c => (c ? rej(new Error('average ' + c)) : res(Buffer.concat(out))));
    for (const b of bufs) ff.stdin.write(b); ff.stdin.end();
  });
}
// blends run beside the capture loop; at most AVG_MAX at once (CPU budget)
const AVG_MAX = 2; let avgRunning = 0; const avgQueue = [];
async function averageLimited(bufs) {
  while (avgRunning >= AVG_MAX) await new Promise(r => avgQueue.push(r));
  avgRunning++;
  try { return await average(bufs); } finally { avgRunning--; avgQueue.shift()?.(); }
}

const workers = await Promise.all(Array.from({ length: JOBS }, openWorker)).catch(e => { console.error(String(e.message || e)); process.exit(1); });
const W0 = workers[0], info = W0.info;
const closeAll = () => Promise.all(workers.map(w => w.browser.close().catch(() => {})));
/** --out: absolute as given; "paper-studio/…" from the repo root (old commands); any other relative path inside paper-studio/ */
const resolveOut = p => path.isAbsolute(p) ? p : /^paper-studio(\/|$)/.test(path.normalize(p)) ? path.resolve(ROOT, p) : path.resolve(PS, p);
const outBase = (def) => resolveOut(opt('out', path.join('paper-studio/previews', pid, def)));

try {
  if (argv.includes('--check') || opt('stills')) {
    const { seek, seekSub, shot, shutterTimes } = W0;
    let ts;
    if (opt('stills')) ts = opt('stills').split(',').map(Number);
    else { const every = Number(opt('every', 4)); ts = []; for (let t = 1; t < info.duration; t += every) ts.push(+t.toFixed(2)); }
    const prefix = outBase(opt('stills') ? 's' : 'check/c');
    await mkdir(path.dirname(prefix), { recursive: true });
    const files = [], t0 = Date.now();
    for (const t of ts) {
      const f = `${prefix}_${t.toFixed(2)}s.png`, sub = await shutterTimes(t);
      if (sub.length > 1) {                       // --blur: average the sub-frames of this frame
        const bufs = [];
        for (let j = 0; j < sub.length; j++) { if (j < sub.length - 1) await seekSub(sub[j], t); else await seek(t); bufs.push(await shot()); }
        await writeFile(f, await average(bufs));
      } else { await seek(t); await writeFile(f, await shot()); }
      files.push(f); console.log('still', path.relative(ROOT, f), sub.length > 1 ? `(blur ${sub.length})` : '');
    }
    console.log(`${ts.length} stills in ${((Date.now() - t0) / 1000).toFixed(1)}s; duration ${info.duration.toFixed(2)}s`);
    if (argv.includes('--check') || argv.includes('--sheet')) {
      for (let i = 0; i < files.length; i += 12) {
        const grp = files.slice(i, i + 12), out = `${prefix}_sheet${String(i / 12 + 1).padStart(2, '0')}.png`;
        const inputs = grp.flatMap(f => ['-i', f]);
        const cols = 3, rows = Math.ceil(grp.length / cols);
        const lay = grp.map((_, k) => `${(k % cols) * 640}_${Math.floor(k / cols) * 360}`).join('|');
        const fc = grp.map((_, k) => `[${k}:v]scale=640:360[v${k}]`).join(';') + ';' + grp.map((_, k) => `[v${k}]`).join('') +
          `xstack=inputs=${grp.length}:layout=${lay}:fill=black[o]`;
        await new Promise((res, rej) => spawn(FF, ['-y', '-v', 'error', ...inputs, '-filter_complex', fc, '-map', '[o]', out], { stdio: 'inherit' })
          .on('close', c => (c ? rej(new Error('sheet')) : res())));
        console.log('sheet', path.relative(ROOT, out), rows, 'rows');
      }
    }
    console.log('folder', path.dirname(prefix));
  } else if (PIPE) {
    const from = Number(opt('from', 0)), to = Number(opt('to', info.duration));
    const out = path.resolve(ROOT, opt('pipe'));
    await mkdir(path.dirname(out), { recursive: true });
    const n = Math.round((to - from) * FPS);
    // --blur: only frames whose camera moves inside the shutter are averaged (one small ffmpeg blend per such frame);
    // every other frame goes to the encoder exactly as without --blur (held frames cost nothing extra)
    const ff = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', opt('preset', 'slow'), '-crf', opt('crf', '22'), '-tune', opt('tune', 'animation'),
      '-x264-params', 'keyint=300:min-keyint=30:aq-mode=3', '-pix_fmt', 'yuv420p', '-threads', '4',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', out],
    { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffDone = new Promise(r => ff.on('close', r));
    const { createWriteStream } = await import('node:fs'); const tee = opt('tee') ? createWriteStream(path.resolve(opt('tee'))) : null;   // test: the exact PNG stream the encoder gets
    const put = async b => { const a = now(); if (tee && !tee.write(b)) await new Promise(r => tee.once('drain', r)); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); PROF.encoderWait += now() - a; };

    // chunks of the range, handed to the workers in order; frame i's image (or its pending blend) lands in slot[i]
    const CH = JOBS === 1 ? n : Math.max(1, Math.round(Number(opt('chunk', 30))));
    const chunks = []; for (let s = 0; s < n; s += CH) chunks.push([s, Math.min(n, s + CH)]);
    const slot = Array.from({ length: n }, () => { let r; const p = new Promise(x => (r = x)); return { p, r }; });
    let failed = null, fail; const failP = new Promise((_, rej) => (fail = rej)); failP.catch(() => {});
    let written = 0; const AHEAD = (JOBS + 1) * CH; let waiters = [];   // a worker starts a chunk only <= AHEAD frames past the encoder
    const wake = () => { const w = waiters; waiters = []; w.forEach(f => f()); };
    let nextChunk = 0, caps = 0, blurred = 0, maxSub = 0;
    async function run(W) {
      while (nextChunk < chunks.length && !failed) {
        const [s, e] = chunks[nextChunk++];
        while (s - written > AHEAD && !failed) await new Promise(r => waiters.push(r));
        if (failed) return;
        // the state a sequential render has before frame s: replay the frames since this worker's last one (seeks only)
        if (s > 0 && JOBS > 1 && W.pos < s - 1) {
          const a = now(), first = REPLAY ? W.pos + 1 : s - 1;
          const ts = Array.from({ length: s - first }, (_, k) => from + (first + k) / FPS);
          await W.page.evaluate(ts => { for (const t of ts) window.__seek(t); }, ts);
          PROF.replay += now() - a;
        }
        W.pos = e - 1;
        let last = null;
        for (let i = s; i < e; i++) {
          const t = from + i / FPS, sub = await W.shutterTimes(t);
          if (sub.length === 1) {
            const dirty = await W.seek(t);
            if (dirty || !last) { last = await W.shot(); caps++; }
            slot[i].r(last);
          } else {
            const imgs = [];
            for (let j = 0; j < sub.length; j++) {
              const dirty = j < sub.length - 1 ? await W.seekSub(sub[j], t) : await W.seek(t);
              if (dirty || !last) { last = await W.shot(); caps++; }
              imgs.push(last);
            }
            const p = averageLimited(imgs); p.catch(() => {}); maxSub = Math.max(maxSub, imgs.length);
            slot[i].r(p);
            blurred++;
          }
        }
      }
    }
    const t0 = Date.now();
    const runs = workers.map(W => run(W).catch(e => { failed = e; fail(e); wake(); }));
    try {
      for (let i = 0; i < n; i++) {
        const a = now(); const b = await Promise.race([slot[i].p, failP]); PROF.frameWait += now() - a;
        await put(b);
        slot[i] = null; written = i + 1; if (waiters.length) wake();
        if (i % 150 === 0) console.log(`frame ${i}/${n}  captured ${caps}  ${BLUR ? `blurred ${blurred}  ` : ''}${((Date.now() - t0) / 1000).toFixed(0)}s`);
      }
      await Promise.all(runs);
      if (failed) throw failed;
    } catch (e) { failed = failed || e; wake(); ff.kill('SIGKILL'); throw e; }
    if (tee) await new Promise(r => tee.end(r));
    ff.stdin.end(); const code = await ffDone;
    if (code) throw new Error('ffmpeg exited ' + code);
    console.log(`video ${path.relative(ROOT, out)}: ${n} frames, ${caps} captured${BLUR ? `, ${blurred} motion-blurred (up to ${maxSub} sub-frames)` : ''}, ${((Date.now() - t0) / 1000).toFixed(1)}s, ${JOBS} job${JOBS > 1 ? 's' : ''}`);
    if (argv.includes('--prof')) console.log('prof (ms, summed over workers) ' + JSON.stringify(Object.fromEntries(Object.entries(PROF).map(([k, v]) => [k, Math.round(v)]))) +
      `\nblur-fast frames (${FAST.length}): ${FAST.sort((a, b) => a - b).join(' ')}`);
    if (!argv.includes('--no-meta')) await writeFile(metaPath(), JSON.stringify({ duration: info.duration, music: info.music, sfx: info.sfx, subs: info.subs, chapters: info.chapters }, null, 1));
  } else if (opt('eval')) {
    await W0.seek(Number(opt('at', 1)));
    console.log(JSON.stringify(await W0.page.evaluate(opt('eval')), null, 1));
  } else if (argv.includes('--write-meta')) {
    await writeFile(metaPath(), JSON.stringify({ duration: info.duration, music: info.music, sfx: info.sfx, subs: info.subs, chapters: info.chapters }, null, 1));
    console.log('meta written', opt('meta', 'sfx.json'));
  } else {
    console.log(JSON.stringify({ duration: info.duration, sfx: info.sfx.length }));
  }
} finally { await closeAll(); }
