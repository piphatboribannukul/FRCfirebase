// Convert chosen Rocketbox motion-capture clips to one small binary for the site's 52-bone people.
import * as THREE from 'three'; import fs from 'fs'; import { load } from './fbx_load.mjs';
const FPS = 15, b = fs.readFileSync('/home/claude/frcfirebase/stakeholder_people.bin'), H = JSON.parse(b.slice(8, 8 + b.readUInt32LE(4)));
const T = H.types[0].bones, KEEP = T.map((x, i) => i).filter(i => !/Toe/.test(T[i].n)), main = KEEP.filter(i => !/Finger/.test(T[i].n)), fin = KEEP.filter(i => /Finger/.test(T[i].n));
const S = 'rb/Assets/Animations/all_animations_max_motextr_static/', X = 'rb/Assets/Animations/all_animations_max_motextr_xy/';
const LIST = JSON.parse(fs.readFileSync(new URL('./motion_clips.json', import.meta.url))); const out = [], chunks = []; let off = 0;
for (const [name, key, len, from0, to0] of LIST) {
  const walk = /walk/.test(name), o = load((walk ? X : S) + name + '.max.fbx'), mx = new THREE.AnimationMixer(o), A = o.animations[0]; mx.clipAction(A).play();
  const by = {}; o.traverse(x => { if (x.isBone) by[x.name.replace('Bip01_', '')] = x; });
  const N = walk ? 24 : Math.floor(A.duration * FPS), fps = walk ? N / A.duration : FPS, Q = [], P = [], FT = [];
  for (let k = 0; k < N; k++) { mx.setTime(Math.min(A.duration - 1e-4, k / fps)); o.updateMatrixWorld(true);
    const wq = T.map(t => by[t.n].getWorldQuaternion(new THREE.Quaternion())); Q.push(T.map((t, i) => t.p < 0 ? wq[i].clone() : wq[t.p].clone().invert().multiply(wq[i])));
    const g = n => by[n].getWorldPosition(new THREE.Vector3()); P.push(g('Pelvis')); FT.push([g('L_Foot'), g('R_Foot'), g('L_Calf'), g('L_Thigh'), g('L_Toe0')]); }
  let s0 = 0, n = N, sp = 0;
  if (walk) { // ground speed = how fast the lower foot travels backwards in the in-place cycle
    const v = []; for (let k = 0; k < N; k++) { const a = FT[k], c = FT[(k + 1) % N], w = a[0].y < a[1].y ? 0 : 1; if ((c[w].y < c[1 - w].y)) v.push(-(c[w].z - P[(k + 1) % N].z - a[w].z + P[k].z) * fps); } v.sort((x, y) => x - y); sp = v[v.length >> 1] / 100;
    const fwd = P[N - 1].z - P[0].z; console.log(name, 'dur', A.duration.toFixed(2), 'speed', sp.toFixed(2), 'pelvis drift', fwd.toFixed(1)); for (let k = 0; k < N; k++) P[k].z -= fwd * k / (N - 1);
  } else { // best looping window
    const want = Math.min(N - 9, Math.round(len * FPS)); let best = 1e9; const cost = (a, c) => { let d = 0; for (const i of main) d += Q[a][i].angleTo(Q[c][i]); return d + P[a].distanceTo(P[c]) * 0.05; };
    const arm = ['L_UpperArm','R_UpperArm','L_Forearm','R_Forearm'].map(n => T.findIndex(t => t.n === n)), ac = [0]; for (let k = 1; k < N; k++) ac[k] = ac[k - 1] + arm.reduce((d, i) => d + Q[k][i].angleTo(Q[k - 1][i]), 0); const wA = /talk|pres|mod/.test(key) ? 0.35 : 0; const lo = Math.round((from0 || 0) * FPS), hi = to0 ? Math.round(to0 * FPS) : N; for (let a = lo; a < Math.min(hi, N) - want; a += 2) for (let c = a + Math.round(want * 0.75); c < Math.min(a + want, Math.min(hi, N) - 8); c += 2) { const d = cost(a, c) - wA * Math.min(12, (ac[c] - ac[a]) / (c - a) * FPS * 4); if (d < best) { best = d; s0 = a; n = c - a; } }
    console.log(name, 'total', (N / FPS).toFixed(1), 'window', (s0 / FPS).toFixed(1), (n / FPS).toFixed(1), 'gap', best.toFixed(2)); }
  const BL = walk ? 0 : 8, q = new THREE.Quaternion(), fr = [], pp = [];
  for (let k = 0; k < n; k++) { const a = Q[s0 + k].map(z => z.clone()), p = P[s0 + k].clone(); if (k < BL) { const u = (k + 1) / (BL + 1), e = u * u * (3 - 2 * u); a.forEach((z, i) => a[i] = Q[s0 + n + k][i].clone().slerp(z, e)); p.copy(P[s0 + n + k].clone().lerp(p, e)); } fr.push(a); pp.push(p); }
  // face +Z on average, stand on the spot
  let sx = 0, sz = 0; const iP = T.findIndex(t => t.n === 'Pelvis'); for (const a of fr) { const d = new THREE.Vector3(0, 1, 0).applyQuaternion(a[iP]); sx += d.x; sz += d.z; } const yaw = Math.atan2(sx, sz), Yq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw); const cx = pp.reduce((u, p) => u + p.x, 0) / n, cz = pp.reduce((u, p) => u + p.z, 0) / n;
  fr.forEach((a, k) => { a[iP].premultiply(Yq); pp[k].x -= cx; pp[k].z -= cz; pp[k].applyQuaternion(Yq); });
  const legLen = FT[0][3].distanceTo(FT[0][2]) + FT[0][2].distanceTo(FT[0][0]) + 10.2;
  const enc = (a, i, arr) => { q.copy(a[i]); const g = q.w < 0 ? -1 : 1; arr.push(Math.round(q.x * g * 32767), Math.round(q.y * g * 32767), Math.round(q.z * g * 32767)); };
  const A1 = [], A2 = []; for (let k = 0; k < n; k++) { for (const i of main) enc(fr[k], i, A1); A1.push(...[pp[k].x, pp[k].y, pp[k].z].map(v => Math.round(v * 200))); if (k % 3 === 0) for (const i of fin) enc(fr[k], i, A2); }
  const buf = Buffer.from(Int16Array.from([...A1, ...A2]).buffer); out.push({ k: key, src: name, fps: +fps.toFixed(4), n, sp: +sp.toFixed(3), leg: +legLen.toFixed(2), o: off, yaw: +yaw.toFixed(2) }); chunks.push(buf); off += buf.length; }
const h = Buffer.from(JSON.stringify({ main: main.map(i => T[i].n), fin: fin.map(i => T[i].n), clips: out })), pad = Buffer.alloc((4 - h.length % 4) % 4), l = Buffer.alloc(8); l.write('SMOT'); l.writeUInt32LE(h.length, 4);
fs.writeFileSync('/home/claude/frcfirebase/stakeholder_motion.bin', Buffer.concat([l, h, pad, ...chunks])); console.log('bytes', off);
