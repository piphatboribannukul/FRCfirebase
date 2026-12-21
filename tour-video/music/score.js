// Film score: the website's "innovation" theme (same synths, chords, tempo) arranged bar-by-bar to the cut list,
// rendered offline in headless Chromium (OfflineAudioContext) → 48 kHz stereo WAV.
//   node score.js out.wav
const { chromium } = require('playwright');
const fs = require('fs');
const SCENES = require('../rec/scenes.json');   // [[name, bars], ...] in film order

(async () => {
  const out = process.argv[2] || 'score.wav';
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('about:blank');
  const wav = await p.evaluate(async (SCENES) => {
    const BPM = 104, S16 = 60 / BPM / 4, BAR = S16 * 16, SR = 48000;
    const bars = SCENES.reduce((a, s) => a + s[1], 0), dur = bars * BAR + 6;
    const ctx = new OfflineAudioContext(2, Math.ceil(dur * SR), SR);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // section starts (bar index) by scene name
    const at = {}; let k = 0; for (const [n, c] of SCENES) { at[n] = k; k += c; }
    // master: bus → glue compressor → soft limiter → out
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 2.6; comp.attack.value = 0.012; comp.release.value = 0.22;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1;
    const master = ctx.createGain(); master.gain.value = 0.9;
    const bus = ctx.createGain(); bus.connect(comp); comp.connect(lim); lim.connect(master); master.connect(ctx.destination);
    // master fade-out at the end
    const endT = bars * BAR; master.gain.setValueAtTime(0.9, endT - 2.5); master.gain.linearRampToValueAtTime(0.0001, endT + 3.5);
    const rvb = ctx.createConvolver(); { const n = Math.floor(SR * 2.6), ir = ctx.createBuffer(2, n, SR); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, 3.0); } rvb.buffer = ir; }
    const wet = ctx.createGain(); wet.gain.value = 0.34; rvb.connect(wet); wet.connect(bus);
    const dly = ctx.createDelay(1); dly.delayTime.value = S16 * 3; const fb = ctx.createGain(); fb.gain.value = 0.32; const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2600;
    dly.connect(dlp); dlp.connect(fb); fb.connect(dly); const dw = ctx.createGain(); dw.gain.value = 0.36; dlp.connect(dw); dw.connect(bus); dw.connect(rvb);
    const noise = ctx.createBuffer(1, SR * 2, SR); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const CH = [[36, [60, 64, 67, 74], [72, 76, 79, 83, 84, 79]], [43, [59, 62, 67, 74], [71, 74, 79, 81, 83, 79]], [45, [57, 60, 64, 71], [69, 72, 76, 79, 81, 76]], [41, [57, 60, 65, 72], [69, 72, 77, 79, 81, 77]]];
    const ARP = [0, 2, 1, 3, 2, 4, 3, 5, 0, 2, 1, 3, 4, 2, 5, 3];
    const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dec); return t + dec + 0.05; };
    const pan = (node, v) => { const p = ctx.createStereoPanner(); p.pan.value = v; node.connect(p); return p; };
    function pad(notes, t, len, lvl, bright = 1) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(650 * bright, t); lp.frequency.linearRampToValueAtTime(1500 * bright, t + len * 0.6); lp.Q.value = 0.4;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.6); g.gain.setValueAtTime(lvl, t + len - 0.25); g.gain.linearRampToValueAtTime(0, t + len + 0.7);
      lp.connect(g); g.connect(bus); g.connect(rvb);
      notes.forEach((m, i) => [-8, 8].forEach(det => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; pan(o, det < 0 ? -0.35 : 0.35).connect(lp); o.start(t); o.stop(t + len + 0.8); }));
    }
    function pluck(m, t, v, pn = 0) {
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'square'; o2.type = 'sawtooth'; o.frequency.value = hz(m); o2.frequency.value = hz(m) * 2.003;
      lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.16);
      const g2 = ctx.createGain(); g2.gain.value = 0.35; o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g);
      const e = env(g, t, 0.004, v, 0.32); const out = pan(g, pn); out.connect(bus); out.connect(dly); o.start(t); o2.start(t); o.stop(e); o2.stop(e);
    }
    function bell(m, t, v) {   // soft FM bell for the melody
      const c = ctx.createOscillator(), mo = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
      c.type = 'sine'; mo.type = 'sine'; c.frequency.value = hz(m); mo.frequency.value = hz(m) * 3.5; mg.gain.setValueAtTime(hz(m) * 2.2, t); mg.gain.exponentialRampToValueAtTime(hz(m) * 0.2, t + 0.9);
      mo.connect(mg); mg.connect(c.frequency); c.connect(g); const e = env(g, t, 0.006, v, 1.6); g.connect(bus); g.connect(rvb); g.connect(dly); c.start(t); mo.start(t); c.stop(e); mo.stop(e);
    }
    function kick(t, v) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.15); const e = env(g, t, 0.003, v, 0.34); g.connect(bus); o.start(t); o.stop(e); }
    function hiss(t, v, type, f, dec, q, pn = 0) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loopStart = rnd(); fl.type = type; fl.frequency.value = f; if (q) fl.Q.value = q; const e = env(g, t, 0.002, v, dec); s.connect(fl); fl.connect(g); pan(g, pn).connect(bus); s.start(t, rnd() * 1.5); s.stop(e); }
    function bass(m, t, len, v) { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'triangle'; o2.type = 'sawtooth'; o.frequency.value = hz(m); o2.frequency.value = hz(m);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(260, t + len); const g2 = ctx.createGain(); g2.gain.value = 0.25; o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.setValueAtTime(v, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len); g.connect(bus); o.start(t); o2.start(t); o.stop(t + len + 0.05); o2.stop(t + len + 0.05); }
    function riser(t0, len, v) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 1.2; fl.frequency.setValueAtTime(400, t0); fl.frequency.exponentialRampToValueAtTime(7000, t0 + len);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + len); g.gain.linearRampToValueAtTime(0.0001, t0 + len + 0.05); s.connect(fl); fl.connect(g); g.connect(bus); g.connect(rvb); s.start(t0); s.stop(t0 + len + 0.1); }
    function impact(t, v) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.2); const e = env(g, t, 0.005, v, 1.4); g.connect(bus); o.start(t); o.stop(e); hiss(t, v * 0.5, 'highpass', 5000, 1.8); }
    function crash(t, v) { hiss(t, v, 'highpass', 6500, 2.4, 0, -0.2); hiss(t + 0.01, v * 0.8, 'highpass', 9000, 2.0, 0, 0.25); }

    // section map → intensity per bar
    const lvl = new Array(bars).fill('groove');
    const set = (n, from, to, v) => { for (let i = at[n] + from; i < at[n] + to && i < bars; i++) lvl[i] = v; };
    const n = name => SCENES.find(s => s[0] === name)[1];
    set('open', 0, n('open'), 'intro');
    set('aerial', 0, n('aerial'), 'lift');
    set('arrive', 0, n('arrive'), 'lift');
    set('reg', 0, n('reg'), 'warm'); set('award', 0, n('award'), 'warm');
    set('pcrane', 0, n('pcrane'), 'break');
    set('map', 0, n('map'), 'break');
    set('end', 0, n('end'), 'outro');
    // melody (bell) phrases in the warm and auditorium sections
    const MEL = [[0, 79], [3, 81], [6, 79], [8, 76], [12, 74], [14, 76]];
    for (let bi = 0; bi < bars; bi++) {
      const C = CH[bi % 4], t = bi * BAR, L = lvl[bi], next = lvl[bi + 1];
      const full = L === 'groove', drums = full || L === 'lift' && bi % 5 >= 1;
      if (L === 'outro' && bi === bars - 2) { pad(CH[0][1], t, BAR * 2.2, 0.028, 1.2); bass(36, t, BAR * 2, 0.11); bell(84, t, 0.06); bell(79, t + S16 * 2, 0.05); crash(t, 0.09); break; }
      pad(C[1], t, BAR, L === 'intro' || L === 'break' ? 0.024 : L === 'warm' ? 0.02 : 0.016, L === 'intro' ? 0.8 : 1);
      for (let i = 0; i < 16; i++) {
        const ts = t + i * S16;
        const arpOn = L !== 'intro' || i % 2 === 0 || bi >= 3;
        if (arpOn && L !== 'outro') pluck(C[2][ARP[i]], ts, (i % 4 === 0 ? 0.072 : 0.048) * (L === 'intro' ? 0.75 : L === 'break' ? 0.7 : 1), (i % 2 ? 0.28 : -0.28));
        if (drums) {
          if (i % 4 === 0) kick(ts, full ? 0.4 : 0.3);
          if (i % 4 === 2) hiss(ts, 0.05, 'highpass', 8000, 0.05, 0, 0.3);
          if (full && (i === 4 || i === 12)) hiss(ts, 0.11, 'bandpass', 1800, 0.13, 0.9);
          if (full && i % 2 === 1) hiss(ts, 0.018, 'highpass', 10000, 0.03, 0, -0.3);
        }
        if ((full || L === 'warm' || L === 'lift') && i % 2 === 0) bass(C[0] + (i % 8 === 6 ? 12 : 0), ts, S16 * 1.7, L === 'warm' ? 0.07 : 0.095);
      }
      if (L === 'warm' || (L === 'groove' && bi >= at.aud)) for (const [s16, m] of MEL) bell(m - (bi % 4 === 2 ? 2 : 0), t + s16 * S16, L === 'warm' ? 0.05 : 0.04);
      // transitions: riser into a new section, impact + crash on its downbeat
      if (next && next !== L) { riser(t + BAR * 0.5, BAR * 0.5, next === 'break' || next === 'outro' ? 0.05 : 0.09); }
      if (bi > 0 && lvl[bi - 1] !== L) { if (L === 'groove' || L === 'lift') { crash(t, 0.08); impact(t, 0.22); } else if (L === 'warm') crash(t, 0.05); }
    }
    // opening swell: impact as the title appears
    impact(0.9, 0.18);
    const buf = await ctx.startRendering();
    // WAV 16-bit
    const N = buf.length, ch = [buf.getChannelData(0), buf.getChannelData(1)], ab = new ArrayBuffer(44 + N * 4), dv = new DataView(ab);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); dv.setUint32(4, 36 + N * 4, true); ws(8, 'WAVE'); ws(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, SR, true); dv.setUint32(28, SR * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); ws(36, 'data'); dv.setUint32(40, N * 4, true);
    for (let i = 0, o = 44; i < N; i++) for (let c = 0; c < 2; c++, o += 2) dv.setInt16(o, Math.max(-1, Math.min(1, ch[c][i])) * 32767, true);
    let s = ''; const u8 = new Uint8Array(ab); for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }, SCENES);
  fs.writeFileSync(out, Buffer.from(wav, 'base64')); console.log('wrote', out);
  await b.close();
})();
