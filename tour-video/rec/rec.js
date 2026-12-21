// Record one scene of the tour film frame by frame.
//   node rec.js <scene> <out.mp4>                     full scene → H.264 file (written as .tmp.mp4, renamed when done)
//   node rec.js <scene> <dir> --stills 0,120,240      only these frames, as JPEGs (fast preview)
//   env: W, H (default 1920×1080), CRF (default 15), PRESET (default slow)
const { open } = require('./engine');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');

(async () => {
  const [name, out, flag, list] = process.argv.slice(2);
  const stills = flag === '--stills' ? new Set(list.split(',').map(Number)) : null;
  const w = +process.env.W || 1920, h = +process.env.H || 1080;
  const { browser, page } = await open({ w, h });
  await page.addScriptTag({ path: path.join(__dirname, 'director.js') });
  const N = await page.evaluate(n => window.__dir.frames(n), name);
  const dt = 1000 / 30;
  const fast = n => page.evaluate(([n, dt]) => { const c = window.__f5.ctx.composer, r = c.render; c.render = () => {}; for (let i = 0; i < n; i++) window.__vt.step(dt); c.render = r; }, [n, dt]);
  // scene state, then let the guides finish their first greeting and settle, then set the scene again
  await page.evaluate(n => window.__dir.setup(n), name);
  const pre = await page.evaluate(n => { const s = window.__dir.SC[n]; return [s.pre ?? (s.intro ? 0 : 250), s.intro ? 0 : 45]; }, name);
  if (pre[0]) { await fast(pre[0]); await page.evaluate(n => window.__dir.setup(n), name); }
  if (pre[1]) await fast(pre[1]);
  await page.evaluate(() => window.__dir.resetClock());

  let ff = null;
  if (!stills) {
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    const tmp = out.replace(/\.mp4$/, '.tmp.mp4');
    ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-',
      ...(process.env.VF === '' ? [] : ['-vf', process.env.VF || "eq=contrast=1.07:saturation=1.14:gamma=0.96,curves=master='0/0 0.25/0.22 0.75/0.78 1/0.98'"]), '-c:v', 'libx264', '-preset', process.env.PRESET || 'slow', '-crf', process.env.CRF || '15', '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    ff.done = new Promise(r => ff.on('close', c => r(c)));
    ff.tmp = tmp;
  } else fs.mkdirSync(out, { recursive: true });

  const last = stills ? Math.max(...stills) : N - 1, t0 = Date.now();
  for (let i = 0; i <= last; i++) {
    if (stills && !stills.has(i)) { await fast(1); continue; }
    await page.evaluate(dt => window.__vt.step(dt), dt);
    const buf = await page.screenshot({ type: 'jpeg', quality: 93 });
    if (stills) fs.writeFileSync(path.join(out, `${name}_${String(i).padStart(5, '0')}.jpg`), buf);
    else if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (!stills && i % 60 === 0) console.log(`${name} ${i}/${N} ${((Date.now() - t0) / (i + 1) / 1000).toFixed(2)} s/f`);
  }
  if (ff) { ff.stdin.end(); const code = await ff.done; if (code === 0) { fs.renameSync(ff.tmp, out); console.log(`done ${name} ${N} frames → ${out}`); } else console.log('ffmpeg failed', code); }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
