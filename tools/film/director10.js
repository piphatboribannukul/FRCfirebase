// Director for the MWA Innovation Day 2027 floor-5 tour film. Injected into the live site after virtual time starts.
// Each scene sets up the scene state, then st.dirCam (called inside the site's frame loop, after the walk
// logic and before labels/bubbles/render) drives the camera rig and the overlay graphics.
(() => {
  const st = window.__f5, THREE = st.THREE, W = st.W, cam = st.camera, ctl = st.controls;
  const X = px => (px - 1082) / 11.5, Z = py => (py - 547) / 11.5;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), P = (px, py, y) => V(X(px), y, Z(py));
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
  const ease = u => (u = clamp(u), u * u * (3 - 2 * u)), easeIO = u => (u = clamp(u), u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const sine = u => (u = clamp(u), 0.5 - 0.5 * Math.cos(Math.PI * u));
  st.perfDone = true;
  for (const pp of W.people) { if (pp.mode !== 'walk' && pp.mode !== 'stand') continue; const g = pp.g; let v = g.visible;
    Object.defineProperty(g, 'visible', { configurable: true, get() { return v && !pp.fh; }, set(x) { v = x; } }); }                               // never let the page's slow-machine fallback switch AO off mid-film

  // ── overlay ────────────────────────────────────────────────────────────────────────────────
  const css = document.createElement('style');
  css.textContent = `
  #f5>.ui,#f5>.ttl,#f5 .skip,#f5 .credit,#f5dim,#f5xp,#f5xl,#f5 .xf{display:none!important}
  #f5 .lbl .bl{display:none!important}
  #f5.film-nolbl .lbl{display:none!important}
  #f5 .lbl .zl{font-size:17px!important;padding:8px 14px!important}
  #f5 .yb{max-width:400px!important;padding:16px 20px 17px!important;border-radius:22px!important;font-size:22px!important;line-height:1.42!important;box-shadow:0 18px 50px rgba(8,30,70,.28)!important}
  #f5 .yb .who{font-size:17px!important;margin-bottom:8px!important}
  #fo{position:fixed;inset:0;z-index:2000000;pointer-events:none;font-family:'IBM Plex Sans Thai',sans-serif;color:#fff}
  #fo .lt{position:absolute;left:84px;bottom:86px;display:flex;align-items:stretch;gap:0;opacity:0;will-change:transform,opacity}
  #fo .lt .bar{width:7px;border-radius:4px;background:linear-gradient(#5fd0ff,#1f7be0);margin-right:22px;box-shadow:0 0 24px rgba(80,190,255,.55)}
  #fo .lt .tx{display:flex;flex-direction:column;gap:6px;text-shadow:0 2px 14px rgba(0,15,45,.55)}
  #fo .lt .k{display:flex;align-items:center;gap:12px;font:600 21px/1 'Bai Jamjuree';letter-spacing:.04em;color:#bfe9ff}
  #fo .lt .k i{font-style:normal;display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#1f7be0;color:#fff;font:700 18px/1 'Bai Jamjuree';box-shadow:0 4px 14px rgba(0,40,110,.45)}
  #fo .lt .t{font:700 54px/1.08 'Bai Jamjuree';letter-spacing:-.005em}
  #fo .lt .s{font:500 25px/1.35 'IBM Plex Sans Thai';color:#e8f3ff;max-width:980px}
  #fo .shade{position:absolute;left:0;right:0;bottom:0;height:46%;background:linear-gradient(to top,rgba(4,18,44,.62),rgba(4,18,44,.32) 38%,rgba(4,18,44,0));opacity:0}
  #fo .vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 48%,rgba(0,0,0,0) 58%,rgba(3,12,30,.34) 100%)}
  #fo .card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0}
  #fo .card .bg{position:absolute;inset:0}
  #fo .card .in{position:relative;display:flex;flex-direction:column;align-items:center}
  #fo .card img{width:150px;height:150px;filter:drop-shadow(0 10px 30px rgba(0,30,80,.35));margin-bottom:26px}
  #fo .card .ey{font:600 24px/1 'Bai Jamjuree';letter-spacing:.32em;color:#9fdcff;margin-bottom:18px}
  #fo .card h1{margin:0;white-space:nowrap;color:#fff!important;font:700 104px/1 'Bai Jamjuree';letter-spacing:-.01em;text-shadow:0 8px 40px rgba(0,25,70,.45)}
  #fo .card h2{margin:22px 0 0;color:#e6f4ff!important;font:500 34px/1.3 'IBM Plex Sans Thai';color:#e6f4ff}
  #fo .card .ln{width:0;height:3px;border-radius:2px;background:linear-gradient(90deg,#5fd0ff,#2f8be8);margin:30px 0 26px}
  #fo .card .sm{font:500 24px/1.5 'IBM Plex Sans Thai';color:#cfe7ff}
  #fo .card .url{margin-top:16px;font:600 22px/1 'Bai Jamjuree';letter-spacing:.04em;color:#7fd0ff}
  #fo .legend{position:absolute;right:84px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:12px;opacity:0}
  #fo .legend div{display:flex;align-items:center;gap:14px;font:600 25px/1 'Bai Jamjuree';background:rgba(6,26,62,.66);padding:12px 22px 12px 12px;border-radius:40px;box-shadow:0 8px 26px rgba(0,20,60,.3)}
  #fo .legend i{font-style:normal;display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#1f7be0;font:700 19px/1 'Bai Jamjuree'}
  #fo .lift{position:absolute;inset:0;overflow:hidden;display:none}
  #fo .lift div{position:absolute;top:0;bottom:0;width:50.2%;background:linear-gradient(90deg,#7d868f,#c9d1d8 22%,#aab3bb 48%,#dbe1e6 70%,#8f98a1);box-shadow:0 0 60px rgba(0,0,0,.55)}
  #fo .lift .a{left:0;border-right:3px solid #59626b}#fo .lift .b{right:0;border-left:3px solid #59626b}
  #fo .lt .k{display:none!important}
  #fo .lt .t{font-size:50px!important}
  #fo .fade{position:absolute;inset:0;background:#020a1a;opacity:0}
  `;
  document.head.appendChild(css);
  const fo = document.createElement('div'); fo.id = 'fo';
  fo.innerHTML = `<div class="lift"><div class="a"></div><div class="b"></div></div><div class="vig"></div><div class="shade"></div>
    <div class="lt"><div class="bar"></div><div class="tx"><div class="k"><i></i><span></span></div><div class="t"></div><div class="s"></div></div></div>
    <div class="legend"></div>
    <div class="card"><div class="bg"></div><div class="in"><img alt=""><div class="ey"></div><h1></h1><h2></h2><div class="ln"></div><div class="sm"></div><div class="url"></div></div></div>
    <div class="fade"></div>`;
  document.body.appendChild(fo);
  const $ = s => fo.querySelector(s), LT = $('.lt'), SH = $('.shade'), CARD = $('.card'), FADE = $('.fade'), LEG = $('.legend');
  $('.card img').src = 'mwa_logo.png';

  // lower third: [t0, t1, kicker number, kicker text, title, subtitle]
  function lowerThird(t, cap) {
    if (!cap) { LT.style.opacity = 0; SH.style.opacity = 0; return; }
    const [t0, t1, n, k, title, sub] = cap;
    if (LT.dataset.key !== title) { LT.dataset.key = title; $('.lt .k i').textContent = n || ''; $('.lt .k i').style.display = n ? '' : 'none'; $('.lt .k span').textContent = k || ''; $('.lt .t').textContent = title; $('.lt .s').textContent = sub || ''; }
    const a = ease((t - t0) / 0.75) * (1 - ease((t - (t1 - 0.6)) / 0.6));
    const x = (1 - ease((t - t0) / 0.9)) * -46, xo = ease((t - (t1 - 0.6)) / 0.6) * -20;
    LT.style.opacity = a; LT.style.transform = `translateX(${x + xo}px)`;
    $('.lt .bar').style.transform = `scaleY(${ease((t - t0) / 0.5)})`;
    SH.style.opacity = a * 0.95;
  }
  function card(t, c) {
    if (!c) { CARD.style.opacity = 0; return; }
    if (CARD.dataset.key !== c.key) { CARD.dataset.key = c.key; $('.card .ey').textContent = c.ey || ''; $('.card h1').textContent = c.h1 || ''; $('.card h2').textContent = c.h2 || ''; $('.card .sm').innerHTML = c.sm || ''; $('.card .url').textContent = c.url || '';
      $('.card img').style.display = c.logo ? '' : 'none'; $('.card .bg').style.background = c.bg || 'none'; }
    const a = ease((t - c.t0) / 1.0) * (1 - ease((t - (c.t1 - 0.9)) / 0.9));
    CARD.style.opacity = a;
    const rise = (1 - ease((t - c.t0) / 1.6)) * 26;
    $('.card .in').style.transform = `translateY(${rise}px) scale(${1 + (1 - ease((t - c.t0) / 2.2)) * 0.035})`;
    $('.card .ln').style.width = `${ease((t - c.t0 - 0.5) / 1.2) * 280}px`;
    $('.card .sm').style.opacity = ease((t - c.t0 - 0.9) / 0.9); $('.card .url').style.opacity = ease((t - c.t0 - 1.3) / 0.9);
  }
  function legend(t, L) {
    if (!L) { LEG.style.opacity = 0; return; }
    if (LEG.dataset.key !== L.key) { LEG.dataset.key = L.key; LEG.innerHTML = L.items.map((s, i) => `<div><i>${i + 1}</i>${s}</div>`).join(''); }
    LEG.style.opacity = 1;
    [...LEG.children].forEach((d, i) => { const a = ease((t - L.t0 - i * 0.28) / 0.6) * (1 - ease((t - (L.t1 - 0.6)) / 0.6)); d.style.opacity = a; d.style.transform = `translateX(${(1 - a) * 40}px)`; });
  }
  // fades: list of [t0, t1, from, to]
  function fades(t, F) { let o = 0; for (const [a, b, f, g] of F || []) if (t >= a && t <= b) o = lerp(f, g, sine((t - a) / (b - a))); FADE.style.opacity = o; }



  // ── the tour uses the site's own camera rail and guides, so film and website match ─────────────────────
  const BAR = 60 / 104 * 4, FPS = 30, RAIL = st.rail, OFF = window.__off || [], TAIL = Math.round(4.4 * BAR * FPS);
  const SIM = (() => { const w = { s: 0, v: 0, a: 0, target: RAIL.L, go: false }, S = []; while (w.target - w.s > 0.02 && S.length < 9000) { RAIL.step(w, 1 / FPS); S.push(w.s); } return S; })();
  const tOf = s => { let i = 0; while (i < SIM.length - 1 && SIM[i] < s) i++; return i / FPS; }, T_ = k => tOf(RAIL.stop(k).s), LIFT = 0.5;
  // name + what it is; nothing else
  const CAP = [['award', 'มุมรางวัล กปน.', '', 3.4], ['reg', 'จุดลงทะเบียน', '', 3.2], ['wari', 'วารีกุญชร', 'หุ่นยนต์เรือสำรวจคลองส่งน้ำดิบ', 3.2], ['snap', 'Snap On', 'อุปกรณ์ช่วยขยายแหวนยางยีโบลท์', 2.8], ['cia', 'C.I.A.', 'กล้องอัจฉริยะควบคุมงานวางท่อประปา', 3.0],
    ['hall', 'บริษัทพันธมิตร', '12 บูธ', 4.4], ['cc', 'Chlorine Care', 'ระบบเติมคลอรีนอัตโนมัติ', 3.6], ['ws', 'MWA Convention Hall', 'Workshop ผู้มีส่วนได้ส่วนเสีย', 5.0], ['north', 'TWQ Online', 'ระบบตรวจสอบคุณภาพน้ำประปาออนไลน์', 3.6], ['aud', 'Auditorium', '', 4.0]]
    .map(([k, t, s, d]) => { const q = RAIL.stop(k), t0 = Math.max(0.2, tOf(q.s - q.half * 0.8)); return [t0, t0 + d, '', '', t, s]; });
  for (let i = 1; i < CAP.length; i++) if (CAP[i - 1][1] > CAP[i][0] - 0.35) CAP[i - 1][1] = CAP[i][0] - 0.35;
  const SC = {};
  // 1 · opening: the site's own x-ray intro (floors part, floor 5 lifts out, camera dives in) + title
  SC.open = { bars: 6, intro: true,
    setup() { st.introOn = true; st.intro = 0; st.camT = 0; st.camRate = 1; st.xDone = false; st.xHolding = false; st.root.classList.add('intro', 'film-nolbl'); },
    frame(t, dt, dur) {
      if (st.xHolding && st.xHoldT > 1.4) { st.xUser = false; st.xHoldT = 99; }   // shorter hold than the website
      card(t, { key: 'open', t0: 0.9, t1: 9.6, ey: 'การประปานครหลวง', h1: 'MWA Innovation Day 2027', h2: 'ชั้น 5 อาคารสุทธิอุทกากร', sm: '', logo: true, bg: 'radial-gradient(ellipse 62% 58% at 50% 50%,rgba(3,20,52,.78) 0%,rgba(3,20,52,.55) 45%,rgba(3,20,52,0) 100%)' });
      fades(t, [[0, 1.0, 1, 0], [dur - 0.7, dur, 0, 1]]);
    } };


  // 2 · the tour: lift doors open → … → auditorium stage → end card, no cut
  SC.take = { pre: 0, get dur() { return (SIM.length + TAIL) / FPS; },
    setup() { st.root.classList.add('film-nolbl'); st.simT = 40; for (const p of W.people) { p.lag = 0; p.lo = null; p.hy = 0; } st.syncPeople(); W.people.forEach((pp, n) => { pp.fh = OFF.includes(n); }); st.YB.walkOn = false; st.YB.tt = 0; st.railStart(); },
    frame(t, dt, dur) {
      if (window.__block) { const w = st.walk, y = st.pose.yaw, fx = Math.sin(y), fz = Math.cos(y); W.people.forEach((pp, n) => { if (pp.mode !== 'walk' || !pp.g.visible) return; const dx = pp.g.position.x - cam.position.x, dz = pp.g.position.z - cam.position.z, a = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx); if (a > -0.3 && a < 4.0 && l < 0.5 + a * 0.2) (window.__block[n] = window.__block[n] || []).push(+t.toFixed(1)); }); }
      { const k = easeIO((t - LIFT) / 1.9), l = $('.lift'); l.style.display = k >= 1 ? 'none' : 'block'; l.children[0].style.transform = `translateX(${-k * 101}%)`; l.children[1].style.transform = `translateX(${k * 101}%)`; }
      lowerThird(t, CAP.find(c => t >= c[0] && t <= c[1]));
      const c0 = dur - 3.0 * BAR; card(t, t > c0 ? { key: 'end', t0: c0, t1: dur + 3, ey: 'การประปานครหลวง', h1: 'MWA Innovation Day 2027', h2: 'ชั้น 5 อาคารสุทธิอุทกากร', sm: '', url: '', logo: true, bg: 'radial-gradient(ellipse at 50% 45%,rgba(6,40,96,.74),rgba(2,14,36,.94))' } : null);
      fades(t, [[0, 0.45, 1, 0], [dur - 1.2, dur, 0, 1]]);
    } };


  // ═══ staged version: the EP.1 mascots act to camera, shot by shot (nobody walks away from the viewer) ═══
  let A = null; window.__ready2 = import('/_actions.js').then(m => { A = m; });
  const sub = document.createElement('div'); sub.style.cssText = 'position:absolute;left:0;right:0;bottom:64px;display:flex;justify-content:center;opacity:0'; sub.innerHTML = '<div style="display:flex;align-items:center;gap:18px;background:#fff;border-radius:40px;padding:12px 34px 13px 14px;box-shadow:0 10px 34px rgba(6,30,70,.28)"><b style="font:700 25px/1 \'Bai Jamjuree\';color:#fff;padding:10px 20px 11px;border-radius:30px"></b><span style="font:600 37px/1.25 \'Bai Jamjuree\';color:#0b2c52"></span></div>'; fo.appendChild(sub);
  const say = (t, L) => { const l = L.find(q => t >= q[0] && t < q[1]); if (!l) { sub.style.opacity = 0; return; } const b = sub.querySelector('b'), p = sub.querySelector('span'); b.textContent = l[2] ? 'สายน้ำ' : 'ยอดน้ำ'; b.style.background = l[2] ? '#3fa9e0' : '#0b63b8'; p.textContent = l[3]; const k = ease((t - l[0]) / 0.16) * (1 - ease((t - l[1] + 0.12) / 0.12)); sub.style.opacity = k; sub.firstChild.style.transform = `translateY(${(1 - k) * 14}px)`; };
  const cast = []; let SPR = {}, LINES2 = [];
  const spr = (k, to, dt, f, z) => { const q = SPR[k] || (SPR[k] = [to, 0]), w = f * 6.2832, n = Math.max(1, Math.ceil(dt * w / 0.3)), h = dt / n; for (let i = 0; i < n; i++) { q[1] += ((to - q[0]) * w * w - 2 * z * w * q[1]) * h; q[0] += q[1] * h; } return q[0]; };
  // crouch → jump → land with a soft squash
  const hop = (t, t0, H = 0.2) => { const u = t - t0; if (u < 0 || u > 1.15) return [0, 1]; if (u < 0.2) return [0, 1 - 0.13 * Math.sin(u / 0.2 * Math.PI / 2)]; if (u < 0.6) { const v = (u - 0.2) / 0.4; return [H * 4 * v * (1 - v), v < 0.25 ? lerp(0.87, 1.07, v / 0.25) : lerp(1.07, 1.0, (v - 0.25) / 0.75)]; } const v = u - 0.6; return [0, 1 - 0.12 * Math.exp(-v * 7) * Math.cos(v * 17)]; };
  const vm9 = (i, t, d, z) => { const v = window.__VO[z][i][Math.round(t * 30)]; return v === undefined || (z === 'm' && v < 0) ? d : v; };
  const syl = (t, i) => clamp(0.5 + 0.5 * Math.sin(t * 15.5 + i + Math.sin(t * 4.3) * 1.4)) * (0.55 + 0.45 * Math.abs(Math.sin(t * 2.7 + i))) * 0.8 + 0.08;
  const SZ = 1.42;
  function act(i, t, dt, o) {   // o: x,z,ry + weights of skill actions; every joint then follows through a spring, heavier parts later
    const a = cast[i], c = a.c, K = i ? 's' : 'y', talk = LINES2.find(l => t >= l[0] && t < l[1] - 0.12 && l[2] === i), oth = LINES2.find(l => t >= l[0] && t < l[1] && l[2] !== i);
    const [hy, sq] = o.hops ? o.hops.reduce((r, h) => { const q = hop(t, h[0], h[1]); return q[0] || q[1] !== 1 ? q : r; }, [0, 1]) : [0, 1];
    const ph = o.phase, w = ph == null ? 0 : (o.wk ?? 1), sn = Math.sin(ph || 0), cs = Math.cos(ph || 0);
    const nz = (f, s) => (Math.sin(t * f + s) + 0.6 * Math.sin(t * f * 1.73 + s * 2.1)) / 1.6;
    const p = { ...o, s: SZ, ry: o.cut ? o.ry : spr(K + 'ry', o.ry, dt, 1.7, 0.8), mouth: window.__VO ? vm9(i, t, 0.5, 'm') : talk ? syl(t, i * 2) : 0.5, round: window.__VO ? vm9(i, t, 0.3, 'r') || 0.3 : talk ? 0.5 + 0.5 * Math.sin(t * 9) : 0.3, nod: Math.max(o.nod || 0, oth && !w ? 0.55 * clamp(Math.sin(t * 1.9 + i) * 2) : 0), lean: (o.lean || 0) + (talk ? 0.05 : 0) };
    
    A.pose(a, Math.abs(t), p);
    if (!c.legBase) c.legBase = c.legs.map(l => [l.position.y, l.position.z]);
    const LEG = i ? .4 : .45, UP = i ? .1 : .14;   // a little more leg, so the feet read as feet and not as sitting
    c.legs.forEach((l, j) => { const q = (ph || 0) + j * Math.PI, sw = Math.sin(q), up = Math.max(0, Math.cos(q)); l.rotation.x = (-.42 * sw + .04) * w; if (!i) l.rotation.z *= 1 - .3 * w; l.position.y = c.legBase[j][0] + .13 * up * w; l.scale.y = 1 + LEG; l.children[1].scale.y = 1 / (1 + LEG); });
    if (w > .001) { const both = clamp((o.wai || 0) + (o.clap || 0) + (o.cheer || 0)), one = clamp((o.point || 0) + (o.wave || 0)); c.arms.forEach((r, j) => { const g = w * (1 - Math.max(both, j === (o.arm ?? 1) ? one : 0)), sw = (j ? -1 : 1) * Math.sin(ph); r.sh.rotation.z = lerp(r.sh.rotation.z, r.s * .95, g); r.sh.rotation.x = lerp(r.sh.rotation.x, .5 * sw - .1, g); r.el.rotation.z = lerp(r.el.rotation.z, r.s * (i ? .15 : -1.0), g); r.el.rotation.x = lerp(r.el.rotation.x, (i ? -.4 : -.5) - .3 * Math.max(0, -sw), g); }); }
    // extra life on top of the pose
    c.head.rotation.y += (o.look || 0) + nz(0.8, i * 3) * 0.05; c.head.rotation.x += (talk ? 0.05 * nz(4.1, i) + 0.03 : 0); c.head.rotation.z += (talk ? 0.055 * nz(2.6, i + 4) * (1 - .6 * w) : 0) + cs * 0.012 * w; c.root.rotation.y += sn * .05 * w; c.head.rotation.y -= sn * .05 * w;
    if (talk && !o.busy && w < .5) for (const [j, r] of c.arms.entries()) { const b = 0.5 + 0.5 * nz(2.3, j * 4 + i); r.sh.rotation.x += -0.5 - 0.25 * b; r.sh.rotation.z += r.s * -0.1; r.el.rotation.x += -0.35 * b; }
    const fol = (ob, k, f, z, ax = 'xyz') => { for (const q of ax) ob.rotation[q] = spr(K + k + q, ob.rotation[q], dt, f, z); };
    fol(c.head, 'h', 2.3, 0.42); c.arms.forEach((r, j) => { fol(r.sh, 'u' + j, w ? 6 : 3.6, 0.55); fol(r.el, 'f' + j, w ? 5 : 3.0, 0.5); r.sh.scale.y = spr(K + 'st' + j, r.sh.scale.y, dt, 3.4, 0.7); r.hand.scale.y = 1 / r.sh.scale.y; });
    const sh = spr(K + 'sw', Math.sin(t * 0.9 + i * 2) > 0 ? 1 : -1, dt, 0.5, 0.95) * (1 - w), bob = 1 - 0.012 * sn * sn * w, S2 = c.root.scale.x, S3 = sq * bob;
    c.root.scale.set(S2 * (1 + (1 - S3) * 0.5), S2 * S3, S2 * (1 + (1 - S3) * 0.5)); c.root.position.y = c.baseY * S3 + hy / (a.sc * SZ) + (Math.sin(t * 2.2 + i) * 0.012) + .05 * cs * cs * w + UP;
    c.holder.rotation.z = spr(K + 'rl', -cs * 0.02 * w + sh * 0.02, dt, 3.4, 0.8);
    c.holder.rotation.x = spr(K + 'tl', c.holder.rotation.x + .045 * w, dt, 2.4, 0.7);
    a.b.scale.setScalar(a.sc * SZ * 2.7 * (1 - Math.min(hy, 0.4)));
    const g = st.YB.guides[i]; if (g) { g.root.visible = true; g.root.children.forEach(q => q.visible = false); g.root.position.set(o.x, 0, o.z); }
  }
  // ═══ full film ═══  BAR2 = one bar of "Inspiration"
  const BAR2 = 2, FY = (x, z) => st.floorY(x, z);
  // booth staging in booth space: F = towards the visitor, S = side the camera stands on
  const FV = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] };
  const at = (b, f, r, sd = 1) => { const F = FV[b.f], A2 = [F[1] * sd, F[0] * -sd]; return [b.x + F[0] * f + A2[0] * r, b.z + F[1] * f + A2[1] * r]; };
  const BT = { wari: { x: -15.72, z: 8.52, f: 'e' }, snap: { x: -16.32, z: 3.3, f: 'e' }, cia: { x: -16.32, z: -1.48, f: 'e' }, cc: { x: 8.69, z: -16.37, f: 's' }, wsp: { x: 14.4, z: -16.37, f: 's' }, twq: { x: 19.59, z: -16.37, f: 's' } };
  const who = ['y', 's'];
  // booth shot: sp = who talks/points (0 ยอดน้ำ, 1 สายน้ำ), the other one reacts
  function boothShot(b, sp, o = {}) { const sd = o.sd || 1, D = o.back || 0; return {
    cam: (u, d) => { const k = sine(u / d), p0 = at(b, 4.75 + D, 4.1 - .1 * D, sd), p1 = at(b, 4.35 + D, 3.6 - .1 * D, sd), l = at(b, 1.75, .75, sd); return [[lerp(p0[0], p1[0], k), 1.45, lerp(p0[1], p1[1], k)], [l[0], 1.02, l[1]], o.fov || 42]; },
    play: (u, t, dt, d, c) => { const m = at(b, 2.57, 1.0, sd), n = at(b, 3.5, .3, sd), sg = sd, arm = sd > 0 ? 1 : 0, w = (a, e, f) => W1(u, a, e, f), q = 1 - sp;
      act(sp, t, dt, { x: m[0], z: m[1], ry: A.faceTo(m[0], m[1], c[0], c[1]) + .15 * sg, point: w(.45, d - 1.3, .3), arm, busy: 1, look: .55 * sg * w(1.3, 2.5, .35), hops: [[d - 1.0, .13]] });
      act(q, t, dt, { x: n[0], z: n[1], ry: A.faceTo(n[0], n[1], c[0], c[1]) + .2 * sg, look: .5 * sg * w(.9, d - 1.9, .4), expr: o.wow && u > 1.2 && u < 2.5 ? 'o' : 'happy', clap: o.wow ? w(d - 2.0, d - .4) : 0, think: o.think ? w(1.0, 2.6) : 0, cheer: o.cheer ? w(d - 1.4, d + .3) : 0, hops: o.cheer ? [[d - 1.4, .15]] : [] }); } }; }
  // second framing of the same booth: tighter, no change of side; the talker shows the exhibit first, then turns to the partner
  function boothClose(b, sp, o = {}) { const sd = o.sd || 1; return {
    cam: (u, d) => { const k = sine(u / d), p0 = at(b, 4.75, 4.1, sd), p1 = at(b, 4.5, 3.8, sd), l = at(b, 1.98, .62, sd); return [[lerp(p0[0], p1[0], k), 1.35, lerp(p0[1], p1[1], k)], [l[0], .84, l[1]], o.fov || 34]; },
    play: (u, t, dt, d, c) => { const m = at(b, 2.57, 1.0, sd), n = at(b, 3.5, .3, sd), arm = sd > 0 ? 1 : 0, w = (a, e, f) => W1(u, a, e, f), q = 1 - sp;
      [[sp, m, .15], [q, n, .2]].forEach(([i, p, r]) => { const S = i === sp, L2 = d > 6;
        act(i, t, dt, { x: p[0], z: p[1], ry: A.faceTo(p[0], p[1], c[0], c[1]) + r * sd, look: S ? .5 * sd * w(.5, 1.8, .35) - .45 * sd * w(4.4, 6.0, .35) : .45 * sd * w(.6, 2.4, .4), point: S ? w(-.4, 2.5, .3) : 0, arm, busy: S && u < 2.5 ? 1 : 0, nod: S && L2 ? w(4.6, 6.2) : 0, clap: S && L2 ? w(d - 2.0, d - .4) : 0, cheer: !S && o.cheer ? w(d - 1.3, d + .3) : 0, hops: S ? [] : L2 ? [[4.1, .1], [d - 1.3, .15]] : [[d - 1.3, .15]] }); }); } }; }
  const W1 = (t, a, b, f = .18) => ease((t - a) / f) * (1 - ease((t - b + f) / f));
  // walking towards the camera along a straight line from P to Q
  function walkShot(P, Q, o = {}) { const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), tx = (Q[0] - P[0]) / L, tz = (Q[1] - P[1]) / L, v = o.v || .95, ld = o.lead || 3.55; return {
    cam: u => { const s = u * v + ld, x = P[0] + tx * s - tz * (o.side || 0), z = P[1] + tz * s + tx * (o.side || 0); return [[x, FY(x, z) + (o.h || 1.38), z], [P[0] + tx * u * v, FY(P[0] + tx * u * v, P[1] + tz * u * v) + .95, P[1] + tz * u * v], o.fov || 40]; },
    play: (u, t, dt, d, c) => [0, 1].forEach(j => { const la = j ? .56 : -.56, x = P[0] + tx * (u * v - j * .12) - tz * la, z = P[1] + tz * (u * v - j * .12) + tx * la; act(j, t, dt, { x, z, y: FY(x, z), ry: Math.atan2(tx, tz) + (j ? 1 : -1) * -.06, phase: u * v / .33 * Math.PI + j * 1.9, look: (j ? .3 : -.3) * W1(u, 1.2 + j * 1.1, 2.4 + j * 1.1, .4), wave: o.wave === j ? W1(u, 1.6, 3.4) : 0, arm: j ? 0 : 1 }); }) }; }
  const pair = (y, s, C, L, fov, fn) => ({ cam: (u, d) => { const k = sine(u / d); return [C[0].map((v, i) => lerp(v, C[1][i], k)), L, fov]; }, play: (u, t, dt, d, c) => { const w = (a, b, f) => W1(u, a, b, f), o = fn(u, d, w); [y, s].forEach((p, j) => act(j, t, dt, { x: p[0], z: p[1], y: p[3] ?? FY(p[0], p[1]), ry: A.faceTo(p[0], p[1], c[0], c[1]) + (p[2] || 0), ...o[j] })); } });
  const g0 = (x, z, dy) => [x, FY(x, z) + dy, z];
  // walking towards the camera along the visitors' own route (keeps clear of furniture and people)
  const rail = (s0, off, fov, v = .95) => ({ first: 1, cam: u => { const R = st.rail, cs = s0 + u * v + 3.55, C = R.beyond(cs), C2 = R.beyond(cs + .4), l = Math.hypot(C2[0] - C[0], C2[1] - C[1]) || 1, p0 = cast[0].at, p1 = cast[1].at, o = off * .84; return [[C[0] - (C2[1] - C[1]) / l * o, 1.38, C[1] + (C2[0] - C[0]) / l * o], [(p0[0] + p1[0]) / 2, .95, (p0[1] + p1[1]) / 2], fov]; },
    play: (u, t, dt) => { const R = st.rail, s = s0 + u * v; [0, 1].forEach(j => { const q = R.beyond(s - j * .12), q2 = R.beyond(s - j * .12 + .5), l = Math.hypot(q2[0] - q[0], q2[1] - q[1]) || 1, tx = (q2[0] - q[0]) / l, tz = (q2[1] - q[1]) / l, la = (j ? .56 : -.56) + off; act(j, t, dt, { x: q[0] - tz * la, z: q[1] + tx * la, ry: Math.atan2(tx, tz), phase: u * v / .33 * Math.PI + j * 1.9, look: j ? .28 * W1(u, 1.2, 2.6, .5) : -.28 * W1(u, 3, 4.4, .5) }); }); } });
  // [bars, shot, [[from, to, who, line] …]]  (times inside the shot, seconds)
  const FILM = [
    [5, pair([-22.86, 25.2], [-24.02, 25.35], [[-23.45, 1.32, 29.3], [-23.45, 1.32, 28.3]], [-23.42, 1.02, 24], 40, (u, d, w) => [{ wai: w(.6, 1.9), busy: u < 2.4, look: -.55 * w(2.8, 4.6, .4), wave: w(6.5, 8.2), arm: 1, cheer: w(d - 1.4, d - .2), hops: [[6.4, .1], [d - 1.4, .2]] }, { look: .6 * w(.9, 2.3, .4) + .5 * w(6.6, 8.4, .4), wave: w(2.55, 4.6), arm: 0, busy: u < 4.6, clap: w(5.0, 6.2), cheer: w(d - 1.3, d - .1), hops: [[2.5, .1], [d - 1.25, .19]] }]), [[.8, 2.5, 0, 'สวัสดีครับ ผมยอดน้ำ'], [2.65, 6.25, 1, 'สายน้ำค่ะ ยินดีต้อนรับสู่งาน MWA Innovation Day 2027'], [6.4, 9.8, 0, 'วันนี้เราจะพาเดินชมงานที่ชั้น 5 กันครับ']]],
    [5, pair([-24.0, 14.7, .1], [-22.8, 14.9, .1], [[-22.7, 1.45, 18.7], [-22.95, 1.45, 18.1]], [-23.7, 1.14, 13.6], 42, (u, d, w) => [{ point: w(.4, 2.9, .3), arm: 0, busy: u < 2.9, look: -.5 * w(.9, 2.3, .35), cheer: w(3.1, 4.6), wai: w(7.6, 9.4), hops: [[3.05, .16]] }, { look: -.5 * w(.8, 2.6, .4) - .35 * w(6.2, 8, .4), clap: w(3.3, 5.8), nod: w(6.4, 8.4), hops: [[3.35, .12]] }]), [[.45, 2.6, 0, 'มุมรางวัลของ กปน. ครับ'], [2.75, 5.9, 0, 'ปีนี้เราได้รางวัลกว่า 15 รางวัล'], [6.05, 9.7, 0, 'เป็นความภูมิใจของชาว กปน. ครับ']]],
    [4, pair([-17.7, 14.5, -.05], [-17.4, 15.35, -.05], [[-13.5, 1.5, 14.75], [-13.95, 1.5, 14.75]], [-17.6, 1.18, 15.25], 46, (u, d, w) => [{ nod: w(1, 3.8), look: -.45 * w(1, 2.8, .4), cheer: w(d - 1.7, d - .3), hops: [[d - 1.7, .16]] }, { point: w(.5, 3.6, .3), arm: 0, busy: u < 3.6, look: -.4 * w(1.4, 2.8, .35), wave: w(5.2, 7), hops: [[4.4, .1]] }]), [[.45, 4.1, 1, 'ก่อนอื่นเลย มาถึงงานแล้ว ลงทะเบียนก่อนนะคะ'], [4.25, 7.8, 1, 'แล้วไปเยี่ยมชมบูธนวัตกรรมต่าง ๆ กันค่ะ']]],
    [3, rail(20.9, .5, 40), [[.5, 5.2, 0, 'บูธนวัตกรรมของ กปน. อยู่ทางนี้ครับ']]],
    [2, boothShot(BT.wari, 0), [[.35, 3.95, 0, 'วารีกุญชร หุ่นยนต์เรือสำรวจคลองส่งน้ำดิบครับ']]],
    [4, boothClose(BT.wari, 0, { cheer: 1 }), [[.2, 4.0, 0, 'วัดความลึกของคลองด้วยโซนาร์ ไม่ต้องมีคนอยู่บนเรือ'], [4.15, 7.8, 1, 'ได้เหรียญเงินจากงาน iENA ที่เยอรมนีด้วยค่ะ']]],
    [2, boothShot(BT.snap, 1, { think: 1 }), [[.35, 3.95, 1, 'Snap On อุปกรณ์ช่วยขยายแหวนยางยีโบลท์ค่ะ']]],
    [4, boothClose(BT.snap, 1, { cheer: 1 }), [[.2, 4.0, 1, 'ใช้ตอนซ่อมท่อ ลดเวลาทำงานได้ 1 ชั่วโมงต่องาน'], [4.15, 7.8, 0, 'ซ่อมเสร็จไว ก็กลับมาจ่ายน้ำได้เร็วขึ้นครับ']]],
    [2, boothShot(BT.cia, 0), [[.35, 3.95, 0, 'C.I.A. กล้องอัจฉริยะ ควบคุมงานวางท่อประปาครับ']]],
    [4, boothClose(BT.cia, 0, { cheer: 1 }), [[.2, 4.2, 0, 'ใช้ AI ตรวจการปิดฝาท่อ ถ้าไม่ได้มาตรฐานจะแจ้งเตือนทันที'], [4.35, 7.8, 1, 'ได้เหรียญเงินจากงานประกวดที่ไต้หวันค่ะ']]],
    [3, rail(79.6, 0, 48), [[.4, 5.2, 1, 'ห้องนี้เป็นบูธของบริษัทพันธมิตร 12 บูธค่ะ']]],
    [4, pair([-9.5, -24.2, -.05], [-8.2, -23.8, -.05], [[-6.9, 1.55, -19.6], [-7.3, 1.55, -20.0]], [-9.2, 1.18, -25.0], 46, (u, d, w) => [{ point: w(.5, 3.4, .3), arm: 0, busy: u < 3.4, look: -.5 * w(1.2, 2.8, .4), hops: [[d - 1.2, .13]] }, { look: -.4 * w(1, 2.8, .4), wave: w(4.4, d - .8), arm: 1, hops: [[4.3, .1]] }]), [[.4, 4.1, 0, 'มีเครื่องวัดคุณภาพน้ำ ปั๊ม และอุปกรณ์ระบบประปา'], [4.25, 7.7, 1, 'แวะพูดคุยกับแต่ละบริษัทได้เลยค่ะ']]],
    [2, boothShot(BT.cc, 0), [[.35, 3.95, 0, 'Chlorine Care ระบบเติมคลอรีนอัตโนมัติครับ']]],
    [2, boothClose(BT.cc, 1, { cheer: 1 }), [[.2, 3.9, 1, 'วัดค่าคลอรีนในน้ำ แล้วเติมเพิ่มให้เองค่ะ']]],
    [2, boothShot(BT.wsp, 1), [[.35, 3.95, 1, 'Water Safety Plan ดูแลน้ำตั้งแต่ต้นน้ำถึงก๊อกค่ะ']]],
    [2, boothClose(BT.wsp, 0, { cheer: 1 }), [[.2, 3.9, 0, 'ติดกันคือคลินิกน้ำสะอาด ถามเรื่องคุณภาพน้ำได้ครับ']]],
    [2, boothShot(BT.twq, 0), [[.35, 3.95, 0, 'TWQ Online ระบบตรวจสอบคุณภาพน้ำประปาออนไลน์ครับ']]],
    [4, boothClose(BT.twq, 0, { cheer: 1 }), [[.2, 3.9, 0, 'ดูค่าคุณภาพน้ำได้จาก 62 สถานีตรวจวัด'], [4.05, 7.8, 1, 'เข้าไปดูได้ที่ twqonline.mwa.co.th ค่ะ']]],
    [4, pair([7.0, -24.2, .1], [6.7, -25.6, .1], [[2.6, 1.65, -25.9], [3.6, 1.65, -25.65]], [9.5, 1.35, -25.2], 48, (u, d, w) => [{ look: -.4 * w(1.0, 2.8, .4), nod: w(1, 3.6), point: w(4.3, 6.2, .3), arm: 1, hops: [[4.3, .12]] }, { point: w(.5, 3.5, .3), arm: 0, busy: u < 3.5, look: -.5 * w(1.3, 2.7, .35), clap: w(5.6, 7.6) }]), [[.4, 3.9, 1, 'MWA Convention Hall ใช้จัด Workshop ค่ะ'], [4.05, 7.7, 0, 'มีเวที จอ LED และโต๊ะนั่งทำกิจกรรมกลุ่มครับ']]],
    [4, pair([13.6, -5.0, .05], [14.58, -5.0, -.05], [[14.5, 1.75, -9.2], [14.3, 1.7, -8.7]], [14.1, .72, -4.9], 50, (u, d, w) => [{ point: w(.4, 3.4, .3), arm: 0, busy: u < 3.4, look: -.5 * w(1.2, 2.6, .4), nod: w(4.6, 6.4) }, { cheer: w(d - 1.8, d - .1), hops: [[4.0, .1], [d - 1.8, .17]], look: .3 * w(.6, 2.2, .4) }]), [[.4, 3.7, 0, 'ปิดท้ายที่ห้อง Auditorium ครับ'], [3.85, 7.6, 1, 'หาที่นั่งแล้วดูบนเวทีกับจอใหญ่ได้เลยค่ะ']]],
    [4, pair([21.5, 13.5, 0, -1.45], [22.9, 13.5, 0, -1.45], [[22.2, -.4, 8.9], [22.2, -.4, 9.3]], [22.2, .16, 14.3], 60, (u, d, w) => [{ wave: w(4.3, 6.3), arm: 0, cheer: w(d - 1.7, d + .5), hops: [[d - 1.7, .2]] }, { wai: w(.4, 1.9), wave: w(4.4, 6.3), arm: 1, busy: u < 2, cheer: w(d - 1.6, d + .5), hops: [[d - 1.6, .19]] }]), [[.45, 4.2, 1, 'แล้วพบกันในงาน MWA Innovation Day 2027 นะคะ'], [4.35, 6.4, 0, 'พบกันครับ']]],
    [3, 'end', []]];
  let acc = 0; for (const f of FILM) { f.t = acc; acc += f[0] * BAR2; f.d = f[0] * BAR2; }
  const FILMLEN = acc, LINES0 = FILM.flatMap(f => f[2].map(l => [f.t + l[0], f.t + l[1], l[2], l[3]]));
  window.__film = FILM.map(f => [f.t, f.d, f[2].map(l => l.slice())]);
  SC.show = { pre: 0, dur: FILMLEN,
    setup() { st.root.classList.add('film-nolbl'); st.simT = 40; for (const p of W.people) { p.lag = 0; p.lo = null; p.hy = 0; } st.syncPeople(); W.people.forEach((pp, n) => { pp.fh = pp.mode === 'walk'; }); st.walk = null; st.filmLook = true; st.YB.walkOn = false; st.YB.q.length = 0; ctl.enabled = false; st.auto = false; SPR = {}; this.si = -1;
      if (!cast.length) { cast.push(...A.makeCast(W.interior, ['yod', 'sai'])); st.shPend = true; } },
    frame(t, dt, dur) {
      { const k = easeIO((t - .15) / 1.3), l = $('.lift'); l.style.display = k >= 1 ? 'none' : 'block'; l.children[0].style.transform = `translateX(${-k * 101}%)`; l.children[1].style.transform = `translateX(${k * 101}%)`; }
      let si = FILM.length - 1; while (si > 0 && t < FILM[si].t - 1e-6) si--; if (si !== this.si) { SPR = {}; this.si = si; }
      let f = FILM[si], u = t - f.t, d = f.d; const end = f[1] === 'end'; if (end) { f = FILM[si - 1]; u = t - f.t; d = f.d + 1e3; }
      const sh = f[1], du = end ? f.d : d; if (sh.first) sh.play(u, t, dt); const [p, l, fov] = sh.cam(Math.min(u, du), du); if (!sh.first) sh.play(u, t, dt, du, [p[0], p[2]]);
      cam.up.set(0, 1, 0); cam.position.set(...p); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...l); cam.setViewOffset(1920, 1080, 0, 78, 1920, 1080); ctl.target.set(...l);
      say(t, LINES0); card(t, end ? { key: 'end', t0: FILM[si].t, t1: dur + 3, ey: 'การประปานครหลวง', h1: 'MWA Innovation Day 2027', h2: 'ชั้น 5 อาคารสุทธิอุทกากร', sm: '', url: '', logo: true, bg: 'radial-gradient(ellipse at 50% 45%,rgba(6,40,96,.74),rgba(2,14,36,.94))' } : null);
      fades(t, [[0, .3, 1, 0], [dur - 1.2, dur - .04, 0, 1]]); } };


  // ═══ continuous version: the mascots walk from stop to stop towards a camera that glides ahead of them ═══
  const cat = (P, n = 24) => { if (P.length === 2) return [P[0], P[1]]; const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push(b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } o.push(P[P.length - 1]); return o; };
  const poly = P => { const C = cat(P), S = [0]; for (let i = 1; i < C.length; i++) S.push(S[i - 1] + Math.hypot(...C[i].map((v, q) => v - C[i - 1][q]))); const L = S[S.length - 1]; const f = k => { const s = clamp(k) * L; let i = 1; while (i < S.length - 1 && S[i] < s) i++; const a = C[i - 1], b = C[i], r = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return a.map((v, q) => lerp(v, b[q], r)); }; f.L = L; f.tan = k => { const e = window.__OLDL ? .012 * window.__OLDL / L : .012, a = f(k - e), b = f(k + e), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }; return f; };
  // progress with a soft start and stop; returns [k, speed / top speed]
  const trap = (u, d, a = .8) => { u = clamp(u, 0, d); const v = 1 / (d - a), r = x => { x = clamp(x / a); return x * x * (3 - 2 * x); }, I = x => { x = clamp(x / a); return a * (x * x * x - x * x * x * x / 2); }; const up = u < a ? I(u) : a / 2 + (u - a); const k = u <= d - a ? up : (d - a) - I(d - u); return [clamp(k * v), Math.min(r(u), r(d - u))]; };
  const near = (a, r) => { while (a - r > Math.PI) a -= 2 * Math.PI; while (a - r < -Math.PI) a += 2 * Math.PI; return a; };
  const boothStop = (b, d, first, second, third, lines, o = {}) => ({ d, y: at(b, 2.57, 1.0), s: at(b, 3.5, .3), off: [.15, .2],
    cam: (u, d) => { const k = ease((u - 3.6) / 1.7), e = sine(u / d) * .22, p = [at(b, 4.75, 4.1), at(b, 4.62, 3.92)], l = [at(b, 1.75, .75), at(b, 1.98, .62)], F = FV[b.f]; return [[lerp(p[0][0], p[1][0], k) - F[0] * e, lerp(1.45, 1.35, k), lerp(p[0][1], p[1][1], k) - F[1] * e], [lerp(l[0][0], l[1][0], k), lerp(1.02, .84, k), lerp(l[0][1], l[1][1], k)], lerp(42, 34.5, k)]; },
    fn: (u, d, w) => [0, 1].map(j => { const A1 = first === j, B = second === j, C = third === j, end = third == null ? 1 : 0; return { arm: 1,
      point: Math.max(A1 ? w(.15, 3.3, .3) : 0, B ? w(4.2, 6.6, .3) : 0), busy: (A1 && u < 3.3) || (B && u > 4.0 && u < 6.6) ? 1 : 0,
      look: (A1 ? .5 * w(1.1, 2.4, .35) : .5 * w(.8, 2.8, .4)) + (B ? .5 * w(4.9, 6.1, .35) : .45 * w(4.6, 6.6, .4)) - (j ? 0 : .45 * w(8.2, 9.6, .35)), nod: !A1 ? w(2.6, 3.8) : 0,
      think: !A1 && o.think ? w(1.0, 2.6) : 0, clap: third != null && !C ? w(d - 2.4, d - .7) : 0, cheer: third != null ? (C ? w(d - 1.7, d - .4) : 0) : (!B ? w(d - 1.7, d - .4) : 0),
      hops: C ? [[7.7, .1], [d - 1.7, .15]] : third == null && !B ? [[d - 1.7, .15]] : [] }; }), lines });
  const go = (d, o = {}) => ({ move: 1, d, ...o });
  const spot = (d, y, s, off, C, L, fov, fn, lines, o = {}) => ({ d, y, s, off, cam: (u, d) => { const k = sine(u / d); return [C[0].map((v, i) => lerp(v, C[1][i], k)), L, fov]; }, fn, lines, ...o });
  const shift = (S, dx, dz) => ({ y: [S.y[0] + dx, S.y[1] + dz], s: [S.s[0] + dx, S.s[1] + dz], off: S.off, cam: (u, d) => { const [p, l, f] = S.cam(0, 1); return [[p[0] + dx, p[1], p[2] + dz], [l[0] + dx, l[1], l[2] + dz], f]; }, ghost: 1, d: 0 });
  const wari = boothStop(BT.wari, 11.0, 0, 0, 1, [[.1, 3.7, 0, 'วารีกุญชร หุ่นยนต์เรือสำรวจคลองส่งน้ำดิบครับ'], [3.85, 7.5, 0, 'วัดความลึกของคลองด้วยโซนาร์ ไม่ต้องมีคนอยู่บนเรือ'], [7.65, 10.7, 1, 'ได้เหรียญเงินจากงาน iENA ที่เยอรมนีด้วยค่ะ']]);
  const snap = boothStop(BT.snap, 7.9, 1, 1, null, [[.1, 3.7, 1, 'Snap On อุปกรณ์ช่วยขยายแหวนยางยีโบลท์ค่ะ'], [3.85, 7.5, 1, 'ใช้ตอนซ่อมท่อ ลดเวลาทำงานได้ 1 ชั่วโมงต่องาน']], { think: 1 });
  const cia = boothStop(BT.cia, 11.0, 0, 0, 1, [[.1, 3.7, 0, 'C.I.A. กล้องอัจฉริยะ ควบคุมงานวางท่อประปาครับ'], [3.85, 7.7, 0, 'ใช้ AI ตรวจการปิดฝาท่อ ถ้าไม่ได้มาตรฐานจะแจ้งเตือนทันที'], [7.85, 10.7, 1, 'ได้เหรียญเงินจากงานประกวดที่ไต้หวันค่ะ']]);
  const cc = boothStop(BT.cc, 8.0, 0, 1, null, [[.1, 3.7, 0, 'Chlorine Care ระบบเติมคลอรีนอัตโนมัติครับ'], [3.85, 7.5, 1, 'วัดค่าคลอรีนในน้ำ แล้วเติมเพิ่มให้เองค่ะ']]);
  const wsp = boothStop(BT.wsp, 8.0, 1, 0, null, [[.1, 3.7, 1, 'Water Safety Plan ดูแลน้ำตั้งแต่ต้นน้ำถึงก๊อกค่ะ'], [3.85, 7.6, 0, 'ติดกันคือคลินิกน้ำสะอาด ถามเรื่องคุณภาพน้ำได้ครับ']]);
  const twq = boothStop(BT.twq, 8.2, 0, 1, null, [[.1, 3.8, 0, 'TWQ Online ดูคุณภาพน้ำประปาออนไลน์ จาก 62 สถานีครับ'], [3.95, 7.3, 1, 'เข้าไปดูได้ที่ twqonline.mwa.co.th ค่ะ']]);
  const TAKES = {
    t1: [
      spot(6.3, [-24.9, 24.4], [-23.7, 24.55], [0, 0], [[-24.2, 1.36, 20.1], [-24.25, 1.36, 20.45]], [-24.3, 1.0, 25], 42, (u, d, w) => [{ wai: w(.6, 1.9), busy: u < 2.4, look: -.55 * w(2.8, 4.6, .4), nod: w(3.2, 5) }, { look: .6 * w(.9, 2.3, .4), wave: w(2.55, 4.6), arm: 0, busy: u < 4.6, hops: [[2.5, .1]] }], [[.8, 2.5, 0, 'สวัสดีครับ ผมยอดน้ำ'], [2.65, 6.2, 1, 'สายน้ำค่ะ ยินดีต้อนรับสู่งาน MWA Innovation Day 2027']]),
      go(6.0, { vy: [[-25.0, 20.4], [-25.2, 16.8]], vs: [[-23.9, 20.5], [-24.1, 17.0]], cv: [[-23.0, 1.4, 16.6], [-21.3, 1.45, 16.1], [-21.2, 1.45, 17.5]], track: 1, tk: .76, lead: 1.18, lines: [[.15, 3.8, 0, 'วันนี้เราจะพาเดินชมงานที่ชั้น 5 กันครับ']] }),
      spot(9.0, [-23.9, 14.7], [-22.7, 14.9], [.1, .1], [[-22.7, 1.45, 18.7], [-22.95, 1.45, 18.1]], [-23.7, 1.14, 13.6], 42, (u, d, w) => [{ point: w(.1, 2.4, .3), arm: 0, busy: u < 2.4, look: -.5 * w(.6, 1.9, .35), cheer: w(2.6, 4.1), wai: w(6.6, 8.4), hops: [[2.55, .16]] }, { look: -.5 * w(.5, 2.2, .4) - .35 * w(5.6, 7.4, .4), clap: w(2.8, 5.3), nod: w(5.8, 7.8), hops: [[2.85, .12]] }], [[0, 2.1, 0, 'มุมรางวัลของ กปน. ครับ'], [2.25, 5.3, 0, 'ปีนี้เราได้รางวัลกว่า 15 รางวัล'], [5.45, 8.8, 0, 'เป็นความภูมิใจของชาว กปน. ครับ']]),
      go(5.2, { wait: .95, cv: [[-19.9, 1.46, 16.3], [-16.2, 1.5, 15.0]], track: .8, lead: 1.4, lines: [[1.5, 5.6, 1, 'ก่อนอื่นเลย มาถึงงานแล้ว ลงทะเบียนก่อนนะคะ']] }),
      spot(2.7, [-17.7, 14.5], [-17.4, 15.35], [-.05, -.05], [[-13.5, 1.5, 14.75], [-13.7, 1.5, 14.75]], [-17.6, 1.18, 15.25], 46, (u, d, w) => [{ nod: w(.2, 2.2), look: -.45 * w(.2, 1.8, .4), cheer: 0 }, { point: w(-.6, 1.5, .3), arm: 0, busy: u < 1.5, nod: w(1.4, 2.6) }], [[1.3, 5.1, 1, 'แล้วไปเยี่ยมชมบูธนวัตกรรมต่าง ๆ กันค่ะ']]),
      go(6.0, { vy: [[-14.6, 14.0], [-13.3, 12.6]], vs: [[-14.2, 14.9], [-12.4, 13.2]], cv: [[-12.5, 1.44, 12.6], [-12.0, 1.42, 8.6]], track: 1, lead: 1.2 }),
      wari, go(3.5, { lead: 1.2 }), snap, go(3.3, { lead: 1.2 }), cia, go(2.5, { lead: 1.2 }), shift(cia, 0, -2.6)],
    t2: [
      { ghost: 1, d: 0, y: [-13.4, -21.0], s: [-13.6, -20.0], off: [0, 0], cam: () => [[-7.4, 1.46, -20.2], [-13.4, 1.0, -20.5], 40] },
      go(4.4, { wait: .5, vy: [[-11.4, -21.8]], vs: [[-10.9, -20.5], [-9.3, -21.9]], track: .8, lines: [[1.5, 5.2, 1, 'ห้องนี้เป็นบูธของบริษัทพันธมิตร 12 บูธค่ะ']] }),
      spot(9.0, [-9.5, -24.2], [-8.2, -23.8], [-.05, -.05], [[-6.9, 1.55, -19.6], [-7.3, 1.55, -20.0]], [-9.2, 1.18, -25.0], 46, (u, d, w) => [{ point: w(1.3, 4.0, .3), arm: 0, busy: u > 1 && u < 4, look: -.5 * w(1.8, 3.4, .4) }, { point: w(-.6, .9, .3), busy: u < .9, look: -.4 * w(1.6, 3.4, .4), wave: w(5.0, 7.4), arm: 1, hops: [[4.9, .1]] }], [[1.35, 4.8, 0, 'มีเครื่องวัดคุณภาพน้ำ ปั๊ม และอุปกรณ์ระบบประปา'], [4.95, 8.0, 1, 'แวะพูดคุยกับแต่ละบริษัทได้เลยค่ะ']])],
    t3: [shift(cc, -3.6, 0), go(3.0), cc, go(3.7, { lead: 1.2 }), wsp, go(3.5, { lead: 1.2 }), twq],
    t4: [
      { ghost: 1, d: 0, y: [4.7, -21.6], s: [4.2, -20.2], off: [0, 0], cam: () => [[2.5, 1.62, -25.6], [5.0, 1.2, -21.5], 48] },
      go(3.6, { vy: [[5.2, -23.2], [6.0, -24.7]], vs: [[4.8, -21.9], [6.1, -23.1]], track: .9, lines: [[1.6, 5.0, 1, 'MWA Convention Hall ใช้จัด Workshop ค่ะ']] }),
      spot(6.4, [6.7, -25.4], [7.0, -24.1], [.1, .1], [[2.6, 1.65, -25.9], [3.3, 1.65, -25.7]], [9.5, 1.35, -25.2], 48, (u, d, w) => [{ look: .4 * w(.2, 1.4, .4), point: w(1.8, 4.0, .3), arm: 0, busy: u > 1.6 && u < 4 }, { point: w(-.8, 1.2, .3), arm: 1, busy: u < 1.2, clap: w(3.2, 5.0) }], [[1.6, 5.4, 0, 'มีเวที จอ LED และโต๊ะนั่งทำกิจกรรมกลุ่มครับ']])],
    t5: [
      spot(5.4, [13.6, -5.0], [14.58, -5.0], [.05, -.05], [[14.5, 1.95, -9.4], [14.3, 1.75, -8.8]], [14.5, .98, -4.9], 52, (u, d, w) => [{ point: w(1.0, 3.6, .3), arm: 0, busy: u < 3.6, look: -.5 * w(1.7, 2.9, .4) }, { cheer: w(3.4, 5.0), look: .3 * w(1.0, 2.6, .4) }], [[.9, 4.4, 0, 'ปิดท้ายที่ห้อง Auditorium ครับ']])],
    t6: [
      { ghost: 1, d: 0, y: [18.4, 13.7, 0, -1.45], s: [26.0, 13.7, 0, -1.45], off: [0, 0], cam: () => [[22.2, -.4, 8.5], [22.2, .16, 14.3], 60] },
      go(3.2, { track: 0, own: 1, lines: [[2.4, 6.1, 1, 'แล้วพบกันในงาน MWA Innovation Day 2027 นะคะ']] }),
      spot(5.4, [21.5, 13.5, 0, -1.45], [22.9, 13.5, 0, -1.45], [0, 0], [[22.2, -.4, 8.6], [22.2, -.4, 9.2]], [22.2, .16, 14.3], 60, (u, d, w) => [{ wave: w(3.0, 4.8), arm: 0, cheer: w(d - 1.2, d + 1.5), hops: [[d - 1.2, .2]] }, { wai: w(.1, 1.5), wave: w(3.1, 4.9), arm: 1, busy: u < 1.6, cheer: w(d - 1.1, d + 1.5), hops: [[d - 1.1, .19]] }], [[3.05, 4.9, 0, 'พบกันครับ']]),
      { end: 1, d: 4.2 }],
  };
  // the first walk again, slower turn towards the award wall; from t = 12.3 s on it is identical to t1
  TAKES.t0 = [{ ...TAKES.t1[0] }, go(7.6, { md: 7.15, l0: 1.66, l1: 6.84, vy: [[-25.1, 20.4], [-25.07, 16.63]], vs: [[-24, 20.5], [-24.43, 17.05]], cv: [[-22.78, 1.4, 17.22], [-22.0, 1.45, 16.02], [-21.33, 1.45, 16.83]], lines: [[.15, 3.8, 0, 'วันนี้เราจะพาเดินชมงานที่ชั้น 5 กันครับ']] }), { ...TAKES.t1[2] }]; TAKES.t0.t0 = -1.6;
  const CS = {}; let ryL = [0, 0];
  function take(name) { const T0 = TAKES[name], tS = T0.t0 || 0; let a = tS; for (const s of T0) { s.t = a; a += s.d; } const dur = a, T = T0.filter(s => s.d > 0);
    const LN = T0.flatMap(s => (s.lines || []).map(l => [s.t + l[0], s.t + l[1], l[2], l[3]]));
    for (const m of T0) if (m.move) { const i = T0.indexOf(m), A0 = T0[i - 1], B0 = T0[i + 1]; m.A = A0; m.B = B0; const cE = A0.cam(A0.d, A0.d || 1), cS = B0.cam(0, B0.d || 1); m.c = [cE, cS]; m.cp = poly([cE[0], ...(m.cv || []), cS[0]]); m.path = [poly([A0.y.slice(0, 2), ...(m.vy || []), B0.y.slice(0, 2)]), poly([A0.s.slice(0, 2), ...(m.vs || []), B0.s.slice(0, 2)])]; }
    const endS = T0.find(s => s.end);
    SC[name] = { pre: 0, pre1: tS ? 0 : 45, dur: dur - tS,
      setup() { SC.show.setup.call(this); if (tS) st.simT -= .1; this.rs = !tS; LINES2 = LN; for (const k in CS) delete CS[k]; this.first = true; },
      frame(t, dt) { t += tS; 
        let s = T[T.length - 1]; for (const q of T) if (t < q.t + q.d - 1e-6) { s = q; break; }
        let u = t - s.t, tp, tl, tf; const ends = s.end ? (u += T[T.length - 2].d, s = T[T.length - 2], 1) : 0, pos = [];
        if (s.move) { const [kc] = trap(u * (s.lead || 1), s.d, Math.min(1.1, s.d * .35)), [a, b] = s.c; tp = s.cp(kc); tf = lerp(a[2], b[2], ease(kc * 1.6));
          [0, 1].forEach(j => { const W0 = s.wait || 0, [k, v] = trap(u - W0 - j * .12, (s.md || s.d) - W0 - .12, .7); pos[j] = [...s.path[j](k), k, v]; });
          const mid = [(pos[0][0] + pos[1][0]) / 2, 1.02, (pos[0][1] + pos[1][1]) / 2], ln = a[1].map((v, i) => lerp(v, b[1][i], kc)), B = (s.track || 0) * ease(kc * 3.2) * (1 - ease((kc - (s.tk || .62)) / (1 - (s.tk || .62)))); tl = ln.map((v, i) => lerp(v, mid[i], B)); if (s.md) { const kl = ease((u - s.l0) / (s.l1 - s.l0)); tl = a[1].map((v, i) => lerp(lerp(v, mid[i], ease(u / 1.2)), b[1][i], kl)); tf += 7 * ease((u - .8) / 1.6) * (1 - ease((u - 5.4) / 2)); } }
        else { const m = Math.min(u, s.d); [tp, tl, tf] = s.cam(m, s.d); pos[0] = s.y; pos[1] = s.s; }
        // the camera itself has weight: it follows its target through a critically damped spring
        const put = (k, v) => { if (this.first) CS[k] = [v, 0]; const q = CS[k], w = 5.2, n = 4, h = dt / n; for (let i = 0; i < n; i++) { q[1] += ((v - q[0]) * w * w - 2 * w * q[1]) * h; q[0] += q[1] * h; } return q[0]; };
        const p = tp.map((v, i) => put('p' + i, v)), l = tl.map((v, i) => put('l' + i, v)), fov = put('f', tf);
        const w = (a, b, f) => W1(u, a, b, f), G = s.move ? null : s.fn(u, s.d, w);
        [0, 1].forEach(j => { const P = pos[j], Yv = (s.move ? (j ? s.B.s : s.B.y) : P)[3], y = Yv ?? FY(P[0], P[1]), fc = A.faceTo(P[0], P[1], p[0], p[2]); let ry, o;
          if (s.move) { const tn = s.path[j].tan(P[2]), hd = Math.atan2(tn[0], tn[1]), v = P[3], n0 = near(hd, ryL[j]), f0 = near(fc, n0), m = clamp(v * 1.5) * (1 - ease((P[2] - .86) / .14)); ry = lerp(f0, n0 + clamp(f0 - n0, -.35, .35), m); const di = clamp(near(fc, ry) - ry, -.75, .75); o = { phase: s.path[j].L * P[2] / .36 * Math.PI + j * 1.9 * 0, wk: v, look: di * .75 * m }; }
          else { ry = near(fc + s.off[j] , ryL[j]); o = G[j]; }
          if (this.first) SPR[(j ? 's' : 'y') + 'ry'] = [ry, 0]; ryL[j] = ry; act(j, t, dt, { x: P[0], z: P[1], y, ry, ...o }); });
        this.first = false;
        cam.up.set(0, 1, 0); cam.position.set(...p); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...l); cam.setViewOffset(1920, 1080, 0, 78, 1920, 1080); ctl.target.set(...l);
        $('.lift').style.display = 'none'; say(t, LN);
        card(t, endS && t > endS.t ? { key: 'end', t0: endS.t, t1: dur + 3, ey: 'การประปานครหลวง', h1: 'MWA Innovation Day 2027', h2: 'ชั้น 5 อาคารสุทธิอุทกากร', sm: '', url: '', logo: true, bg: 'radial-gradient(ellipse at 50% 45%,rgba(6,40,96,.74),rgba(2,14,36,.94))' } : null);
        fades(t, [...(name === 't1' ? [[0, .6, 1, 0]] : []), ...(endS ? [[dur - 1.2, dur - .04, 0, 1]] : [])]); } }; }
  Object.keys(TAKES).forEach(take);


  // ═══ one walk: overhead → down to the lifts → the whole floor → the Auditorium stage. No cut and no dissolve anywhere. ═══
  const T_FLY = 8.9, T_LAND = 13.4;
  const FLY = [[T_FLY, [-6, 61, 57], [4, 0, 4], 45], [10.3, [-31, 46, 33], [-6, 0, 6], 45], [11.5, [-39, 24, 11], [-19, 0, 13], 45], [12.5, [-31, 9.5, 8.5], [-24, .6, 20], 44], [T_LAND, [-24.25, 1.5, 19.7], [-24.3, 1, 24.5], 42]];
  // p = middle of the pair on the floor · c = camera [x, height above floor, z] · v = speed to get here · stop = seconds standing · L = look point · n = name for the lines
  const WK = [
    { p: [-24.3, 24.5], c: [-24.25, 1.36, 20.2], f: 42, stop: 4.2, L: [-24.3, 1, 25], n: 'lift', c2: [-24.2, 1.36, 19.6] },
    { p: [-24.55, 20.6], v: 1.5, c: [-22.4, 1.4, 16.2], f: 46 },
    { p: [-24.85, 17.2], v: 1.5, c: [-21.6, 1.45, 16.3], f: 49 }, { p: [-24.5, 15.8], v: 1.1, c: [-21.6, 1.45, 17.6], f: 47 },
    { p: [-23.35, 14.8], v: .8, c: [-22.35, 1.45, 18.6], f: 43, stop: 5.9, L: [-23.6, 1.14, 13.6], n: 'award', c2: [-22.7, 1.45, 18.2] },
    { p: [-23.2, 14.7], dt: 1.35, c: [-20.6, 1.46, 16.35], f: 52 },
    { p: [-20.6, 14.7], v: 1.6, c: [-15.9, 1.5, 15.4], f: 47, n: 'reg' },
    { p: [-17.6, 14.7], v: 1.45, c: [-13.3, 1.5, 14.7], f: 48, ls: -.5 },
    { p: [-14.7, 14.1], v: 1.6, c: [-11.9, 1.5, 11.0], f: 47 },
    { p: [-13.2, 12.0], v: 1.7, c: [-11.7, 1.5, 7.5], f: 47, ls: .5 },
    { p: [-13.1, 8.5], v: 1.6, n: 'wari' }, { p: [-13.1, 5.9], v: 1.6 }, { p: [-13.1, 3.3], v: 1.6, n: 'snap' }, { p: [-13.1, .9], v: 1.6 }, { p: [-13.1, -1.5], v: 1.6, n: 'cia' }, { p: [-13.1, -5], v: 1.75 },
    { p: [-13.2, -9], v: 1.75, c: [-13.0, 1.5, -13.4] },
    { p: [-14.4, -12.8], v: 1.75, c: [-15.4, 1.55, -17.0], ls: 0 },
    { p: [-16.3, -15.2], v: 1.7, c: [-14.3, 1.6, -18.5], ls: 0, f: 50 },
    { p: [-16.9, -18.2], v: 1.55, c: [-13.8, 1.7, -18.0], ls: 0, f: 53, n: 'rest' },
    { p: [-16.7, -20.6], v: 1.5, c: [-13.85, 1.75, -17.8], f: 54, L: [-16.4, 1.0, -23.0], lw: .55 },
    { p: [-15.6, -21.4], v: .9, c: [-13.5, 1.75, -18.7], f: 53, L: [-16.4, 1.0, -23.0], lw: .3 },
    { p: [-14.2, -21.0], v: 1.1, c: [-10.6, 1.75, -20.2], ls: 0, f: 48 },
    { p: [-11.6, -20.7], v: 1.7, c: [-7.6, 1.9, -22.5], ls: 0, n: 'hall' },
    { p: [-9.6, -22.2], v: 1.6, c: [-6.6, 2.25, -23.8], ls: .3, f: 50 },
    { p: [-9.2, -25.2], v: 1.6, c: [-5.4, 2.55, -26.4], ls: .3, f: 50 },
    { p: [-9.2, -28.6], v: 1.6, c: [-4.9, 2.65, -27.2], ls: .3, f: 51 },
    { p: [-8.6, -31.3], v: 1.6, c: [-4.6, 2.65, -27.1], ls: .3, f: 51 },
    { p: [-6.2, -32.3], v: 1.6, c: [-4.6, 2.6, -26.8], ls: .3, f: 51 },
    { p: [-3.2, -32.2], v: 1.6, c: [-4.9, 2.6, -26.6], ls: .3, f: 51 },
    { p: [-1.4, -30.6], v: 1.6, c: [-5.3, 2.6, -26.4], ls: .3, f: 51 },
    { p: [-1.2, -27.4], v: 1.6, c: [-5.1, 2.5, -25.0], ls: .3, f: 50 },
    { p: [-1.4, -24.2], v: 1.6, c: [-4.4, 2.2, -21.2], ls: .2, f: 50 },
    { p: [-2.6, -21.6], v: 1.6, c: [-3.8, 1.8, -17.0], ls: 0 },
    { p: [-3.7, -19.0], v: 1.65, c: [-3.0, 1.55, -14.3], ls: 0 },
    { p: [-3.6, -16.3], v: 1.65, c: [-.6, 1.5, -12.6], ls: 0 },
    { p: [-2.2, -14.3], v: 1.65, c: [2.3, 1.5, -12.6], ls: 0 },
    { p: [.6, -13.9], v: 1.85 }, { p: [4.6, -13.9], v: 1.9 }, { p: [8.4, -13.9], v: 1.6, n: 'cc' }, { p: [12.6, -13.9], v: 1.55, n: 'wsp' }, { p: [16, -13.9], v: 1.6 },
    { p: [19.0, -13.9], v: 1.6, c: [23.4, 1.5, -13.0], n: 'twq' },
    { p: [21.4, -14.4], v: 1.6, c: [24.4, 1.55, -17.6], ls: 0 },
    { p: [23.2, -16.0], v: 1.5, c: [23.2, 1.6, -20.7], ls: 0 },
    { p: [23.5, -18.2], v: 1.45, c: [20.2, 1.85, -21.4], ls: 0, n: 'conv' },
    { p: [21.7, -20.9], v: 1.2, c: [17.7, 2.05, -19.6], f: 54, L: [21.7, 1.25, -21.2], n: 'convstop', subs: [
      { dt: 1.5, c: [17.6, 2.15, -19.2], f: 55, L: [21.5, 1.25, -21.8] }, { dt: 4.0, c: [17.7, 2.4, -18.8], f: 60, L: [17.6, 1.0, -26.5] }, { dt: 5.8, c: [18.0, 2.45, -18.6], f: 61, L: [12.4, .9, -26] }, { dt: 6.6, c: [18.4, 2.4, -18.4], f: 60, L: [13.0, .9, -26] }, { dt: 9.4, c: [22.5, 1.85, -17.8], f: 53, L: [21.8, 1.2, -22] }] },
    { p: [22.1, -20.6], dt: 1.0, c: [23.8, 1.6, -15.9], f: 48, sg: -1 },
    { p: [23.6, -18.3], v: 1.5, c: [22.0, 1.55, -13.6], sg: -1, ls: 0, n: 'wsout' },
    { p: [23.3, -15.6], v: 1.6, c: [19.6, 1.6, -12.2], f: 56, sg: -1, ls: 0, L: [22.2, 1.7, -9.0], lw: .42, n: 'aud' },
    { p: [22.6, -13.2], v: 1.45, c: [21.75, 1.65, -10.75], f: 58, sg: -1, ls: 0, L: [22.6, 1.5, -10.4], lw: .25 },
    { p: [22.4, -11.4], v: 1.45, c: [20.75, 1.75, -8.62], f: 58, sg: -1, ls: 0, L: [22.4, 1.4, -8.6], lw: .15, nw: .6 },
    { p: [22.2, -8.62], v: 1.35, c: [17.4, 1.85, -8.55], f: 58, sg: -1, stop: 2.5, L: [23.4, 1.35, -8.4], n: 'lobby', nw: 1, c2: [17.1, 1.85, -8.55] },
    { p: [19.2, -8.52], v: 1.55, c: [14.3, 1.7, -8.55], f: 54, sg: -1, ls: 0, nw: 1, n: 'stairs' },
    { p: [14.6, -8.52], v: 1.85, c: [9.7, 1.7, -8.5], f: 54, sg: -1, ls: 0, nw: 1 },
    { p: [10.6, -8.5], v: 1.8, c: [7.7, 1.75, -6.4], f: 58, sg: -1, ls: 0, nw: 1 },
    { p: [8.5, -8.0], v: 1.45, c: [7.9, 2.0, -4.6], f: 60, sg: -1, ls: 0, L: [8.6, 3.4, -8.4], lw: .2, nw: .4, n: 'top' },
    { p: [8.2, -6.7], dt: 1.15, c: [8.1, 2.3, -3.7], f: 61, sg: -1, ls: 0, L: [14, 3.0, -6.2], lw: 1, nw: .3 },
    { p: [9.0, -6.0], dt: 1.15, c: [8.4, 2.5, -3.0], f: 62, sg: -1, ls: 0, L: [19.6, 1.9, 1.5], lw: 1, nw: .9, n: 'audwide' },
    { p: [10.6, -5.9], dt: 1.6, c: [8.8, 2.6, -2.2], f: 62, sg: -1, ls: 0, L: [21.5, 1.5, 10], lw: 1, nw: .9 },
    { p: [11.8, -5.5], dt: 1.3, c: [9.2, 2.5, -1.1], f: 61, sg: -1, ls: 0, L: [20.5, 1.7, 4.5], lw: 1, nw: 1 },
    { p: [12.0, -4.1], dt: 1.25, c: [9.8, 2.4, .6], f: 57, sg: -1, ls: 0, L: [17.5, 2.2, -2.0], lw: 1, nw: 1 },
    { p: [12.0, -1.9], dt: 1.3, c: [10.7, 2.25, 3.2], f: 53, sg: -1, ls: 0, L: [16, 2.2, -2.5], lw: 0, nw: 1 },
    { p: [12.0, 1.0], v: 1.95, c: [11.7, 2.05, 6.2], sg: -1, ls: 0, f: 50, nw: 1, n: 'down' },
    { p: [12.0, 4.8], v: 2.0, c: [12.1, 1.8, 9.9], sg: -1, ls: 0, f: 50, nw: 1 },
    { p: [12.0, 8.6], v: 2.0, c: [13.9, 1.7, 12.8], sg: -1, ls: 0, f: 50, nw: 1 },
    { p: [12.6, 11.4], v: 1.9, c: [17.0, 1.65, 12.0], sg: -1, ls: 0, f: 52 },
    { p: [15.0, 12.7], v: 1.9, c: [19.4, 1.65, 10.9], sg: -1, ls: 0, f: 55 },
    { p: [18.6, 13.1], v: 1.9, c: [21.6, 1.75, 10.0], sg: -1, ls: 0, f: 60 },
    { p: [22.2, 13.3], v: 1.35, c: [22.2, 1.95, 9.5], f: 66, stop: 5.2, L: [22.2, 2.05, 14.6], n: 'stage', c2: [22.2, 1.95, 9.4] },
  ];
  const T_CARD = 4.2;
  // schedule
  const WP = poly(WK.map(k => k.p)), key = [];   // arc length of every key
  { let j = 0; const N0 = 6000; let best = 0; WK.forEach((k, i) => { let bd = 1e9, bk = 0; const lo = best, hi = Math.min(N0, best + N0 * .12); for (let n = lo; n <= hi; n++) { const q = WP(n / N0), d = Math.hypot(q[0] - k.p[0], q[1] - k.p[1]); if (d < bd - 1e-6) { bd = d; bk = n; } if (bd < .03 && d > .6) break; } k.s = bk / N0 * WP.L; best = bk; }); const OS = window.__OLDS || []; for (let i = 0; i < OS.length && i <= WK.findIndex(k => k.n === 'wsout'); i++) WK[i].s = OS[i]; }
  { let t = T_LAND; WK.forEach((k, i) => { if (i) t += k.dt || (k.s - WK[i - 1].s) / k.v * 1; k.t = t; const auto = () => { const q = WP((k.s + (k.ld || 4.5)) / WP.L), tn = WP.tan((k.s + (k.ld || 4.5)) / WP.L), of = k.of ?? 1.45; return [q[0] - tn[1] * of, k.h || 1.5, q[1] + tn[0] * of]; }; k.c = k.c || auto(); k.f = k.f || 47; k.ls = k.ls ?? .75;
      key.push({ t, s: k.s, c: k.c, f: k.f, ls: k.ls, L: k.L, lw: k.lw ?? (k.L ? 1 : 0), sg: k.sg || 1, nw: k.nw || 0, ow: k.o ? 1 : 0 }); if (k.subs) { for (const q of k.subs) key.push({ t: t + q.dt, s: k.s, c: q.c, f: q.f || k.f, ls: k.ls, L: q.L, lw: 1, sg: k.sg || 1, ow: 0 }); t += k.subs[k.subs.length - 1].dt; } else if (k.stop) { if (k.cm) key.push({ t: t + k.stop * .45, s: k.s, c: k.cm, f: k.f, ls: k.ls, L: [0, 1, 2].map(q => (k.L[q] + k.L2[q]) / 2), lw: 1, sg: k.sg || 1, ow: k.o ? 1 : 0 }); t += k.stop; key.push({ t, s: k.s, c: k.c2 || k.c, f: k.f2 || k.f, ls: k.ls, L: k.L2 || k.L, lw: 1, sg: k.sg || 1, ow: k.o ? 1 : 0 }); } }); }
  { const has = key.map((k, i) => k.L ? i : -1).filter(i => i >= 0), src = key.map(k => k.L); key.forEach((k, i) => { if (!k.L) k.L = src[has.reduce((a, b) => Math.abs(b - i) < Math.abs(a - i) ? b : a)]; }); } key.forEach((q, i) => { if (q.nw === undefined) q.nw = i ? key[i - 1].nw || 0 : 0; }); const WEND = key[key.length - 1].t;
  // monotone cubic through the keys (no overshoot, standing still stays standing still)
  const pch = (G) => { const n = key.length, x = key.map(k => k.t), y = key.map(G), h = [], d = [], m = Array(n).fill(0); for (let i = 0; i < n - 1; i++) { h.push(x[i + 1] - x[i]); d.push((y[i + 1] - y[i]) / h[i]); } for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
    return t => { if (t <= x[0]) return y[0]; if (t >= x[n - 1]) return y[n - 1]; let i = 0; while (t > x[i + 1]) i++; const u = (t - x[i]) / h[i], u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * h[i] * m[i] + (3 * u2 - 2 * u3) * y[i + 1] + (u3 - u2) * h[i] * m[i + 1]; }; };
  // the camera may curve: Catmull-Rom in time
  const crm = (G) => { const n = key.length, x = key.map(k => k.t), y = key.map(G), m = y.map((_, i) => i && i < n - 1 ? (y[i + 1] - y[i - 1]) / (x[i + 1] - x[i - 1]) : 0); return t => { if (t <= x[0]) return y[0]; if (t >= x[n - 1]) return y[n - 1]; let i = 0; while (t > x[i + 1]) i++; const h = x[i + 1] - x[i], u = (t - x[i]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * y[i + 1] + (u3 - u2) * h * m[i + 1]; }; };
  const kS = pch(k => k.s), kCx = crm(k => k.c[0]), kCz = crm(k => k.c[2]), kCh = pch(k => k.c[1]), kF = pch(k => k.f), kLs = pch(k => k.ls), kLw = pch(k => k.lw), kL = [0, 1, 2].map(q => pch(k => k.L[q])), kOw = pch(k => k.ow), kNw = pch(k => k.nw);
  const FS = (x, z, tn) => { let v = 0; for (let k = -4; k <= 4; k++) v += FY(x + tn[0] * k * .07, z + tn[1] * k * .07); return v / 9; };   // smooth climb over the steps
  const at0 = n => WK.find(k => k.n === n).t;
  // spoken lines: when, who, subtitle — from vo/build.py (voice.wav uses the same clock)
  const VO = window.__VO || { m: [[], []], r: [[], []], subs: [] }, WL = VO.subs.map(q => [q[0], q[4], q[2], q[3]]);
  const JS = { ph: [0, 0], last: [null, null], off: null, ry: [0, 0] }, CW = {};
  const flyAt = t => { let i = 0; while (i < FLY.length - 2 && t > FLY[i + 1][0]) i++; const n = FLY.length, tan = (i, G) => i && i < n - 1 ? (G(FLY[i + 1]) - G(FLY[i - 1])) / (FLY[i + 1][0] - FLY[i - 1][0]) : 0, h = FLY[i + 1][0] - FLY[i][0], u = clamp((t - FLY[i][0]) / h), u2 = u * u, u3 = u2 * u, H = G => (2 * u3 - 3 * u2 + 1) * G(FLY[i]) + (u3 - 2 * u2 + u) * h * tan(i, G) + (3 * u2 - 2 * u3) * G(FLY[i + 1]) + (u3 - u2) * h * tan(i + 1, G); return [[0, 1, 2].map(q => H(k => k[1][q])), [0, 1, 2].map(q => H(k => k[2][q])), H(k => k[3])]; };
  SC.walk = { pre: 0, pre1: 0, dur: WEND + T_CARD, keys: key, WK,
    setup() { SC.show.setup.call(this); SC.open.setup.call(this); st.filmLook = false; LINES2 = WL; for (const n of [38, 43, 45]) W.people[n].fh = true; for (const k in CW) delete CW[k]; JS.ph = [0, 1.25]; JS.last = [null, null]; JS.off = null; this.on = false; },
    frame(t, dt) {
      if (t > at0('conv') + 3) for (const pp of W.people) if (pp.mode === 'walk') { const g = pp.g.position; if (g.z > -9.9 && g.x > 6 && g.x < 25 && g.x < 38) pp.fh = true; }   // nobody else on the stairs the pair uses
      if (st.introOn) { if (st.xHolding && st.xHoldT > 1.2) { st.xUser = false; st.xHoldT = 99; } if (t > 6.8) { st.intro += dt * .95; st.camT += dt * .95; } }
      else if (!this.on) { this.on = true; st.root.classList.remove('intro'); st.root.classList.add('film-nolbl'); st.walk = null; st.auto = false; st.tween = null; ctl.enabled = false; st.YB.walkOn = false; st.YB.q.length = 0; st.simT = 40; st.syncPeople(); console.log('intro ended at', t); }
      if (this.on && !st.filmLook && cam.position.y < 14) st.filmLook = true;
      $('.lift').style.display = 'none';
      // ── the pair ──
      const k = kS(t) / WP.L, q = WP(k), tn = WP.tan(clamp(k, .0005 * 175.585 / WP.L, .9995)), sg = (key.find((z, i) => t < (key[i + 1] || { t: 1e9 }).t) || key[0]).sg, wo = kOw(t), end = t > WEND;
      let of = [-.58, 0]; if (t > T_LAND + .5) { const a = Math.atan2(cam.position.x - q[0], cam.position.z - q[1]); of = [Math.cos(a) * .6, -Math.sin(a) * .6]; const nw = kNw(t); if (nw > 0) { const lx = -tn[1], lz = tn[0], sd = lx * Math.cos(a) - lz * Math.sin(a) >= 0 ? 1 : -1, na = [lx * sd * .37 + tn[0] * .52, lz * sd * .37 + tn[1] * .52]; of = [lerp(of[0], na[0], nw), lerp(of[1], na[1], nw)]; } }   // narrow places (stairs, seat aisle): one a step ahead of the other   // side by side as the camera sees them, ยอดน้ำ always on the right
      if (!JS.off) JS.off = [[of[0], 0], [of[1], 0]]; JS.off.forEach((o, i) => { const w = 3.2; for (let n = 0; n < 3; n++) { const h = dt / 3; o[1] += ((of[i] - o[0]) * w * w - 2 * w * o[1]) * h; o[0] += o[1] * h; } });
      let ol = Math.hypot(JS.off[0][0], JS.off[1][0]) || 1, on = [JS.off[0][0] / ol, JS.off[1][0] / ol], od = Math.max(.52, ol);
      const P = [[q[0] + on[0] * od, q[1] + on[1] * od], [q[0] - on[0] * od, q[1] - on[1] * od]];
      { const sh = .6 * ease((t - 56.2) / 1.3) * (1 - ease((t - 58.8) / 3.8)); P[0][0] += sh; P[1][0] += sh; }   // clear of the glass wall's post at the rest-area entrance
      // ── the camera ──
      let tp, tl, tf; if (t < T_LAND) [tp, tl, tf] = flyAt(Math.max(T_FLY, t)); else { tp = [kCx(t), 0, kCz(t)]; const fy = lerp(FY(tp[0], tp[2]), FY(q[0], q[1]), .35); tp[1] = fy + kCh(t); tf = kF(t); const lw = kLw(t), ls = kLs(t), my = FY(q[0], q[1]); const mid = [q[0] + tn[1] * ls * sg, my + 1.24, q[1] - tn[0] * ls * sg]; tl = mid.map((v, i) => lerp(v, kL[i](t), lw)); }
      const w5 = t < T_LAND ? 5.2 : 4.6, put = (n, v) => { const z = CW[n] || (CW[n] = [v, 0]), h = dt / 4; for (let i = 0; i < 4; i++) { z[1] += ((v - z[0]) * w5 * w5 - 2 * w5 * z[1]) * h; z[0] += z[1] * h; } return z[0]; };
      let p, l, fov; if (st.introOn || t < T_FLY) { p = [cam.position.x, cam.position.y, cam.position.z]; l = [ctl.target.x, ctl.target.y, ctl.target.z]; fov = cam.fov; p.forEach((v, i) => { CW['p' + i] = [v, 0]; }); l.forEach((v, i) => { CW['l' + i] = [v, 0]; }); CW.f = [fov, 0]; } else { p = tp.map((v, i) => put('p' + i, v)); l = tl.map((v, i) => put('l' + i, v)); fov = put('f', tf); }
      const T1 = n => t - at0(n), w = (n, a, b, f = .3) => W1(T1(n), a, b, f);
      const G = [
        { arm: T1('convstop') > .6 && T1('convstop') < 6 ? 0 : 1, wai: W1(t, T_LAND - .5, T_LAND + .9, .3), wave: W1(t, T_LAND - 2.4, T_LAND - .8, .3), point: Math.max(w('award', -.5, 1.3), w('wari', -1.1, 1.2), w('cia', -1.1, 1.2), w('hall', .4, 2.8), w('cc', -1.6, 1), w('twq', -1.6, 1.3), w('convstop', .5, 3.4), w('lobby', .3, 2.3), w('stairs', .3, 1.9)), cheer: Math.max(w('award', 1.6, 3.2), w('stage', 3.6, 6.5)), nod: Math.max(w('snap', -.6, .8), w('wsp', -.6, 1)), look: .45 * (w('award', .1, 1.2) + w('wari', -.6, .7) + w('cia', -.6, .7) + w('cc', -1, .4) + w('twq', -1, .5) + w('convstop', .9, 2.6)) },
        { arm: 1, wave: Math.max(W1(t, T_LAND - 2.2, T_LAND - .3, .3), w('stage', 3.0, 5.0)), clap: Math.max(w('award', 1.8, 4.2), w('convstop', 7.4, 9.0)), point: Math.max(w('reg', .1, 2.4), w('snap', -1.1, 1.1), w('wsp', -1.1, 1.4), w('hall', 5.4, 7.6), w('conv', 0, 1.2), w('aud', -.4, 1.5)), wai: w('stage', .1, 1.5), look: .4 * (w('snap', -.6, .7) + w('wsp', -.6, .9) + w('hall', 5.8, 7.2)), cheer: w('stage', 5.2, 8) }];
      [0, 1].forEach(j => { const z = P[j], L0 = JS.last[j] || z, d = Math.hypot(z[0] - L0[0], z[1] - L0[1]), v = dt > 0 ? d / dt : 0; JS.last[j] = z; const vs = (JS['v' + j] = lerp(JS['v' + j] || 0, v, clamp(dt * 9))); JS.ph[j] += d / (j ? .69 : .75) * Math.PI;
        const fc = A.faceTo(z[0], z[1], p[0], p[2]), hd = Math.atan2(z[0] - L0[0], z[1] - L0[1]), fl = .4 + .75 * W1(t, 57.6, 62.6, 1), n0 = near(d > 1e-4 ? (JS['h' + j] = hd) : (JS['h' + j] ?? fc), JS.ry[j]), f0 = near(fc, n0), m = ease(clamp((vs - .25) / .75)); let ry = lerp(near(fc + (j ? -.06 : .06), JS.ry[j]), n0 + clamp(f0 - n0, -fl, fl), m); if (t < T_LAND) ry = near(Math.PI, 0); JS.ry[j] = ry;
        const di = clamp(near(fc, ry) - ry, -.7, .7), g = G[j]; if (!JS['i' + j]) { JS['i' + j] = 1; SPR[(j ? 's' : 'y') + 'ry'] = [ry, 0]; }
        const pt = Math.max(g.point || 0, g.wave || 0, g.wai || 0); act(j, t, dt, { x: z[0], z: z[1], y: FS(z[0], z[1], tn), ry, phase: JS.ph[j], wk: clamp(vs / 1.5), ...g, busy: pt > .08 ? 1 : 0, look: (g.look || 0) + di * .75 * m }); });
      cam.up.set(0, 1, 0); cam.position.set(...p); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...l); const vo = 78 * ease((t - T_FLY) / (T_LAND - T_FLY)); if (vo > .5) cam.setViewOffset(1920, 1080, 0, vo, 1920, 1080); if (!st.introOn) ctl.target.set(...l);
      say(t, WL);
      card(t, t > WEND ? { key: 'end', t0: WEND, t1: WEND + T_CARD + 3, ey: 'การประปานครหลวง', h1: 'MWA Innovation Day 2027', h2: 'ชั้น 5 อาคารสุทธิอุทกากร', sm: '', url: '', logo: true, bg: 'radial-gradient(ellipse at 50% 45%,rgba(6,40,96,.74),rgba(2,14,36,.94))' } : t < 9 ? { key: 'open', t0: .9, t1: 7.9, ey: 'การประปานครหลวง', h1: 'MWA Innovation Day 2027', h2: 'ชั้น 5 อาคารสุทธิอุทกากร', sm: '', logo: true, bg: 'radial-gradient(ellipse 62% 58% at 50% 50%,rgba(3,20,52,.78) 0%,rgba(3,20,52,.55) 45%,rgba(3,20,52,0) 100%)' } : null);
      fades(t, [[0, 1, 1, 0], [WEND + T_CARD - 1.2, WEND + T_CARD - .04, 0, 1]]);
      this.dbg = { p, l, P, fov };
    } };

  // ── polished stone floor: mirror pass (half size) blended by viewing angle ───────────────────────────────
  if (!/noreflect/.test(location.search)) {
    const R = st.ctx.renderer, scene = st.ctx.scene, rt = new THREE.WebGLRenderTarget(960, 540, { samples: 0, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), vc = new THREE.PerspectiveCamera(), U = { tR: { value: rt.texture }, on: { value: 0 }, tM: { value: new THREE.Matrix4() } };
    const pl = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(), v = new THREE.Vector3();
    scene.traverse(o => [].concat(o.material || []).forEach(m => { if (!m.userData.stone || m.userData.rf) return; m.userData.rf = 1; m.onBeforeCompile = sh => { sh.uniforms.tR = U.tR; sh.uniforms.rOn = U.on; sh.uniforms.tM = U.tM;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 tM; varying vec4 vRf;').replace('#include <project_vertex>', '#include <project_vertex>\nvRf = tM * modelMatrix * vec4(transformed, 1.0);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tR; uniform float rOn; varying vec4 vRf;').replace('#include <opaque_fragment>', `
        { vec2 uv = vRf.xy / vRf.w; float fr = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.2); float g = 0.5;
          #ifdef USE_MAP
          g = clamp(dot(diffuseColor.rgb, vec3(0.333)) * 3.0, 0.4, 1.0);
          #endif
          vec3 rf = vec3(0.0); for (int i = 0; i < 5; i++) rf += textureLod(tR, uv + vec2(0.0, (float(i) - 2.0) * 0.006), 2.4).rgb * 0.2; outgoingLight = mix(outgoingLight, rf, rOn * g * (0.10 + 0.42 * fr)); }
        #include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'stone-rf'; m.needsUpdate = true; }));
    const comp = st.ctx.composer, r0 = comp.render.bind(comp);
    comp.render = function (d) {
      U.on.value = 0; if (!st.introOn && cam.position.y > 0) {
        cam.updateMatrixWorld(); vc.position.set(cam.position.x, -cam.position.y, cam.position.z); cam.getWorldDirection(v); vc.up.set(0, -1, 0); vc.lookAt(vc.position.x + v.x, vc.position.y - v.y, vc.position.z + v.z); vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix); const Pm = vc.projectionMatrix; vc.matrixWorldInverse.copy(vc.matrixWorld).invert();
        const e = Pm.elements; U.tM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(Pm).multiply(vc.matrixWorldInverse);
        pl.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.035, 0)).applyMatrix4(vc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
        q.x = (Math.sign(cp.x) + e[8]) / e[0]; q.y = (Math.sign(cp.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; vc.projectionMatrixInverse.copy(Pm).invert();
        const tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(rt); R.clear(); R.render(scene, vc); R.setRenderTarget(null); R.toneMapping = tm; U.on.value = 1; }
      r0(d);
    };
  }

  // ── runtime ────────────────────────────────────────────────────────────────────────────────
  const D = window.__dir = { SC, BAR, t: 0, cur: null, T_, tOf, len: SIM.length / FPS, CAP,
    frames(name) { const s = SC[name]; return Math.round(s.dur ? s.dur * 30 : s.bars * BAR * 30); },
    setup(name) { const s = SC[name]; D.cur = s; D.t = 0; s.setup && s.setup(); LT.style.opacity = 0; CARD.style.opacity = 0; LEG.style.opacity = 0; FADE.style.opacity = 0; },
    resetClock() { D.t = 0; if (D.cur === SC.take) SC.take.setup(); },
  };
  st.dirCam = (dt) => { const s = D.cur; if (!s) return; D.t += dt; s.frame && s.frame(D.t, dt, s.dur || s.bars * BAR); };
})();
