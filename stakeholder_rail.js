// รางกล้องเดินชมชั้น 5: คำนวณเส้นทาง ทิศมอง และความเร็วทั้งหมดไว้ล่วงหน้า แล้วเกลี่ยให้เรียบ
// ใช้ร่วมกันทั้งโหมดนำเสนอ (กดถัดไป) โหมดเดินชม และการเรนเดอร์วิดีโอ → ภาพตรงกันและไม่มีการกระตุกจากการไล่ตาม
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
export const ease = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const DS = 0.05;
function gauss(a, sig) { const r = Math.ceil(sig * 3), w = []; let t = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * sig * sig)); w.push(v); t += v; }
  const n = a.length, o = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = -r; k <= r; k++) s += w[k + r] * a[i + k < 0 ? 0 : i + k >= n ? n - 1 : i + k]; o[i] = s / t; } return o; }

const PATH = [[823, 884], [803, 884], [803, 716], [932, 712], [932, 396], [900, 396], [900, 311], [976, 311], [976, 176], [1068, 176], [1068, 300], [1039, 300], [1039, 386], [1131, 388], [1131, 290], [1140, 284], [1320, 284], [1330, 332], [1355, 346], [1355, 390], [1341, 400], [1337, 418], [1337, 449], [1174, 449], [1174, 477], [1220, 477], [1220, 654], [1232, 667], [1262, 669]];
// จุดชม: p = จุดหยุด · l = จุดที่มอง [x, y, สูง ม.] · v = ความเร็วต่ำสุดตอนเดินผ่าน · half = ระยะชะลอ (ม.) · w = น้ำหนักการหันมอง · g = ระยะที่ยอดน้ำ/สายน้ำยืนรอข้างหน้า
export const STOPS = [
  { k: 'greet', p: [812, 884], l: null, v: 0.25, half: 1.9, g: 3.6, j: 0 },
  { k: 'award', p: [803, 752], l: [822, 676, 1.5], v: 0.55, half: 2.6, w: 0.94, g: 5.0, j: 0 },
  { k: 'reg', p: [866, 712], l: [886, 764, 1.15], v: 0.5, half: 2.6, w: 0.8, g: 4.4, j: 0 },
  { k: 'wari', p: [932, 668], l: [903, 641, 1.05], v: 0.6, half: 2.2, w: 0.84, g: 4.6, j: 1 },
  { k: 'snap', p: [932, 606], l: [897, 580, 1.1], v: 0.65, half: 2.0, w: 0.84, g: 4.6, j: 1 },
  { k: 'cia', p: [932, 548], l: [897, 524, 1.1], v: 0.75, half: 2.0, w: 0.8, g: 4.6, j: 1 },
  { k: 'dining', p: [900, 340], l: [896, 180, 1.1], v: 1.1, half: 2.0, w: 0.7, g: 4.2, j: 2 },
  { k: 'hall', p: [962, 311], l: [1040, 185, 1.5], v: 0.75, half: 2.6, w: 0.85, g: 4.8, j: 2 },
  { k: 'hallN', p: [986, 176], l: [1060, 150, 1.4], v: 1.0, half: 2.2, w: 0.3, g: 4.6, j: 2 },
  { k: 'hallE', p: [1068, 215], l: [1090, 262, 1.3], v: 0.95, half: 2.4, w: 0.5, g: 4.6, j: 2 },
  { k: 'cc', p: [1108, 389], l: [1182, 364, 1.25], v: 0.55, half: 2.4, w: 0.92, g: 5.2, j: 3, from: 60 },
  { k: 'ws', p: [1156, 284], l: [1390, 243, 2.1], v: 0.55, half: 3.2, w: 0.96, g: 4.6, j: 3, from: 60 },
  { k: 'ws2', p: [1288, 284], l: [1390, 236, 2.4], v: 0.75, half: 3.4, w: 0.92, g: 4.4, j: 3, from: 60 },
  { k: 'north', p: [1346, 390], l: [1262, 361, 1.3], v: 0.5, half: 2.0, w: 0.9, g: 3.4, j: 3, from: 100 },
  { k: 'aud', p: [1200, 477], l: [1339, 742, 1.85], v: 0.6, half: 2.6, w: 0.95, g: 5.4, j: 5, from: 110 },
  { k: 'end', p: [1262, 669], l: [1339, 742, 2.6], v: 0.2, half: 2.5, w: 1, g: 4.4, j: 5, from: 120 },
];

export function makeRail({ X, Z, floorY }) {
  let xs = [], zs = []; for (let i = 0; i < PATH.length - 1; i++) { const a = [X(PATH[i][0]), Z(PATH[i][1])], b = [X(PATH[i + 1][0]), Z(PATH[i + 1][1])], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / DS)); for (let k = 0; k < n; k++) { xs.push(lerp(a[0], b[0], k / n)); zs.push(lerp(a[1], b[1], k / n)); } }
  xs = gauss(xs, 0.85 / DS); zs = gauss(zs, 0.85 / DS);
  // แบ่งระยะเท่ากันใหม่
  const acc = [0]; for (let i = 1; i < xs.length; i++) acc.push(acc[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]));
  const L = acc[acc.length - 1], N = Math.floor(L / DS) + 1, x = new Float64Array(N), z = new Float64Array(N);
  for (let i = 0, j = 0; i < N; i++) { const s = i * DS; while (j < acc.length - 2 && acc[j + 1] < s) j++; const k = (s - acc[j]) / Math.max(1e-9, acc[j + 1] - acc[j]); x[i] = lerp(xs[j], xs[j + 1], k); z[i] = lerp(zs[j], zs[j + 1], k); }
  const smp = (A, s) => { const u = clamp(s / DS, 0, N - 1), i = Math.min(N - 2, Math.floor(u)); return lerp(A[i], A[i + 1], u - i); };
  const at = s => [smp(x, s), smp(z, s)];
  const near = (px, pz, from = 0, to = 1e9) => { let b = 0, bd = 1e9; for (let i = 0; i < N; i++) { const s = i * DS; if (s < from || s > to) continue; const d = Math.hypot(x[i] - px, z[i] - pz); if (d < bd) { bd = d; b = s; } } return b; };
  const stops = STOPS.map(q => Object.assign({}, q, { s: near(X(q.p[0]), Z(q.p[1]), q.from || 0, q.k === 'reg' ? 40 : 1e9) }));
  const zn = { hallIn: near(X(940), Z(311)), hallOut: near(X(1039), Z(350), 50), wsIn: near(X(1131), Z(350), 60), wsOut: near(X(1355), Z(350), 90), aud: near(X(1337), Z(435), 100) };
  const band = (s, a, b, e) => ease((s - a + e) / (2 * e)) * (1 - ease((s - b + e) / (2 * e)));
  const yaw = [], pit = [], y = [], fov = [], v0 = []; let prev = null;
  for (let i = 0; i < N; i++) { const s = i * DS, cx = x[i], cz = z[i], ey = floorY(cx, cz) + 1.6 + 0.3 * band(s, zn.hallIn, zn.hallOut, 2.5) + 0.5 * band(s, zn.wsIn + 5, zn.wsOut - 5, 3); y.push(ey);
    const [ax, az] = at(Math.min(L, s + 3.4)); let dx = ax - cx, dz = az - cz, dl = Math.hypot(dx, dz); if (dl < 1.2) { const a = at(L - 1), b = at(L); dx = b[0] - a[0]; dz = b[1] - a[1]; dl = Math.hypot(dx, dz) || 1; } dx /= dl; dz /= dl;
    let ly = -0.09; const mix = (q, k) => { const ex = X(q[0]) - cx, ez = Z(q[1]) - cz, el = Math.hypot(ex, ez); dx = lerp(dx, ex / el, k); dz = lerp(dz, ez / el, k); ly = lerp(ly, (q[2] - ey) / el, k); };
    for (const q of stops) { if (!q.l || q.k === 'aud' || q.k === 'end') continue; const u = Math.abs(s - q.s) / (q.half * 1.25); if (u < 1) mix(q.l, (1 - ease(u)) * q.w); }
    { const a2 = near(X(1174), Z(470), 130); const k = 0.85 * ease((s - (a2 + 0.4)) / 3.2) * (1 - 0.3 * band(s, zn.aud + 9, L - 8, 3)) + 0.15 * ease((s - (L - 5)) / 4); if (k > 0) mix([1339, 742, 1.85 + 0.75 * ease((s - (L - 7)) / 6)], Math.min(1, k)); }
    let a = Math.atan2(dx, dz); if (prev != null) { while (a - prev > Math.PI) a -= 2 * Math.PI; while (a - prev < -Math.PI) a += 2 * Math.PI; } prev = a; yaw.push(a); pit.push(ly);
    fov.push(60 + 5 * band(s, zn.hallIn, zn.hallOut, 3) + 4 * band(s, zn.wsIn, zn.wsOut, 3));
    let v = 1.95 + 0.35 * band(s, zn.hallIn + 8, zn.hallOut, 2) - 0.7 * band(s, zn.aud + 1, L + 99, 1.5); for (const q of stops) { const d = Math.abs(s - q.s) / q.half; if (d < 1) v = Math.min(v, lerp(q.v, v, ease(d))); } v0.push(v); }
  const Y = gauss(gauss(yaw, 0.75 / DS), 0.5 / DS), P = gauss(pit, 0.9 / DS), H = gauss(y, 0.45 / DS), F = gauss(fov, 1.2 / DS);
  // ความเร็ว: จำกัดอัตราหัน (องศา/วินาที) และความเร่ง ทั้งไปและกลับ แล้วเกลี่ยอีกครั้ง
  const pace = (base, rate, ac) => { const v = Float64Array.from({ length: N }, (_, i) => { const d = Math.abs(Y[Math.min(N - 1, i + 1)] - Y[Math.max(0, i - 1)]) / (2 * DS) * 57.3; return Math.min(base[i], rate / Math.max(1e-6, d)); });
    for (let i = 1; i < N; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * ac * DS)); for (let i = N - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * ac * DS)); return gauss(v, 0.35 / DS); };
  const vAuto = pace(v0, 34, 0.7), vGo = pace(v0.map((_, i) => i * DS > zn.aud + 2 ? 1.6 : 3.0), 50, 1.1);
  // เลื่อนตำแหน่งบนรางหนึ่งเฟรม: เร่ง/ชะลอนุ่ม (จำกัดทั้งความเร่งและการเปลี่ยนความเร่ง)
  const step = (w, dt) => { const left = w.target - w.s;
    if (left > 1e-3) { const lim = Math.min(Math.max(0.12, smp(w.go ? vGo : vAuto, w.s + Math.max(0, w.v) * 0.18)), 0.06 + left * 1.05), a1 = clamp((lim - w.v) * 5, -2.4, 1.1); w.a += clamp(a1 - w.a, -6 * dt, 4 * dt); w.v = clamp(w.v + w.a * dt, 0, lim * 1.25); w.s = Math.min(w.target, w.s + w.v * dt); }
    else { w.v *= Math.exp(-dt * 6); w.a = 0; w.go = false; } return w; };
  const Px = gauss(x, 0.1 / DS), Pz = gauss(z, 0.1 / DS);
  return { L, step, stops, zn, at, near, band, stop: k => stops.find(q => q.k === k),
    v: (s, go) => Math.max(0.12, smp(go ? vGo : vAuto, s)),
    pose: (s, o = {}) => { o.x = smp(Px, s); o.y = smp(H, s); o.z = smp(Pz, s); o.yaw = smp(Y, s); o.pit = smp(P, s); o.fov = smp(F, s); return o; },
    // ต่อจากปลายราง: จุดยืนของยอดน้ำ/สายน้ำหน้าเวที
    beyond: s => { if (s <= L) return at(s); const a = at(L), dx = X(1322) - a[0], dz = Z(698) - a[1], l = Math.hypot(dx, dz); return [a[0] + dx / l * (s - L), a[1] + dz / l * (s - L)]; } };
}
