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
  const OFF = fs.existsSync(path.join(__dirname, 'off.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'off.json'))) : [];
  await page.evaluate(([o, b]) => { window.__off = o; if (b) window.__block = {}; }, [OFF, !!process.env.BLOCK]);
  await page.evaluate(v => { window.__VO = v; }, JSON.parse(fs.readFileSync(path.join(__dirname, '../vo/mouth10.json'))));
  await page.evaluate(o => { window.__OLDS = o.s; window.__OLDL = o.L; }, JSON.parse(require('fs').readFileSync(__dirname + '/../aud/keys9.json')));
await page.addScriptTag({ path: path.join(__dirname, 'director10.js') }); await page.evaluate(() => window.__ready2.then(() => 1));
  const N = await page.evaluate(n => window.__dir.frames(n), name);
  const dt = 1000 / 30;
  const fast = n => page.evaluate(([n, dt]) => { const c = window.__f5.ctx.composer, r = c.render; c.render = () => {}; for (let i = 0; i < n; i++) window.__vt.step(dt); c.render = r; }, [n, dt]);
  // scene state, then let the guides finish their first greeting and settle, then set the scene again
  await page.evaluate(n => window.__dir.setup(n), name);
  const pre = await page.evaluate(n => { const s = window.__dir.SC[n]; return [s.pre ?? (s.intro ? 0 : 250), s.intro ? 0 : (s.pre1 ?? 45)]; }, name);
  if (pre[0]) { await fast(pre[0]); await page.evaluate(n => window.__dir.setup(n), name); }
  if (pre[1]) await fast(pre[1]);
  await page.evaluate(() => { if (window.__vt.reseed) window.__vt.reseed(); });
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

  const from = +process.env.FROM || 0, to = +process.env.TO || N; if (from) await fast(from);   // chunk of a long take: replay the state, draw nothing
  if (!stills) { await fast(0); }
  const last = stills ? Math.max(...stills) : Math.min(to, N) - 1, t0 = Date.now();
  for (let i = from; i <= last; i++) {
    if (stills && !stills.has(i)) { await fast(1); continue; }
    if (await page.evaluate(dt => { if (window.__lost === undefined) { window.__lost = 0; window.__f5.ctx.renderer.domElement.addEventListener('webglcontextlost', () => { window.__lost = 1; }); } window.__vt.step(dt); return window.__lost; }, dt)) { console.log('GPU lost at', i); if (ff && i - from > 40) { ff.stdin.end(); if (await ff.done === 0) { fs.renameSync(ff.tmp, out); fs.writeFileSync(out + '.json', JSON.stringify({ from, n: i - from - 4 })); console.log('kept', from, i - 4); } } else if (ff) ff.kill(); browser.close().catch(() => {}); setTimeout(() => process.exit(2), 3000); await new Promise(() => {}); }
    let buf; for (let k = 0; ; k++) { try { buf = await page.screenshot({ type: 'jpeg', quality: 93, timeout: 120000 }); break; } catch (e) { if (k > 2) throw e; } }   // the clock stands still, so a retry gives the same picture
    if (stills) fs.writeFileSync(path.join(out, `${name}_${String(i).padStart(5, '0')}.jpg`), buf);
    else if ((i - from) % 60 === 30 || i === from + 1) { const pf = path.join(__dirname, `../out3/probe/s_${name}_${String(i).padStart(5, '0')}.jpg`); fs.writeFileSync(pf, buf);
      // textures lost (graphics memory full) → the scene goes black: give up on this chunk so it is rendered again
      const lum = await page.evaluate(b => new Promise(r => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] + d[k + 1] + d[k + 2] < 60) n++; r(n / 2304); }; im.src = 'data:image/jpeg;base64,' + b; }), buf.toString('base64'));
      if (name === 'take' && i > 60 && i < N - 330 && lum > 0.3) { console.log('BLACK', i, lum); ff.kill(); await browser.close(); process.exit(2); }
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
    else if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (!stills && i % 60 === 0) console.log(`${name} ${i}/${N} ${((Date.now() - t0) / (i - from + 1) / 1000).toFixed(2)} s/f`);
  }
  if (ff) { ff.stdin.end(); const code = await ff.done; if (code === 0) { fs.renameSync(ff.tmp, out); fs.writeFileSync(out + '.json', JSON.stringify({ from, n: Math.min(to, N) - from })); console.log(`done ${name} ${N} frames → ${out}`); } else console.log('ffmpeg failed', code); }
  if (process.env.BLOCK) { const b = await page.evaluate(() => window.__block); for (const k in b) console.log('block', k, b[k].length, b[k][0], b[k].at(-1)); }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
