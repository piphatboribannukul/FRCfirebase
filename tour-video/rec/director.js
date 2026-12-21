// Director for the Stakeholder Day floor-5 tour film. Injected into the live site after virtual time starts.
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
  #fo .card h1{margin:0;color:#fff!important;font:700 104px/1 'Bai Jamjuree';letter-spacing:-.01em;text-shadow:0 8px 40px rgba(0,25,70,.45)}
  #fo .card h2{margin:22px 0 0;color:#e6f4ff!important;font:500 34px/1.3 'IBM Plex Sans Thai';color:#e6f4ff}
  #fo .card .ln{width:0;height:3px;border-radius:2px;background:linear-gradient(90deg,#5fd0ff,#2f8be8);margin:30px 0 26px}
  #fo .card .sm{font:500 24px/1.5 'IBM Plex Sans Thai';color:#cfe7ff}
  #fo .card .url{margin-top:16px;font:600 22px/1 'Bai Jamjuree';letter-spacing:.04em;color:#7fd0ff}
  #fo .legend{position:absolute;right:84px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:12px;opacity:0}
  #fo .legend div{display:flex;align-items:center;gap:14px;font:600 25px/1 'Bai Jamjuree';background:rgba(6,26,62,.66);padding:12px 22px 12px 12px;border-radius:40px;box-shadow:0 8px 26px rgba(0,20,60,.3)}
  #fo .legend i{font-style:normal;display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#1f7be0;font:700 19px/1 'Bai Jamjuree'}
  #fo .fade{position:absolute;inset:0;background:#020a1a;opacity:0}
  `;
  document.head.appendChild(css);
  const fo = document.createElement('div'); fo.id = 'fo';
  fo.innerHTML = `<div class="vig"></div><div class="shade"></div>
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

  // ── camera rigs ────────────────────────────────────────────────────────────────────────────
  function catmull(P, u) {                           // P: array of Vector3, u in [0,1]
    const n = P.length - 1, f = clamp(u) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)];
    const k2 = k * k, k3 = k2 * k;
    return V(0, 0, 0).addScaledVector(p0, -0.5 * k3 + k2 - 0.5 * k).addScaledVector(p1, 1.5 * k3 - 2.5 * k2 + 1).addScaledVector(p2, -1.5 * k3 + 2 * k2 + 0.5 * k).addScaledVector(p3, 0.5 * k3 - 0.5 * k2);
  }
  const rc = new THREE.Raycaster();
  const S = { p: null, q: null };                     // damped camera position / target
  function place(p, q, fov, dt, k) {
    if (!S.p || k === Infinity) { S.p = p.clone(); S.q = q.clone(); }
    else { const a = 1 - Math.exp(-dt * k); S.p.lerp(p, a); S.q.lerp(q, a); }
    cam.position.copy(S.p); ctl.target.copy(S.q); cam.lookAt(S.q);
    if (fov && Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (cam.userData.cap) cam.userData.cap = 0;
    // hide standing visitors the camera would pass through
    // hide visitors the camera would pass through, or who would stand right in front of the lens
    const fx = S.q.x - S.p.x, fz = S.q.z - S.p.z, fl = Math.hypot(fx, fz) || 1;
    const noW = D.cur && D.cur.noWalkers, fol = D.cur && D.cur.follow;
    for (const pp of W.people) { if (pp.mode !== 'stand' && pp.mode !== 'walk') continue;
      if (pp.filmHide || (noW && pp.mode === 'walk')) { pp.fh = true; continue; }
      const g = pp.g.position, dx = g.x - S.p.x, dz = g.z - S.p.z, d = Math.hypot(dx, dz);
      const near = d < 0.75 || (d < 1.9 && (dx * fx + dz * fz) / (d * fl) > 0.5 && S.p.y < 2.8);
      pp.fh = near; if (near && pp.mode === 'walk' && fol) pp.filmHide = true; }
  }
  // follow rig: smooth gimbal shot a little behind and above the walking viewpoint
  function follow(dt, o) {
    const base = cam.position.clone(), look = ctl.target.clone();
    const f = look.clone().sub(base); f.y = 0; const d = f.length() || 1; f.divideScalar(d);
    // guides close to (or behind) the lens → pull back and crane up, looking down over them
    let dmin = 9; for (const g of st.YB.guides) { if (!g.root.visible) continue; const gx = g.root.position.x - base.x, gz = g.root.position.z - base.z; const ahead = gx * f.x + gz * f.z, lat = Math.abs(gx * f.z - gz * f.x); if (lat < 2.2) dmin = Math.min(dmin, ahead + (o.back ?? 1.3)); }
    S.lift = lerp(S.lift || 0, clamp((3.2 - dmin) / 2.0), 1 - Math.exp(-dt * 1.8));
    let back = (o.back ?? 1.3) + S.lift * 2.2;
    rc.set(V(base.x, base.y, base.z), f.clone().negate()); rc.far = back + 0.45;
    const h = rc.intersectObjects(W.walls, false)[0]; if (h) back = Math.max(0, h.distance - 0.45);
    const side = V(-f.z, 0, f.x).multiplyScalar(o.side || 0);
    const p = base.clone().addScaledVector(f, -back).add(side); p.y += (o.up ?? 0.32) + S.lift * 0.8;
    const q = look.clone(); q.y += (o.lookUp ?? -0.05) - S.lift * 0.5;
    place(p, q, o.fov || 54, dt, o.k || 3.2);
  }
  function keys(t, dur, o) {
    const u = (o.ease || easeIO)(t / dur);
    const p = catmull(o.p, u), q = o.q.length > 1 ? catmull(o.q, u) : o.q[0].clone();
    const fov = o.fov.length ? lerp(o.fov[0], o.fov[1], u) : o.fov;
    place(p, q, fov, 1 / 30, Infinity);
  }

  // ── walk helpers ───────────────────────────────────────────────────────────────────────────
  function walkAt(s, opt = {}) {                       // start/continue the guided walk at route position s
    if (!st.auto) st.act('auto');
    const w = st.walk; w.s = s; w.v = opt.v ?? 1.2; w.look = null; w.fy = null; w.hold = opt.hold ?? 0; w.hn = null; w.hb = 0; w.endT = 0;
    w.seen = Object.assign({}, opt.seen || {}); const Y = st.YB; Y.hold = null; Y.done = {}; Y.spotFor = null; Y.spot = null;
    if (opt.noGreet) { w.greet = false; }
  }
  const capHold = c => { const w = st.walk; if (w && w.hold > c && w.hold < 1e8) w.hold = c; };
  // walk scenes: visitors already walking between the lens and the guides at the first frame stay out of this shot
  function clearAhead() { const c = cam.position, q = ctl.target, fx = q.x - c.x, fz = q.z - c.z, fl = Math.hypot(fx, fz) || 1;
    for (const pp of W.people) { pp.filmHide = false; pp.fh = false; if (pp.mode !== 'walk') continue; const g = pp.g.position, dx = g.x - c.x, dz = g.z - c.z, ahead = (dx * fx + dz * fz) / fl, lat = Math.abs(dx * fz - dz * fx) / fl; if (ahead > -1 && ahead < 11 && lat < 2.6) pp.filmHide = true; } }
  const walkK = (dt, K) => { const w = st.walk; if (w && w.hold <= 0) w.s = Math.max(0, w.s - w.v * dt * (1 - K)); };

  // ── scenes ─────────────────────────────────────────────────────────────────────────────────
  const BAR = 60 / 104 * 4;
  const SC = {};
  // 1 · opening: the site's own x-ray intro (floors part, floor 5 lifts out, camera dives in) + title
  SC.open = { bars: 6, intro: true,
    setup() { st.introOn = true; st.intro = 0; st.camT = 0; st.camRate = 1; st.xDone = false; st.xHolding = false; st.root.classList.add('intro', 'film-nolbl'); },
    frame(t) {
      if (st.xHolding && st.xHoldT > 1.4) { st.xUser = false; st.xHoldT = 99; }   // shorter hold than the website
      card(t, { key: 'open', t0: 0.9, t1: 9.6, ey: 'การประปานครหลวง', h1: 'Stakeholder Day', h2: 'ชั้น 5 · อาคารสุทธิอุทกากร', sm: 'เดินชมงานแบบ 3 มิติ · นำชมโดยพี่ยอดน้ำ & น้องสายน้ำ', logo: true, bg: 'radial-gradient(ellipse 62% 58% at 50% 50%,rgba(3,20,52,.78) 0%,rgba(3,20,52,.55) 45%,rgba(3,20,52,0) 100%)' });
      fades(t, [[0, 1.0, 1, 0]]);
    } };
  // 2 · aerial establishing: slow descending arc across the whole floor, zone labels on
  SC.aerial = { bars: 5,
    setup() { st.root.classList.remove('film-nolbl'); if (st.auto) st.act('auto'); st.tween = null; ctl.enabled = false; },
    frame(t, dt, dur) {
      keys(t, dur, { p: [V(-38, 58, 44), V(-12, 46, 50), V(16, 40, 44)], q: [V(-8, 0, -4), V(2, 0, -4), V(8, 0, -6)], fov: [40, 38], ease: sine });
      lowerThird(t, [0.8, dur - 0.2, '', 'STAKEHOLDER DAY · ชั้น 5', 'เส้นทางเดินชมงาน', 'ลิฟต์ → ลงทะเบียน → ทางเดินนวัตกรรม → ห้องแสดงพันธมิตร → นิทรรศการ กปน. → Auditorium']);
    } };
  // 3 · arrival: guides greet at the lift (the site's own greeting), gimbal follow
  SC.arrive = { follow: true, bars: 5, pre: 0,
    setup() { st.root.classList.add('film-nolbl'); if (st.auto) st.act('auto'); st.act('auto'); },
    frame(t, dt, dur) { follow(dt, { back: 1.6, up: 0.28, fov: 52, k: 2.6 }); walkK(dt, 0.6);
      lowerThird(t, [1.2, dur - 0.3, '1', 'ออกจากลิฟต์', 'ยินดีต้อนรับ', 'พี่ยอดน้ำ & น้องสายน้ำ พาเดินชมงานตลอดเส้นทาง']); } };
  // 4 · registration desk: low push-in toward the desk, reception mascots seated, award wall behind camera
  SC.reg = { noWalkers: true, bars: 4,
    setup() { walkAt(44, { hold: 1e9, noGreet: true }); },   // guides wait further along (the desk's own reception mascots greet here)
    frame(t, dt, dur) {
      keys(t, dur, { p: [P(872, 694, 1.85), P(880, 700, 1.72), P(884, 707, 1.62)], q: [P(882, 762, 1.0), P(884, 764, 1.05)], fov: [54, 48], ease: sine });   // whole desk with both standing reception mascots, slow push-in
      lowerThird(t, [0.6, dur - 0.2, '1', 'โถงลิฟต์', 'จุดลงทะเบียน', 'ฝั่งตรงข้ามผนังรางวัล · ลงทะเบียนล่วงหน้า · หน้างาน · ประชาสัมพันธ์']); } };
  // 5 · award wall: lateral dolly at trophy height under warm LED, then rise
  SC.award = { noWalkers: true, bars: 5,
    setup() { walkAt(26, { hold: 1e9, noGreet: true }); },
    frame(t, dt, dur) {
      keys(t, dur, { p: [P(806, 742, 1.75), P(814, 724, 1.6), P(826, 708, 1.45), P(842, 700, 1.4)], q: [P(822, 676, 1.45), P(824, 676, 1.35), P(832, 676, 1.25)], fov: [44, 38], ease: sine });
      lowerThird(t, [0.8, dur - 0.2, '2', 'โถงหน้าห้องประชุม', 'ผนังจัดแสดงรางวัล กปน.', 'ไฟ LED วอร์มไวท์ · แท่นรางวัล · ป้าย GECC']); } };
  // 6 · MWA innovation corridor: guided walk with booth stops (Wari Kunchorn, Snap On, C.I.A.)
  SC.corridor = { follow: true, bars: 10,
    setup() { walkAt(27.0, { v: 1.6, noGreet: true }); },
    frame(t, dt, dur) { follow(dt, { back: 1.3, up: 0.6, fov: 54, k: 2.8, lookUp: -0.2 }); walkK(dt, 0.72); capHold(3.6);
      lowerThird(t, [0.8, 7.0, '3', 'ทางเดินนวัตกรรม กปน.', 'วารีกุญชร · Snap On · C.I.A.', 'ผลงานนวัตกรรมของ กปน. ชิดผนังฝั่งซ้าย']); } };
  // 7 · lounge → partner exhibition: walk through the coffee lounge and loop the partner room
  SC.partner = { follow: true, bars: 9,
    setup() { walkAt(53.5, { v: 1.8, noGreet: true }); },
    frame(t, dt, dur) { follow(dt, { back: 1.4, up: 0.4, fov: 54, k: 2.8 }); walkK(dt, 0.78);
      lowerThird(t, [0.8, 6.6, '4', 'ห้องพัก → ประตูเชื่อม', 'ห้องแสดงบริษัทพันธมิตร', '12 บูธชิดผนัง · Yokogawa · ProMinent · HACH · GF · IWAKI และอื่น ๆ']); } };
  // 8 · partner room crane: rise above the booths
  SC.pcrane = { bars: 3,
    setup() { walkAt(86, { hold: 1e9, noGreet: true }); },
    frame(t, dt, dur) { keys(t, dur, { p: [P(985, 330, 2.0), P(995, 345, 6.0), P(1010, 365, 11)], q: [P(1050, 230, 0.8), P(1045, 250, 0.4)], fov: [52, 46], ease: sine }); } };
  // 9 · MWA exhibition along the north corridor: Chlorine Care · WSP · clinic · TWQ Online
  SC.north = { follow: true, bars: 8,
    setup() { walkAt(124.5, { v: 1.6, noGreet: true }); },
    frame(t, dt, dur) { follow(dt, { back: 1.3, up: 0.6, fov: 54, k: 2.8, lookUp: -0.2 }); walkK(dt, 0.72); capHold(3.6);
      lowerThird(t, [0.8, 6.6, '5', 'ทางเดินเหนือ', 'นิทรรศการ กปน.', 'Chlorine Care · เส้นทางน้ำประปาดื่มได้ · คลินิกน้ำสะอาด · TWQ Online']); } };
  // 10 · workshop: from the west door, glide over the group tables toward the stage and LED wall
  SC.workshop = { bars: 6,
    setup() { walkAt(118, { hold: 1e9, noGreet: true }); },
    frame(t, dt, dur) {
      keys(t, dur, { p: [P(1128, 338, 2.2), P(1170, 312, 3.0), P(1240, 290, 3.6), P(1300, 278, 3.0)], q: [P(1250, 262, 1.0), P(1330, 266, 1.2), P(1385, 266, 1.6)], fov: [56, 46], ease: sine });
      lowerThird(t, [0.8, dur - 0.2, '6', 'Convention Hall', 'Workshop ผู้มีส่วนได้ส่วนเสีย', 'เวทีพร้อมจอ LED · โต๊ะ 5 × 3 แถว · 90 ที่นั่ง']); } };
  // 11 · auditorium: through the rear doors, down the aisle toward the stage
  SC.aud = { follow: true, bars: 7,
    setup() { walkAt(W.sDoor - 3, { v: 1.6, noGreet: true, seen: Object.fromEntries(W.booths.map(b => [b.code, true])) }); },
    frame(t, dt, dur) { follow(dt, { back: 1.2, up: 0.42, fov: 56, k: 2.6 }); walkK(dt, 0.78);
      lowerThird(t, [1.0, dur - 0.3, '7', 'ห้องประชุม', 'MWA Auditorium', 'สแกน Water Passport หน้าห้อง · ที่นั่งขั้นบันได · เวทีและจอใหญ่']); } };
  // 12 · route map: top-down with the full route and numbered stops
  SC.map = { bars: 4,
    setup() { st.root.classList.remove('film-nolbl'); if (st.auto) st.act('auto'); ctl.enabled = false; },
    frame(t, dt, dur) {
      keys(t, dur, { p: [V(-2, 86, 30), V(4, 80, 20)], q: [V(-2, 0, -1), V(4, 0, -3)], fov: [42, 40], ease: sine });
      legend(t, { key: 'map', t0: 0.6, t1: dur + 1, items: ['ลงทะเบียน · ผนังรางวัล', 'ทางเดินนวัตกรรม กปน.', 'ห้องแสดงบริษัทพันธมิตร', 'นิทรรศการ กปน.', 'Workshop ผู้มีส่วนได้ส่วนเสีย', 'MWA Auditorium'] });
    } };
  // 13 · end card over a slow high orbit
  SC.end = { bars: 4,
    setup() { st.root.classList.add('film-nolbl'); if (st.auto) st.act('auto'); ctl.enabled = false; },
    frame(t, dt, dur) {
      const a = t * 0.05; keys(t, dur, { p: [V(4 + Math.sin(a) * 60, 52, 40), V(4 + Math.sin(a + 0.3) * 60, 50, 36)], q: [V(4, 0, -6)], fov: [40, 38], ease: u => u });
      card(t, { key: 'end', t0: 0.4, t1: dur + 3, ey: 'การประปานครหลวง', h1: 'Stakeholder Day', h2: 'ขอบคุณที่ร่วมเดินชมงาน', sm: 'นำชมโดย พี่ยอดน้ำ & น้องสายน้ำ', url: 'piphatboribannukul.github.io/FRCfirebase/stakeholder.html', logo: true, bg: 'radial-gradient(ellipse at 50% 45%,rgba(6,40,96,.55),rgba(2,14,36,.86))' });
      fades(t, [[dur - 1.2, dur, 0, 1]]);
    } };

  // ── runtime ────────────────────────────────────────────────────────────────────────────────
  const D = window.__dir = { SC, BAR, t: 0, cur: null,
    frames(name) { return Math.round(SC[name].bars * BAR * 30); },
    setup(name) { const s = SC[name]; D.cur = s; D.t = 0; S.p = null; S.lift = 0; s.setup && s.setup(); LT.style.opacity = 0; CARD.style.opacity = 0; LEG.style.opacity = 0; FADE.style.opacity = 0; },
    resetClock() { D.t = 0; S.p = null; S.lift = 0; if (D.cur && D.cur.follow && st.walk) clearAhead(); },
  };
  st.dirCam = (dt) => { const s = D.cur; if (!s) return; D.t += dt; const dur = s.bars * BAR; s.frame && s.frame(D.t, dt, dur); };
})();
