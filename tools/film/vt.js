// Virtual time for frame-exact recording.
// Before __vt.manual(): everything runs in real time (page loads normally).
// After: performance.now / Date.now / rAF / timers / CSS & Web Animations follow a virtual clock
// that only moves when the recorder calls __vt.step(ms). Math.random is seeded from the start.
(() => {
  let seed = 20261222 >>> 0;
  Math.random = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const P = performance, realNow = P.now.bind(P), realDate = Date.now, nRAF = window.requestAnimationFrame.bind(window), nCAF = window.cancelAnimationFrame.bind(window);
  const nST = window.setTimeout.bind(window), nCT = window.clearTimeout.bind(window), nSI = window.setInterval.bind(window), nCI = window.clearInterval.bind(window);
  let manual = false, T = 0, D0 = 0, id = 1e6;
  const q = new Map(), timers = new Map();
  P.now = () => manual ? T : realNow();
  Date.now = () => manual ? D0 + T : realDate();
  window.requestAnimationFrame = cb => { const i = ++id; if (manual) q.set(i, cb); else { const n = nRAF(ts => { if (!q.has(i) && !pend.has(i)) return; pend.delete(i); if (manual) q.set(i, cb); else cb(ts); }); pend.set(i, n); } return i; };
  const pend = new Map();
  window.cancelAnimationFrame = i => { q.delete(i); if (pend.has(i)) { nCAF(pend.get(i)); pend.delete(i); } };
  const mk = (fn, ms, a, every) => { const i = ++id; if (manual) timers.set(i, { at: T + Math.max(0, +ms || 0), fn, a, every }); else { const n = every ? nSI(() => fn(...a), ms) : nST(() => { timers.delete(i); fn(...a); }, ms); timers.set(i, { native: n, every }); } return i; };
  window.setTimeout = (fn, ms, ...a) => typeof fn === 'function' ? mk(fn, ms, a, 0) : 0;
  window.setInterval = (fn, ms, ...a) => typeof fn === 'function' ? mk(fn, ms, a, Math.max(4, +ms || 4)) : 0;
  window.clearTimeout = window.clearInterval = i => { const t = timers.get(i); if (!t) return; if (t.native != null) { t.every ? nCI(t.native) : nCT(t.native); } timers.delete(i); };
  const anims = new WeakSet();
  function stepAnims(ms) { for (const a of document.getAnimations()) { if (!anims.has(a)) { anims.add(a); try { a.pause(); } catch (e) {} } try { const ct = a.currentTime || 0; a.currentTime = ct + ms; } catch (e) {} } }
  window.__vt = {
    get t() { return T; },
    reseed() { seed = 777; T = 1e6; for (const t of timers.values()) if (t.at != null) t.at = T + 50; },
    manual() { if (manual) return; T = realNow(); D0 = realDate() - T; manual = true;
      // native timers still pending → convert to virtual ones firing soon
      for (const [i, t] of timers) if (t.native != null) { t.every ? nCI(t.native) : nCT(t.native); timers.delete(i); }
      for (const [i, n] of pend) { /* their callbacks will be moved into q when they fire */ } },
    step(ms) {
      T += ms;
      for (let g = 0; g < 2000; g++) { let best = null; for (const [i, t] of timers) if (t.at <= T && (!best || t.at < best[1].at)) best = [i, t]; if (!best) break;
        const [i, t] = best; if (t.every) t.at += t.every; else timers.delete(i); try { t.fn(...t.a); } catch (e) { console.error('[vt timer]', e && e.message); } }
      const cbs = [...q.values()]; q.clear(); for (const cb of cbs) { try { cb(T); } catch (e) { console.error('[vt raf]', e && e.stack || e); } }
      stepAnims(ms);
    },
  };
})();
