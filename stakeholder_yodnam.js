// มาสคอตการประปานครหลวง 3 มิติ: พี่ยอดน้ำ + น้องสายน้ำ
// ทรงหยดน้ำสร้างจากเส้นขอบศีรษะในภาพต้นฉบับ (ทีละแถว) · หน้าใช้ภาพจริง 4 อารมณ์ฉายลงด้านหน้าศีรษะ
// stakeholder_yodnam_faces.webp / stakeholder_sainam_faces.webp: [ปกติ, ยิ้มหลับตา, ขยิบตา/ทำปาก, ตาประกาย]
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
export const FACE = { normal: 0, happy: 1, wink: 2, sparkle: 3 };
const DEFS = {
  yod: { W: 725, H: 975, C0: 362, Y1: 973, PROF: [[196,391,553],[204,373,553],[212,357,552],[220,341,548],[228,327,541],[236,313,527],[244,300,531],[252,287,534],[260,274,538],[268,262,542],[276,251,546],[284,240,550],[292,229,555],[300,218,559],[308,208,564],[316,198,569],[324,189,573],[332,180,578],[340,171,583],[348,162,588],[356,154,593],[364,146,598],[372,138,603],[380,131,608],[388,124,613],[396,117,618],[404,110,623],[412,103,627],[420,97,632],[428,91,637],[436,85,642],[444,80,646],[452,74,651],[460,69,655],[468,64,660],[476,60,664],[484,55,668],[492,51,672],[500,46,676],[508,43,680],[516,39,684],[524,35,687],[532,32,691],[540,29,694],[548,25,697],[556,23,700],[564,20,703],[572,17,706],[580,15,708],[588,13,711],[596,11,713],[604,9,715],[612,8,717],[620,6,718],[628,5,720],[636,3,721],[644,2,722],[652,2,723],[660,1,723],[668,0,724],[676,0,724],[684,0,724],[692,0,724],[700,0,723],[708,1,722],[716,1,721],[724,2,720],[732,3,719],[740,4,717],[748,6,715],[756,7,713],[764,9,711],[772,12,708],[780,14,705],[788,17,702],[796,20,698],[804,23,694],[812,27,690],[820,32,685],[828,36,680],[836,41,675],[844,47,669],[852,53,663],[860,59,656],[868,67,648],[876,74,640],[884,83,631],[892,92,622],[900,102,611],[908,114,600],[916,126,587],[924,140,573],[932,155,557],[940,173,539],[948,194,518],[956,220,492],[964,253,459],[970,291,420],[972,311,400]], blue: '#0657a8', line: '#032a52', scarf: '#8ad3f1', nose: [255, 742], tap: -0.45, girl: false },
  sai: { W: 748, H: 1000, C0: 373.5, Y1: 988, PROF: [[200,413,571],[208,395,572],[216,378,572],[224,362,571],[232,347,568],[240,332,562],[248,319,550],[256,305,549],[264,292,552],[272,280,556],[280,268,560],[288,257,565],[296,245,569],[304,235,574],[312,224,578],[320,214,583],[328,204,587],[336,195,592],[344,186,597],[352,177,602],[360,168,607],[368,160,611],[376,152,616],[384,144,621],[392,137,626],[400,129,631],[408,122,636],[416,115,641],[424,109,646],[432,103,651],[440,96,655],[448,90,660],[456,85,665],[464,79,669],[472,74,674],[480,69,678],[488,64,683],[496,59,687],[504,55,691],[512,51,695],[520,47,699],[528,43,703],[536,39,707],[544,35,710],[552,32,714],[560,29,717],[568,26,720],[576,23,723],[584,20,726],[592,18,729],[600,15,731],[608,13,733],[616,11,736],[624,10,738],[632,8,739],[640,6,741],[648,5,743],[656,4,744],[664,3,745],[672,2,746],[680,1,746],[688,1,747],[696,0,747],[704,0,747],[712,0,747],[720,0,746],[728,1,746],[736,1,745],[744,2,744],[752,3,742],[760,4,741],[768,5,739],[776,7,737],[784,8,735],[792,11,732],[800,13,729],[808,16,726],[816,19,723],[824,22,719],[832,26,715],[840,30,711],[848,34,706],[856,39,701],[864,44,696],[872,50,690],[880,56,683],[888,63,676],[896,70,669],[904,78,661],[912,87,652],[920,96,642],[928,107,632],[936,118,620],[944,131,608],[952,145,594],[960,161,579],[968,179,561],[976,200,542],[984,225,518],[986,232,511]], blue: '#1c8ad6', line: '#0b4f86', scarf: '#bfe8fa', nose: [257, 784], tap: -0.5, girl: true },
};

function headGeo(D, K, DZ = 0.9, SEG = 64) {
  let rows = D.PROF.map(([y, a, b]) => [y, (a + b) / 2, (b - a) / 2]);
  // ลบรอยหยักจากพิกเซล (เฉลี่ย 5 แถว) แล้วแทรกแถวให้ถี่ขึ้น 3 เท่า → ผิวเงาเรียบไม่เป็นริ้ว
  rows = rows.map((r, i) => { if (i < 2 || i > rows.length - 3) return r; let c = 0, rr = 0; for (let k = -2; k <= 2; k++) { c += rows[i + k][1]; rr += rows[i + k][2]; } return [r[0], c / 5, rr / 5]; });
  { const o = []; for (let i = 0; i < rows.length - 1; i++) { const A = rows[i], B2 = rows[i + 1]; for (let k = 0; k < 3; k++) { const u = k / 3; o.push([A[0] + (B2[0] - A[0]) * u, A[1] + (B2[1] - A[1]) * u, A[2] + (B2[2] - A[2]) * u]); } } o.push(rows[rows.length - 1]); rows = o; }
  const t = rows[0]; rows.unshift(...[[22, 12, 0.34], [18, 9, 0.5], [13, 6, 0.66], [7, 3, 0.83]].map(([dy, dx, k]) => [t[0] - dy, t[1] + dx, t[2] * k]));
  const pos = [], fuv = [], fr = [], idx = [];
  rows.forEach(([y, c, r]) => { for (let i = 0; i < SEG; i++) { const th = i / SEG * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th), px = c + r * cs;
    pos.push((px - D.C0) * K, (D.Y1 - y) * K, r * K * DZ * sn); fuv.push(px / D.W, 1 - y / D.H); fr.push(Math.min(1, Math.max(0, (sn - 0.12) / 0.3))); } });
  const nR = rows.length;
  for (let j = 0; j < nR - 1; j++) for (let i = 0; i < SEG; i++) { const a = j * SEG + i, b = j * SEG + (i + 1) % SEG, c = a + SEG, d = b + SEG; idx.push(a, b, c, b, d, c); }
  const top = pos.length / 3; pos.push((rows[0][1] - D.C0) * K, (D.Y1 - rows[0][0] + 3) * K, 0); fuv.push(rows[0][1] / D.W, 0.8); fr.push(0);
  const bot = pos.length / 3, lb = rows[nR - 1]; pos.push((lb[1] - D.C0) * K, -0.002, 0); fuv.push(lb[1] / D.W, 1 - D.Y1 / D.H); fr.push(1);
  for (let i = 0; i < SEG; i++) { idx.push(top, (i + 1) % SEG, i); idx.push(bot, (nR - 1) * SEG + i, (nR - 1) * SEG + (i + 1) % SEG); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('faceUv', new THREE.Float32BufferAttribute(fuv, 2)); g.setAttribute('front', new THREE.Float32BufferAttribute(fr, 1));
  g.setIndex(idx); g.computeVertexNormals();
  const surf = (px, py) => { let best = rows[0]; for (const r of rows) if (Math.abs(r[0] - py) < Math.abs(best[0] - py)) best = r; const cs = (px - best[1]) / best[2]; return new THREE.Vector3((px - D.C0) * K, (D.Y1 - py) * K, best[2] * K * DZ * Math.sqrt(Math.max(0, 1 - cs * cs))); };
  return { g, tip: [(rows[0][1] - D.C0) * K, (D.Y1 - rows[0][0]) * K], surf, h: (D.Y1 - rows[0][0]) * K };
}

// ตำแหน่งตา/ปากในภาพหน้าต้นฉบับ (สัดส่วน 0–1 จากมุมบนซ้าย): ใช้บีบตาให้กะพริบและขยับปากตอนพูด โดยไม่วาดหน้าใหม่
const WARP = {
  yod: { eyeL: [127 / 500, 485 / 672, 33.5 / 500, 66 / 672], eyeR: [357 / 500, 485 / 672, 40 / 500, 66 / 672], mo: [174 / 500, 560.5 / 672, 314 / 500, 546 / 672], mb: 648 / 672 },
  sai: { eyeL: [131 / 500, 500 / 668, 42 / 500, 69 / 668], eyeR: [358 / 500, 500 / 668, 44 / 500, 69 / 668], mo: [184 / 500, 574.5 / 668, 308 / 500, 562 / 668], mb: 655 / 668 } };
const MATS = {};
function mats(kind, faceTex) {
  const key = kind; if (MATS[key]) return MATS[key]; const D = DEFS[kind];
  const head = new THREE.MeshPhysicalMaterial({ color: D.blue, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.22, metalness: 0, envMapIntensity: 0.55 });
  head.userData.off = { value: new THREE.Vector2(0, 0.5) }; head.userData.an = { value: new THREE.Vector4(0, 1, 1, 1) };
  head.onBeforeCompile = sh => {
    sh.uniforms.faceMap = { value: faceTex }; sh.uniforms.faceOff = head.userData.off; sh.uniforms.fAn = head.userData.an; sh.uniforms.eyeL = { value: new THREE.Vector4(...WARP[kind].eyeL) }; sh.uniforms.eyeR = { value: new THREE.Vector4(...WARP[kind].eyeR) }; sh.uniforms.mo = { value: new THREE.Vector4(...WARP[kind].mo) }; sh.uniforms.mb = { value: WARP[kind].mb };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 faceUv; attribute float front; varying vec2 vFUv; varying float vFront;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFUv = faceUv; vFront = front;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D faceMap; uniform vec2 faceOff; uniform vec4 fAn, eyeL, eyeR, mo; uniform float mb; varying vec2 vFUv; varying float vFront;
vec2 eyeW(vec2 p, vec4 e, float k) { if (abs(p.x - e.x) > e.z || abs(p.y - e.y) > e.w) return p; p.y = clamp(e.y + 0.012 * (1.0 - k) + (p.y - e.y - 0.024 * (1.0 - k)) / k, e.y - e.w, e.y + e.w); return p; }
vec2 faceWarp(vec2 q) { vec2 p = vec2(q.x, 1.0 - q.y); if (fAn.z > 0.5) { float k = 1.0 - 0.9 * fAn.x; p = eyeW(eyeW(p, eyeL, k), eyeR, k); }
  if (fAn.w > 0.5 && p.x > mo.x && p.x < mo.z) { float t = mix(mo.y, mo.w, (p.x - mo.x) / (mo.z - mo.x)); if (p.y > t && p.y < mb) p.y = min(t + (p.y - t) / fAn.y, mb); } return vec2(p.x, 1.0 - p.y); }`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec4 fcF = textureGrad(faceMap, faceOff + faceWarp(vFUv) * 0.5, dFdx(vFUv) * 0.5, dFdy(vFUv) * 0.5); float faA = fcF.a * vFront; diffuseColor.rgb = mix(diffuseColor.rgb, pow(fcF.rgb, vec3(2.2)), faA);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.5, faA);');
  };
  head.customProgramCacheKey = () => 'mascot-head';
  const body = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.25, envMapIntensity: 0.55 });
  // เส้นขอบแบบการ์ตูน (ขยายตามแนว normal แล้ววาดด้านหลัง) → ตัวละครเด่นจากฉาก เหมือนลายเส้นในภาพต้นฉบับ
  const line = new THREE.MeshBasicMaterial({ color: D.line, side: THREE.BackSide });
  line.onBeforeCompile = sh => { sh.uniforms.th = { value: 0.0095 }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float th;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * th;'); };
  line.customProgramCacheKey = () => 'mascot-line';
  return MATS[key] = { head, body, line };
}

const tint = (g, col) => { const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const place = (g, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
const strip = g => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'color'].includes(k)) o.deleteAttribute(k); return o; };
const SPH = (r, s = 18) => new THREE.SphereGeometry(r, s, Math.round(s * 0.7)), CAP = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
const M = (parts) => mergeGeometries(parts.map(([g, col]) => strip(tint(g, col))), false);

// kind: 'yod' | 'sai' · size = ความสูงรวมโดยประมาณ (ม.) · outline: เส้นขอบ
export function makeMascot(kind, faceTex, size = 1.4, opt = {}) {
  const D = DEFS[kind], S = size / 1.05, K = 0.62 / 777, MT = mats(kind, faceTex), B = D.blue;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.scale.setScalar(S);
  const meshes = [];
  const add = (parent, geo, mat) => { const m = new THREE.Mesh(geo, mat); parent.add(m); meshes.push(m); if (opt.outline !== false) { const o = new THREE.Mesh(geo, MT.line); o.userData.outline = true; o.castShadow = false; parent.add(o); } return m; };
  // ลำตัว (+ผ้าพันคอ / ชุดกระโปรงของสายน้ำ)
  const torsoParts = [[new THREE.LatheGeometry([[0.001, 0], [0.085, 0.008], [0.112, 0.05], [0.11, 0.12], [0.088, 0.18], [0.05, 0.215]].map(([r, y]) => new THREE.Vector2(r, y)), 28), B]];
  place(torsoParts[0][0], 0, 0.13, 0, 1, 1, 0.9);
  if (D.girl) { const sk = new THREE.LatheGeometry([[0.05, 0.27], [0.1, 0.22], [0.15, 0.13], [0.165, 0.1], [0.12, 0.095]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 32); place(sk, 0, 0.0, 0, 1, 1, 0.92); torsoParts.push([sk, B]); }
  const sc = new THREE.TorusGeometry(0.082, 0.026, 10, 28); place(sc, 0, 0.315, 0, 1, 0.95, 0.75, Math.PI / 2); torsoParts.push([sc, D.scarf]);
  const kn = SPH(0.034, 14); place(kn, 0.035, 0.3, 0.075, 1.3, 0.8, 0.6, 0, 0, 0.4); torsoParts.push([kn, D.scarf]);
  add(body, M(torsoParts), MT.body);
  // ขา: ข้อสะโพก + ข้อเท้า · แขน: หัวไหล่ + ข้อศอก + มือ
  const legs = [-1, 1].map(sx => { const p = new THREE.Group(); p.position.set(sx * 0.058, 0.17, 0); body.add(p);
    const l = CAP(D.girl ? 0.045 : 0.052, 0.06); place(l, 0, -0.07, 0); add(p, M([[l, B]]), MT.body);
    const a = new THREE.Group(); a.position.set(sx * 0.008, -0.118, 0); p.add(a); const f = SPH(0.064); place(f, 0, -0.017, 0.03, 0.95, 0.62, 1.35); add(a, M([[f, B]]), MT.body); return { p, a, sx }; });
  const L1 = 0.098, L2 = 0.086, arms = [-1, 1].map(sx => { const p = new THREE.Group(); p.position.set(sx * 0.098, 0.275, 0.004); body.add(p); const a = new THREE.Group(); p.add(a);
    const u = CAP(0.034, L1 - 0.01); place(u, 0, -L1 / 2, 0); add(a, M([[u, B]]), MT.body); const e = new THREE.Group(); e.position.y = -L1; a.add(e);
    const fo = CAP(0.032, L2 - 0.02); place(fo, 0, -L2 / 2, 0); const h = SPH(0.047); place(h, 0, -L2 - 0.012, 0, 1, 1.08, 0.8); const th = SPH(0.02, 10); place(th, -sx * 0.034, -L2 + 0.004, 0.024, 1, 1.4, 1);
    add(e, M([[fo, B], [h, B], [th, B]]), MT.body); return { a, e, sx }; });
  const HG = headGeo(D, K), head = new THREE.Group(); head.position.y = 0.3; body.add(head);
  const hs = new THREE.Group(); head.add(hs);                      // ชั้นย่อยไว้ยืด/หด (squash & stretch)
  add(hs, HG.g, MT.head);
  const nose = SPH(0.026, 16); { const p = HG.surf(...D.nose); place(nose, p.x, p.y, p.z + 0.006, 1.05, 0.9, 0.85); }
  const tp = [], tpos = new THREE.Matrix4().compose(new THREE.Vector3(HG.tip[0] + 0.004, HG.tip[1] + 0.006, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, D.tap)), new THREE.Vector3(1, 1, 1));
  const st0 = new THREE.CylinderGeometry(0.024, 0.03, 0.075, 16); place(st0, 0, 0.035, 0); tp.push(st0);
  const co = new THREE.CylinderGeometry(0.036, 0.036, 0.018, 18); place(co, 0, 0.06, 0); tp.push(co);
  const hb = SPH(0.024); place(hb, 0, 0.085, 0); tp.push(hb);
  for (const [rx, rz] of [[0, Math.PI / 2], [Math.PI / 2, 0]]) { const bar = CAP(0.015, 0.11); place(bar, 0, 0.088, 0, 1, 1, 1, rx, 0, rz); tp.push(bar); }
  const kb = CAP(0.013, 0.02); place(kb, 0, 0.115, 0); tp.push(kb);
  tp.forEach(g => g.applyMatrix4(tpos));
  add(hs, M([[nose, '#f4f7fa'], ...tp.map(g => [g, '#f4f7fa'])]), MT.body);
  meshes.forEach(m => { m.castShadow = true; });
  const top = 0.3 + HG.h + 0.13;                                   // ความสูงศีรษะ+ก๊อก (หน่วยก่อนสเกล)
  const st = { ph: 0, blink: 2 + Math.random() * 3, face: -1, w: {}, hop: 0, t: Math.random() * 10 };
  const setFace = f => { const c = f % 2, r = Math.floor(f / 2); MT.head.userData.off.value.set(c * 0.5, 0.5 - r * 0.5); };
  // หมายเหตุ: วัสดุศีรษะใช้ร่วมกันทั้งชนิด → อารมณ์หน้าจึงต่อชนิด (ตัวหลัก) · ตัวอื่นของชนิดเดียวกันใช้สำเนา
  const myHead = MT.head.clone(); myHead.userData.off = { value: new THREE.Vector2(0, 0.5) }; myHead.userData.an = { value: new THREE.Vector4(0, 1, 1, 1) }; myHead.onBeforeCompile = sh => { MT.head.onBeforeCompile(sh); sh.uniforms.faceOff = myHead.userData.off; sh.uniforms.fAn = myHead.userData.an; }; myHead.customProgramCacheKey = MT.head.customProgramCacheKey;
  hs.children[0].material = myHead;
  const setF = f => { const c = f % 2, r = Math.floor(f / 2); myHead.userData.off.value.set(c * 0.5, 0.5 - r * 0.5); };
  // ทุกข้อต่อวิ่งเข้าหาท่าด้วยสปริง (มีแรงส่ง เลยเป้าเล็กน้อยแล้วค่อยนิ่ง) → ไม่มีท่าไหนเริ่มหรือหยุดกึก
  const SP = {}, spr = (k, to, dt, f = 3, z = 0.6) => { const q = SP[k] || (SP[k] = [to, 0]), w = f * 6.2832, n = Math.max(1, Math.ceil(dt * w / 0.35)), h = dt / n; for (let i = 0; i < n; i++) { q[1] += ((to - q[0]) * w * w - 2 * z * w * q[1]) * h; q[0] += q[1] * h; } return q[0]; };
  const kick = (k, v) => { if (SP[k]) SP[k][1] += v; };
  const ns = (t, s) => (Math.sin(t * 1.0 + s) + Math.sin(t * 1.73 + s * 2.1) * 0.6 + Math.sin(t * 0.61 + s * 3.7) * 0.8) / 2.4;   // คลื่นไม่ซ้ำจังหวะ (−1..1)
  const ST = Math.random() * 20, girl = !!D.girl, ONE = girl ? 0 : 1, OS = girl ? -1 : 1;   // ท่ามือเดียวใช้แขนด้านนอกของคู่ (ไม่โดนอีกตัวบัง)
  // ท่าแขน: [ไหล่หน้า/หลัง (ลบ = ไปหน้า), ไหล่กางออก, ศอกงอหน้า, ศอกกางขึ้น, ยืดแขน]
  function armPose(i, act, t, beat, A) {
    const w9 = Math.sin(t * 10.5);
    if (act === 'wave') return i === ONE ? [-0.3, 1.74, -0.1, 0.62 + 0.5 * w9, 1.68] : A;
    if (act === 'wai') return [-0.95, -0.12, -0.75, -0.95, 1.22];
    if (act === 'cheer') return [-0.35, 1.95 + 0.12 * w9, -0.1, 0.45 + 0.2 * w9, 1.4];
    if (act === 'present') return i === ONE ? [-0.5, 1.28 + 0.07 * ns(t * 1.5, 3), -0.25, 0.3 + 0.1 * beat, 1.38] : [-0.2, 0.5, -0.8, -0.35, 1.05];
    if (act === 'point') return i === ONE ? [-0.95, 0.95 + 0.05 * beat, -0.12, 0.12, 1.42] : [0.1, 0.55, -0.5, -0.2, 1];
    if (act === 'talk') return [-0.42 - 0.25 * beat * (i ? 1 : 0.4) + 0.12 * ns(t * 2.1, i * 5), 0.62 + 0.16 * ns(t * 1.7, i * 4 + 1), -0.95 - 0.45 * beat * (i ? 0.7 : 1), 0.12 + 0.25 * ns(t * 2.6, i * 7), 1.16];
    return A;
  }
  // s = { speed ม./วินาที หรือ walk 0..1, act: 'wave'|'wai'|'cheer'|'present'|'point'|'hop'|'talk'|null, sit, talk (กำลังพูด), look (หันศีรษะ เรเดียน), face }
  function update(dt, s = {}) {
    st.t += dt; const t = st.t, tt = t + ST, act = s.act === 'hop' ? null : s.act || (s.talk ? 'talk' : null), talk = !!s.talk || act === 'talk';
    const spd = s.speed != null ? s.speed : (s.walk || 0) * 1.6, sp0 = st.spd || 0; st.spd = sp0 + (spd - sp0) * Math.min(1, dt * 5); const acc = clampN((st.spd - sp0) / Math.max(dt, 1e-3), -5, 5);
    const w = Math.min(1, st.spd / 0.8), run = clampN((st.spd - 1.6) / 1.6, 0, 1), si = spr('sit', s.sit ? 1 : 0, dt, 1.5, 1);
    // ก้าว: ระยะก้าวผูกกับความเร็วจริง เท้าไม่ไถล · หยุดแล้วเท้ากลับมาวางคู่กัน
    st.ph += Math.min(st.spd / ((0.27 + 0.1 * run) * S) * Math.PI, 13) * dt; if (w < 0.05) st.ph += (Math.round(st.ph / Math.PI) * Math.PI - st.ph) * Math.min(1, dt * 5);
    const ph = st.ph, sn = Math.sin(ph), cs = Math.cos(ph), g = w * (1 - si);
    // น้ำหนักตัวตอนยืน: ย้ายลงขาซ้าย/ขวาทุก 3–6 วินาที
    st.shT = (st.shT == null ? 1 + Math.random() * 3 : st.shT) - dt; if (st.shT < 0) { st.shT = 3 + Math.random() * 3.5; st.sh = -(st.sh || (Math.random() < 0.5 ? 1 : -1)); }
    const sh = spr('sh', (st.sh || 0) * (1 - g) * (1 - si), dt, 0.55, 0.9), br = Math.sin(tt * 2.0);
    // กระโดด: ย่อ → ลอย → ลงแล้วยวบ
    if (s.act === 'hop' && !st.hop0) st.hop = 0.85; st.hop0 = s.act === 'hop'; let hy = 0, hsq = 0, air = 0;
    if (st.hop > 0) { const u = 1 - st.hop / 0.85, p0 = st.hop; st.hop -= dt; if (u < 0.28) hsq = -0.14 * Math.sin(u / 0.28 * Math.PI / 2); else if (u < 0.75) { const v = (u - 0.28) / 0.47; hy = 4 * v * (1 - v) * 0.17; hsq = 0.09 * (1 - v); air = Math.sin(v * Math.PI); } else if (1 - p0 / 0.85 < 0.75 + dt * 1.3) { kick('sq', -2.6); kick('hx', 1.6); } }
    const cheer = act === 'cheer' ? 1 : 0, cb = cheer * Math.abs(Math.sin(t * 5.2));
    // ลำตัว: เอนรับขาที่ลงน้ำหนัก สูงสุดตอนขาผ่านกัน ต่ำสุดตอนเท้าแตะ · บิดสวนกับแขน
    const roll = spr('roll', (cs > 0 ? 1 : -1) * Math.min(1, Math.abs(cs) * 1.6) * -0.085 * g + sh * 0.045 + OS * (act === 'present' ? 0.07 : act === 'wave' ? 0.06 : 0), dt, 3.4, 0.62);
    const contact = Math.abs(sn) ** 3 * g, sq = 1 + spr('sq', hsq + -0.03 * contact - (acc < -2 ? 0.02 : 0) + br * 0.006 + cb * 0.03, dt, 3.6, 0.42);
    const lean = spr('lean', g * (0.05 + 0.1 * run) + clampN(acc * 0.03, -0.09, 0.1) + (act === 'wai' ? 0.24 : act === 'point' ? 0.08 : talk ? 0.035 : 0), dt, 2.2, 0.55);
    body.position.set((-cs * 0.016 * g + sh * 0.016) * S, (Math.abs(cs) * 0.024 * g - 0.012 * g + hy + cb * 0.05) * S, 0);
    body.rotation.set(lean, sn * 0.13 * g + spr('twist', act === 'present' || act === 'point' ? 0.22 * OS : act === 'wave' ? 0.08 * OS : ns(tt * 0.5, 2) * 0.05, dt, 2, 0.65), roll);
    body.scale.set(S * (1 + (1 - sq) * 0.45), S * sq, S * (1 + (1 - sq) * 0.45));
    // ขา + ข้อเท้า: ยกเท้าตอนก้าว ส้นลงก่อน ปลายเท้าดันออก
    legs.forEach(({ p, a, sx }, i) => { const q = i ? -1 : 1, sw = sn * q, up = Math.max(0, cs * q), amp = (0.5 + 0.22 * run) * g;
      p.rotation.x = (-sw * amp) * (1 - si) - 1.45 * si + air * 0.35 * (i ? 1 : -0.6); p.rotation.z = -roll * 0.85 + sx * (0.05 + air * 0.18) * (1 - g * 0.6);
      p.position.y = 0.17 + up * 0.034 * g; a.rotation.x = g * (sw > 0 ? -0.28 * sw : -0.55 * sw * (cs * q < 0 ? 1 : 0.5)) + air * 0.5 - (p.rotation.x + lean) * 0.35 * (1 - si); });
    // แขน: แกว่งสวนกับขา ปลายแขนตามหลังต้นแขน · ท่าต่าง ๆ ผ่านสปริงคนละความหน่วง
    const beat = Math.max(0, ns(t * 3.4, 1)) * (talk ? 1 : 0.3), lag = Math.sin(ph - 0.55);
    arms.forEach(({ a, e, sx }, i) => { const q = i ? 1 : -1, rest = [-sn * q * -0.62 * g + 0.04 + ns(tt * 0.8, i * 3) * 0.05 * (1 - g), 0.4 + 0.07 * br * (1 - g) + 0.08 * g + air * 1.1 + ns(tt * 0.45, i * 6) * 0.05, -0.38 - (0.25 + 0.3 * run) * g - Math.max(0, lag * -q) * 0.45 * g, -0.12, 1];
      const P = armPose(i, act, t, beat, rest), n = 'a' + i, y = act === 'wave' || act === 'cheer' ? [4.6, 0.6] : [2.5 + i * 0.15, 0.58];
      a.rotation.x = spr(n + 'x', P[0], dt, act ? y[0] : 5, y[1]); a.rotation.z = sx * spr(n + 'z', P[1], dt, y[0], y[1]);
      e.rotation.x = spr(n + 'e', P[2], dt, act ? y[0] * 0.86 : 4.4, 0.52); e.rotation.z = sx * spr(n + 'f', P[3], dt, y[0] * 0.9, 0.5);
      const k = spr(n + 's', P[4], dt, 3, 0.7); a.scale.y = k; e.scale.y = 1 / k * (1 + (k - 1) * 0.6); });
    // ศีรษะ: ใหญ่และหนัก จึงตามลำตัวช้ากว่า ส่ายเกินนิดหนึ่งแล้วค่อยนิ่ง
    const look = s.look || 0, hy2 = spr('hy', look + ns(tt * 0.55, 9) * 0.1 * (1 - g) * (talk ? 0.5 : 1), dt, 1.5, 0.75);
    head.rotation.y = hy2 - sn * 0.1 * g;
    head.rotation.z = spr('hz', -roll * 1.25 + SP.hy[1] * -0.035 + ns(tt * 0.7, 4) * 0.035 + (talk ? ns(t * 2.7, 6) * 0.06 : 0) + OS * (act === 'present' ? -0.1 : act === 'wave' ? -0.09 : 0) + cheer * Math.sin(t * 5.2) * 0.08 + (girl ? 0.025 : -0.015), dt, 1.9, 0.36);
    head.rotation.x = spr('hx', -lean * 0.7 + clampN(-acc * 0.03, -0.1, 0.12) + (act === 'wai' ? 0.2 : 0) + (talk ? 0.035 + beat * 0.09 : 0) - cheer * 0.08 + br * 0.008, dt, 2.1, 0.38);
    const hq = spr('hq', (sq - 1) * 0.8, dt, 3.0, 0.36); hs.scale.set(1 - hq * 0.5, 1 + hq, 1 - hq * 0.5);
    // กะพริบตา: หลับเร็ว ลืมช้ากว่า บางครั้งกะพริบสองที · ปากขยับเป็นพยางค์ตอนพูด
    st.blink -= dt; if (st.blink < -0.2) st.blink = Math.random() < 0.2 ? 0.12 : 1.8 + Math.random() * 3.6; const b = -st.blink, bl = b <= 0 ? 0 : b < 0.07 ? b / 0.07 : Math.max(0, 1 - (b - 0.07) / 0.12);
    const f = s.face != null ? s.face : FACE.normal, syl = s.talk ? clampN(0.62 + 0.42 * Math.sin(t * 17 + Math.sin(t * 5.1) * 1.6) * (0.65 + 0.35 * Math.sin(t * 3.3)), 0.2, 1.06) : 0.92 + 0.05 * br; const mo = spr('mo', syl, dt, 9, 0.8);
    myHead.userData.an.value.set(bl, clampN(mo, 0.16, 1.1), f === FACE.normal ? 1 : 0, f === FACE.normal || f === FACE.happy ? 1 : 0);
    if (f !== st.face) { if (st.face >= 0) kick('hq', 0.5); st.face = f; setF(f); }
  }
  return { root, update, head, size, kind, top: top * S };
}
export const makeYodnam = (tex, size) => makeMascot('yod', tex, size);
