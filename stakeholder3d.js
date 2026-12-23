/* ═══════════════════════════════════════════════════════════════════════════
   stakeholder3d.js — MWA Innovation Day 2027: แผนที่ 3 มิติ อาคารสำนักงานใหญ่ กปน. (แยกจาก frc3d.js ของ FRCContour)          [ทดลอง · 17 ต.ค. 2569]
   ─ แผนที่: MapLibre GL 4.7.1 + OpenFreeMap (ข้อมูล OpenStreetMap, ฟรี ไม่ต้องมีคีย์)
   ─ เมืองมีสีรอบสถานี (รัศมี 550 ม.): สร้างจากข้อมูล OSM ผ่าน Overpass API — ผนังสีตามประเภท, หน้าต่าง,
     หลังคาจั่ว/ปั้นหยา/เรียบ, วัดหลังคาทรงไทย, ต้นไม้ (จุด/แนว/สวน/ริมถนน), ถังน้ำบนหลังคา · นอกรัศมี = กล่องของแผนที่ฐาน
   ─ ตู้วัด: โมเดลสร้างด้วยโค้ด (three.js r128) วางที่พิกัดสถานี + ลำแสงสีตามเกณฑ์ FRC
   ─ โหลดไลบรารีเฉพาะตอนเปิดครั้งแรก — หน้าหลักไม่ช้าลง · ไม่อ่าน/เขียน Firebase
   ใช้:  FRC3D.open({ name, lat, lon, frc, ec, ts })
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CFG = Object.assign({
    styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
    mlJs:  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js',
    mlCss: 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css',
    threeJs: 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    overpass: ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'],
    cityBase: 'data/city/',                // ข้อมูลเมืองที่สร้างไว้ล่วงหน้า (GitHub Action: tools/build_city.py)
    osmStatic: null,                       // ใช้ทดสอบ: ไฟล์ JSON ของ Overpass แทนการดึงจริง
    cabImg: 'frc3d_cabinet.jpg',
    cityStyle: 'clean',                    // 'clean' = ผนังขาวเทา + หน้าต่างกระจกใสสีเดียว (ค่าเริ่มต้น) · 'soft' = ผนังหลายสี + หลังคากระเบื้อง · 'minimal' = ขาวเรียบไม่มีหน้าต่าง           // ภาพหน้าตู้จริง (แบบตู้ 66×165 ซม.) — ถ้าโหลดไม่ได้ใช้ลายวาดแทน
  }, window.SD3D_CONFIG || {});

  const ui = n => (window.SUI ? window.SUI.i(n) : '');
  const MOBILE = (() => { try { return (matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 1100) || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent); } catch (e) { return false; } })();

  // ── เกณฑ์สี FRC (ชุดเดียวกับ contour) ─────────────────────────────────────
  function frcHex(v) {
    if (v == null || !isFinite(v)) return '#9aa0a6';
    if (v < 0.2) return '#d23c1e';
    if (v < 0.3) return '#ef9a16';
    if (v < 0.5) return '#9cc832';
    if (v < 0.8) return '#3cbe8c';
    if (v < 1.2) return '#2f8fc8';
    return '#5a3cb4';
  }
  function frcText(v) {
    if (v == null || !isFinite(v)) return 'ไม่มีข้อมูล';
    if (v < 0.2) return 'ต่ำกว่าเกณฑ์';
    if (v < 0.3) return 'เฝ้าระวัง';
    return 'ผ่านเกณฑ์';
  }

  // ── ขนาดตู้: ขนาดจริงเมื่อซูม ≥ 19.5 · ซูมออกแล้วขยาย (ไม่งั้นมองไม่เห็นในภาพเมือง) ──
  const NEAR_Z = 21.8, FAR_Z = 16.9, INTRO_Z = 16.7, BEAM_H = 14;
  const INTRO_HOLD = 2000;                 // ค้างภาพมุมสูงให้เห็นเมืองก่อนบินเข้า (มิลลิวินาที)
  function exag(z) { return Math.min(40, Math.max(1, Math.pow(2, 19.5 - z))); }
  function beamAlpha(z) { return Math.max(0, Math.min(0.6, (18.3 - z) * 0.4)); }

  // ── โหลดไลบรารี (ครั้งเดียว) ──────────────────────────────────────────────
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = res; s.onerror = () => rej(new Error('โหลดไม่สำเร็จ: ' + src));
      document.head.appendChild(s);
    });
  }
  function loadCss(href) {
    if ([...document.styleSheets].some(x => x.href === href)) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l);
  }
  let _libs = null;
  function ensureLibs() {
    if (_libs) return _libs;
    _libs = (async () => {
      if (!window.maplibregl) { loadCss(CFG.mlCss); await loadScript(CFG.mlJs); }
      if (!window.THREE) await loadScript(CFG.threeJs);
    })();
    _libs.catch(() => { _libs = null; });
    return _libs;
  }

  // ── CSS ของหน้าต่าง 3D ─────────────────────────────────────────────────────
  function injectCss() {
    if (document.getElementById('frc3d-css')) return;
    const st = document.createElement('style'); st.id = 'frc3d-css';
    st.textContent = `
.frc3d-f5{background:#1d5fc0!important;color:#fff!important;border-color:#1d5fc0!important}
#frc3d-wrap{position:fixed;inset:0;z-index:1000000;background:linear-gradient(#8ec5ef 0%,#cfe6f7 45%,#f3efe7 100%);font-family:Sarabun,'Noto Sans Thai',sans-serif}
#frc3d-map{position:absolute;inset:0}
#frc3d-bar{position:absolute;top:12px;left:12px;right:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;pointer-events:none;z-index:2}
#frc3d-bar>*{pointer-events:auto}
.frc3d-title{background:rgba(255,255,255,.94);color:#1a1a1a;border-radius:12px;padding:8px 14px;font-weight:700;font-size:15px;box-shadow:0 2px 10px rgba(0,0,0,.25);max-width:min(520px,100%)}
.frc3d-title small{display:block;font-weight:400;font-size:11.5px;color:#555}
.frc3d-title .rm{display:block;font-weight:600;font-size:12px;color:#0f6fb8;margin-top:1px}
.frc3d-road{pointer-events:none;white-space:nowrap;font:700 12.5px Sarabun,'Noto Sans Thai',sans-serif;color:#24303c;background:rgba(255,255,255,.9);border:1.5px solid #8a96a3;border-radius:6px;padding:2px 8px;box-shadow:0 1px 4px rgba(0,0,0,.18)}
.frc3d-road:before{content:'🛣 ';font-size:11px}
.frc3d-site{pointer-events:none;white-space:nowrap;font:600 12.5px 'Bai Jamjuree','IBM Plex Sans Thai',Sarabun,sans-serif;color:#0f3b6e;background:rgba(255,255,255,.92);border:1.5px solid #7fb0e0;border-radius:999px;padding:3px 10px;box-shadow:0 2px 8px rgba(16,40,80,.18)}
.frc3d-site:before{content:'💧 ';font-size:11px}
.frc3d-night .frc3d-site{background:rgba(20,26,38,.85);color:#dbe9f8;border-color:#3d6d9e}
.frc3d-night .frc3d-road{background:rgba(20,26,38,.85);color:#e8eef6;border-color:#5b6878}
.frc3d-sp{flex:1}
.frc3d-btn{background:rgba(255,255,255,.94);color:#1a1a1a;border:0;border-radius:10px;padding:8px 12px;font:600 13px Sarabun,sans-serif;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.25)}
.frc3d-btn:hover{background:#fff}
.frc3d-btn.on{background:#0b63c4;color:#fff}
.frc3d-close{background:#cc0055;color:#fff}
#frc3d-msg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);color:#fff;font-size:15px;z-index:3;text-align:center}
.frc3d-card{background:rgba(255,255,255,.96);border-radius:12px;padding:8px 12px 9px;box-shadow:0 4px 16px rgba(0,0,0,.3);font-family:Sarabun,sans-serif;color:#1a1a1a;min-width:150px;border-top:5px solid var(--c);transform:translateY(-6px)}
.frc3d-card .n{font-weight:700;font-size:13px;line-height:1.25;max-width:220px}
.frc3d-card .v{display:flex;align-items:baseline;gap:6px;margin-top:3px}
.frc3d-card .v b{font-size:22px;color:var(--c);font-family:'JetBrains Mono',ui-monospace,monospace}
.frc3d-card .v span{font-size:11px;color:#444}
.frc3d-card .s{font-size:11px;color:#555;margin-top:1px}
.frc3d-card:after{content:'';position:absolute;left:50%;bottom:-8px;margin-left:-8px;border:8px solid transparent;border-top-color:rgba(255,255,255,.96);border-bottom:0}\n.frc3d-card.side{transform:none;border-top:0;border-left:5px solid var(--c)}\n.frc3d-card.side:after{left:-13px;top:50%;bottom:auto;margin:-8px 0 0;border:8px solid transparent;border-right-color:rgba(255,255,255,.96);border-left:0}
.frc3d-night{background:linear-gradient(#05070d 0%,#141b2b 60%,#1b2233 100%)!important}
.frc3d-night .frc3d-card{background:rgba(20,24,32,.92);color:#eef2f7}
.frc3d-night .frc3d-card .v span,.frc3d-night .frc3d-card .s{color:#b9c2cf}
.frc3d-night .frc3d-card:after{border-top-color:rgba(20,24,32,.92)}
#frc3d-chip{display:none;position:absolute;left:50%;bottom:16px;transform:translateX(-50%);z-index:2;background:rgba(20,24,32,.85);color:#fff;padding:7px 14px;border-radius:20px;font-size:13px;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,.3)}
#frc3d-attr{position:absolute;right:8px;bottom:6px;z-index:2;font-size:10.5px;color:#333;background:rgba(255,255,255,.75);padding:1px 6px;border-radius:6px}
#frc3d-attr a{color:#0b63c4}
@media (max-width:600px){.frc3d-title{font-size:13px}.frc3d-btn{padding:7px 9px;font-size:12px}}
@media (max-width:760px){#frc3d-bar{top:calc(8px + env(safe-area-inset-top,0px));left:8px;right:8px;gap:6px}.frc3d-sp{flex-basis:100%;height:0}.frc3d-title{padding:6px 10px;font-size:13.5px;flex:1 1 100%}.frc3d-title .rm{font-size:11px}.frc3d-title small{display:none}
  .frc3d-btn .tx{display:none}.frc3d-btn{padding:8px 11px;font-size:16px;line-height:1}#frc3d-attr{font-size:9px}}
#frc3d-wrap.frc3d-inside-on #frc3d-map{visibility:hidden}`;
    document.head.appendChild(st);
  }

  // ── ตู้ตรวจวัดคุณภาพน้ำ (ตู้สเตนเลส + สติกเกอร์ฟ้า + หลังคาเหล็กสีน้ำเงิน ตามตู้จริง) — หน่วยเมตร แกน y ขึ้น ──
  // ── ตู้วัดคุณภาพน้ำ (ตามรูปตู้จริง): ตู้สเตนเลส + สติกเกอร์ กปน. "อยากรู้? คุณภาพน้ำ สแกนเลย · น้ำประปาดื่มได้" + หลังคาเหล็กสีน้ำเงิน + แผงโซลาร์ ──
  const TH_FONT = 'Sarabun, "Noto Sans Thai", "Leelawadee UI", Tahoma, Loma, sans-serif';
  function stickerTexture(T) {
    if (_texCache._sticker) return _texCache._sticker;
    const W = 640, H = 1440, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    // พื้นสเตนเลสรอบสติกเกอร์ (ขอบประตู)
    const st = g.createLinearGradient(0, 0, W, 0); st.addColorStop(0, '#b9bec3'); st.addColorStop(0.45, '#eef0f2'); st.addColorStop(1, '#c2c7cc'); g.fillStyle = st; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.07; for (let x = 0; x < W; x += 3) { g.fillStyle = (x / 3) % 2 ? '#ffffff' : '#7d858c'; g.fillRect(x, 0, 1, H); } g.globalAlpha = 1;   // ลายเส้นขัด
    // ช่องระบายอากาศด้านบน
    g.fillStyle = '#8f979e'; for (let y = 26; y < 100; y += 13) { rr(150, y, W - 300, 6, 3); g.fill(); }
    const X0 = 40, Y0 = 118, SW = W - 80, SH = H - Y0 - 70;
    // สติกเกอร์: พื้นฟ้าไล่สี
    const bg = g.createLinearGradient(0, Y0, 0, Y0 + SH); bg.addColorStop(0, '#dff2ff'); bg.addColorStop(0.45, '#9fd6fb'); bg.addColorStop(0.8, '#3d9be6'); bg.addColorStop(1, '#1667c4');
    g.save(); rr(X0, Y0, SW, SH, 18); g.clip(); g.fillStyle = bg; g.fillRect(X0, Y0, SW, SH);
    g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 18; i++) { const x = X0 + ((i * 97) % SW), y = Y0 + 380 + ((i * 173) % 700), r = 6 + (i % 5) * 4; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }   // ฟองน้ำ
    // แถบหัวสีขาว: ตรา + ชื่อหน่วยงาน
    g.fillStyle = '#ffffff'; g.fillRect(X0, Y0, SW, 170);
    g.fillStyle = '#1b5fb4'; g.fillRect(X0, Y0 + 166, SW, 6);
    const ex = X0 + 78, ey = Y0 + 84;
    g.fillStyle = '#1b5fb4'; g.beginPath(); g.arc(ex, ey, 52, 0, 6.283); g.fill();
    g.strokeStyle = '#e8b730'; g.lineWidth = 6; g.beginPath(); g.arc(ex, ey, 44, 0, 6.283); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(ex, ey - 30); g.bezierCurveTo(ex + 24, ey - 2, ex + 22, ey + 26, ex, ey + 26); g.bezierCurveTo(ex - 22, ey + 26, ex - 24, ey - 2, ex, ey - 30); g.fill();
    const fit = (txt, x, y, maxW, size, style, fam) => { let sz = size; do { g.font = style + ' ' + sz + 'px ' + fam; sz -= 1; } while (g.measureText(txt).width > maxW && sz > 8); g.fillText(txt, x, y); };
    const HW = SW - 148 - 14;
    g.textAlign = 'left'; g.fillStyle = '#123f86'; fit('สถานีตรวจวัดคุณภาพน้ำประปาระยะไกล', X0 + 140, Y0 + 80, HW, 40, 'bold', TH_FONT);
    g.fillStyle = '#1b5fb4'; fit('Tap Water Quality Monitoring System', X0 + 140, Y0 + 124, HW, 25, 'bold', 'Arial, sans-serif');
    // "อยากรู้? คุณภาพน้ำ สแกนเลย" + QR
    const ty = Y0 + 270; g.lineJoin = 'round';
    const outline = (txt, x, y, font, fill, stroke, lw) => { g.font = font; g.strokeStyle = stroke; g.lineWidth = lw; g.strokeText(txt, x, y); g.fillStyle = fill; g.fillText(txt, x, y); };
    outline('อยากรู้?', X0 + 28, ty, 'bold 86px ' + TH_FONT, '#1b5fb4', '#ffffff', 12);
    outline('คุณภาพน้ำ', X0 + 40, ty + 64, 'bold 46px ' + TH_FONT, '#123f86', '#ffffff', 9);
    outline('สแกนเลย', X0 + 120, ty + 116, 'bold 44px ' + TH_FONT, '#ffffff', '#1b5fb4', 9);
    const qx = X0 + SW - 210, qy = Y0 + 196, qs = 182;
    g.fillStyle = '#ffffff'; rr(qx - 10, qy - 10, qs + 20, qs + 20, 10); g.fill();
    const N = 25, m = qs / N; let seed = 1234567; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    g.fillStyle = '#10213d';
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const inF = (a, b) => i >= a && i < a + 7 && j >= b && j < b + 7; if (inF(0, 0) || inF(N - 7, 0) || inF(0, N - 7)) continue; if (rnd() < 0.48) g.fillRect(qx + i * m, qy + j * m, m + 0.4, m + 0.4); }
    for (const [a, b] of [[0, 0], [N - 7, 0], [0, N - 7]]) { g.fillRect(qx + a * m, qy + b * m, 7 * m, 7 * m); g.fillStyle = '#ffffff'; g.fillRect(qx + (a + 1) * m, qy + (b + 1) * m, 5 * m, 5 * m); g.fillStyle = '#10213d'; g.fillRect(qx + (a + 2) * m, qy + (b + 2) * m, 3 * m, 3 * m); }
    // "น้ำประปา ดื่มได้"
    g.textAlign = 'center';
    outline('น้ำประปา', W / 2 + 40, Y0 + 520, 'bold 74px ' + TH_FONT, '#123f86', '#ffffff', 12);
    outline('ดื่มได้', W / 2 + 10, Y0 + 640, 'bold 130px ' + TH_FONT, '#1b5fb4', '#ffffff', 16);
    // มาสคอตหยดน้ำ + แก้วน้ำ
    const mx = X0 + 200, my = Y0 + 930, ms = 160;
    const dropPath = (x, y, s) => { g.beginPath(); g.moveTo(x, y - s * 1.25); g.bezierCurveTo(x + s * 0.55, y - s * 0.55, x + s, y - s * 0.05, x + s, y + s * 0.38); g.bezierCurveTo(x + s, y + s * 0.95, x + s * 0.5, y + s * 1.2, x, y + s * 1.2); g.bezierCurveTo(x - s * 0.5, y + s * 1.2, x - s, y + s * 0.95, x - s, y + s * 0.38); g.bezierCurveTo(x - s, y - s * 0.05, x - s * 0.55, y - s * 0.55, x, y - s * 1.25); g.closePath(); };
    const dg = g.createRadialGradient(mx - ms * 0.35, my - ms * 0.2, ms * 0.1, mx, my + ms * 0.2, ms * 1.4); dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.35, '#bfe6ff'); dg.addColorStop(1, '#3f9fe8');
    dropPath(mx, my, ms); g.fillStyle = dg; g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#1b5fb4'; g.lineWidth = 3; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(mx - ms * 0.45, my - ms * 0.35, ms * 0.12, ms * 0.28, -0.5, 0, 6.283); g.fill();   // ประกายแสง
    for (const sx of [-1, 1]) {                                                                                     // ตา
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(mx + sx * ms * 0.32, my + ms * 0.22, ms * 0.2, ms * 0.25, 0, 0, 6.283); g.fill();
      g.fillStyle = '#123f86'; g.beginPath(); g.ellipse(mx + sx * ms * 0.3, my + ms * 0.27, ms * 0.13, ms * 0.17, 0, 0, 6.283); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(mx + sx * ms * 0.26, my + ms * 0.2, ms * 0.05, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(255,130,150,.55)'; g.beginPath(); g.ellipse(mx + sx * ms * 0.62, my + ms * 0.55, ms * 0.12, ms * 0.07, 0, 0, 6.283); g.fill();   // แก้มชมพู
    }
    g.fillStyle = '#123f86'; g.beginPath(); g.arc(mx, my + ms * 0.6, ms * 0.22, 0.1, Math.PI - 0.1); g.closePath(); g.fill();   // ปากยิ้ม
    g.fillStyle = '#ff7f93'; g.beginPath(); g.ellipse(mx, my + ms * 0.74, ms * 0.1, ms * 0.05, 0, 0, 6.283); g.fill();
    const gx = X0 + SW - 150, gy = my - 40, gw = 120, gh = 230;                                                        // แก้วน้ำ + หลอด
    g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.beginPath(); g.moveTo(gx + gw * 0.55, gy + 30); g.lineTo(gx + gw * 0.9, gy - 70); g.lineTo(gx + gw * 1.15, gy - 70); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + gw, gy); g.lineTo(gx + gw * 0.88, gy + gh); g.lineTo(gx + gw * 0.12, gy + gh); g.closePath(); g.fill();
    g.fillStyle = 'rgba(70,160,235,.75)'; g.beginPath(); g.moveTo(gx + gw * 0.04, gy + 50); g.lineTo(gx + gw * 0.96, gy + 50); g.lineTo(gx + gw * 0.88, gy + gh); g.lineTo(gx + gw * 0.12, gy + gh); g.closePath(); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + gw * 0.12, gy + gh); g.lineTo(gx + gw * 0.88, gy + gh); g.lineTo(gx + gw, gy); g.stroke();
    // แถบล่างสีน้ำเงินเข้ม
    g.fillStyle = '#0f4f9e'; g.fillRect(X0, Y0 + SH - 80, SW, 80);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5; for (let k = 0; k < 2; k++) { const y = Y0 + SH - 98 - k * 22; g.beginPath(); for (let x = X0; x <= X0 + SW; x += 10) g[x === X0 ? 'moveTo' : 'lineTo'](x, y + Math.sin(x / 30 + k) * 7); g.stroke(); }
    g.restore();
    g.strokeStyle = 'rgba(80,90,100,.35)'; g.lineWidth = 3; rr(X0, Y0, SW, SH, 18); g.stroke();
    // รอยต่อบานประตู
    g.strokeStyle = 'rgba(70,78,86,.55)'; g.lineWidth = 3; g.strokeRect(14, 12, W - 28, H - 24);
    const t = new T.CanvasTexture(c); t.anisotropy = 16; t.minFilter = T.LinearMipmapLinearFilter; return (_texCache._sticker = t);
  }
  function steelTexture(T) {
    if (_texCache._steel) return _texCache._steel;
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
    const st = g.createLinearGradient(0, 0, 256, 0); st.addColorStop(0, '#b4b9be'); st.addColorStop(0.5, '#e6e8ea'); st.addColorStop(1, '#bcc1c6'); g.fillStyle = st; g.fillRect(0, 0, 256, 512);
    g.globalAlpha = 0.08; for (let x = 0; x < 256; x += 2) { g.fillStyle = (x / 2) % 2 ? '#ffffff' : '#6f777e'; g.fillRect(x, 0, 1, 512); } g.globalAlpha = 1;
    g.strokeStyle = 'rgba(80,88,96,.4)'; g.lineWidth = 2; g.strokeRect(8, 8, 240, 496);
    const t = new T.CanvasTexture(c); t.anisotropy = 8; return (_texCache._steel = t);
  }
  function solarTexture(T) {
    if (_texCache._solar) return _texCache._solar;
    const c = document.createElement('canvas'); c.width = 512; c.height = 384; const g = c.getContext('2d');
    g.fillStyle = '#d9dde1'; g.fillRect(0, 0, 512, 384);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      const x = 12 + i * 82, y = 12 + j * 90, gr = g.createLinearGradient(x, y, x + 78, y + 86); gr.addColorStop(0, '#2f4f8c'); gr.addColorStop(1, '#16274d');
      g.fillStyle = gr; g.fillRect(x, y, 78, 86); g.strokeStyle = 'rgba(190,205,230,.35)'; g.lineWidth = 1; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + k * 19.5, y); g.lineTo(x + k * 19.5, y + 86); g.stroke(); }
    }
    const t = new T.CanvasTexture(c); t.anisotropy = 8; return (_texCache._solar = t);
  }
  function buildCabinet(T, color, opt) {
    opt = opt || {};
    const grp = new T.Group();
    const M = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.15 }, o || {}));
    const box = (w, h, d, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); grp.add(m); return m; };
    const steelM = new T.MeshLambertMaterial({ map: steelTexture(T) }), steelD = M('#a9afb5', { metalness: 0.4, roughness: 0.35 }), conc = M('#c9c5bd', { roughness: 0.95 });
    const ST = opt.stand || 0, BW = 0.66, BD = 0.45, BH = 1.65, B0 = ST ? 0.15 + ST + 0.04 : 0.22;   // ขนาดตู้จริง 66 × 165 ซม. (รวมฐาน) บนแท่นคอนกรีต · stand = ตู้ยกบนแท่นเหล็กสูง (ม.) กันน้ำท่วม
    if (!ST) {
      box(1.7, B0, 1.4, conc, 0, B0 / 2, -0.15);                                   // แท่นคอนกรีตยกสูง
      box(1.74, 0.03, 1.44, M('#bdb9b1', { roughness: 0.95 }), 0, B0 - 0.01, -0.15);
    } else {                                                                       // ฐานคอนกรีต + แท่นเหล็กชุบกัลวาไนซ์ + แผ่นตีนไก่ + บันได 3 ขั้น (ตามแบบ AS-BUILT)
      const galv = M('#b8bdc0', { metalness: 0.45, roughness: 0.4 }), chk = M('#c9cdcf', { metalness: 0.5, roughness: 0.35 });
      box(1.2, 0.15, 2.08, conc, 0, 0.075, 0.2);
      for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) box(0.1, ST, 0.1, galv, x, 0.15 + ST / 2, z);
      for (const z of [-0.42, 0.42]) { box(0.94, 0.1, 0.1, galv, 0, 0.15 + ST - 0.05, z); box(0.94, 0.06, 0.06, galv, 0, 0.15 + ST * 0.35, z); }
      for (const x of [-0.42, 0.42]) box(0.1, 0.1, 0.94, galv, x, 0.15 + ST - 0.05, 0);
      box(0.98, 0.04, 0.98, chk, 0, 0.15 + ST + 0.02, 0);
      const nS = 3, run = 0.95, sw = 0.65;
      for (let k = 0; k < nS; k++) { const y = 0.15 + ST * (k + 1) / (nS + 1), z = 0.49 + run * (1 - (k + 1) / (nS + 1)); box(sw, 0.035, 0.25, chk, 0, y, z); }
      const sl = Math.hypot(ST, run), sa = Math.atan2(ST, run);
      for (const x of [-sw / 2 - 0.03, sw / 2 + 0.03]) { const m = box(0.05, 0.1, sl, galv, x, 0.15 + ST / 2, 0.49 + run / 2); m.rotation.x = sa; }
    }
    const Y1 = B0;
    const body = new T.Mesh(new T.BoxGeometry(BW, BH, BD), [steelM, steelM, steelD, steelD, steelM, steelM]); body.position.set(0, Y1 + BH / 2, 0); grp.add(body);
    box(BW + 0.03, 0.075, BD + 0.02, steelD, 0, Y1 + BH - 0.0375, 0);           // ฝาบนยื่น
    box(BW - 0.01, 0.147, BD - 0.01, M('#55585c', { roughness: 0.7 }), 0, Y1 + 0.0735, 0.004);   // ฐานตู้สีเข้ม
    // หน้าตู้: ภาพแบบตู้จริง (โหลดไม่ได้ → ลายวาด)
    const frontMat = new T.MeshLambertMaterial({ map: stickerTexture(T), emissive: 0xffffff, emissiveMap: stickerTexture(T), emissiveIntensity: 0 });
    const front = new T.Mesh(new T.PlaneGeometry(BW, BH), frontMat); front.position.set(0, Y1 + BH / 2, BD / 2 + 0.004); grp.add(front);
    // กล่องมือจับ (ยื่นจากบานประตู) ใช้ภาพส่วนเดียวกัน
    const u0 = 0.059, u1 = 0.379, v0 = 0.345, v1 = 0.461, hw = (u1 - u0) * BW, hh = (v1 - v0) * BH;
    const hg = new T.PlaneGeometry(hw, hh), uv = hg.attributes.uv;
    for (let i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? 1 - v0 : 1 - v1); }
    const hx = -BW / 2 + (u0 + u1) / 2 * BW, hy = Y1 + BH * (1 - (v0 + v1) / 2);
    box(hw, hh, 0.035, M('#b4b7ba', { metalness: 0.3, roughness: 0.45 }), hx, hy, BD / 2 + 0.021);
    const hFront = new T.Mesh(hg, frontMat); hFront.position.set(hx, hy, BD / 2 + 0.04); grp.add(hFront);
    box(0.03, 0.13, 0.03, M('#2b2f33', { roughness: 0.4 }), hx - hw * 0.12, hy, BD / 2 + 0.056);   // คันโยก
    if (CFG.cabImg) {
      const ld = new T.TextureLoader(); ld.setCrossOrigin('anonymous');
      ld.load(CFG.cabImg, tx => { tx.anisotropy = 16; frontMat.map = tx; frontMat.emissiveMap = tx; frontMat.needsUpdate = true; }, undefined, () => {});
    }
    // ไฟสถานะเล็กบนฝาตู้ (สีตามค่าคลอรีน)
    const ledMat = M(color, { emissive: color, emissiveIntensity: 0.6, roughness: 0.2 });
    const led = new T.Mesh(new T.SphereGeometry(0.025, 12, 8), ledMat); led.position.set(BW / 2 - 0.06, Y1 + BH + 0.02, BD / 2 - 0.05); grp.add(led);
    // ท่อน้ำตัวอย่างสีฟ้า (ขึ้นจากพื้นเข้าตู้ด้านข้าง) → มาตรวัดน้ำ
    const pipeMat = M('#2f86d6', { roughness: 0.45 }), ps = opt.pipeSide || -1;
    const rL = ST ? B0 + 0.5 : 0.55, riser = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, rL, 10), pipeMat); riser.position.set(ps * (BW / 2 + 0.08), ST ? 0.05 + rL / 2 : B0 + 0.27, 0.05); grp.add(riser);
    const elbow = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.1, 10), pipeMat); elbow.rotation.z = Math.PI / 2; elbow.position.set(ps * (BW / 2 + 0.03), B0 + 0.54, 0.05); grp.add(elbow);
    const pp = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 1.9, 10), pipeMat); pp.position.set(ps * 1.3, 0.05, 0.1); pp.rotation.z = Math.PI / 2; grp.add(pp);
    box(0.30, 0.12, 0.22, M('#4f565e'), ps * 2.35, 0.06, 0.1);
    // หลังคาเหล็กสีน้ำเงิน: เสาเหลี่ยม 4 ต้น + โครงหลังคา + แผ่นโปร่งแสง + แผงโซลาร์
    if (opt.canopy !== false) {
      const blue = M('#1e6fd0', { roughness: 0.4, metalness: 0.25 }), blueD = M('#175bb0', { roughness: 0.45 });
      const PX = 0.66, PZf = 0.42, PZb = -0.52, PH = 2.12;   // หลังคาสูงเหนือตู้ ~45 ซม. (ตามตู้จริง)
      const P0 = ST ? 0.15 : B0;                                                   // ตู้ยกสูง: เสาหลังคาตั้งจากฐานคอนกรีต
      for (const x of [-PX, PX]) for (const z of [PZf, PZb]) box(0.08, B0 + PH - P0, 0.08, blue, x, (P0 + B0 + PH) / 2, z);
      for (const z of [PZf, PZb]) box(PX * 2 + 0.08, 0.1, 0.08, blue, 0, B0 + PH - 0.05, z);
      for (const x of [-PX, PX]) box(0.08, 0.1, PZf - PZb + 0.08, blue, x, B0 + PH - 0.05, (PZf + PZb) / 2);
      const rg = new T.Group(); rg.position.set(0, B0 + PH + 0.06, -0.05); rg.rotation.x = 0.1; grp.add(rg);
      const fr = (w, h, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); rg.add(o); };
      fr(1.62, 0.08, 0.06, blueD, 0, 0, 0.66); fr(1.62, 0.08, 0.06, blueD, 0, 0, -0.66); fr(0.06, 0.08, 1.38, blueD, -0.78, 0, 0); fr(0.06, 0.08, 1.38, blueD, 0.78, 0, 0);
      fr(1.56, 0.02, 1.3, new T.MeshLambertMaterial({ color: '#cfe6f5', transparent: true, opacity: 0.45, side: T.DoubleSide }), 0, 0.02, 0);
      const sp = new T.Mesh(ST ? new T.BoxGeometry(2.0, 0.04, 1.15) : new T.BoxGeometry(1.5, 0.04, 1.08), [steelD, steelD, new T.MeshLambertMaterial({ map: solarTexture(T) }), steelD, steelD, steelD]);
      sp.position.set(0, 0.16, -0.04); sp.rotation.x = -0.12; rg.add(sp);
      for (const x of [-0.6, 0.6]) for (const z of [-0.4, 0.35]) fr(0.03, 0.14, 0.03, steelD, x, 0.08, z);
    }
    // ไฟ LED ใต้หลังคา (ส่องลงหน้าตู้) + ไฟส่องเน้นตู้จากด้านหน้า + เงาสัมผัสพื้น
    const lampLight = new T.PointLight(0xfff0d6, 0, 5, 1.4); lampLight.position.set(0, B0 + 1.92, 0.45); grp.add(lampLight);
    const lampMat = M('#ffffff', { emissive: '#fff4dc', emissiveIntensity: 0 });
    const lamp = new T.Mesh(new T.BoxGeometry(0.9, 0.035, 0.12), lampMat); lamp.position.set(0, B0 + 2.04, 0.32); grp.add(lamp);
    const lampHous = new T.Mesh(new T.BoxGeometry(0.98, 0.05, 0.18), M('#2b4f86')); lampHous.position.set(0, B0 + 2.08, 0.32); grp.add(lampHous);
    const tgt = new T.Object3D(); tgt.position.set(0, B0 + 0.9, 0.2); grp.add(tgt);
    const spot = new T.SpotLight(0xfff3e0, 0, 7, 0.75, 0.6, 1.2); spot.position.set(0, B0 + 1.97, 0.55); spot.target = tgt; grp.add(spot);
    const key = new T.SpotLight(0xffffff, 0, 9, 0.5, 0.8, 1.0); key.position.set(0.9, B0 + 1.9, 3.4); key.target = tgt; grp.add(key);
    const glowC = document.createElement('canvas'); glowC.width = glowC.height = 128; { const g = glowC.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(255,244,214,0.95)'); gr.addColorStop(0.5, 'rgba(255,236,190,0.35)'); gr.addColorStop(1, 'rgba(255,236,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
    const poolMat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(glowC), transparent: true, opacity: 0, depthWrite: false });
    const pool = new T.Mesh(new T.PlaneGeometry(1.9, 1.5), poolMat); pool.rotation.x = -Math.PI / 2; pool.position.set(0, B0 + 0.006, 0.45); grp.add(pool);   // วงแสงไฟตกบนแท่น
    const shC = document.createElement('canvas'); shC.width = shC.height = 128; { const g = shC.getContext('2d'), gr = g.createRadialGradient(64, 64, 10, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
    const shadow = new T.Mesh(new T.PlaneGeometry(1.25, 0.95), new T.MeshBasicMaterial({ map: new T.CanvasTexture(shC), transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, B0 + 0.004, 0); grp.add(shadow);
    const shadow2 = new T.Mesh(new T.PlaneGeometry(2.6, 2.2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(shC), transparent: true, opacity: 0.6, depthWrite: false })); shadow2.rotation.x = -Math.PI / 2; shadow2.position.set(0, 0.012, -0.15); grp.add(shadow2);
    const setShowcase = (on, nt) => { lampMat.emissiveIntensity = on ? 1.2 : 0; lampLight.intensity = on ? (nt ? 0.7 : 0.18) : 0; spot.intensity = on ? (nt ? 0.75 : 0.15) : 0; key.intensity = on ? (nt ? 0.28 : 0.06) : 0; frontMat.emissiveIntensity = on ? (nt ? 0.14 : 0.13) : 0.06; poolMat.opacity = on ? (nt ? 0.45 : 0.18) : 0; };   // ไฟพอดี ไม่กลบรายละเอียดสติกเกอร์
    return { grp, dropMat: ledMat, lampMat, lampLight, setShowcase, spot };
  }

  // ── ฉากรอบตู้ที่จัดเองตามภาพ Street View (ส่วนที่ OSM ไม่มีรายละเอียด) ──────
  //   พิกัดในกรอบ "มองหน้าตู้": x = ขวามือของคนที่ยืนมองหน้าตู้ (เหมือนภาพ Street View), z = ไปทางถนน (+) / ข้างหลังตู้ (−), หน่วยเมตร
  function signTexture(T, text, sub, fg, bg) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = bg || '#ffffff'; g.fillRect(0, 0, 1024, 256);
    g.fillStyle = fg || '#0f8a6c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold ' + (sub ? 104 : 124) + 'px Sarabun, "Noto Sans Thai", sans-serif'; g.fillText(text, 512, sub ? 100 : 128, 980);
    if (sub) { g.font = 'bold 60px Sarabun, sans-serif'; g.fillText(sub, 512, 200, 960); }
    const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  function buildProps(T, props, yawDeg) {
    const grp = new T.Group(); let raise = 0;
    const th = (yawDeg || 0) * Math.PI / 180, toF = (e, n) => { const X = e, Z = -n; return [X * Math.cos(th) - Z * Math.sin(th), X * Math.sin(th) + Z * Math.cos(th)]; };   // พิกัดจริง (ตอ., เหนือ) → กรอบฉาก
    const L = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
    const add = (geo, mat, x, y, z, ry) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; grp.add(m); return m; };
    const B = (w, h, d) => new T.BoxGeometry(w, h, d);
    // ── รถยนต์รายละเอียด (เก๋ง / กระบะ / SUV): ตัวถังจากโปรไฟล์ด้านข้าง + กระจก + ล้อแม็ก + ไฟหน้า-ท้าย · แกนยาวตาม z (หน้ารถ +z) ──
    const CAR = { sedan: { w: 1.74, r: 0.32, ax: [-1.36, 1.38], body: [[-2.25, 0.3], [-2.28, 0.68], [-2.05, 0.84], [-1.25, 0.88], [-0.82, 1.36], [0.5, 1.4], [1.15, 0.92], [2.05, 0.83], [2.28, 0.62], [2.25, 0.3]],
                    side: [[-1.12, 0.93], [-0.8, 1.3], [0.47, 1.33], [1.03, 0.95]], ws: [[0.5, 1.4], [1.15, 0.92]], rw: [[-1.25, 0.88], [-0.82, 1.36]] },
                  pickup: { w: 1.8, r: 0.36, ax: [-1.7, 1.55], body: [[-2.6, 0.4], [-2.62, 0.99], [-0.6, 0.99], [-0.56, 1.62], [0.55, 1.64], [1.2, 1.08], [2.4, 0.99], [2.62, 0.72], [2.6, 0.4]],
                    side: [[-0.5, 1.07], [-0.5, 1.56], [0.5, 1.58], [1.08, 1.11]], ws: [[0.55, 1.64], [1.2, 1.08]], rw: [[-0.57, 1.05], [-0.56, 1.58]], bed: true },
                  suv: { w: 1.82, r: 0.36, ax: [-1.42, 1.42], body: [[-2.3, 0.36], [-2.32, 0.9], [-2.2, 1.64], [0.6, 1.68], [1.25, 1.1], [2.15, 0.98], [2.33, 0.72], [2.3, 0.36]],
                    side: [[-2.08, 1.0], [-2.03, 1.56], [0.55, 1.61], [1.12, 1.13]], ws: [[0.6, 1.68], [1.25, 1.1]], rw: [[-2.32, 0.95], [-2.2, 1.6]] } };
    const _carG = {}, _carM = {}, CM = c => _carM[c] || (_carM[c] = L(c));
    const carGeo = (pts, w) => { const sh = new T.Shape(pts.map(q => new T.Vector2(q[0], q[1]))); const g = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); return g; };
    function makeCar(color, kind) {
      const K = CAR[kind] || CAR.sedan, g2 = new T.Group();
      if (!_carG[kind]) _carG[kind] = { body: carGeo(K.body, K.w), side: carGeo(K.side, K.w + 0.025), wheel: new T.CylinderGeometry(K.r, K.r, 0.24, 14), hub: new T.CylinderGeometry(K.r * 0.55, K.r * 0.55, 0.03, 10) };
      const G = _carG[kind], glass = CM('#27323a');
      g2.add(new T.Mesh(G.body, CM(color))); g2.add(new T.Mesh(G.side, glass));
      for (const seg of [K.ws, K.rw]) { const [a, b] = seg, len = Math.hypot(b[0] - a[0], b[1] - a[1]), m = new T.Mesh(B(K.w - 0.22, 0.025, len * 0.86), glass);
        m.position.set(0, (a[1] + b[1]) / 2 + 0.012, (a[0] + b[0]) / 2 + (seg === K.ws ? 0.012 : -0.012)); m.rotation.x = -Math.atan2(b[1] - a[1], b[0] - a[0]); g2.add(m); }
      if (K.bed) { const bd = new T.Mesh(B(K.w - 0.2, 0.04, 1.85), CM('#2b2e31')); bd.position.set(0, 1.0, -1.58); g2.add(bd); }
      const zF = K.body[K.body.length - 2][0], zR = K.body[1][0];
      for (const sx of [-1, 1]) {
        const hl = new T.Mesh(B(0.42, 0.13, 0.05), CM('#f6f3e2')); hl.position.set(sx * (K.w / 2 - 0.3), K.body[K.body.length - 2][1] - 0.06, zF + 0.01); g2.add(hl);
        const tl = new T.Mesh(B(0.36, 0.14, 0.05), CM('#b3261e')); tl.position.set(sx * (K.w / 2 - 0.26), K.bed ? 0.86 : K.body[1][1] + 0.02, zR - 0.01); g2.add(tl);
        for (const az of K.ax) { const wh = new T.Mesh(G.wheel, CM('#1c1d1f')); wh.rotation.z = Math.PI / 2; wh.position.set(sx * (K.w / 2 - 0.08), K.r, az); g2.add(wh);
          const hb = new T.Mesh(G.hub, CM('#c6cacd')); hb.rotation.z = Math.PI / 2; hb.position.set(sx * (K.w / 2 + 0.05), K.r, az); g2.add(hb); }
      }
      for (const [z0, y0] of [[zF, 0.42], [zR, 0.44]]) { const bp = new T.Mesh(B(K.w + 0.02, 0.2, 0.12), CM('#2a2c2f')); bp.position.set(0, y0, z0); g2.add(bp); }
      return g2;
    }
    for (let p of props || []) {
      const nBefore = grp.children.length;
      if (p.world) {                               // world: true → x = ตอ., z = เหนือ (ม. จากตู้) · rot = ทิศที่ด้านหน้าวัตถุหัน (0 = เหนือ, 90 = ตอ.)
        const [fx, fz] = toF(p.x || 0, p.z || 0); p = Object.assign({}, p, { x: fx, z: fz, rot: 180 - (p.rot || 0) - (yawDeg || 0) });
        if (p.x1 != null) { const [a1, b1] = toF(p.x1, p.z1), [a2, b2] = toF(p.x2, p.z2); p.x1 = a1; p.z1 = b1; p.x2 = a2; p.z2 = b2; }
      }
      const ry = (p.rot || 0) * Math.PI / 180;
      if (p.type === 'road') {                     // ถนนเสริม (ถนนในพื้นที่ที่ OSM ไม่ได้ดึงมา) · pts = [[ตอ., เหนือ], ...] พิกัดจริงจากตู้
        const w = p.w || 6, pts = p.pts.map(q => toF(q[0], q[1])), asphM = L(p.color || '#686c71'), edgeM = L(p.edge || '#c9c3b8'), lineM = L('#f2f2ee');
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
          const yo = p.y || 0;
          add(B(w + 1.0, 0.12, len + 0.4), edgeM, mx, yo + 0.16, mz, ang); add(B(w, 0.14, len + 1.0), asphM, mx, yo + 0.2, mz, ang);
          if (p.noLine) {} else if (!p.edgeY) for (let d = 1; d < len - 1; d += 4) add(B(0.12, 0.02, 2), lineM, a[0] + (b[0] - a[0]) * d / len, yo + 0.28, a[1] + (b[1] - a[1]) * d / len, ang);
          else for (const sd of [-1, 1]) { const ox = Math.cos(ang) * sd * (w / 2 - 0.35), oz = -Math.sin(ang) * sd * (w / 2 - 0.35); add(B(0.15, 0.02, len), L('#e3b53c'), mx + ox, yo + 0.28, mz + oz, ang); }
        }
      } else if (p.type === 'platform') {                 // พื้นยกสูง (สนามหญ้า/สวน) + กำแพงกันดิน + ขอบฟุตบาทแดงขาว
        const cx = (p.x1 + p.x2) / 2, cz = (p.z1 + p.z2) / 2, w = p.x2 - p.x1, d = p.z2 - p.z1;
        add(B(w, p.h, d), L('#cfc8bc'), cx, p.h / 2, cz);
        add(B(w - 0.3, 0.06, d - 0.3), L('#7fae5a'), cx, p.h + 0.03, cz - 0.1);
        add(B(w, p.h + 0.05, 0.25), L(p.wall || '#d8d2c6'), cx, (p.h + 0.05) / 2, p.z2 - 0.12);
        if (p.curb !== false) for (let x = p.x1; x < p.x2; x += 1.0) add(B(0.98, 0.18, 0.3), L(Math.round((x - p.x1)) % 2 ? '#c23b2e' : '#f2f2f2'), x + 0.5, 0.09, p.z2 + (p.curbOff || 2.6));
        add(B(w, 0.12, (p.curbOff || 2.6) - 0.1), L('#cfc9bf'), cx, 0.06, p.z2 + (p.curbOff || 2.6) / 2);   // ทางเท้าหน้าแนวกำแพง
        if (p.cab) raise = p.h;
      } else if (p.type === 'shrine') {            // ศาลพระภูมิ/ศาลพระพรหม (ฐาน + เรือนทรงไทยทอง)
        const s = p.s || 1, gold = L('#e1ad3a'), red = L('#b4351f'), white = L('#f5f1e8');
        add(B(2.2 * s, 0.5 * s, 2.2 * s), white, p.x, 0.25 * s + (p.y || 0), p.z);
        add(new T.CylinderGeometry(0.22 * s, 0.28 * s, 1.6 * s, 12), white, p.x, 1.3 * s + (p.y || 0), p.z);
        add(B(1.3 * s, 0.12 * s, 1.3 * s), gold, p.x, 2.15 * s + (p.y || 0), p.z);
        add(B(0.9 * s, 0.8 * s, 0.9 * s), red, p.x, 2.6 * s + (p.y || 0), p.z);
        for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) add(new T.CylinderGeometry(0.05 * s, 0.05 * s, 0.9 * s, 6), gold, p.x + dx * s, 2.65 * s + (p.y || 0), p.z + dz * s);
        add(new T.ConeGeometry(0.85 * s, 0.9 * s, 4), gold, p.x, 3.5 * s + (p.y || 0), p.z, Math.PI / 4);
        add(new T.ConeGeometry(0.12 * s, 0.9 * s, 8), gold, p.x, 4.3 * s + (p.y || 0), p.z);
      } else if (p.type === 'sign') {              // ป้ายชื่อ (บนอาคาร/กันสาด หรือป้ายตั้ง)
        const w = p.w || 8, h = p.h || w / 4;
        const m = add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: signTexture(T, p.text, p.sub, p.fg, p.bg), side: T.DoubleSide }), p.x, p.y || 4, p.z, ry);
        if (p.post) { add(B(0.15, (p.y || 4) - h / 2, 0.15), L('#8a9096'), p.x - w * 0.35 * Math.cos(ry), ((p.y || 4) - h / 2) / 2, p.z + w * 0.35 * Math.sin(ry)); add(B(0.15, (p.y || 4) - h / 2, 0.15), L('#8a9096'), p.x + w * 0.35 * Math.cos(ry), ((p.y || 4) - h / 2) / 2, p.z - w * 0.35 * Math.sin(ry)); }
        if (p.box) add(B(w + 0.3, h + 0.3, 0.3), L(p.box), p.x - Math.sin(ry) * 0.17, p.y || 4, p.z - Math.cos(ry) * 0.17, ry);
        void m;
      } else if (p.type === 'canopyBuilding') {    // ทางเข้าอาคาร: กันสาดใหญ่ + เสา (ป้ายชื่อติดขอบกันสาด)
        const w = p.w, d = p.d, y = p.y || 4.5;
        add(B(w, 0.6, d), L(p.color || '#f4f4f2'), p.x, y, p.z, ry);
        for (const sx of [-0.45, 0.45]) add(new T.CylinderGeometry(0.3, 0.3, y, 12), L('#e9e9e6'), p.x + sx * w * Math.cos(ry) + Math.sin(ry) * d * 0.4, y / 2, p.z - sx * w * Math.sin(ry) + Math.cos(ry) * d * 0.4);
      } else if (p.type === 'pavilion' || p.type === 'shed') {   // อาคารเปิดโล่ง (เสา + หลังคา) / เพิงหลังคาเมทัลชีท
        const g2 = new T.Group(), w = p.w, d = p.d, h = p.h;
        const colM = L(p.type === 'pavilion' ? '#f2f0ea' : '#9aa0a6'), roofM = L(p.type === 'pavilion' ? '#e9e6df' : '#a9b0b5', { side: T.DoubleSide });
        const nx = Math.max(2, Math.round(w / (p.type === 'pavilion' ? 5 : 4))), nz = Math.max(2, Math.round(d / 5));
        for (let i = 0; i <= nx; i++) for (const j of [0, nz]) { const m = new T.Mesh(B(p.type === 'pavilion' ? 0.5 : 0.15, h, p.type === 'pavilion' ? 0.5 : 0.15), colM); m.position.set(-w / 2 + i * w / nx, h / 2, -d / 2 + j * d / nz); g2.add(m); }
        if (p.type === 'pavilion') {
          const r = new T.Mesh(B(w + 1.2, 0.5, d + 1.2), roofM); r.position.y = h + 0.25; g2.add(r);
          const band = new T.Mesh(B(w + 0.2, 1.4, d + 0.2), L('#f6f5f1')); band.position.y = h - 0.7; g2.add(band);
          for (let x = -w / 2 + 0.3; x < w / 2; x += 0.35) { const s2 = new T.Mesh(B(0.08, 1.0, 0.06), L('#d4d1ca')); s2.position.set(x, h - 0.75, d / 2 + 0.14); g2.add(s2); }   // บานเกล็ด
          const inner = new T.Mesh(B(w * 0.6, h - 1.4, d * 0.5), L('#e7e2d8')); inner.position.set(-w * 0.15, (h - 1.4) / 2, -d * 0.15); g2.add(inner);   // ห้องด้านใน
          const floor = new T.Mesh(B(w, 0.15, d), L('#d9d4ca')); floor.position.y = 0.08; g2.add(floor);
        } else {
          const rise = Math.min(1.2, d * 0.12);
          for (const s of [-1, 1]) { const sl = new T.Mesh(B(w + 0.6, 0.05, d / 2 / Math.cos(Math.atan(rise / (d / 2))) + 0.4), roofM); sl.position.set(0, h + rise / 2, s * d / 4); sl.rotation.x = s * Math.atan(rise / (d / 2)); g2.add(sl); }
          const back = new T.Mesh(B(w, h * 0.6, 0.1), L('#c9c3b6')); back.position.set(0, h * 0.3, -d / 2); g2.add(back);
        }
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'wall') {              // กำแพงปูนทึบ + เสาเอ็นทุก span ม. + คิ้วบน · pts พิกัดจริง
        const pts = p.pts.map(q => toF(q[0], q[1])), h = p.h || 2.0, th = p.t || 0.2, sp = p.span || 3.2, wm = L(p.color || '#f1f1ee'), pm = L(p.post || '#e6e6e2');
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
          add(B(th, h, len), wm, mx, h / 2, mz, ang); add(B(th + 0.08, 0.08, len + 0.08), pm, mx, h + 0.04, mz, ang);
          for (let d = 0; d <= len + 0.01; d += sp) add(B(th + 0.14, h + 0.06, 0.3), pm, a[0] + (b[0] - a[0]) * d / len, (h + 0.06) / 2, a[1] + (b[1] - a[1]) * d / len, ang); }
      } else if (p.type === 'dome') {              // โดม (ท้องฟ้าจำลอง) · world x,z = ศูนย์กลาง · r รัศมี · y ความสูงฐาน
        const dm = L(p.color || '#eef0f1'), y0 = p.y || 0;
        add(new T.SphereGeometry(p.r, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), dm, p.x, y0, p.z);
        add(new T.CylinderGeometry(p.r * 1.04, p.r * 1.06, 0.9, 40), L('#d9dcde'), p.x, y0 + 0.2, p.z);
        for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, rib = new T.Mesh(new T.TorusGeometry(p.r * 1.003, 0.06, 4, 24, Math.PI / 2), L('#cfd4d7')); rib.rotation.set(0, a, Math.PI / 2); rib.position.set(p.x, y0, p.z); grp.add(rib); }
        add(new T.CylinderGeometry(0.6, 0.9, 1.2, 12), L('#d0d4d6'), p.x, y0 + p.r + 0.5, p.z);
      } else if (p.type === 'wedge') {             // อาคารหลังคาลาดเอียงทึบ (ผนังขาว) · world: ตอ. e1..e2 · เหนือ n1..n2 · สูง h1 (ด้าน n1) → h2 (ด้าน n2)
        const c = [[p.e1, p.n1], [p.e2, p.n1], [p.e2, p.n2], [p.e1, p.n2]].map(q => toF(q[0], q[1])), hh = [p.h1, p.h1, p.h2, p.h2];
        const V = (i, top) => [c[i][0], top ? hh[i] : 0, c[i][1]], tris = [], push = (...v) => v.forEach(x => tris.push(...x));
        push(V(0, 0), V(1, 0), V(2, 0), V(0, 0), V(2, 0), V(3, 0)); push(V(0, 1), V(2, 1), V(1, 1), V(0, 1), V(3, 1), V(2, 1));
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; push(V(i, 0), V(j, 1), V(j, 0), V(i, 0), V(i, 1), V(j, 1)); }
        const gw = new T.BufferGeometry(); gw.setAttribute('position', new T.Float32BufferAttribute(tris, 3)); gw.computeVertexNormals();
        grp.add(new T.Mesh(gw, new T.MeshLambertMaterial({ color: p.color || '#f4f5f4', side: T.DoubleSide })));
        if (p.door) { const d0 = toF(p.e1 - 0.05, (p.n1 + p.n2) / 2); add(B(0.1, 2.4, (p.n2 - p.n1) * 0.55), L('#3e4a52'), d0[0], 1.2, d0[1], -(yawDeg || 0) * Math.PI / 180); }   // ช่องทางเข้ากระจกด้านถนน
      } else if (p.type === 'portico') {           // ซุ้มทางเข้าหลังคาขาวลาดเอียง (เปิดโล่งด้านล่าง) + ผนังปลายเฉียง + เสา + บันได + ป้อมป้ายชื่อ · พิกัดจริง
        const W = L('#f3f4f3', { side: T.DoubleSide }), Wd = L('#dfe2e1', { side: T.DoubleSide }), hex = (c, m) => {   // c = 8 มุม [ตอ., เหนือ, สูง] (ล่าง 4 + บน 4)
          const P3 = c.map(q => { const f = toF(q[0], q[1]); return [f[0], q[2], f[1]]; }), F = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], v = [];
          for (const f of F) v.push(...P3[f[0]], ...P3[f[1]], ...P3[f[2]], ...P3[f[0]], ...P3[f[2]], ...P3[f[3]]);
          const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); grp.add(new T.Mesh(g, m)); };
        const { e1, e2, n1, n2, yf, yb } = p, th = p.t || 1.1, yAt = e => yf + (yb - yf) * (e - e1) / (e2 - e1);
        hex([[e1, n1, yf], [e2, n1, yb], [e2, n2, yb], [e1, n2, yf], [e1, n1, yf + th], [e2, n1, yb + th], [e2, n2, yb + th], [e1, n2, yf + th]], W);   // หลังคา
        for (const [a, b] of [[n1, n1 + 0.7], [n2 - 0.7, n2]]) { const ef = e1 + (p.slant || 3);                   // ผนังปลาย 2 ด้าน (ขอบหน้าเฉียง)
          hex([[ef, a, 0], [e2, a, 0], [e2, b, 0], [ef, b, 0], [e1, a, yf], [e2, a, yb], [e2, b, yb], [e1, b, yf]], W); }
        for (const nc of p.cols || []) { const ec = (e1 + e2) / 2; hex([[ec - 0.45, nc - 0.45, 0], [ec + 0.45, nc - 0.45, 0], [ec + 0.45, nc + 0.45, 0], [ec - 0.45, nc + 0.45, 0], [ec - 0.45, nc - 0.45, yAt(ec)], [ec + 0.45, nc - 0.45, yAt(ec)], [ec + 0.45, nc + 0.45, yAt(ec)], [ec - 0.45, nc + 0.45, yAt(ec)]], Wd); }
        for (let k = 0; k < 3; k++) { const ea = e1 - 2.4 + k * 0.8; hex([[ea, n1, 0], [e1 + 0.5, n1, 0], [e1 + 0.5, n2, 0], [ea, n2, 0], [ea, n1, 0.18 * (k + 1)], [e1 + 0.5, n1, 0.18 * (k + 1)], [e1 + 0.5, n2, 0.18 * (k + 1)], [ea, n2, 0.18 * (k + 1)]], L('#cfccc4')); }   // บันไดหน้า
        hex([[e1 + 0.5, n1, 0], [e2, n1, 0], [e2, n2, 0], [e1 + 0.5, n2, 0], [e1 + 0.5, n1, 0.54], [e2, n1, 0.54], [e2, n2, 0.54], [e1 + 0.5, n2, 0.54]], L('#d9d6cf'));   // พื้นลาน
        if (p.kiosk) { const k = p.kiosk, kc = toF(k.e, k.n), kr = -(yawDeg || 0) * Math.PI / 180;            // ป้อมป้ายชื่อกลางทางเข้า
          add(B(k.d || 1.2, 2.3, k.w || 6), L('#c4c8cb'), kc[0], 0.54 + 1.15, kc[1], kr);
          const sg = add(new T.PlaneGeometry((k.w || 6) - 0.3, 1.0), new T.MeshBasicMaterial({ map: signTexture(T, k.text, k.sub, '#1f4f9a', '#e9ecee') }), 0, 0.54 + 1.7, 0, kr - Math.PI / 2);
          const ff = toF(k.e - (k.d || 1.2) / 2 - 0.02, k.n); sg.position.set(ff[0], 0.54 + 1.7, ff[1]); }
      } else if (p.type === 'heli') {              // เฮลิคอปเตอร์เล็ก (จอดแสดง) · world x,z · rot = ทิศหัว
        const g2 = new T.Group(), bm = L(p.color || '#eef0f0'), sm = L(p.stripe || '#1f5fa8'), dk = L('#2c3136'), gl = new T.MeshLambertMaterial({ color: '#4d6a7a' });
        const body = new T.Mesh(new T.SphereGeometry(1, 20, 12), bm); body.scale.set(1.15, 1.0, 2.1); body.position.set(0, 1.55, 0.2); g2.add(body);
        const cab = new T.Mesh(new T.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), gl); cab.scale.set(1.0, 0.85, 1.25); cab.position.set(0, 1.75, 0.95); g2.add(cab);
        const st = new T.Mesh(new T.CylinderGeometry(1.17, 1.17, 0.22, 20), sm); st.scale.set(1, 1, 1.8); st.position.set(0, 1.3, 0.2); g2.add(st);
        const boom = new T.Mesh(new T.CylinderGeometry(0.16, 0.34, 4.4, 10), bm); boom.rotation.x = Math.PI / 2; boom.position.set(0, 1.85, -3.6); g2.add(boom);
        const fin = new T.Mesh(B(0.12, 1.2, 0.7), sm); fin.position.set(0, 2.35, -5.7); g2.add(fin);
        const tr = new T.Mesh(B(0.05, 1.3, 0.12), dk); tr.position.set(0.12, 2.45, -5.75); g2.add(tr);
        const mast = new T.Mesh(new T.CylinderGeometry(0.12, 0.16, 0.6, 8), dk); mast.position.set(0, 2.75, 0.1); g2.add(mast);
        for (const a of [0, Math.PI / 2]) { const bl = new T.Mesh(B(0.28, 0.05, 9.4), dk); bl.rotation.y = a + 0.4; bl.position.set(0, 3.05, 0.1); g2.add(bl); }
        for (const sx of [-0.85, 0.85]) { const sk = new T.Mesh(B(0.09, 0.09, 3.2), dk); sk.position.set(sx, 0.12, 0.25); g2.add(sk);
          for (const zz of [-0.5, 1.0]) { const lg = new T.Mesh(B(0.07, 0.8, 0.07), dk); lg.position.set(sx * 0.8, 0.5, zz); lg.rotation.z = -sx * 0.25; g2.add(lg); } }
        g2.position.set(p.x, p.y || 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'goal') {              // ประตูฟุตบอล (โครงขาว) · world x,z · rot = ทิศที่ปากประตูหัน
        const wm = L('#f4f4f2'), w = p.w || 7.3, h = p.h || 2.44, dx = Math.cos(ry), dz = -Math.sin(ry);
        for (const sd of [-1, 1]) add(B(0.12, h, 0.12), wm, p.x + dx * sd * w / 2, h / 2, p.z + dz * sd * w / 2);
        add(B(w, 0.12, 0.12), wm, p.x, h, p.z, ry);
        const nm = new T.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, side: T.DoubleSide }); add(B(w, h, 0.02), nm, p.x - Math.sin(ry) * 1.2, h / 2, p.z - Math.cos(ry) * 1.2, ry);
      } else if (p.type === 'grove') {             // ต้นไม้จำนวนมาก (InstancedMesh เบา) · pts = [[ตอ., เหนือ, ขนาด], ...]
        const n = p.pts.length, m4 = new T.Matrix4(), q4 = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), col = new T.Color();
        const trunk = new T.InstancedMesh(new T.CylinderGeometry(0.22, 0.34, 1, 6), L('#6f5236'), n);
        const cA = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial({ color: '#ffffff' }), n), cB = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial({ color: '#ffffff' }), n);
        const G = ['#4f8d3c', '#3f7d35', '#5e9c3f', '#467f38', '#6aa84a', '#3d7543'];
        p.pts.forEach((q, i) => { const [fx, fz] = toF(q[0], q[1]), k = q[2] || 1, h = 3.2 * k;
          ps.set(fx, h / 2, fz); sc.set(k, h, k); q4.identity(); m4.compose(ps, q4, sc); trunk.setMatrixAt(i, m4);
          ps.set(fx, h + 1.4 * k, fz); sc.set(2.6 * k, 2.2 * k, 2.6 * k); q4.setFromAxisAngle(new T.Vector3(0, 1, 0), i * 1.7); m4.compose(ps, q4, sc); cA.setMatrixAt(i, m4);
          ps.set(fx + 0.9 * k, h + 2.5 * k, fz - 0.4 * k); sc.set(1.8 * k, 1.6 * k, 1.8 * k); m4.compose(ps, q4, sc); cB.setMatrixAt(i, m4);
          col.set(G[i % G.length]); cA.setColorAt(i, col); col.offsetHSL(0, 0, 0.04); cB.setColorAt(i, col); });
        grp.add(trunk, cA, cB);
      } else if (p.type === 'hydrant') {           // หัวดับเพลิงสีแดงริมทาง · พิกัดวัตถุ (world: true ได้)
        const rm = L('#c8202a'); add(new T.CylinderGeometry(0.13, 0.15, 0.75, 10), rm, p.x, 0.375, p.z); add(new T.SphereGeometry(0.15, 10, 6), rm, p.x, 0.78, p.z);
        add(new T.CylinderGeometry(0.06, 0.06, 0.42, 8), L('#e8e8e8'), p.x, 0.5, p.z, 0).rotation.z = Math.PI / 2; add(new T.CylinderGeometry(0.2, 0.2, 0.06, 10), L('#9a9a9a'), p.x, 0.03, p.z);
      } else if (p.type === 'bollard') {           // ไฟสนามเตี้ย (เสาดำหัวไฟ) · pts พิกัดจริง
        const bm = L('#2b2d30'), lm = new T.MeshBasicMaterial({ color: '#fff3c4' });
        for (const q of p.pts) { const [fx, fz] = toF(q[0], q[1]), h = p.h || 0.6; add(B(0.11, h, 0.11), bm, fx, h / 2, fz); add(B(0.09, 0.08, 0.09), lm, fx, h - 0.1, fz); add(B(0.14, 0.03, 0.14), bm, fx, h + 0.015, fz); }
      } else if (p.type === 'fence') {             // รั้วโปร่งสีขาว
        const len = Math.hypot(p.x2 - p.x1, p.z2 - p.z1), a = Math.atan2(p.x2 - p.x1, p.z2 - p.z1), h = p.h || 2.2, m = L(p.color || '#f3f3f0');
        for (let s = 0; s <= len; s += 0.25) add(B(0.06, h, 0.06), m, p.x1 + (p.x2 - p.x1) * s / len, h / 2, p.z1 + (p.z2 - p.z1) * s / len);
        add(B(0.08, 0.1, len), m, (p.x1 + p.x2) / 2, h, (p.z1 + p.z2) / 2, a); add(B(0.08, 0.1, len), m, (p.x1 + p.x2) / 2, 0.3, (p.z1 + p.z2) / 2, a);
        add(B(0.2, 0.35, len), L('#d8d2c6'), (p.x1 + p.x2) / 2, 0.17, (p.z1 + p.z2) / 2, a);
      } else if (p.type === 'palaceFence') {       // รั้ววัง: ฐานปูนขาว + เสาเหลี่ยมมีหัวเสา + ซี่เหล็กโปร่ง
        const len = Math.hypot(p.x2 - p.x1, p.z2 - p.z1), a = Math.atan2(p.x2 - p.x1, p.z2 - p.z1), h = p.h || 2.4, ux = (p.x2 - p.x1) / len, uz = (p.z2 - p.z1) / len;
        const wM = L(p.color || '#f5f3ee'), barM = L(p.bar || '#f0eee8'), ph = p.plinth || 0.6, sp = p.span || 3.2;
        add(B(0.45, ph, len), wM, (p.x1 + p.x2) / 2, ph / 2, (p.z1 + p.z2) / 2, a);
        add(B(0.55, 0.08, len), L('#e2ded4'), (p.x1 + p.x2) / 2, ph + 0.04, (p.z1 + p.z2) / 2, a);
        for (const yy of [ph + 0.25, h - 0.15]) add(B(0.07, 0.07, len), barM, (p.x1 + p.x2) / 2, yy, (p.z1 + p.z2) / 2, a);
        const nb = Math.floor(len / 0.16), bg = new T.BoxGeometry(0.035, h - ph - 0.05, 0.035), bi = new T.InstancedMesh(bg, barM, nb), m4b = new T.Matrix4();
        for (let i = 0; i < nb; i++) { const d = (i + 0.5) * len / nb; m4b.makeTranslation(p.x1 + ux * d, ph + (h - ph) / 2, p.z1 + uz * d); bi.setMatrixAt(i, m4b); }
        grp.add(bi);
        for (let d = 0; d <= len + 0.01; d += sp) {
          const x = p.x1 + ux * d, z = p.z1 + uz * d;
          const ps = p.post || 0.5;                                                 // post = ขนาดเสา (ม.) · cap: false = หัวเสาเรียบ
          add(B(ps, h + 0.15, ps), wM, x, (h + 0.15) / 2, z, a); add(B(ps + 0.18 * ps / 0.5, 0.16 * ps / 0.5, ps + 0.18 * ps / 0.5), L('#ebe8e0'), x, h + 0.15 + 0.08 * ps / 0.5, z, a);
          if (p.cap !== false) add(new T.ConeGeometry(0.26, 0.35, 4), wM, x, h + 0.48, z, a + Math.PI / 4);
        }
      } else if (p.type === 'skywalk') {           // ทางเชื่อมลอยฟ้า: โถงกระจกด้านบน + บันไดเลื่อนลงมาที่ทางเท้า + สะพานต่อเข้าอาคาร
        const h = p.h || 7, conc = L('#d9d7d2'), concD = L('#bdbab3'), glass = new T.MeshLambertMaterial({ color: '#86b9cc', transparent: true, opacity: 0.5, side: T.DoubleSide }), roof = L('#cfd3d6');
        const dir = deg => { const r = deg * Math.PI / 180; return [Math.sin(r), Math.cos(r)]; };   // 0 = ไปทางถนน (+z), 90 = ขวา (+x), 180 = หลังตู้
        const piece = (x, z, rotDeg, len, mk) => { const g2 = new T.Group(); mk(g2); g2.position.set(x, 0, z); g2.rotation.y = rotDeg * Math.PI / 180; grp.add(g2); };
        // บันไดเลื่อน (ลาดลงตามทิศ esc.rot ยาว run)
        const run = p.run || 12, er = p.escRot != null ? p.escRot : 0, ang = Math.atan2(h, run), slope = Math.hypot(h, run);
        piece(p.x, p.z, er, run, g2 => {
          const e1 = new T.Mesh(B(p.escW || 4.2, 0.6, slope), concD); e1.position.set(0, h / 2, run / 2); e1.rotation.x = ang; g2.add(e1);
          for (const sx of [-1, 1]) { const gl = new T.Mesh(B(0.06, 1.2, slope), glass); gl.position.set(sx * (p.escW || 4.2) / 2, h / 2 + 0.9, run / 2); gl.rotation.x = ang; g2.add(gl); }
          const rf = new T.Mesh(B((p.escW || 4.2) + 0.8, 0.2, slope), roof); rf.position.set(0, h / 2 + 3.2, run / 2); rf.rotation.x = ang; g2.add(rf);
          for (const sx of [-1, 1]) { const c2 = new T.Mesh(B(0.4, h * 0.55 + 3, 0.4), conc); c2.position.set(sx * ((p.escW || 4.2) / 2 + 0.3), (h * 0.55 + 3) / 2, run * 0.45); g2.add(c2); }
          const land = new T.Mesh(B((p.escW || 4.2) + 1, 0.2, 2.5), concD); land.position.set(0, 0.1, run + 1.1); g2.add(land);
        });
        // โถงกระจกด้านบน (หัวบันได)
        const hH = p.hallH || 5;
        const hb = new T.Mesh(B(p.hallW || 8, hH, p.hallD || 7), glass); hb.position.set(p.x, h + hH / 2, p.z); grp.add(hb);
        const hf = new T.Mesh(B((p.hallW || 8) + 0.4, 0.6, (p.hallD || 7) + 0.4), conc); hf.position.set(p.x, h - 0.1, p.z); grp.add(hf);
        const hr = new T.Mesh(B((p.hallW || 8) + 0.6, 0.35, (p.hallD || 7) + 0.6), roof); hr.position.set(p.x, h + hH + 0.1, p.z); grp.add(hr);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c2 = new T.Mesh(B(0.7, h, 0.7), conc); c2.position.set(p.x + sx * ((p.hallW || 8) / 2 - 0.4), h / 2, p.z + sz * ((p.hallD || 7) / 2 - 0.4)); grp.add(c2); }
        // สะพานเชื่อม (ทิศ bridgeRot ยาว len)
        const br = p.bridgeRot != null ? p.bridgeRot : 180, bl = p.len || 30, bw = p.bridgeW || 4;
        piece(p.x, p.z, br, bl, g2 => {
          const d0 = (p.hallD || 7) / 2;
          const deck = new T.Mesh(B(bw, 1.0, bl), conc); deck.position.set(0, h, d0 + bl / 2); g2.add(deck);
          for (const sx of [-1, 1]) { const w2 = new T.Mesh(B(0.25, 1.3, bl), concD); w2.position.set(sx * bw / 2, h + 1.1, d0 + bl / 2); g2.add(w2); }
          const rf = new T.Mesh(B(bw + 0.6, 0.2, bl), roof); rf.position.set(0, h + 3.3, d0 + bl / 2); g2.add(rf);
          for (const sx of [-1, 1]) for (let zz = d0 + 2; zz < d0 + bl; zz += 3) { const pst = new T.Mesh(B(0.12, 2.0, 0.12), concD); pst.position.set(sx * (bw / 2 + 0.2), h + 2.3, zz); g2.add(pst); }
          for (let zz = d0 + 8; zz < d0 + bl - 1; zz += 11) { const c2 = new T.Mesh(B(0.9, h, 0.9), conc); c2.position.set(0, h / 2, zz); g2.add(c2); }
        });
        void dir;
      } else if (p.type === 'tower') {             // อาคารสูง (ใช้ลายผนังเดียวกับเมือง)
        const tx = facade(T, p.facade || 'hosp'), mats = [];
        for (const [fw] of [[p.d], [p.d], [p.w], [p.w], [p.w], [p.w]]) { const m2 = tx.day.clone(); m2.needsUpdate = true; m2.repeat.set(fw / 3.6 / 4, p.h / 3.2 / 4); mats.push(new T.MeshLambertMaterial({ color: p.color || '#f5f5f2', map: m2 })); }
        mats[2] = mats[3] = new T.MeshLambertMaterial({ color: p.roof || '#cfcac2' });
        const m3 = new T.Mesh(B(p.w, p.h, p.d), mats); m3.position.set(p.x, p.h / 2, p.z); m3.rotation.y = ry; grp.add(m3);
      } else if (p.type === 'glass') {             // ผนังกระจก/กันสาดกระจกสีเขียวน้ำทะเล (ชั้นล่างอาคาร)
        const gm = new T.MeshLambertMaterial({ color: p.color || '#1f9a8a', transparent: !p.color, opacity: p.color ? 1 : 0.85 });
        add(B(p.w, p.h, 0.15), gm, p.x, (p.y || 0) + p.h / 2, p.z, ry);
        for (let k = -p.w / 2; k <= p.w / 2 + 0.01; k += 2.4) add(B(0.1, p.h, 0.2), L('#e9eceb'), p.x + k * Math.cos(ry), (p.y || 0) + p.h / 2, p.z - k * Math.sin(ry), ry);
        if (p.canopy) add(B(p.w + 1, 0.4, p.canopy), L('#f2f2ef'), p.x + Math.sin(ry) * p.canopy / 2, (p.y || 0) + p.h + 0.2, p.z + Math.cos(ry) * p.canopy / 2, ry);
      } else if (p.type === 'hedge') {
        if (p.z1 != null) add(B(p.d || 1.0, p.h || 1.0, Math.abs(p.z2 - p.z1)), L('#3f7f35'), p.x, (p.y || 0) + (p.h || 1) / 2, (p.z1 + p.z2) / 2);
        else add(B(Math.abs(p.x2 - p.x1), p.h || 1.0, p.d || 1.0), L('#3f7f35'), (p.x1 + p.x2) / 2, (p.y || 0) + (p.h || 1) / 2, p.z);
      } else if (p.type === 'gatePost') {          // เสาประตูรั้ว (เสาขาวเหลี่ยม + บัวหัวเสา + โคมไฟ)
        const h = p.h || 3.2, wM = L('#f1ede4');
        add(B(0.9, h, 0.9), wM, p.x, h / 2, p.z, ry); add(B(1.15, 0.25, 1.15), L('#e2dccf'), p.x, h + 0.12, p.z, ry); add(B(1.1, 0.4, 1.1), L('#d9d2c4'), p.x, 0.2, p.z, ry);
        add(new T.SphereGeometry(0.28, 12, 8), new T.MeshLambertMaterial({ color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: 0.3 }), p.x, h + 0.55, p.z);
      } else if (p.type === 'modernBox') {         // อาคารสมัยใหม่: ผนังกระจกฟ้าอ่อน + คิ้วขาวทุกชั้น + ครีบแนวตั้ง + ฐานขาว + กันตกดาดฟ้า
        const g2 = new T.Group(), w = p.w, d = p.d, h = p.h, fl = 3.6, white = L('#f4f5f4'), glassM = new T.MeshLambertMaterial({ color: '#9fbfcb' });
        const core = new T.Mesh(B(w - 0.6, h, d - 0.6), glassM); core.position.y = h / 2; g2.add(core);
        const base = new T.Mesh(B(w, 1.0, d), L('#e2e4e3')); base.position.y = 0.5; g2.add(base);
        for (let y = fl; y < h - 0.3; y += fl) { const sl = new T.Mesh(B(w + 0.3, 0.4, d + 0.3), white); sl.position.y = y; g2.add(sl); }
        const par = new T.Mesh(B(w + 0.4, 1.1, d + 0.4), white); par.position.y = h + 0.2; g2.add(par);
        for (const [len, ax] of [[w, 'x'], [d, 'z']]) for (const sd of [-1, 1]) for (let t = -len / 2 + 1.5; t <= len / 2 - 1.4; t += 3) {
          const fin = new T.Mesh(B(ax === 'x' ? 0.25 : 0.5, h - 1.0, ax === 'x' ? 0.5 : 0.25), white);
          if (ax === 'x') fin.position.set(t, (h - 1.0) / 2 + 1.0, sd * (d / 2 - 0.05)); else fin.position.set(sd * (w / 2 - 0.05), (h - 1.0) / 2 + 1.0, t); g2.add(fin);
        }
        const rf = new T.Mesh(B(w - 1, 0.1, d - 1), L('#cfd4d6')); rf.position.y = h - 0.3; g2.add(rf);
        const ac = new T.Mesh(B(4, 1.6, 3), L('#b9bfc3')); ac.position.set(w * 0.2, h + 0.8, -d * 0.2); g2.add(ac);
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'slab' || p.type === 'lot') {   // slab = พื้นยกระดับ (ลานปูน) · lot = ลานจอดรถยางมะตอยบนพื้น + เส้นช่องจอด · pts พิกัดจริง
        const h = p.type === 'lot' ? 0.06 : p.h, sh = new T.Shape(p.pts.map(q => { const [fx, fz] = toF(q[0], q[1]); return new T.Vector2(fx, -fz); }));
        const geo = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
        grp.add(new T.Mesh(geo, [L(p.top || (p.type === 'lot' ? '#6a6e72' : '#d4cfc6')), L(p.wall || '#c9b9a6')]));
        if (p.type === 'lot' && p.stalls) for (const st of p.stalls) {            // [x0, z, x1, ระยะห่าง, ความยาวช่อง]
          const [x0, zz, x1, gap, sl] = st;
          for (let x = x0; x <= x1 + 0.01; x += gap) { const [fx, fz] = toF(x, zz); add(B(0.1, 0.02, sl), L('#f1f1ec'), fx, 0.075, fz, -(yawDeg || 0) * Math.PI / 180); }
        }
      } else if (p.type === 'ramp') {              // ทางลาดจากระดับถนนขึ้นพื้นยก · a, b = [ตอ., เหนือ], ya → yb
        const [ax, az] = toF(p.a[0], p.a[1]), [bx, bz] = toF(p.b[0], p.b[1]), len = Math.hypot(bx - ax, bz - az), dy = (p.yb || 0) - (p.ya || 0);
        const m = new T.Mesh(B(p.w || 6, 0.2, Math.hypot(len, dy)), L('#6b6f74')); m.rotation.order = 'YXZ';
        m.rotation.y = Math.atan2(bx - ax, bz - az); m.rotation.x = -Math.atan2(dy, len); m.position.set((ax + bx) / 2, ((p.ya || 0) + (p.yb || 0)) / 2 + 0.05, (az + bz) / 2); grp.add(m);
      } else if (p.type === 'lawn') {              // สนามหญ้ายกพื้นรูปหลายเหลี่ยม · pts = [[ตอ., เหนือ], ...] พิกัดจริงจากตู้ · round = รัศมีลบมุม (ม.)
        const pl = p.round ? roundPoly(p.pts, p.round) : p.pts;
        const sh = new T.Shape(pl.map(q => { const [fx, fz] = toF(q[0], q[1]); return new T.Vector2(fx, -fz); }));
        const geo = new T.ExtrudeGeometry(sh, { depth: p.h, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
        const m = new T.Mesh(geo, [L(p.color || '#7fae5a'), L(p.wall || '#d7b9a6')]); grp.add(m);
        if (p.cab) raise = p.h;
      } else if (p.type === 'hedgeLine') {         // แนวพุ่มไม้ตามเส้น · pts พิกัดจริง
        const pts = p.pts.map(q => toF(q[0], q[1])), hh = p.h || 1.0, dd = p.d || 0.9;
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); add(B(dd, hh, len), L('#3f7f35'), (a[0] + b[0]) / 2, (p.y || 0) + hh / 2, (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1])); }
      } else if (p.type === 'bridge') {            // สะพานทางเดินลอยฟ้ามีหลังคา · pts พิกัดจริง [[ตอ., เหนือ], ...]
        const pts = p.pts.map(q => toF(q[0], q[1])), h = p.h || 5, bw = p.w || 3.5, conc = L('#d9d7d2'), concD = L('#bdbab3'), roofM = L('#cfd3d6'), glass = new T.MeshLambertMaterial({ color: '#86b9cc', transparent: true, opacity: 0.45, side: T.DoubleSide });
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ux = Math.cos(ang), uz = -Math.sin(ang);
          add(B(bw, 0.9, len), conc, mx, h, mz, ang);
          for (const sd of [-1, 1]) { add(B(0.2, 1.1, len), concD, mx + ux * sd * bw / 2, h + 1.0, mz + uz * sd * bw / 2, ang); add(B(0.05, 1.6, len), glass, mx + ux * sd * bw / 2, h + 2.35, mz + uz * sd * bw / 2, ang); }
          add(B(bw + 0.6, 0.25, len), roofM, mx, h + 3.3, mz, ang);
          for (let d = 6; d < len - 2; d += 10) add(B(0.8, h, 0.8), conc, a[0] + (b[0] - a[0]) * d / len, h / 2, a[1] + (b[1] - a[1]) * d / len, ang);
        }
      } else if (p.type === 'archGate') {          // ซุ้มประตูหลังคาโค้ง (เมทัลชีทโค้งคร่อมแต่ละช่องทาง) + เสาเหล็ก + เสาประตูคอนกรีต · พิกัดจริง
        // o = จุดอ้างอิงบนแนวกึ่งกลางช่องทางแรก [ตอ., เหนือ], u = ทิศตามถนน (องศา, ชี้เข้าด้านใน), lanes = [v กึ่งกลางช่อง], w = กว้างหลังคา, s0/s1 = ช่วงหลังคาตามถนน, posts = [v เสาคอนกรีต]
        const ub = p.u * Math.PI / 180, U = [Math.sin(ub), Math.cos(ub)], V = [Math.cos(ub), -Math.sin(ub)];
        const W = (sv, vv) => toF(p.o[0] + U[0] * sv + V[0] * vv, p.o[1] + U[1] * sv + V[1] * vv);
        const f0 = W(0, 0), f1 = W(1, 0), angU = Math.atan2(f1[0] - f0[0], f1[1] - f0[1]);
        const steel = L('#5d6670'), roofM = L('#d9dcdf', { side: T.DoubleSide }), roofU = L('#aeb4ba', { side: T.DoubleSide }), conc = L('#c7c6c1'), concD = L('#8e8f8c');
        const hC = p.h || 4.6, rise = p.rise || 2.0, len = p.s1 - p.s0, w = p.w || 8.4;
        for (const lv of p.lanes) {
          const R = (w * w / 4 + rise * rise) / (2 * rise), a0 = Math.asin(w / 2 / R), sh = new T.Shape(), N = 18;
          for (let i = 0; i <= N; i++) { const a = -a0 + 2 * a0 * i / N; sh[i ? 'lineTo' : 'moveTo'](R * Math.sin(a), R * Math.cos(a) - R * Math.cos(a0)); }
          for (let i = N; i >= 0; i--) { const a = -a0 + 2 * a0 * i / N; sh.lineTo((R - 0.12) * Math.sin(a), (R - 0.12) * Math.cos(a) - R * Math.cos(a0) - 0.04); }
          const geo = new T.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false });
          const g2 = new T.Group(), roof = new T.Mesh(geo, [roofM, roofU]); roof.position.set(0, hC, 0); g2.add(roof);
          for (const sx of [-1, 1]) for (const sz of [0.4, len - 0.4]) { const c2 = new T.Mesh(B(0.3, hC, 0.3), steel); c2.position.set(sx * (w / 2 - 0.4), hC / 2, sz); g2.add(c2); }
          for (const sz of [0.25, len - 0.25]) { const bm = new T.Mesh(B(w - 0.4, 0.45, 0.25), steel); bm.position.set(0, hC - 0.1, sz); g2.add(bm); }
          for (const sx of [-1, 1]) { const bm = new T.Mesh(B(0.25, 0.45, len), steel); bm.position.set(sx * (w / 2 - 0.4), hC - 0.1, len / 2); g2.add(bm); }
          const fb = new T.Mesh(new T.PlaneGeometry(w - 1.2, 0.7), p.sign ? new T.MeshBasicMaterial({ map: signTexture(T, p.sign, null, '#ffffff', '#2c3e66'), side: T.DoubleSide }) : L('#2c3e66')); fb.position.set(0, hC + 0.5, -0.06); fb.rotation.y = Math.PI; g2.add(fb);   // ป้ายชื่อหน้าซุ้ม
          const q = W(p.s0, lv); g2.position.set(q[0], 0, q[1]); g2.rotation.y = angU; grp.add(g2);
        }
        for (const pv of p.posts || []) {                                             // เสาประตูคอนกรีตเทา มีร่องแนวตั้ง
          const q = Array.isArray(pv) ? W(pv[0], pv[1]) : W(p.postS != null ? p.postS : p.s0 - 0.3, pv), g3 = new T.Group();
          const b1 = new T.Mesh(B(1.1, 3.2, 1.3), conc); b1.position.y = 1.6; g3.add(b1);
          for (const gx of [-0.25, 0.25]) { const gr = new T.Mesh(B(0.08, 2.6, 1.32), concD); gr.position.set(gx, 1.5, 0); g3.add(gr); }
          const cp = new T.Mesh(B(1.3, 0.2, 1.5), L('#b9b8b2')); cp.position.y = 3.3; g3.add(cp);
          g3.position.set(q[0], 0, q[1]); g3.rotation.y = angU; grp.add(g3);
        }
      } else if (p.type === 'letters') {           // ตัวอักษรติดผนัง (พื้นโปร่งใส) · ด้านหน้า = +z ของวัตถุ
        const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 256; const g = cv.getContext('2d');
        g.font = 'bold 190px ' + (p.font || TH_FONT); g.textAlign = 'center'; g.textBaseline = 'middle';
        let sz = 190; while (g.measureText(p.text).width > 1960 && sz > 40) { sz -= 6; g.font = 'bold ' + sz + 'px ' + (p.font || TH_FONT); }
        g.lineJoin = 'round'; if (p.stroke) { g.lineWidth = 14; g.strokeStyle = p.stroke; g.strokeText(p.text, 1024, 136); }
        g.fillStyle = p.fg || '#11896b'; g.fillText(p.text, 1024, 136);
        const tx = new T.CanvasTexture(cv); tx.anisotropy = 8; const w = p.w || 12;
        const m = add(new T.PlaneGeometry(w, w / 8), new T.MeshBasicMaterial({ map: tx, transparent: true, side: T.DoubleSide }), p.x, p.y || 4, p.z, ry); void m;
      } else if (p.type === 'planter') {           // กระบะต้นไม้ก่ออิฐ + พุ่มไม้
        const g2 = new T.Group(), w = p.w || 3, d = p.d || 1.4, wh = p.h || 0.6;
        const bx = new T.Mesh(B(w, wh, d), L(p.wall || '#c98f6e')); bx.position.y = wh / 2; g2.add(bx);
        const hd = new T.Mesh(B(w - 0.2, 0.7, d - 0.2), L('#3a7a33')); hd.position.y = wh + 0.35; g2.add(hd);
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'letterWall') {        // ป้ายตัวอักษรใหญ่บนกระบะต้นไม้ (กำแพงอิฐ + พุ่มไม้ + ตัวอักษรขาว) · ด้านหน้า = +z ของวัตถุ
        const g2 = new T.Group(), w = p.w || 14, wh = p.wallH || 0.9;
        const wall = new T.Mesh(B(w, wh, 1.4), L(p.wall || '#c98f6e')); wall.position.y = wh / 2; g2.add(wall);
        const cap = new T.Mesh(B(w + 0.1, 0.08, 1.5), L('#e6dccf')); cap.position.y = wh + 0.04; g2.add(cap);
        const hd = new T.Mesh(B(w - 0.2, 1.0, 1.2), L('#2f6b2c')); hd.position.y = wh + 0.55; g2.add(hd);
        const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const g = cv.getContext('2d');
        g.font = 'bold 132px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const txt = (p.text || 'SIKARIN').split('').join(String.fromCharCode(8202) + String.fromCharCode(8202));
        g.lineWidth = 10; g.strokeStyle = 'rgba(40,40,40,.55)'; g.strokeText(txt, 512, 84); g.fillStyle = '#ffffff'; g.fillText(txt, 512, 84);
        const tx = new T.CanvasTexture(cv); tx.anisotropy = 8;
        const lt = new T.Mesh(new T.PlaneGeometry(w - 1, (w - 1) * 160 / 1024), new T.MeshBasicMaterial({ map: tx, transparent: true, side: T.DoubleSide })); lt.position.set(0, wh + 0.55, 0.62); g2.add(lt);
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'curbLine') {          // ขอบทางเท้าทาสีแดง-ขาว ตามเส้น · pts พิกัดจริง
        const pts = p.pts.map(q => toF(q[0], q[1])), red = L('#c23b2e'), wh = L('#f2f2f2'); let k = 0;
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
          for (let d = 0; d < len - 0.05; d += 1.0, k++) { const dd = Math.min(1.0, len - d) - 0.02; add(B(0.3, 0.2, dd), k % 2 ? red : wh, a[0] + (b[0] - a[0]) * (d + dd / 2) / len, 0.1, a[1] + (b[1] - a[1]) * (d + dd / 2) / len, ang); } }
      } else if (p.type === 'stalls') {            // เส้นช่องจอดรถ: แถวช่องจอดตามแนว a→b (พิกัดจริง) ทุก gap ม. ยาว len ม. ไปทางซ้าย (side 1) / ขวา (side -1) ของแนว
        const [ax, az] = toF(p.a[0], p.a[1]), [bx, bz] = toF(p.b[0], p.b[1]), Lr = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / Lr, uz = (bz - az) / Lr, sd = p.side || 1, nx = -uz * sd, nz = ux * sd, len = p.len || 5, wm = L('#eeeeea'), ang = Math.atan2(nx, nz);
        for (let d = 0; d <= Lr + 0.01; d += p.gap || 2.6) add(B(0.1, 0.02, len), wm, ax + ux * d + nx * len / 2, 0.075, az + uz * d + nz * len / 2, ang);
        add(B(0.1, 0.02, Lr), wm, ax + ux * Lr / 2, 0.075, az + uz * Lr / 2, Math.atan2(ux, uz));
      } else if (p.type === 'wire') {              // สายไฟพาดจากเสาเข้าตู้ · a, b = [ตอ., เหนือ, สูง]
        const [ax, az] = toF(p.a[0], p.a[1]), [bx, bz] = toF(p.b[0], p.b[1]), pv = [];
        for (let k = 0; k <= 16; k++) { const t = k / 16; pv.push(new T.Vector3(ax + (bx - ax) * t, p.a[2] + (p.b[2] - p.a[2]) * t - 4 * t * (1 - t) * (p.sag || 0.5), az + (bz - az) * t)); }
        grp.add(new T.Line(new T.BufferGeometry().setFromPoints(pv), new T.LineBasicMaterial({ color: '#222222' })));
      } else if (p.type === 'streetSign') {        // ป้ายชื่อซอยเสาเดี่ยวสูง (แผ่นป้ายปลายแหลม สีน้ำเงิน) · world x,z · rot = ทิศที่หน้าป้ายหัน
        const h = p.h || 3.4, w = p.w || 1.9, ph = p.ph || 0.5, bg = p.bg || '#2b4fa3';
        add(new T.CylinderGeometry(0.05, 0.06, h, 8), L('#9aa0a5'), p.x, h / 2, p.z);
        add(new T.PlaneGeometry(w, ph), new T.MeshBasicMaterial({ map: signTexture(T, p.text, p.sub, p.fg || '#ffffff', bg), side: T.DoubleSide }), p.x, h - ph / 2 - 0.05, p.z, ry);
        for (const sx of [-1, 1]) { const tri = new T.Shape([new T.Vector2(0, -ph / 2), new T.Vector2(0.28 * sx, 0), new T.Vector2(0, ph / 2)]); const m = add(new T.ShapeGeometry(tri), new T.MeshBasicMaterial({ color: bg, side: T.DoubleSide }), p.x + Math.cos(ry) * sx * w / 2, h - ph / 2 - 0.05, p.z - Math.sin(ry) * sx * w / 2, ry); void m; }
      } else if (p.type === 'busStop') {           // ศาลาที่พักผู้โดยสาร (เสาเหล็ก หลังคาแบน ป้ายคาดหน้า ม้านั่ง) · world · rot = ทิศหน้าศาลา
        const g2 = new T.Group(), w = p.w || 6, d = p.d || 1.8, h = p.h || 2.6, met = L('#8d949a'), A = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g2.add(o); return o; };
        for (const sx of [-0.45, 0.45]) for (const sz of [-0.4, 0.4]) A(B(0.09, h, 0.09), met, sx * w, h / 2, sz * d);
        A(B(w + 0.4, 0.12, d + 0.5), L('#d9dcdc'), 0, h + 0.06, 0.1);
        const sg = new T.Mesh(new T.PlaneGeometry(w + 0.4, 0.36), new T.MeshBasicMaterial({ map: signTexture(T, p.text || '', p.sub, p.fg || '#1d3f8a', p.bg || '#f3f4f2'), side: T.DoubleSide })); sg.position.set(0, h - 0.12, d / 2 + 0.36); g2.add(sg);
        A(B(w * 0.8, 0.06, 0.45), L('#b9bec2'), 0, 0.46, -d * 0.2); A(B(w * 0.8, 0.5, 0.05), L('#c9ced1'), 0, 0.75, -d * 0.42);
        A(B(w * 0.9, 1.6, 0.03), new T.MeshLambertMaterial({ color: '#a9c6d1', transparent: true, opacity: 0.4 }), 0, 1.3, -d * 0.46);
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'box') {               // กล่อง/ตู้ทั่วไป (เช่น เครื่องปั่นไฟ) · world
        add(B(p.w || 2, p.h || 1.4, p.d || 1.2), L(p.color || '#d9d2bd'), p.x, (p.h || 1.4) / 2 + (p.y || 0), p.z, ry);
        if (p.band) add(B((p.w || 2) + 0.02, 0.12, (p.d || 1.2) + 0.02), L(p.band), p.x, (p.h || 1.4) * 0.8, p.z, ry);
      } else if (p.type === 'carport') {           // หลังคาที่จอดรถ/มอเตอร์ไซค์ (เสาเหล็ก + หลังคาเมทัลชีทเอียง) · world · ยาว w ตามแกน x วัตถุ (rot−90), ลึก d
        const g2 = new T.Group(), w = p.w, d = p.d, h = p.h || 2.8, pm = L('#8e959b'), A = (geo, m, x, y, z, rx) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; g2.add(o); return o; };
        const nx = Math.max(1, Math.round(w / (p.span || 5)));
        for (let i = 0; i <= nx; i++) for (const sz of p.single ? [-d / 2 + 0.3] : [-d / 2 + 0.3, d / 2 - 0.3]) A(B(0.12, h + (sz < 0 ? 0.35 : 0), 0.12), pm, -w / 2 + i * w / nx, (h + (sz < 0 ? 0.35 : 0)) / 2, sz);
        A(B(w + 0.5, 0.06, d + 0.6), L(p.color || '#c3c9cc', { side: T.DoubleSide }), 0, h + 0.18, 0, Math.atan2(0.35, d));
        A(B(w + 0.5, 0.25, 0.06), L(p.trim || '#e9eaea'), 0, h + 0.05, d / 2 + 0.3);
        g2.position.set(p.x, p.y || 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'motos') {             // แถวมอเตอร์ไซค์จอด · เรียงตามแกน x วัตถุ ทุก gap ม. · หน้ารถหันทิศ rot
        const cols = ['#c8202a', '#1f2328', '#2c4a7a', '#e8e6e0', '#8f969c', '#2f6b3a', '#d9d9d6'], n = p.n || 20, gap = p.gap || 0.95;
        const wg = new T.CylinderGeometry(0.29, 0.29, 0.08, 12), dark = L('#1b1c1e'), seat = L('#2a2a2a'), chrome = L('#c3c7ca');
        for (let i = 0; i < n; i++) {
          if (hash(i * 7 + (p.seed || 1) * 151) < (p.empty || 0.15)) continue;
          const g2 = new T.Group(), c = L(cols[Math.floor(hash(i * 11 + (p.seed || 1) * 37) * cols.length)]);
          for (const z of [-0.62, 0.62]) { const w = new T.Mesh(wg, dark); w.rotation.z = Math.PI / 2; w.position.set(0, 0.29, z); g2.add(w); }
          const b = new T.Mesh(B(0.3, 0.38, 1.05), c); b.position.set(0, 0.62, -0.05); g2.add(b);
          const sb = new T.Mesh(B(0.28, 0.1, 0.6), seat); sb.position.set(0, 0.86, -0.25); g2.add(sb);
          const fr = new T.Mesh(B(0.34, 0.5, 0.18), c); fr.position.set(0, 0.85, 0.42); g2.add(fr);
          const hb = new T.Mesh(B(0.7, 0.04, 0.04), chrome); hb.position.set(0, 1.08, 0.45); g2.add(hb);
          g2.position.set(-(n - 1) * gap / 2 + i * gap, 0, 0); g2.rotation.y = (hash(i * 3 + 5) - 0.5) * 0.5;
          const holder = new T.Group(); holder.add(g2); holder.position.set(p.x, 0, p.z); holder.rotation.y = ry; grp.add(holder);
        }
      } else if (p.type === 'pipeRun') {           // แนวท่อเดินลอยบนแท่นปูน (เช่น ท่อดับเพลิงแดง/ท่อน้ำฟ้า ริมรั้วโรงงาน) · pts พิกัดจริง · pipes = [[สี, สูง, รัศมี], ...]
        const pts = p.pts.map(q => toF(q[0], q[1]));
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
          for (const [col, y, r] of p.pipes) { const m = add(new T.CylinderGeometry(r, r, len, 10), L(col), (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, ang); m.rotation.x = Math.PI / 2; m.rotation.order = 'YXZ'; m.rotation.y = ang; }
          if (!p.noSup) for (let d = 0; d <= len; d += 3) add(B(0.35, 0.25, 0.3), L('#cfcac0'), a[0] + (b[0] - a[0]) * d / len, 0.12, a[1] + (b[1] - a[1]) * d / len, ang); }
      } else if (p.type === 'booth') {             // ป้อม รปภ. แบบอาคารปูน: ผนังขาว เสามุมแดง หลังคาจั่วน้ำตาลยื่นชายคา บล็อกแก้วระบายอากาศ · world · ยาว w (แกน x วัตถุ) ลึก d · rot = ทิศหน้าป้อม
        const g2 = new T.Group(), w = p.w || 2.6, d = p.d || 3, h = p.h || 2.7, A = (geo, m, x, y, z, rx, rz) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; if (rz) o.rotation.z = rz; g2.add(o); return o; };
        A(B(w, h, d), L(p.color || '#f1f0ec'), 0, h / 2, 0); A(B(w + 0.06, 0.25, d + 0.06), L('#cfcac0'), 0, 0.12, 0);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) A(B(0.14, h, 0.14), L(p.trim || '#8e2b25'), sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05));
        const rise = 0.75, half = d / 2 + 0.45, sl = Math.hypot(half, rise), ang = Math.atan2(rise, half);
        for (const sz of [-1, 1]) A(B(w + 0.7, 0.07, sl), L(p.roof || '#6e4a36', { side: T.DoubleSide }), 0, h + rise / 2 + 0.05, sz * half / 2, sz * ang);
        A(B(w + 0.72, 0.18, 0.12), L(p.trim || '#8e2b25'), 0, h + 0.02, d / 2 + 0.42); A(B(w + 0.72, 0.18, 0.12), L(p.trim || '#8e2b25'), 0, h + 0.02, -d / 2 - 0.42);
        for (const sx of [-1, 1]) { const gb = new T.Shape([new T.Vector2(-half, 0), new T.Vector2(half, 0), new T.Vector2(0, rise)]); const m = new T.Mesh(new T.ShapeGeometry(gb), L('#e9e6df', { side: T.DoubleSide })); m.rotation.y = Math.PI / 2; m.position.set(sx * w / 2, h + 0.05, 0); g2.add(m); }
        for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) A(B(0.02, 0.2, 0.2), L('#b9c6cc'), w / 2 + 0.01, h - 0.7 - i * 0.23, -0.45 + k * 0.23);   // บล็อกแก้ว (ด้าน +x)
        A(B(0.02, 0.5, 0.6), L('#c9cfd2'), w / 2 + 0.01, h - 0.55, 0.85);                                           // ช่องระบายอากาศ
        A(B(0.9, 2.0, 0.04), L('#9a5a3c'), 0.2, 1.0, d / 2 + 0.01);                                                // ประตู (ด้านหน้า)
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'valves') {            // ชุดวาล์ว/ท่อจ่ายน้ำบนแท่นปูน (ประตูน้ำตัวฟ้า พวงมาลัยแดง-เหลือง ท่อดำตั้ง) · world · แท่นยาวตามแกน z วัตถุ
        const g2 = new T.Group(), len = p.len || 2.2, A = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g2.add(o); return o; };
        A(B(0.62, 0.36, len), L('#b7b3ab'), 0, 0.18, 0);
        const blue = L('#2f6fb3'), grey = L('#8f979c'), blk = L('#24272a'), pipe = (r, l, m, x, y, z, rx, rz) => { const o = A(new T.CylinderGeometry(r, r, l, 12), m, x, y, z); if (rx) o.rotation.x = rx; if (rz) o.rotation.z = rz; return o; };
        pipe(0.1, len - 0.2, grey, 0, 0.55, 0, Math.PI / 2);
        for (const z of [-len * 0.28, len * 0.12]) { pipe(0.17, 0.32, blue, 0, 0.55, z, Math.PI / 2); pipe(0.05, 0.42, grey, 0, 0.88, z); const hw = new T.Mesh(new T.TorusGeometry(0.14, 0.025, 6, 14), L(z < 0 ? '#e4b52b' : '#c8302c')); hw.rotation.x = Math.PI / 2; hw.position.set(0, 1.1, z); g2.add(hw);
          for (const s of [-1, 1]) pipe(0.2, 0.05, grey, 0, 0.55, z + s * 0.18, Math.PI / 2); }
        pipe(0.08, 1.15, blk, 0, 1.12, -len / 2 + 0.25); pipe(0.08, 0.5, blk, 0, 1.68, -len / 2 + 0.5, 0, Math.PI / 2 * 0); A(B(0.12, 0.12, 0.45), blk, 0, 1.7, -len / 2 + 0.45);
        pipe(0.12, 0.6, grey, 0, 0.3, len / 2 - 0.1);
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'plumeria') {          // ต้นลีลาวดี (กิ่งแตกง่าม ใบเป็นกระจุกปลายกิ่ง ดอกขาว) · world
        const s = p.s || 1, bark = L('#8c8378'), leaf = L('#3f6f34'), leaf2 = L('#4c7d3c'), fl = L('#fbfaf2'), fc = L('#f2d35a');
        const br = (x0, y0, z0, x1, y1, z1, r) => { const v = new T.Vector3(x1 - x0, y1 - y0, z1 - z0), l = v.length(), m = new T.Mesh(new T.CylinderGeometry(r * 0.75, r, l, 7), bark); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); grp.add(m); };
        br(p.x, 0, p.z, p.x, 1.4 * s, p.z, 0.16 * s);
        const tips = [[1.5, 3.0, 0.3], [-1.3, 3.2, 0.6], [0.4, 3.6, -1.4], [-0.5, 3.4, 1.5], [1.1, 3.9, 1.2], [-1.2, 3.8, -0.9], [0.2, 4.2, 0.1]];
        tips.forEach((t, i) => { const tx = p.x + t[0] * s, ty = t[1] * s, tz = p.z + t[2] * s; br(p.x, 1.4 * s, p.z, tx, ty, tz, 0.09 * s);
          for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + i, lf = new T.Mesh(new T.ConeGeometry(0.16 * s, 0.85 * s, 4), k % 2 ? leaf : leaf2); lf.position.set(tx + Math.cos(a) * 0.38 * s, ty + 0.12 * s, tz + Math.sin(a) * 0.38 * s); lf.rotation.z = Math.cos(a) * 1.1; lf.rotation.x = -Math.sin(a) * 1.1; grp.add(lf); }
          for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + i * 0.7, f = new T.Mesh(new T.IcosahedronGeometry(0.08 * s, 0), fl); f.position.set(tx + Math.cos(a) * 0.14 * s, ty + 0.35 * s + (k % 2) * 0.08 * s, tz + Math.sin(a) * 0.14 * s); grp.add(f); }
          const c = new T.Mesh(new T.IcosahedronGeometry(0.05 * s, 0), fc); c.position.set(tx, ty + 0.42 * s, tz); grp.add(c); });
      } else if (p.type === 'barriers') {          // แบริเออร์พลาสติกใส่น้ำ (สลับแดง-ขาว) ตามเส้น · pts พิกัดจริง
        const pts = p.pts.map(q => toF(q[0], q[1])), red = L(p.c1 || '#d8342c'), wh = L(p.c2 || '#f2f2ef'); let k = 0;
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
          for (let d = 0.6; d < len; d += 1.25, k++) { const x = a[0] + (b[0] - a[0]) * d / len, z = a[1] + (b[1] - a[1]) * d / len, m = k % 2 ? wh : red;
            add(B(0.55, 0.5, 1.15), m, x, 0.25, z, ang); add(B(0.32, 0.38, 1.0), m, x, 0.69, z, ang); } }
      } else if (p.type === 'crane') {             // ปั้นจั่นตีนตะขาบ (งานก่อสร้าง): ฐาน + ห้องคนขับ + บูมโครงถักเอียง + สลิงห้อยตะขอ · world · rot = ทิศที่บูมชี้
        const g2 = new T.Group(), Lb = p.len || 26, ang = (p.angle || 62) * Math.PI / 180, org = L('#d4561f'), dk = L('#2b2d30'), A = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g2.add(o); return o; };
        for (const sx of [-1.5, 1.5]) A(B(1.0, 1.0, 6.2), dk, sx, 0.5, 0);
        A(B(3.6, 0.9, 4.2), org, 0, 1.45, -0.4); A(B(1.7, 2.0, 2.0), L('#e0e2e2'), 1.0, 2.9, 0.9); A(B(3.2, 1.6, 1.8), org, 0, 2.7, -2.0);
        const boom = new T.Group(); boom.position.set(0, 2.4, 1.2); boom.rotation.x = -(Math.PI / 2 - ang); g2.add(boom);
        for (const sx of [-0.35, 0.35]) for (const sy of [-0.35, 0.35]) { const r = new T.Mesh(B(0.1, 0.1, Lb), org); r.position.set(sx, sy, Lb / 2); boom.add(r); }
        for (let d = 0.8; d < Lb; d += 1.6) { const c = new T.Mesh(B(0.8, 0.06, 0.06), org); c.position.set(0, 0.35, d); boom.add(c); const c2 = new T.Mesh(B(0.06, 0.8, 0.06), org); c2.position.set(0.35, 0, d + 0.8); boom.add(c2); }
        const tipY = 2.4 + Math.cos(Math.PI / 2 - ang) * 0 + Math.sin(ang) * Lb, tipZ = 1.2 + Math.cos(ang) * Lb, hookY = Math.max(3, tipY - (p.drop || 12));
        const pv = [new T.Vector3(0, tipY, tipZ), new T.Vector3(0, hookY, tipZ)]; g2.add(new T.Line(new T.BufferGeometry().setFromPoints(pv), new T.LineBasicMaterial({ color: '#222' })));
        A(B(0.5, 0.6, 0.5), L('#e3b53c'), 0, hookY - 0.3, tipZ);
        g2.position.set(p.x, p.y || 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'hoarding') {          // รั้วชั่วคราวงานก่อสร้าง: แผ่นเหล็กลูกฟูกสีเทา + โครงเสา/คานสีแดง · pts พิกัดจริง
        const pts = p.pts.map(q => toF(q[0], q[1])), h = p.h || 2.4, sheet = L(p.color || '#c9ced1'), rib = L('#b3b9bd'), fr = L(p.frame || '#c0392b'), sp = p.span || 2.4;
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
          add(B(0.05, h, len), sheet, mx, h / 2, mz, ang);
          for (let d = 0.25; d < len; d += 0.5) { const nx = uz * 0.035, nz = -ux * 0.035; for (const sd of [-1, 1]) add(B(0.03, h - 0.1, 0.12), rib, a[0] + ux * d + nx * sd, h / 2, a[1] + uz * d + nz * sd, ang); }
          for (const yy of [0.12, h - 0.06]) add(B(0.12, 0.12, len), fr, mx, yy, mz, ang);
          for (let d = 0; d <= len + 0.01; d += sp) add(B(0.14, h + 0.1, 0.14), fr, a[0] + ux * d, (h + 0.1) / 2, a[1] + uz * d, ang); }
      } else if (p.type === 'footbridge') {        // สะพานลอยคนข้าม (พื้นคอนกรีต + ราวเหล็ก + เสาตอม่อ) · a, b = ปลายสะพาน [ตอ., เหนือ] · stairs = [{ at: 'a'|'b', dir: ทิศที่บันไดลง (องศา), run }]
        const A0 = toF(p.a[0], p.a[1]), B0 = toF(p.b[0], p.b[1]), h = p.h || 5.6, w = p.w || 2.2, len = Math.hypot(B0[0] - A0[0], B0[1] - A0[1]), ang = Math.atan2(B0[0] - A0[0], B0[1] - A0[1]);
        const conc = L('#d9d6cf'), concD = L('#bdb9b1'), rail = L(p.rail || '#a7adb1'), ux = (B0[0] - A0[0]) / len, uz = (B0[1] - A0[1]) / len, nx = uz, nz = -ux;
        add(B(w, 0.25, len + 1.2), conc, (A0[0] + B0[0]) / 2, h, (A0[1] + B0[1]) / 2, ang); add(B(w * 0.7, 0.75, len + 1.2), concD, (A0[0] + B0[0]) / 2, h - 0.5, (A0[1] + B0[1]) / 2, ang);
        for (const sd of [-1, 1]) { add(B(0.06, 0.06, len + 1.2), rail, (A0[0] + B0[0]) / 2 + nx * sd * w / 2, h + 1.15, (A0[1] + B0[1]) / 2 + nz * sd * w / 2, ang); add(B(0.04, 0.04, len + 1.2), rail, (A0[0] + B0[0]) / 2 + nx * sd * w / 2, h + 0.6, (A0[1] + B0[1]) / 2 + nz * sd * w / 2, ang);
          for (let d = -0.6; d <= len + 0.6; d += 1.5) add(B(0.06, 1.15, 0.06), rail, A0[0] + ux * d + nx * sd * w / 2, h + 0.6, A0[1] + uz * d + nz * sd * w / 2); }
        const piers = [0, len]; if (len > 14) piers.push(len / 2);
        for (const d of piers) add(B(0.7, h - 0.8, 0.7), concD, A0[0] + ux * d, (h - 0.8) / 2, A0[1] + uz * d);
        for (const st of p.stairs || []) {
          const P0 = st.at === 'b' ? B0 : A0, th = (st.dir || 0) * Math.PI / 180, dv = toF(Math.sin(th), Math.cos(th)), run = st.run || h / 0.17 * 0.3, n = Math.round(h / 0.17), sa = Math.atan2(dv[0], dv[1]), off = st.off || 0;
          const ox = P0[0] + nx * 0 + dv[0] * 1.0 + (st.side || 0) * nx, oz = P0[1] + dv[1] * 1.0 + (st.side || 0) * nz;
          add(B(w + 0.3, 0.25, 2.0), conc, P0[0] + dv[0] * 0.5, h, P0[1] + dv[1] * 0.5, sa);                               // ชานพัก
          for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, yy = h - (k + 0.5) * h / n; add(B(w, h / n + 0.04, run / n + 0.02), conc, ox + dv[0] * run * t, yy - (h / n) / 2, oz + dv[1] * run * t, sa); }
          const sl = Math.hypot(h, run), sla = Math.atan2(h, run);
          for (const sd of [-1, 1]) { const m = add(B(0.06, 0.06, sl), rail, ox + dv[0] * run / 2 + Math.cos(sa) * sd * w / 2, h / 2 + 1.0, oz + dv[1] * run / 2 - Math.sin(sa) * sd * w / 2, 0); m.rotation.order = 'YXZ'; m.rotation.y = sa; m.rotation.x = sla;
            const m2 = add(B(0.18, 0.5, sl), concD, ox + dv[0] * run / 2 + Math.cos(sa) * sd * (w / 2 + 0.05), h / 2 + 0.05, oz + dv[1] * run / 2 - Math.sin(sa) * sd * (w / 2 + 0.05), 0); m2.rotation.order = 'YXZ'; m2.rotation.y = sa; m2.rotation.x = sla; }
          add(B(0.5, h * 0.5, 0.5), concD, ox + dv[0] * run * 0.5, h * 0.25, oz + dv[1] * run * 0.5);                // เสารับบันได
        }
      } else if (p.type === 'chainlink') {         // รั้วตาข่ายถัก (เสาเหล็กกัลวาไนซ์ + ราวบน + ตาข่ายโปร่ง) บนกำแพงบล็อกเตี้ย · pts พิกัดจริง
        const pts = p.pts.map(q => toF(q[0], q[1])), h = p.h || 2.0, ph = p.plinth != null ? p.plinth : 0.6, galv = L('#b5bbbf'), wallM = L(p.wall || '#9c9d97');
        if (!buildProps._mesh) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = 'rgba(150,158,162,0.95)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke(); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; buildProps._mesh = t; }
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
          if (ph > 0) { add(B(0.2, ph, len), wallM, mx, ph / 2, mz, ang); add(B(0.24, 0.06, len + 0.04), L('#b3b4ae'), mx, ph + 0.03, mz, ang); }
          const tx = buildProps._mesh.clone(); tx.needsUpdate = true; tx.repeat.set(len / 0.12, (h - ph) / 0.12);
          const m = add(new T.PlaneGeometry(len, h - ph), new T.MeshBasicMaterial({ map: tx, transparent: true, side: T.DoubleSide, depthWrite: false }), mx, ph + (h - ph) / 2, mz, ang + Math.PI / 2); void m;
          const top = add(new T.CylinderGeometry(0.025, 0.025, len, 6), galv, mx, h, mz, 0); top.rotation.order = 'YXZ'; top.rotation.y = ang; top.rotation.x = Math.PI / 2;
          for (let d = 0; d <= len + 0.01; d += p.span || 2.5) add(new T.CylinderGeometry(0.035, 0.035, h + 0.1, 8), galv, a[0] + (b[0] - a[0]) * d / len, (h + 0.1) / 2, a[1] + (b[1] - a[1]) * d / len); }
      } else if (p.type === 'lampRound') {         // เสาไฟสนามหัวกลม (โคมทรงจาน)
        const h = p.h || 3.3; add(new T.CylinderGeometry(0.05, 0.07, h, 10), L('#9ea5a9'), p.x, h / 2, p.z);
        add(new T.CylinderGeometry(0.46, 0.4, 0.14, 18), L('#d8d8d3'), p.x, h + 0.05, p.z); add(new T.SphereGeometry(0.47, 18, 6, 0, 6.283, 0, 0.6), L('#e2e2de'), p.x, h + 0.02, p.z);
        add(new T.CylinderGeometry(0.3, 0.3, 0.03, 16), new T.MeshLambertMaterial({ color: '#fff7dc', emissive: '#fff1c4', emissiveIntensity: 0.3 }), p.x, h - 0.03, p.z);
      } else if (p.type === 'casuarina') {         // ต้นสนทะเล (ทรงกรวยสูง ใบฝอยห้อยลู่ สีเขียวเข้ม)
        const s = p.s || 1, bark = L('#6d5a48'), cols = [L('#3c5a37'), L('#46663d'), L('#355130')];
        add(new T.CylinderGeometry(0.1 * s, 0.2 * s, 4.5 * s, 7), bark, p.x, 2.25 * s, p.z);
        const lv = [[1.9, 2.4, 2.6], [1.7, 2.2, 4.3], [1.45, 2.0, 5.8], [1.15, 1.9, 7.1], [0.8, 1.7, 8.3], [0.45, 1.4, 9.3]];
        lv.forEach(([r, hh, y], i) => { const k = hash(Math.round(p.x * 13 + p.z * 7) + i * 31); const m = add(new T.ConeGeometry(r * s * (0.9 + k * 0.25), hh * s, 7), cols[i % 3], p.x + (k - 0.5) * 0.5 * s, y * s, p.z + (hash(i * 17 + Math.round(p.z)) - 0.5) * 0.5 * s); m.rotation.y = k * 6; });
      } else if (p.type === 'lattice') {           // เสาโครงเหล็กสื่อสาร (ขา 4 ต้น เอียงสอบ + ค้ำ X + จานสายอากาศ + ตู้อุปกรณ์ที่ฐาน)
        const h = p.h || 36, b0 = (p.base || 3.2) / 2, b1 = 0.55, galv = L('#bcc2c6'), lm = new T.LineBasicMaterial({ color: '#a9b0b4' });
        const half = y => b0 + (b1 - b0) * y / h, cn = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        const br = (x0, y0, z0, x1, y1, z1, r) => { const v = new T.Vector3(x1 - x0, y1 - y0, z1 - z0), l = v.length(), m = new T.Mesh(new T.CylinderGeometry(r, r, l, 6), galv); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); grp.add(m); };
        const cr = Math.cos(ry), sr = Math.sin(ry), W = (lx, lz) => [p.x + lx * cr + lz * sr, p.z - lx * sr + lz * cr];
        for (const [sx, sz] of cn) { const [ax, az] = W(sx * b0, sz * b0), [bx, bz] = W(sx * b1, sz * b1); br(ax, 0, az, bx, h, bz, 0.09); }
        const pv = [], step = 3.2;
        for (let y = 0; y < h - 0.1; y += step) { const y2 = Math.min(h, y + step), h1 = half(y), h2 = half(y2);
          for (let i = 0; i < 4; i++) { const [s1x, s1z] = cn[i], [s2x, s2z] = cn[(i + 1) % 4];
            const A1 = W(s1x * h1, s1z * h1), B1 = W(s2x * h1, s2z * h1), A2 = W(s1x * h2, s1z * h2), B2 = W(s2x * h2, s2z * h2);
            pv.push(A1[0], y, A1[1], B2[0], y2, B2[1], B1[0], y, B1[1], A2[0], y2, A2[1], A1[0], y, A1[1], B1[0], y, B1[1]); } }
        const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pv, 3)); grp.add(new T.LineSegments(lg, lm));
        for (const yy of [h - 0.3, h - 6]) { const hh = half(yy) + 0.5; add(B(hh * 2, 0.08, hh * 2), galv, p.x, yy, p.z, ry); }
        for (let i = 0; i < 6; i++) { const a = ry + i * Math.PI / 3, hh = half(h - 2) + 0.35; add(B(0.32, 2.2, 0.12), L('#e9ebec'), p.x + Math.sin(a) * hh, h - 2, p.z + Math.cos(a) * hh, a); }
        { const a = ry + 0.6, hh = half(h - 7) + 0.4, d = add(new T.CylinderGeometry(0.45, 0.45, 0.25, 16), L('#f1f2f2'), p.x + Math.sin(a) * hh, h - 7, p.z + Math.cos(a) * hh); d.rotation.order = 'YXZ'; d.rotation.y = a; d.rotation.x = Math.PI / 2; }
        add(new T.CylinderGeometry(0.04, 0.04, 3, 6), galv, p.x, h + 1.5, p.z);
        if (p.huts !== false) { for (const [lx, lz] of [[-1.2, 2.3], [0.9, 2.3]]) { const [x, z] = W(lx, lz); add(B(1.1, 1.7, 0.8), L('#eef0f0'), x, 0.85 + 0.25, z, ry); add(B(1.3, 0.25, 1.0), L('#c9c6bf'), x, 0.12, z, ry); } }
      } else if (p.type === 'waterTower') {        // หอถังสูงสีชมพู: โครงเสา 4 ต้น + คานรัดทุกชั้น + บันไดลิง + ถังทรงกรวยหัวกลับ (แถบขาว) + ราวกันตก
        const h = p.h || 22, c = (p.col || 3.6) / 2, pink = L(p.color || '#e3a6d8'), pinkD = L('#cf8fc4'), wh = L('#f1ecf1'), blueP = L('#2f5fb3');
        const cr = Math.cos(ry), sr = Math.sin(ry), W = (lx, lz) => [p.x + lx * cr + lz * sr, p.z - lx * sr + lz * cr];
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, z] = W(sx * c, sz * c); add(B(0.55, h, 0.55), pink, x, h / 2, z, ry); }
        for (let y = 4.5; y < h; y += 4.4) { for (const [ax, az, bx, bz] of [[-c, -c, c, -c], [c, -c, c, c], [c, c, -c, c], [-c, c, -c, -c]]) { const [x1, z1] = W(ax, az), [x2, z2] = W(bx, bz); add(B(0.35, 0.45, Math.hypot(x2 - x1, z2 - z1)), pinkD, (x1 + x2) / 2, y, (z1 + z2) / 2, Math.atan2(x2 - x1, z2 - z1)); }
          const hh = c + 0.55; add(B(hh * 2 + 0.6, 0.12, 0.9), L('#e8b8de'), ...(() => { const [x, z] = W(0, -hh); return [x, y + 0.3, z]; })(), ry);   // ชานพักบันได
          const [rx, rz] = W(0, -hh - 0.42); add(B(hh * 2 + 0.6, 0.05, 0.05), L('#f4f4f4'), rx, y + 1.25, rz, ry); }
        { const [x, z] = W(0.35, 0); add(new T.CylinderGeometry(0.22, 0.22, h + 1, 10), blueP, x, (h + 1) / 2, z); const [x2, z2] = W(-0.4, 0.2); add(new T.CylinderGeometry(0.16, 0.16, h + 1, 10), blueP, x2, (h + 1) / 2, z2); }
        { const [x, z] = W(-c - 0.45, -0.6); for (let y = 0.3; y < h; y += 0.32) add(B(0.45, 0.04, 0.04), L('#f2f2f2'), x, y, z, ry); for (const d of [-0.22, 0.22]) { const [x3, z3] = W(-c - 0.45 + d * 0, -0.6 + d); add(B(0.04, h, 0.04), L('#f2f2f2'), x3, h / 2, z3, ry); } }
        const R1 = p.r || 4.3;
        add(new T.CylinderGeometry(c + 0.6, c + 0.6, 0.5, 8), pinkD, p.x, h + 0.25, p.z, ry + Math.PI / 8);
        add(new T.CylinderGeometry(R1, c + 0.5, 4.2, 8), pink, p.x, h + 0.5 + 2.1, p.z, ry + Math.PI / 8);
        add(new T.CylinderGeometry(R1 + 0.05, R1 + 0.05, 2.6, 8), wh, p.x, h + 4.7 + 1.3, p.z, ry + Math.PI / 8);
        add(new T.CylinderGeometry(R1 * 0.75, R1 + 0.3, 1.0, 8), pink, p.x, h + 7.3 + 0.5, p.z, ry + Math.PI / 8);
        add(new T.CylinderGeometry(0.5, R1 * 0.75, 0.6, 8), pinkD, p.x, h + 8.3 + 0.3, p.z, ry + Math.PI / 8);
        for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; add(B(0.05, 1.0, 0.05), L('#f5f5f5'), p.x + Math.cos(a) * (R1 + 0.25), h + 8.3 + 0.5 - 0.5, p.z + Math.sin(a) * (R1 + 0.25)); }
        add(new T.TorusGeometry(R1 + 0.25, 0.03, 4, 32), L('#f5f5f5'), p.x, h + 8.75, p.z).rotation.x = Math.PI / 2;
      } else if (p.type === 'mainValve') {         // จุดแยกน้ำ: ท่อเมนเหล็กฟ้าเหนือดิน + ประตูน้ำ + วาล์วระบายอากาศ + ข้องอลงดิน + ราวเหล็กล้อม + มิเตอร์น้ำ
        const g2 = new T.Group(), A = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g2.add(o); return o; };
        const blue = L('#2c7fd4'), blueD = L('#2369b4'), conc = L('#c3bfb6'), rust = L('#8d5a3d'), len = p.len || 6, r = p.r || 0.2, y0 = 0.75;
        const pipeX = (x0, x1, rr, m) => { const o = A(new T.CylinderGeometry(rr, rr, x1 - x0, 14), m, (x0 + x1) / 2, y0, 0); o.rotation.z = Math.PI / 2; return o; };
        pipeX(-len / 2 + 0.6, len / 2, r, blue);
        for (const x of [-len / 2 + 1.2, -0.6, 0.7, len / 2 - 0.4]) { const f = A(new T.CylinderGeometry(r + 0.08, r + 0.08, 0.07, 14), blueD, x, y0, 0); f.rotation.z = Math.PI / 2; }
        for (const x of [-0.9, len / 2 - 1.0]) A(B(0.35, y0 - r, 0.4), conc, x, (y0 - r) / 2, 0);
        A(B(0.6, 0.75, 0.55), blue, 0.05, y0, 0); A(new T.CylinderGeometry(0.05, 0.05, 0.6, 8), L('#555c62'), 0.05, y0 + 0.65, 0);
        A(B(0.62, 0.32, 0.36), blue, 0.05, y0 + 0.6, 0); A(new T.CylinderGeometry(0.12, 0.12, 0.25, 10), blueD, 0.05, y0 + 0.88, 0); A(new T.CylinderGeometry(0.03, 0.03, 0.4, 6), blueD, 0.05, y0 + 1.15, 0);
        const el = A(new T.CylinderGeometry(r, r, 1.4, 14), L('#2a2d30'), -len / 2 + 0.35, y0 - 0.45, 0); el.rotation.z = -0.75;   // ข้องอเคลือบดำ ลงดิน
        A(new T.SphereGeometry(r * 1.02, 12, 10), blue, -len / 2 + 0.6, y0, 0);
        const W2 = len + 1.2, D2 = 2.5;
        for (const yy of [0.45, 1.0]) { A(B(W2, 0.06, 0.06), rust, 0, yy, -D2 / 2); A(B(W2, 0.06, 0.06), rust, 0, yy, D2 / 2); A(B(0.06, 0.06, D2), rust, -W2 / 2, yy, 0); A(B(0.06, 0.06, D2), rust, W2 / 2, yy, 0); }
        for (let x = -W2 / 2; x <= W2 / 2 + 0.01; x += W2 / 4) for (const z of [-D2 / 2, D2 / 2]) A(B(0.06, 1.05, 0.06), rust, x, 0.52, z);
        A(B(W2, 0.08, D2), conc, 0, 0.04, 0);
        A(B(0.18, 0.1, 0.14), L('#2f86d6'), -W2 / 2 - 0.35, 0.4, -D2 / 2); A(new T.CylinderGeometry(0.03, 0.03, 0.8, 8), L('#9aa1a6'), -W2 / 2 - 0.35, 0.4, -D2 / 2);   // มิเตอร์น้ำ (ต่อแยกเข้าตู้วัด)
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'guardrail') {         // ราวกันอันตรายเหล็กลูกฟูก (W-beam) + เสาทุก 2 ม. ตามเส้น · pts พิกัดจริง
        const pts = p.pts.map(q => toF(q[0], q[1])), gm = L('#c7ccd0'), pm = L('#9aa1a6'), h = p.h || 0.72;
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
          add(B(0.07, 0.34, len + 0.06), gm, (a[0] + b[0]) / 2, h, (a[1] + b[1]) / 2, ang);
          for (let d = 0; d <= len + 0.01; d += 2) add(B(0.13, h + 0.1, 0.13), pm, a[0] + (b[0] - a[0]) * d / len, (h + 0.1) / 2, a[1] + (b[1] - a[1]) * d / len, ang); }
      } else if (p.type === 'powerline') {         // เสาไฟฟ้าคอนกรีต + คอน + สายไฟ (หย่อน) ตามเส้น · pts พิกัดจริง
        const pts = p.pts.map(q => toF(q[0], q[1])), h = p.h || 10, conc = L('#b8b6b0'), wireM = new T.LineBasicMaterial({ color: '#2a2a2a' }), tops = [];
        for (const q of pts) { add(new T.CylinderGeometry(0.13, 0.2, h, 8), conc, q[0], h / 2, q[1]); tops.push(q); }
        for (let i = 0; i < tops.length; i++) { const a = tops[i], b = tops[Math.min(i + 1, tops.length - 1)], ang = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2;
          for (const yy of [h - 0.4, h - 1.6]) add(B(0.1, 0.12, 2.2), L('#6b6b66'), a[0], yy, a[1], ang); }
        for (let i = 0; i < tops.length - 1; i++) { const a = tops[i], b = tops[i + 1], ang = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2, ox = Math.sin(ang), oz = Math.cos(ang);
          for (const [yy, off] of [[h - 0.35, -0.9], [h - 0.35, 0], [h - 0.35, 0.9], [h - 1.55, -0.8], [h - 1.55, 0.8], [h - 2.6, 0], [h - 3.0, 0.3]]) {
            const pv = []; for (let k = 0; k <= 12; k++) { const t = k / 12, sag = 4 * t * (1 - t) * (0.5 + Math.abs(off) * 0.1); pv.push(new T.Vector3(a[0] + (b[0] - a[0]) * t + ox * off, yy - sag, a[1] + (b[1] - a[1]) * t + oz * off)); }
            grp.add(new T.Line(new T.BufferGeometry().setFromPoints(pv), wireM)); } }
      } else if (p.type === 'barrierArm') {        // ไม้กั้นรถ (ตู้มอเตอร์ + แขนลายแดงขาว) · พิกัดวัตถุ: แขนยื่นไปทาง +x ยาว len
        const g2 = new T.Group(), len = p.len || 5;
        const bx = new T.Mesh(B(0.45, 1.0, 0.45), L('#e6b422')); bx.position.y = 0.5; g2.add(bx);
        for (let i = 0; i < Math.round(len / 0.5); i++) { const sgm = new T.Mesh(B(0.5, 0.09, 0.09), L(i % 2 ? '#c8202a' : '#f5f5f5')); sgm.position.set(0.25 + i * 0.5, 0.9, 0); g2.add(sgm); }
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'cones') {             // กรวยจราจร · pts พิกัดจริง
        for (const q of p.pts) { const [fx, fz] = toF(q[0], q[1]); add(new T.ConeGeometry(0.18, 0.7, 10), L('#f26a1b'), fx, 0.42, fz); add(new T.CylinderGeometry(0.135, 0.15, 0.1, 10), L('#f4f4f4'), fx, 0.45, fz); add(B(0.4, 0.06, 0.4), L('#2a2a2a'), fx, 0.03, fz); }
      } else if (p.type === 'lamp2') {             // เสาไฟถนนสูง โคมคู่ · พิกัดวัตถุ
        const h = p.h || 9; add(new T.CylinderGeometry(0.09, 0.14, h, 8), L('#a7adb2'), p.x, h / 2, p.z);
        for (const sx of [-1, 1]) { add(B(1.6, 0.08, 0.08), L('#a7adb2'), p.x + sx * 0.8 * Math.cos(ry), h - 0.2, p.z - sx * 0.8 * Math.sin(ry), ry); add(B(0.6, 0.15, 0.3), new T.MeshLambertMaterial({ color: '#f1f1ec', emissive: '#fff1c4', emissiveIntensity: 0.2 }), p.x + sx * 1.6 * Math.cos(ry), h - 0.3, p.z - sx * 1.6 * Math.sin(ry), ry); }
      } else if (p.type === 'shrubs') {            // พุ่มไม้กลมเตี้ยเรียงตามเส้น · pts พิกัดจริง
        const pts = p.pts.map(q => toF(q[0], q[1])), gap = p.gap || 2.2; let k = 0;
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (let d = gap / 2; d < len; d += gap, k++) { const r = 0.55 + hash(k * 17 + 3) * 0.3; add(new T.IcosahedronGeometry(r, 0), L(hash(k * 5) < 0.5 ? '#3f8a3a' : '#4f9a40'), a[0] + (b[0] - a[0]) * d / len, (p.y || 0) + r * 0.8, a[1] + (b[1] - a[1]) * d / len);
            if (p.flowers && hash(k * 11) < 0.6) add(new T.IcosahedronGeometry(0.16, 0), L(['#e8457c', '#f2c230', '#f07c2b'][k % 3]), a[0] + (b[0] - a[0]) * d / len + 0.25, (p.y || 0) + r * 1.45, a[1] + (b[1] - a[1]) * d / len); } }
      } else if (p.type === 'flag') {              // เสาธง (ธงชาติไทย / ธงเหลือง)
        const h = p.h || 6; add(new T.CylinderGeometry(0.05, 0.07, h, 8), L('#d9d9d6'), p.x, h / 2, p.z);
        const fc = document.createElement('canvas'); fc.width = 60; fc.height = 40; const g = fc.getContext('2d');
        if (p.kind === 'yellow') { g.fillStyle = '#f2c230'; g.fillRect(0, 0, 60, 40); }
        else { const st = ['#a51931', '#f4f5f8', '#2d2a4a', '#2d2a4a', '#f4f5f8', '#a51931']; [0, 1, 2, 2, 3, 4].forEach((c, i) => { g.fillStyle = ['#a51931', '#f4f5f8', '#2d2a4a', '#f4f5f8', '#a51931'][c]; g.fillRect(0, i * 40 / 6, 60, 40 / 6 + 0.5); }); void st; }
        const fm = new T.MeshBasicMaterial({ map: new T.CanvasTexture(fc), side: T.DoubleSide });
        const fl = add(new T.PlaneGeometry(1.5, 1.0), fm, p.x + 0.78 * Math.cos(ry), h - 0.6, p.z - 0.78 * Math.sin(ry), ry); void fl;
      } else if (p.type === 'pylon') {             // เสาป้ายร้านสะดวกซื้อ (เสาสูง + กล่องป้าย)
        const h = p.h || 7.5, g2 = new T.Group();
        const pole = new T.Mesh(B(0.35, h, 0.35), L('#9aa0a5')); pole.position.y = h / 2; g2.add(pole);
        const bx = new T.Mesh(B(2.0, 2.0, 0.4), L('#f4f4f2')); bx.position.y = h + 0.6; g2.add(bx);
        for (const sz of [-0.21, 0.21]) { const fc = new T.Mesh(new T.PlaneGeometry(1.9, 1.9), new T.MeshBasicMaterial({ map: signTexture(T, p.text || '7-ELEVEN', null, '#1c7a45', '#ffffff'), side: T.DoubleSide })); fc.position.set(0, h + 0.6, sz); if (sz < 0) fc.rotation.y = Math.PI; g2.add(fc); }
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'shop') {              // ร้านค้าชั้นเดียว (หน้ากระจก + ป้ายบนชายคา) ด้านหน้า = +z ของวัตถุ
        const g2 = new T.Group(), w = p.w || 8, d = p.d || 8, h = p.h || 4;
        const bd = new T.Mesh(B(w, h, d), L(p.color || '#f2f1ec')); bd.position.y = h / 2; g2.add(bd);
        const gl = new T.Mesh(B(w - 1.2, h - 1.4, 0.1), new T.MeshLambertMaterial({ color: '#7fa6b3', transparent: true, opacity: 0.85 })); gl.position.set(0, (h - 1.4) / 2 + 0.1, d / 2 + 0.03); g2.add(gl);
        const sg = new T.Mesh(new T.PlaneGeometry(w - 0.6, 0.8), new T.MeshBasicMaterial({ map: signTexture(T, p.text || 'SHOP', null, p.fg || '#1c7a45', p.bg || '#ffffff'), side: T.DoubleSide })); sg.position.set(0, h - 0.5, d / 2 + 0.06); g2.add(sg);
        const rf = new T.Mesh(B(w + 0.6, 0.25, d + 0.6), L('#cfccc4')); rf.position.y = h + 0.1; g2.add(rf);
        const cn = new T.Mesh(B(w + 0.4, 0.15, 1.8), L('#e9e7e1')); cn.position.set(0, h - 1.05, d / 2 + 0.9); g2.add(cn);           // กันสาดหน้าร้าน
        for (const [cx, cc] of [[-0.3, '#f07c2b'], [0, '#1c7a45'], [0.3, '#d6312b']]) { const st = new T.Mesh(B(w + 0.42, 0.12, 0.05), L(cc)); st.position.set(0, h - 1.0 + cx * 0.4, d / 2 + 1.82); g2.add(st); }   // แถบสีขอบกันสาด
        const dr = new T.Mesh(B(1.8, 2.3, 0.08), new T.MeshLambertMaterial({ color: '#cfe0e6', transparent: true, opacity: 0.9 })); dr.position.set(w * 0.25, 1.15, d / 2 + 0.06); g2.add(dr);
        const step = new T.Mesh(B(w, 0.15, 2.2), L('#d8d4cb')); step.position.set(0, 0.075, d / 2 + 1.1); g2.add(step);
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'stairs') {            // บันไดคอนกรีตภายนอก (ราวเหล็ก) ขึ้นไปสูง h ตามทิศ rot ยาว run
        const g2 = new T.Group(), h = p.h || 5, run = p.run || 7, w = p.w || 2, ang = Math.atan2(h, run), sl = Math.hypot(h, run);
        const st2 = new T.Mesh(B(w, 0.35, sl), L('#cfcbc3')); st2.position.set(0, h / 2, run / 2); st2.rotation.x = ang; g2.add(st2);
        for (const sx of [-1, 1]) { const r = new T.Mesh(B(0.05, 0.05, sl), L('#e6e6e2')); r.position.set(sx * w / 2, h / 2 + 1.0, run / 2); r.rotation.x = ang; g2.add(r); }
        const land = new T.Mesh(B(w + 0.4, 0.3, 2), L('#cfcbc3')); land.position.set(0, h, -1); g2.add(land);
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'lift') {              // หอลิฟต์กระจก (สะพานลอย/ทางเชื่อม)
        const w = p.w || 3.6, h = p.h || 10;
        add(B(w, h, w), new T.MeshLambertMaterial({ color: '#5fa3a0', transparent: true, opacity: 0.72 }), p.x, h / 2, p.z, ry);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(B(0.25, h, 0.25), L('#9aa3a8'), p.x + sx * w / 2, h / 2, p.z + sz * w / 2, ry);
        for (let y = 3.3; y < h; y += 3.3) add(B(w + 0.1, 0.2, w + 0.1), L('#9aa3a8'), p.x, y, p.z, ry);
        add(B(w + 0.6, 0.4, w + 0.6), L('#c9cdd0'), p.x, h + 0.2, p.z, ry);
      } else if (p.type === 'gate') {              // ประตูวัง: เสาครีม 2 ต้น + บานเหล็กดัดสีดำ (เปิดเข้าด้านใน) · กว้าง w ตามแกน x ของวัตถุ
        const g2 = new T.Group(), w = p.w || 8, h = p.h || 4, cream = L('#dccaa4'), dark = new T.MeshLambertMaterial({ color: '#1c2023', transparent: true, opacity: 0.6, side: T.DoubleSide });
        for (const sx of [-1, 1]) {
          const pl = new T.Mesh(B(1.0, h, 1.0), cream); pl.position.set(sx * (w / 2 + 0.5), h / 2, 0); g2.add(pl);
          const cp = new T.Mesh(B(1.3, 0.35, 1.3), L('#6b5a45')); cp.position.set(sx * (w / 2 + 0.5), h + 0.17, 0); g2.add(cp);
          const lp = new T.Mesh(new T.SphereGeometry(0.3, 12, 8), new T.MeshLambertMaterial({ color: '#fff3cf', emissive: '#ffe39a', emissiveIntensity: 0.3 })); lp.position.set(sx * (w / 2 + 0.5), h + 0.65, 0); g2.add(lp);
          const leaf = new T.Group(), pan = new T.Mesh(B(w / 2, h - 1.0, 0.06), dark); pan.position.set(-sx * w / 4, (h - 1.0) / 2 + 0.1, 0); leaf.add(pan);
          leaf.position.set(sx * w / 2, 0, 0); leaf.rotation.y = sx * 1.25; g2.add(leaf);
        }
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'guardhouse') {        // ป้อมรักษาการณ์ (ผนังขาว หน้าต่างรอบ หลังคาทรงปั้นหยาเล็ก)
        const w = p.w || 2.6, d = p.d || 2.6, h = p.h || 2.7;
        add(B(w, h, d), L('#f3efe6'), p.x, h / 2, p.z, ry);
        add(B(w + 0.04, 1.0, d + 0.04), L('#3c4a52'), p.x, h - 1.15, p.z, ry);
        add(B(w + 0.8, 0.2, d + 0.8), L('#e8e2d6'), p.x, h + 0.1, p.z, ry);
        const rf = add(new T.ConeGeometry(Math.max(w, d) * 0.85, p.roofH || 1.0, 4), L(p.roof || '#b9532c'), p.x, h + 0.2 + (p.roofH || 1.0) / 2, p.z, ry + Math.PI / 4); void rf;
      } else if (p.type === 'cars') {              // แถวรถจอด · จากจุด (x,z) เรียงตามทิศ rot ทุก gap ม. จำนวน n คัน (ข้ามบางช่อง)
        const cols = ['#f2f2f0', '#c9ccd0', '#1f2328', '#8f969c', '#f2f2f0', '#9a2f2a', '#dcdcd8', '#2c4a7a', '#bfc3c7', '#e8e6e0'], n = p.n || 6, gap = p.gap || 2.7;
        const ux = Math.sin(ry), uz = Math.cos(ry);
        for (let i = 0; i < n; i++) {
          if (hash(i * 7 + (p.seed || 1) * 131) < (p.empty || 0.25)) continue;
          const c = cols[Math.floor(hash(i * 13 + (p.seed || 1) * 977 + 5) * cols.length)], kr = hash(i * 41 + (p.seed || 1) * 313 + 9), g2 = makeCar(c, p.kind || (kr < 0.55 ? 'sedan' : kr < 0.85 ? 'pickup' : 'suv'));
          g2.position.set(p.x + ux * gap * i, 0, p.z + uz * gap * i); g2.rotation.y = ry + Math.PI / 2 + (hash(i * 29 + (p.seed || 1) * 57) < 0.5 ? Math.PI : 0); grp.add(g2);
        }
      } else if (p.type === 'starbucks') {         // ร้านกาแฟชั้นเดียว: หน้ากระจก + หลังคาคลุมระเบียง + ร่ม + ป้ายบนชายคา (ด้านหน้า = +z ของวัตถุ)
        const g2 = new T.Group(), Lg = p.len || 22, D = p.d || 11, H = p.h || 4.2, ov = p.over || 3.2, A = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g2.add(o); return o; };
        A(B(Lg, H, D), L('#5c5852'), 0, H / 2, -D / 2);
        A(B(Lg - 0.8, H - 1.0, 0.12), new T.MeshLambertMaterial({ color: '#2f4d47', transparent: true, opacity: 0.8 }), 0, (H - 1.0) / 2 + 0.1, 0.05);
        for (let x = -Lg / 2 + 0.4; x <= Lg / 2 - 0.3; x += 2.4) A(B(0.1, H - 0.9, 0.18), L('#3b3936'), x, (H - 0.9) / 2, 0.1);
        A(B(Lg + 1, 0.35, D + ov + 0.4), L('#4a4642'), 0, H + 0.15, (ov + 0.4 - D) / 2);
        A(B(Lg + 1, 1.0, 0.25), L('#38342f'), 0, H - 0.1, ov + 0.3);
        const sg = A(new T.PlaneGeometry(13, 0.85), new T.MeshBasicMaterial({ map: signTexture(T, p.text || 'STARBUCKS COFFEE', null, '#ffffff', '#38342f'), side: T.DoubleSide }), 1.5, H - 0.1, ov + 0.44); void sg;
        for (let x = -Lg / 2 + 0.6; x <= Lg / 2; x += 4.4) A(new T.CylinderGeometry(0.11, 0.11, H, 8), L('#cfcfcc'), x, H / 2, ov);
        for (let x = -Lg / 2 + 3; x < Lg / 2 - 2; x += 5.2) {
          A(new T.CylinderGeometry(0.04, 0.04, 2.5, 6), L('#e8e8e4'), x, 1.25, ov * 0.55);
          A(new T.ConeGeometry(1.45, 0.55, 8), L('#1f6b46'), x, 2.55, ov * 0.55);
          A(new T.CylinderGeometry(0.45, 0.45, 0.06, 12), L('#e8e8e4'), x, 0.75, ov * 0.55);
        }
        A(B(Lg, 0.45, 0.3), L('#e6e2da'), 0, 0.22, ov + 0.35);
        const logo = A(new T.CircleGeometry(0.75, 24), new T.MeshBasicMaterial({ color: '#1f6b46', side: T.DoubleSide }), Lg / 2 + 0.02, H - 1.6, -D / 2); logo.rotation.y = Math.PI / 2;
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      } else if (p.type === 'tree') {
        const s = p.s || 1.6, tr = new T.Mesh(new T.CylinderGeometry(0.25 * s, 0.4 * s, 4 * s, 7), L('#6f5236')); tr.position.set(p.x, 2 * s, p.z); grp.add(tr);
        for (const [dx, dy, dz, r] of [[0, 4.8, 0, 2.6], [1.5, 4.2, 0.6, 1.9], [-1.4, 4.4, -0.5, 2.0], [0.3, 5.9, -0.3, 1.8]]) add(new T.IcosahedronGeometry(r * s, 0), L('#4f8d3c'), p.x + dx * s, dy * s, p.z + dz * s);
      } else if (p.type === 'bus') {
        const g2 = new T.Group(); const body = new T.Mesh(B(2.5, 3.1, 11.5), L(p.color || '#f2f2f2')); body.position.y = 1.85; g2.add(body);
        const win = new T.Mesh(B(2.52, 1.0, 10.5), L('#3b4a56')); win.position.set(0, 2.5, 0); g2.add(win);
        const stripe = new T.Mesh(B(2.53, 0.35, 11.4), L('#1f7a4a')); stripe.position.y = 1.35; g2.add(stripe);
        g2.position.set(p.x, 0, p.z); g2.rotation.y = ry; grp.add(g2);
      }
      if (p.liftY) for (let i = nBefore; i < grp.children.length; i++) grp.children[i].position.y += p.liftY;   // วางบนพื้นยก
    }
    return { grp, raise };
  }

  // ── ตำแหน่ง/มุมหัน/ฉากของตู้ที่ยืนยันจากหน้างาน (Street View) ───────────────
  //   yaw = ทิศหน้าตู้ (องศา, 0 = หันลงใต้, 90 = ตะวันออก, -90 = ตะวันตก, 180 = เหนือ) · hide = ลบอาคาร OSM ในรัศมี (ม.) แล้วใช้ฉากที่จัดเองแทน
  //   จัดตาม OSM จริง (ถนน/ทางเท้า/อาคาร) + ภาพ Street View · bld = ปรับรูปแบบอาคาร OSM รายหลัง (id): style shed/pavilion/hospital, h ความสูง, noSign
  //   propYaw = หมุนกรอบของฉากประกอบแยกจากตู้ (เช่น propYaw 180: x = ไปทางตะวันตก, z = ไปทางเหนือ) · camOff = เลื่อนมุมกล้องตอนจบ (องศา)
  //   roadW = ความกว้างถนนจริงราย way id (ม.) · palace = เส้นแบ่งเขตวัง a→b [ตอ., เหนือ] (ม. จากตู้) อาคารฝั่งขวาของเส้นเป็นอาคารเตี้ยสีขาว
  const CAB_FIX = [
    { match: /ศิริราช/, ovtHide: [[[47, -36], [70, -36], [70, 3], [47, 3]]], lat: 13.7594000, lon: 100.4842724, yaw: 180, propYaw: 180, camOff: -25,  // หน้าปลายหลังคาศูนย์อาหารวัดอมรินทร์ ชิดตึก รพ. · ตู้หันหน้าออก ถ.รถไฟ
      bld: { 1549325372: { style: 'modern', h: 9.5, noSign: true },                            // ตึก รพ.
             1549325363: { style: 'shed', h: 2.8, rise: 0.5 },                                   // ศูนย์อาหาร: หลังคาเตี้ยระดับหลังคาตู้ ยาวเกือบถึงตึก รพ.
             320273873: { style: 'glass' } },                                                    // อาคารฝั่งตรงข้าม (ทิศตะวันออกเฉียงเหนือ): ผนังกระจก
      props: [   // กรอบ propYaw 180: x+ = ตะวันตก, z+ = เหนือ · จุดอ้างอิง = ตู้ · ทางเชื่อมลอยฟ้าตาม Street View: บันไดเลื่อน 2 ฝั่ง + หอลิฟต์กระจก + สะพานชั้น 2
        { type: 'skywalk', x: -28.3, z: -1.0, h: 5, hallH: 3.2, escRot: 90, run: 9, escW: 3.2, bridgeRot: -90, len: 12.5, bridgeW: 4, hallW: 5, hallD: 4 },   // ฝั่งตะวันตก: ขึ้นไปทางตะวันออก → สะพานชั้น 2 ข้ามไปฝั่งตะวันออก
        { type: 'skywalk', x: -44.3, z: -1.0, h: 5, hallH: 3.2, escRot: -90, run: 9, escW: 3.2, bridgeRot: 180, len: 1.5, hallW: 5, hallD: 4 },   // ฝั่งตะวันออก: บันไดเลื่อนลงไปทางตะวันออก
        { type: 'lift', x: -35.3, z: -3.6, w: 3.6, h: 10 },                                                                                   // หอลิฟต์กระจกกลางสะพาน
        { type: 'bridge', h: 5, w: 3.5, pts: [[35.3, -5.4], [40.3, -45]] },
        { type: 'modernBox', world: true, x: 58.5, z: -16.5, rot: 0, w: 23, d: 35, h: 11.5 },   // อาคารที่ทางเชื่อมฝั่งตะวันออกต่อเข้า (สถานีไฟฟ้าย่อย) — ทรงสมัยใหม่ สูงตามเส้นที่ผู้ใช้วาด
        { type: 'stairs', world: true, x: 50.2, z: -11, rot: 90, h: 5, run: 7, w: 2.2 },                                                  // บันไดคอนกรีตภายนอกขึ้นทางเชื่อม                                                                   // ทางเดินชั้น 2 จากหอลิฟต์ไปทางใต้ เข้าตึกอดุลยเดชวิกรม
      ] },
    { match: /ศิครินทร์/, lat: 13.6552076, lon: 100.6457107, yaw: 165, propYaw: 165, cabShift: [2.22, -0.59], pipeSide: 1,   // ตู้เลื่อนเข้าในสนาม 2.3 ม. (เดิม 1.4 — ฐานตู้ชิดแนวพุ่มไม้ขอบสนาม ดูเหมือนตกขอบ) · ท่อออกขวา (ฝั่งซอย)
                 // ในเขต รพ. มุมหน้า-ขวาของสนามหญ้ายกสูง ติดซอยข้าง Starbucks · ตู้หันออกถนนลาซาลตรงๆ
      roadW: { 1408375209: 14 },                                                                  // ถ.ลาซาล 4 ช่องจราจร
      bld: { 34584267: { style: 'hospital', h: 13, noSign: true }, 890167774: { h: 5.5 } },   // อาคารข้าง รพ. (ทิศตะวันออก) เป็นอาคารเตี้ย
      props: [   // ทุกชิ้นเป็นพิกัดจริง (ตอ., เหนือ) ม. จากตู้ — สนามหญ้าเป็นสี่เหลี่ยมคางหมู: ขอบหน้าขนานถนนลาซาล ขอบขวาขนานซอย
        { type: 'lawn', h: 0.74, cab: true, wall: '#d7b9a6', pts: [[-1.2, 3.9],[11.8, 0.5],[11.8, -15.5],[-1.2, -15.5]] },
        { type: 'hedgeLine', y: 0.74, h: 1.0, d: 0.9, pts: [[-0.8, 3.7],[-0.8, -15.1]] },                      // แนวพุ่มไม้ริมซอย
        { type: 'hedgeLine', y: 0.74, h: 1.1, d: 1.1, pts: [[6.8, 1.5],[11.4, 0.4]] },                           // พุ่มไม้หน้าสนามฝั่งซ้าย
        { type: 'shrine', world: true, x: 2.3, z: -7.5, s: 1.05, y: 0.74 }, { type: 'shrine', world: true, x: 5.8, z: -10.5, s: 0.8, y: 0.74 },
        { type: 'glass', world: true, liftY: 0.7, x: 27.1, z: -24.1, rot: 0, w: 10.4, h: 4.2, canopy: 5 },
        { type: 'tower', world: true, x: 24.3, z: -63.5, rot: 0, w: 30, d: 18, h: 44, facade: 'apt', color: CFG.cityStyle === 'clean' ? '#eceeee' : '#f4f2ee' },
        { type: 'planter', world: true, liftY: 0.7, x: 19.6, z: -1.1, rot: 14.6, w: 3.0, d: 1.4 },
        { type: 'sign', world: true, liftY: 0.7, x: 19.2, z: -0.1, rot: 14.6, y: 1.6, w: 1.3, h: 1.0, text: 'OUT', sub: '← ทางออก', fg: '#ffffff', bg: '#165c3d', post: true },   // ป้ายทางออก (ตามภาพ: ฝั่งตะวันออกของทางรถ)
        { type: 'sign', world: true, liftY: 0.7, x: 18.6, z: 0.1, rot: 14.6, y: 2.75, w: 0.75, h: 0.75, text: 'H', fg: '#ffffff', bg: '#d62828' },
        { type: 'letterWall', world: true, liftY: 0.7, x: 30.5, z: -3.8, rot: 14.6, w: 15, text: 'SIKARIN' },                                   // ป้าย SIKARIN บนกระบะต้นไม้
        { type: 'curbLine', pts: [[-1.6, 7.3], [12.3, 3.7]] }, { type: 'curbLine', pts: [[18.2, 2.2], [46, -5.0]] },   // ขอบทางเท้าแดง-ขาว
        { type: 'powerline', h: 10, pts: [[-38, 17.3], [-8, 9.6], [22, 1.8], [52, -6.0]] },                        // เสาไฟฟ้า + สายไฟ ริม ถ.ลาซาล
        { type: 'road', w: 7.5, edgeY: true, pts: [[-5.55, 7.5], [-5.55, -29.5]] },                                    // ซอยคั่นระหว่าง รพ. กับร้านสตาร์บัคส์
        { type: 'starbucks', world: true, x: -11.7, z: -7.5, rot: 90, len: 22, d: 11, over: 2.6 },                      // Starbucks (หน้ากระจกหันเข้าซอย)
        { type: 'cars', world: true, x: -39.7, z: -35.5, rot: 90, n: 12, gap: 2.7, seed: 1 },                           // ลานจอดรถหลังร้าน (ตรงป้าย P)
        { type: 'cars', world: true, x: -39.7, z: -42.5, rot: 90, n: 12, gap: 2.7, seed: 2 },
        { type: 'cars', world: true, x: -39.7, z: -49.5, rot: 90, n: 12, gap: 2.7, seed: 3 },
        { type: 'glass', world: true, x: 27.1, z: -23.95, rot: 0, y: 8.2, w: 15, h: 2.6, color: '#fbfbf8' }, { type: 'letters', world: true, x: 27.1, z: -23.7, rot: 0, y: 9.5, w: 14, text: 'โรงพยาบาลศิครินทร์', fg: '#0f8a64' },     // ป้ายตัวอักษรเขียวบนผนังขาวเหนือทางเข้า
        { type: 'sign', world: true, x: 30.9, z: -23.9, rot: 0, y: 5.4, w: 2.6, h: 0.9, text: 'SIKARIN', sub: 'HOSPITAL', fg: '#ffffff', bg: '#1f9a8a' },
        { type: 'cones', liftY: 0.7, pts: [[13.2, 0.0], [17.3, -0.8]] },
        // ── ลานหน้า รพ. ยกสูงจากถนน 70 ซม. (ทางรถเข้า-ออก + โซนตู้) + ทางลาดขึ้นจากถนน + ลานจอดรถหลัง Starbucks ──
        { type: 'slab', h: 0.6799999999999999, wall: '#c8a48a', pts: [[-1.2, 3.9], [48, -8.9], [48, -31.5], [-1.2, -31.5]] },
        { type: 'road', y: 0.7, w: 6.5, pts: [[15.0, -0.3], [15.2, -6.5], [14.6, -12.5], [11.5, -18.5], [5.8, -25], [2.4, -31.2]] },   // ทางรถหลัก (บนลานยก)
        { type: 'road', y: 0.7, w: 5.6, pts: [[47.0, -8.7], [45.5, -3.6], [42, -6.6], [34, -7.6], [24, -7.6], [18.5, -8.6], [15.4, -11]] },   // ทางเข้าฝั่งตะวันออก หลังป้าย SIKARIN
        { type: 'ramp', w: 6.5, a: [15.0, 2.8], b: [15.0, -0.2], ya: 0.05, yb: 0.7 },          // ทางลาดขึ้นจาก ถ.ลาซาล (ทางหลัก)
        { type: 'ramp', w: 5.6, a: [47.3, -5.6], b: [47.1, -8.6], ya: 0.05, yb: 0.7 },          // ทางลาดฝั่งตะวันออก
        { type: 'ramp', w: 6.0, a: [2.0, -31.3], b: [1.6, -38.5], ya: 0.7, yb: 0.05 },                                                 // ทางลาดลงลานจอดด้านหลัง
        { type: 'lot', pts: [[4.5, -31.6], [4.5, -64], [-52, -64], [-52, -1.5], [-18, -1.5], [-18, -19.5], [-1.6, -19.5], [-1.6, -31.6]],
          stalls: [[-41, -32.7, -9, 2.7, 4.8], [-41, -39.1, -9, 2.7, 4.8], [-41, -45.9, -9, 2.7, 4.8], [-41, -52.3, -9, 2.7, 4.8]] },   // ลานจอดรถ (ตามกรอบสีดำ)
      ] },
    { match: /ทหารขนส่ง/, ovtClear: 45,   // อาคาร Overture: ไม่วางในสนามหญ้าหน้าค่าย / ลานจอด ฮ. โชว์ / รอบฉากหน้าประตู
      ovtHide: [[[2.6, -1.5], [109.6, 91.8], [-40.8, 307.8], [-176.1, 261.7], [-147.9, 199.9], [-108.6, 116.8], [-92.4, 92.2], [-55.2, 47.1], [11.4, -8.8]], [[-65.3, -51.5], [-97.4, -29.6], [-138.8, -58.4], [-157.6, -98.5], [-137.3, -109.9], [-79.7, -75.8]]],
     
      extra: { // อาคาร + ต้นไม้ในเขต รร.ทหารขนส่ง ฝั่งตะวันตกของถนนขาเข้า (ผู้ใช้วาดเทียบ Google Earth) · [ชั้น, สูง(ม.), [[ตอ., เหนือ], ...]] จากตู้
        b: [[2,null,[[-223.5,259.2],[-246.8,248.7],[-230.7,212.9],[-207.4,223.4]]],[1,9.0,[[-275.8,231.0],[-340.4,213.9],[-334.3,190.5],[-269.6,207.6]]],[2,null,[[-275.7,158.6],[-298.7,191.9],[-328.0,171.8],[-305.0,138.5]]],[2,null,[[-311.8,145.4],[-289.7,145.4],[-266.9,136.2],[-265.3,135.5],[-265.3,132.4],[-267.6,128.6],[-270.7,124.0],[-279.1,112.6],[-281.4,111.8],[-282.9,111.8],[-301.2,128.6],[-301.9,129.4],[-311.1,143.8]]],[1,9.0,[[-357.4,102.6],[-313.6,68.3],[-290.7,97.7],[-334.5,132.0]]],[1,9.0,[[-245.6,119.6],[-287.6,83.2],[-260.8,52.4],[-218.9,88.8]]],[2,null,[[-314.1,59.2],[-270.7,97.3],[-270.7,54.7],[-285.2,40.2],[-286.7,39.4],[-290.5,39.4],[-292.0,40.2],[-308.0,50.9],[-314.1,57.0]]],[2,null,[[94.4,90.8],[68.2,107.5],[55.0,87.0],[81.3,70.3]]],[1,9.0,[[-203.9,44.0],[-125.9,-30.4],[-89.8,7.5],[-167.8,81.8]]],[2,null,[[-196.6,28.2],[-227.0,46.7],[-236.7,30.7],[-206.3,12.2]]],[1,9.0,[[-266.6,30.5],[-292.1,-1.7],[-249.4,-35.4],[-223.9,-3.2]]],[2,null,[[-144.8,-34.9],[-175.2,-7.2],[-195.0,-28.9],[-164.6,-56.6]]],[1,9.0,[[-254.0,-54.9],[-234.6,-88.5],[-190.9,-63.3],[-210.3,-29.7]]]],
        t: [[-197.5,206.3],[-228.0,198.7],[-220.4,198.7],[-212.8,198.7],[-205.1,198.7],[-189.9,198.7],[-228.0,191.1],[-205.1,191.1],[-197.5,191.1],[-189.9,191.1],[-220.4,183.5],[-205.1,183.5],[-197.5,183.5],[-189.9,183.5],[-220.4,175.8],[-212.8,175.8],[-197.5,175.8],[-189.9,175.8],[-182.3,175.8],[-220.4,168.2],[-212.8,168.2],[-205.1,168.2],[-197.5,168.2],[-189.9,168.2],[-182.3,168.2],[-174.7,168.2],[-167.0,168.2],[-243.2,160.6],[-235.6,160.6],[-228.0,160.6],[-220.4,160.6],[-212.8,160.6],[-205.1,160.6],[-197.5,160.6],[-189.9,160.6],[-182.3,160.6],[-174.7,160.6],[-167.0,160.6],[-235.6,153.0],[-228.0,153.0],[-220.4,153.0],[-212.8,153.0],[-205.1,153.0],[-197.5,153.0],[-189.9,153.0],[-167.0,153.0],[-235.6,145.4],[-220.4,145.4],[-212.8,145.4],[-205.1,145.4],[-197.5,145.4],[-189.9,145.4],[-182.3,145.4],[-174.7,145.4],[-167.0,145.4],[-159.4,145.4],[-228.0,137.7],[-205.1,137.7],[-197.5,137.7],[-189.9,137.7],[-182.3,137.7],[-174.7,137.7],[-167.0,137.7],[-159.4,137.7],[-151.8,137.7],[-228.0,130.1],[-220.4,130.1],[-212.8,130.1],[-205.1,130.1],[-197.5,130.1],[-189.9,130.1],[-182.3,130.1],[-174.7,130.1],[-167.0,130.1],[-159.4,130.1],[-151.8,130.1],[-220.4,122.5],[-205.1,122.5],[-189.9,122.5],[-182.3,122.5],[-174.7,122.5],[-167.0,122.5],[-159.4,122.5],[-151.8,122.5],[-212.8,114.9],[-189.9,114.9],[-182.3,114.9],[-174.7,114.9],[-167.0,114.9],[-205.1,107.3],[-197.5,107.3],[-189.9,107.3],[-182.3,107.3],[-205.1,99.6],[-197.5,99.6],[-189.9,99.6],[-308.0,9.7],[-301.9,13.5],[-295.8,17.3],[-289.0,20.4],[-282.1,21.9],[-275.3,24.9],[-269.9,29.5],[-263.8,35.6],[-257.0,38.7],[-250.1,40.2],[-244.8,44.8],[-237.9,48.6],[-231.1,47.0],[-225.0,50.9],[-218.1,53.1],[-218.9,45.5],[-212.0,49.3],[-208.2,60.0],[-213.5,41.0],[-205.9,53.1],[-201.3,62.3],[-206.7,44.0],[-196.0,67.6],[-205.1,37.1],[-199.0,55.4],[-194.5,60.8],[-189.9,71.4],[-198.3,35.6],[-187.6,63.8],[-202.1,14.3],[-183.8,75.2],[-195.2,28.8],[-197.5,19.6],[-176.9,79.1],[-197.5,8.9],[-190.7,21.9],[-170.1,82.1],[-189.9,10.5],[-192.2,-0.2],[-191.4,-7.8],[-165.5,76.8],[-162.5,83.6],[-186.1,4.4],[-182.3,11.2],[-183.8,-2.5],[-155.6,85.9],[-157.1,79.1],[-178.5,5.1],[-182.3,-9.3],[-176.2,-4.8],[-150.3,81.3],[-171.6,0.6],[-148.7,74.5],[-148.7,63.8],[-170.1,-8.6],[-165.5,-3.3],[-168.6,-15.4],[-141.9,73.0],[-141.9,62.3],[-161.7,-12.4],[-137.3,67.6],[-157.9,-6.3],[-131.2,71.4],[-157.9,-18.5],[-134.3,56.2],[-132.0,63.1],[-154.1,-12.4],[-151.0,-20.0],[-128.9,50.9],[-125.9,59.2],[-147.2,-13.9],[-148.7,-26.9],[-122.1,53.1],[-144.2,-21.5],[-117.5,58.5],[-121.3,45.5],[-141.9,-28.4],[-137.3,-23.1],[-112.9,53.1],[-110.6,60.0],[-131.2,-19.3],[-90.8,45.5],[-84.0,44.0],[-82.4,37.1],[-77.9,31.8],[-71.8,28.0],[-68.0,21.9],[-66.4,11.2],[-68.0,4.4],[-62.6,17.3],[-62.6,-0.2],[-58.1,-5.5],[-55.8,-12.4],[-50.4,-17.0],[-51.2,-24.6],[-44.3,-22.3],[-44.3,-29.9],[-36.7,-28.4]] },
      lat: 13.9319263, lon: 100.5325784, yaw: -43, camOff: -22, cabShift: [-1.07, 0.90],   // ขสทบ: หลังแนวรั้ว ข้างเสาป้าย 7-Eleven ทางขวาของซุ้มประตู · ตู้หันไปทางตะวันตกเฉียงใต้ (เข้าหาทางเข้า)
      props: [   // พิกัดจริง (ตอ., เหนือ) ม. จากจุดอ้างอิง — รั้ว/สนาม/ขอบทางวางขนาน ถ.ติวานนท์ (ห่างเส้นกึ่งกลางถนน 11.4 ม.)
        { type: 'lawn', h: 0.12, cab: true, wall: '#c9c4b8', pts: [[2.5, -3.4],[22.1, 13.7],[16.2, 18.7],[-3.5, 1.6]] },                       // สนามหญ้าฝั่งขวา
        { type: 'lawn', h: 0.12, wall: '#c9c4b8', pts: [[-10.8, -15.0],[-15.3, -11.2],[-34.9, -28.3],[-30.4, -32.1]] },                                 // สนามหญ้าฝั่งซ้าย
        { type: 'curbLine', pts: [[2.4, -3.8], [22.0, 13.3]] }, { type: 'curbLine', pts: [[-10.8, -15.2], [-30.4, -32.3]] },   // ขอบทางเท้าแดง-ขาว
        { type: 'archGate', o: [7.8, -13.1], u: 310, lanes: [0, -10.3], w: 8.6, s0: 17.6, s1: 25.6, h: 4.8, rise: 2.0, sign: 'โรงเรียนทหารขนส่ง', posts: [[10.82, 4.6], [12.23, -4.4], [12.47, -5.9], [13.88, -14.9]] },
        { type: 'palaceFence', world: true, x1: 3.0, z1: -2.1, x2: 21.1, z2: 13.7, h: 2.2, plinth: 0.55, span: 3.2, color: '#f1f0ec', bar: '#1f2326' },   // รั้วเหล็กดำฐานปูนขาว (ขวา) ขนานถนน
        { type: 'palaceFence', world: true, x1: -12.9, z1: -16.0, x2: -31.0, z2: -31.8, h: 2.2, plinth: 0.55, span: 3.2, color: '#f1f0ec', bar: '#1f2326' },   // รั้ว (ซ้าย) ขนานถนน
        { type: 'hedgeLine', y: 0.12, h: 1.1, d: 1.2, pts: [[-13.8, -15.2], [-31.9, -31.0]] },                                   // แนวพุ่มไม้หลังรั้วซ้าย
        { type: 'shrubs', y: 0.12, gap: 2.4, flowers: true, pts: [[3.3, -0.9], [19.9, 13.6]] },                               // ไม้พุ่มหลังรั้วขวา
        { type: 'pylon', world: true, x: 5.4, z: 2.8, rot: 139, h: 7.5 },                                        // เสาป้าย 7-Eleven (ในรั้ว บนสนามหญ้า)
        { type: 'shop', world: true, x: -9.6, z: 23.8, rot: 220, w: 7.7, d: 8.5, h: 4.2, text: '7-ELEVEN' },   // ร้าน 7-Eleven (ถอยห่างถนนขาเข้า) หน้าร้านหันเข้าหาถนน
        { type: 'tower', world: true, x: -38.7, z: -8.0, rot: 130, w: 8.5, d: 45, h: 4.2, facade: 'win', color: '#f3f1ea' },   // อาคารป้อมรักษาการณ์ (ยาวชั้นเดียว)
        { type: 'flag', world: true, x: -18.5, z: -12.5, rot: 130, kind: 'thai' }, { type: 'flag', world: true, x: -20.1, z: -14.4, rot: 130, kind: 'yellow' }, { type: 'flag', world: true, x: -21.7, z: -16.3, rot: 130, kind: 'thai' }, { type: 'flag', world: true, x: -23.3, z: -18.3, rot: 130, kind: 'yellow' },
        { type: 'powerline', h: 10, pts: [[23.0, 13.4], [0.4, -6.3], [-22.3, -26.0], [-44.9, -45.7]] },                                                     // เสาไฟฟ้า + สายไฟ ริม ถ.ติวานนท์
        { type: 'lamp2', world: true, x: -18.4, z: 2.3, rot: 40, h: 9 },                             // เสาไฟโคมคู่ เกาะกลางหลังซุ้ม
        { type: 'barrierArm', world: true, x: -13.8, z: 0.4, rot: 310, len: 6.4 }, { type: 'barrierArm', world: true, x: -20.4, z: -7.5, rot: 310, len: 6.4 },   // ไม้กั้นรถ
        { type: 'cones', pts: [[-5.0, -4.2], [-3.1, -1.9], [-11.2, -12.5], [-9.3, -10.2], [-2.1, -4.7]] },                                                             // กรวยจราจร
        // รั้วรอบ รร.ทหารขนส่ง (ผู้ใช้ลากแนวจาก Google Earth บนแผนที่มุมบน) — แบบเดียวกับรั้วหน้าประตู
        { type: 'palaceFence', world: true, x1: 21.1, z1: 13.7, x2: 110.1, z2: 91.1, h: 2.2, plinth: 0.55, span: 4.0, color: '#f1f0ec', bar: '#1f2326' },
        { type: 'palaceFence', world: true, x1: 110.1, z1: 91.1, x2: -41.4, z2: 307.4, h: 2.2, plinth: 0.55, span: 4.0, color: '#f1f0ec', bar: '#1f2326' },
        { type: 'palaceFence', world: true, x1: -31.0, z1: -31.8, x2: -145.2, z2: -131.3, h: 2.2, plinth: 0.55, span: 4.0, color: '#f1f0ec', bar: '#1f2326' },
        { type: 'palaceFence', world: true, x1: -145.2, z1: -131.3, x2: -182.5, z2: -65.9, h: 2.2, plinth: 0.55, span: 4.0, color: '#f1f0ec', bar: '#1f2326' },
        { type: 'palaceFence', world: true, x1: -182.5, z1: -65.9, x2: -234.4, z2: -108.0, h: 2.2, plinth: 0.55, span: 4.0, color: '#f1f0ec', bar: '#1f2326' },
        { type: 'palaceFence', world: true, x1: -234.4, z1: -108.0, x2: -351.6, z2: 59.0, h: 2.2, plinth: 0.55, span: 4.0, color: '#f1f0ec', bar: '#1f2326' },
        { type: 'lawn', h: 0.05, wall: '#9fbf7c', pts: [[2.6, -1.5], [109.6, 91.8], [-40.8, 307.8], [-176.1, 261.7], [-147.9, 199.9], [-108.6, 116.8], [-92.4, 92.2], [-55.2, 47.1], [11.4, -8.8]] },   // ลานหญ้ากว้างหลังร้าน 7-Eleven (ระหว่างถนนขาเข้า รั้วหน้า และรั้วด้านตะวันออกเฉียงเหนือ)
      ] },
    { match: /เทียนฟ้า/, lat: 13.8283225, lon: 100.7201234, yaw: 180, propYaw: 180, ovtClear: 0,   // ศูนย์ไตเทียมเทียนฟ้าประชาการุณย์ (ถ.หทัยราษฎร์)
                 // ตู้ชิดกำแพงขาวด้านใต้ของสนามหญ้าหน้าศูนย์ (กำแพงกั้นตึกแถว 5 ชั้นหัวมุม) หันหน้าเข้าสนาม (ทิศเหนือ) · ห่างแนวพุ่มไม้ริมถนน ~1.2 ม.
      ovtHide: [[[-20, 0.3], [-0.5, 0.3], [-0.5, 18], [-20, 18]], [[-50, 3], [-29, 3], [-29, 19], [-50, 19]]],   // อาคาร Overture ที่วางทับสนามหญ้า (ภาพจริงเป็นสนามโล่ง)
      bld: { '-1534': { h: 16 }, '-1535': { h: 16 } },
      roadKeep: { 381278834: 3 }, roadHide: [872943347],                                   // ทางรถเข้าศูนย์เป็นทางตัน จบในศูนย์ (ไม่มีทางออกด้านหลัง)                                     // ตึกแถวหัวมุม 5 ชั้น (ผนังข้างติดป้ายโฆษณา)
      props: [   // พิกัดจริง (ตอ., เหนือ) ม. จากตู้ · ถ.หทัยราษฎร์อยู่ทางตะวันออก (ขอบถนน ~ตอ. 5.9)
        { type: 'lawn', h: 0.04, round: 1.5, pts: [[1.0, -0.4], [1.0, 44.5], [-112, 44.5], [-112, -0.4]] },                   // สนามหญ้ายาวจากรั้วหน้าถึงตัวอาคารศูนย์ (ทิศตะวันตก)
        { type: 'lawn', h: 0.04, round: 14, pts: [[-585, 80], [-333, 80], [-333, 42], [-262, 42], [-262, 31], [-288, 31], [-288, 10], [-333, 10], [-333, -11], [-585, -11]] },   // สนามหญ้าใหญ่หลังอาคารศูนย์ (ตามที่ผู้ใช้วาด)
        { type: 'lawn', h: 0.04, round: 9, pts: [[-249, 52], [-132, 52], [-132, 89], [-249, 89]] },                                                                    // สนามหญ้าเหนือทางรถเข้า (ตามที่ผู้ใช้วาด)
        { type: 'wall', h: 2.05, pts: [[1.3, -0.55], [-112, -0.55], [-112, -4.65], [-228, -4.65], [-228, -7.0], [-291, -7.0], [-291, 47.6]] },   // กำแพงศูนย์ ด้านใต้ (หลังตู้) + ด้านตะวันตก (ตามเส้นที่ผู้ใช้ขีด)
        { type: 'wall', h: 2.05, pts: [[2.9, 51.0], [-25, 50.6], [-274, 47.4], [-291, 47.6]] },   // กำแพงด้านเหนือ ริมทางรถเข้า ปิดยาวถึงกำแพงด้านตะวันตก (ทางรถตัน ไม่มีทางออกด้านหลัง)                                          // กำแพงขาวหลังตู้
        { type: 'slab', liftY: 2.15, h: 0.07, top: '#5e8c6a', wall: '#557f60', pts: [[0.9, -0.7], [0.9, -2.9], [-38, -2.9], [-38, -0.7]] },   // หลังคาเมทัลชีทเขียว (เพิงหลังกำแพง)
        { type: 'hedgeLine', h: 1.25, d: 1.1, pts: [[1.65, -0.4], [1.65, 36.5]] },                               // แนวพุ่มไม้ริมรั้วหน้า
        { type: 'fence', world: true, x1: 2.7, z1: -0.5, x2: 2.7, z2: 36.5, h: 1.9, color: '#a7afb3' },         // รั้วตะแกรงริมทางเท้า
        { type: 'bollard', pts: [[0.55, 1.7], [0.65, 3.7], [0.75, 5.7], [0.85, 7.7]] },                         // ไฟสนามเตี้ย (แนวระหว่างตู้กับพุ่มไม้)
        { type: 'shrubs', flowers: true, gap: 3.4, pts: [[0.2, 9], [0.2, 35]] },                                // พุ่มไม้ดอกในสนาม (ตามภาพถนน)
        { type: 'curbLine', pts: [[5.9, -60], [5.9, 80]] },                                                     // ขอบทางเท้าแดง-ขาว
        { type: 'powerline', h: 10, pts: [[5.0, -58], [5.0, -22], [5.0, 14], [5.0, 50], [5.0, 86]] },           // เสาไฟฟ้า + สายไฟ ริม ถ.หทัยราษฎร์
        { type: 'sign', world: true, x: 3.2, z: 40.2, rot: 90, y: 1.1, w: 6.5, h: 1.5, text: 'เทียนฟ้าประชาการุณย์', sub: 'ศูนย์ไตเทียม', fg: '#b3261e', bg: '#efe8da', box: '#e2dccf' },   // กำแพงป้ายหน้าศูนย์ ข้างประตู
        { type: 'fence', world: true, x1: 2.9, z1: 44.6, x2: 2.9, z2: 51.0, h: 2.2, color: '#7d878d' },      // ประตูเหล็กบานเลื่อน ปิดปากทางรถเข้าศูนย์
      ] },
    { match: /ท้องฟ้าจำลอง|ศูนย์วิทยาศาสตร์เพื่อการศึกษา/, lat: 13.7200931, lon: 100.5824038, yaw: 0, propYaw: -90, ovtClear: 0,   // ศูนย์วิทยาศาสตร์เพื่อการศึกษา (ท้องฟ้าจำลอง) ถ.สุขุมวิท ซ.40–42
                 // ตามแบบติดตั้ง (PICO, as-built) + ภาพถนน: ตู้อยู่ในรั้วเหล็กเขียวริมถนนทางเข้าศูนย์ ชิดมุมใต้ของอาคารทางเข้า (หลังคาขาวลาดเอียง) · หน้าตู้หันทิศใต้ (เข้าสวน) ตามที่ผู้ใช้ระบุ
      ovtHide: [[[-1.0, 1.5], [16.5, 1.5], [16.5, 19], [-1.0, 19]]],                        // อาคารทางเข้า (ใช้ทรงหลังคาลาดจัดเองแทน)
      bld: { '-1107': { h: 3.4 }, 317219712: { h: 10, wall: '#f1f2f1', roof: '#e3e6e7' },   // -1107 = อาคารเล็กในสวน (เตี้ย)
                                   // ท้องฟ้าจำลอง (ฐานอาคาร + โดมด้านบน)
             210310810: { h: 16, wall: '#f3f5f4', roof: '#bfe0d2' } },                      // พิพิธภัณฑ์วิทยาศาสตร์ (หลังคาสีเขียวอ่อน)
      props: [   // พิกัดจริง (ตอ., เหนือ) ม. จากตู้ · ถนนทางเข้าวิ่งเหนือ-ใต้ (เอียงไปทางตะวันออกเฉียงเหนือเล็กน้อย) อยู่ทางทิศตะวันตก
        { type: 'lawn', h: 0.04, round: 3, pts: [[-0.9, 0.7], [20, 0.7], [20, -30], [-4.9, -30]] },                                    // สวนในรั้ว (ทิศใต้ของตู้)
        { type: 'road', w: 1.8, y: -0.13, noLine: true, color: '#d3cdc1', edge: '#bdb6a8', pts: [[17.5, -15.0], [17.13, -12.68], [16.07, -10.59], [14.41, -8.93], [12.32, -7.87], [10.0, -7.5], [7.68, -7.87], [5.59, -8.93], [3.93, -10.59], [2.87, -12.68], [2.5, -15.0], [2.87, -17.32], [3.93, -19.41], [5.59, -21.07], [7.68, -22.13], [10.0, -22.5], [12.32, -22.13], [14.41, -21.07], [16.07, -19.41], [17.13, -17.32], [17.5, -15.0]] },   // ทางเดินวงกลมในสวน
        { type: 'shrubs', flowers: true, gap: 2.2, pts: [[4.5, -12], [6.5, -9.2], [10, -8.3], [13.5, -9.2], [15.5, -12]] },              // ไม้พุ่มดอกรอบวง
        { type: 'palaceFence', world: true, x1: -1.0, z1: 1.2, x2: -5.4, z2: -32, h: 1.7, plinth: 0.25, span: 2.6, post: 0.28, cap: false, color: '#f2f2ef', bar: '#6fa57c' },   // รั้วเหล็กเขียว เสาปูนขาว ริมถนน
        { type: 'portico', e1: -0.6, e2: 17, n1: 1.6, n2: 19.4, yf: 5.4, yb: 8.4, t: 1.2, slant: 3.2, cols: [7.4, 13.6],
          kiosk: { e: 6.5, n: 10.5, w: 6.4, d: 1.2, text: 'ศูนย์ส่งเสริมและพัฒนาการเรียนรู้ทางวิทยาศาสตร์', sub: '(ท้องฟ้าจำลองกรุงเทพ) · Center for Science Learning Promotion and Development' } },   // ซุ้มทางเข้า (ตามภาพถนน)
        { type: 'dome', world: true, x: 36, z: -62, r: 13, y: 10 },                                                                        // โดมท้องฟ้าจำลอง
        { type: 'flag', world: true, x: 18.5, z: 2.5, rot: 270, h: 13, kind: 'thai' }, { type: 'flag', world: true, x: 18.5, z: 5.7, rot: 270, h: 13, kind: 'yellow' }, { type: 'flag', world: true, x: 18.5, z: 8.9, rot: 270, h: 13, kind: 'thai' }, { type: 'flag', world: true, x: 18.5, z: 12.1, rot: 270, h: 13, kind: 'yellow' }, { type: 'flag', world: true, x: 18.5, z: 15.3, rot: 270, h: 13, kind: 'thai' }, { type: 'flag', world: true, x: 18.5, z: 18.5, rot: 270, h: 13, kind: 'yellow' },   // เสาธงหลังซุ้มทางเข้า (ธงชาติ/ธงเหลือง สลับ ตามภาพถนน)
        { type: 'palaceFence', world: true, x1: -10.4, z1: 74.0, x2: -17.1, z2: 24.0, h: 1.7, plinth: 0.3, span: 2.8, post: 0.3, cap: false, color: '#f2f2ef', bar: '#6fa57c' },
        { type: 'palaceFence', world: true, x1: -18.4, z1: 15.0, x2: -18.5, z2: 13.8, h: 1.7, plinth: 0.3, span: 2.8, post: 0.3, cap: false, color: '#f2f2ef', bar: '#6fa57c' },
        { type: 'palaceFence', world: true, x1: -18.5, z1: 13.8, x2: -24.5, z2: -32.0, h: 1.7, plinth: 0.3, span: 2.8, post: 0.3, cap: false, color: '#f2f2ef', bar: '#6fa57c' },
        { type: 'palaceFence', world: true, x1: -24.5, z1: -32.0, x2: -28.7, z2: -47.4, h: 1.7, plinth: 0.3, span: 2.8, post: 0.3, cap: false, color: '#f2f2ef', bar: '#6fa57c' },
        { type: 'palaceFence', world: true, x1: -28.7, z1: -47.4, x2: -30.8, z2: -52.3, h: 1.7, plinth: 0.3, span: 2.8, post: 0.3, cap: false, color: '#f2f2ef', bar: '#6fa57c' },
        { type: 'palaceFence', world: true, x1: -30.8, z1: -52.3, x2: -33.2, z2: -58.0, h: 1.7, plinth: 0.3, span: 2.8, post: 0.3, cap: false, color: '#f2f2ef', bar: '#6fa57c' },
        { type: 'lamp2', world: true, x: 1.5, z: 60.0, rot: 0, h: 9 }, { type: 'lamp2', world: true, x: -1.9, z: 35.0, rot: 0, h: 9 }, { type: 'lamp2', world: true, x: -14.0, z: -45.0, rot: 0, h: 9 }, { type: 'lamp2', world: true, x: -28.8, z: -75.0, rot: 0, h: 9 },   // เสาไฟถนนริมทางเท้า (ฝั่งศูนย์)
        { type: 'tree', world: true, x: -22.8, z: 8.0, s: 0.90 }, { type: 'tree', world: true, x: -24.6, z: -6.0, s: 1.00 }, { type: 'tree', world: true, x: -26.4, z: -20.0, s: 0.90 }, { type: 'tree', world: true, x: -28.6, z: -34.0, s: 1.00 }, { type: 'tree', world: true, x: -32.8, z: -48.0, s: 0.90 },   // ต้นไม้ในสนามศูนย์บริการวิทยาศาสตร์สุขภาพ ริมรั้ว
        { type: 'sign', world: true, x: 3.5, z: -33.2, rot: 270, y: 1.2, w: 5.5, h: 1.3, text: 'ท้องฟ้าจำลองกรุงเทพ', sub: 'Bangkok Planetarium', fg: '#ffffff', bg: '#1d3f7a', box: '#e8e8e4', post: true },   // ป้ายท้องฟ้าจำลอง (ในสวน ริมรั้วด้านใต้)
        { type: 'sign', world: true, x: 4.4, z: -56, rot: 270, y: 6.5, w: 9, h: 1.6, text: 'ท้องฟ้าจำลองกรุงเทพ', fg: '#1d3f7a', bg: '#f4f5f4' },   // ป้ายบนผนังอาคารท้องฟ้าจำลอง
        // ── ขอบเขตศูนย์ฯ (ตามเส้นส้มที่ผู้ใช้ตีจากภาพดาวเทียม) ──
        { type: 'lawn', h: 0.03, round: 6, pts: [[29, 111.5], [10.8, 81], [3.4, 21.5], [20, 21.5], [60, 40], [150, 21.5], [160.5, 21.5]] },   // สวนด้านหน้า ติด ถ.สุขุมวิท
        { type: 'lawn', h: 0.07, round: 5, color: '#5f8fa3', wall: '#8b8f86', pts: [[69.4, 45.4], [90.2, 53.8], [104, 50], [106, 36], [103, 24], [92.1, 26], [79.2, 35.7]] },   // สระน้ำ (ตามภาพดาวเทียม)
        { type: 'lawn', h: 0.4, round: 1, color: '#8fd3e3', wall: '#f1f1ed', pts: [[112, 37.4], [141.2, 29.0], [136.0, 9.6], [106.8, 17.3]] },   // สระน้ำพุสี่เหลี่ยม ขอบขาว
        { type: 'palaceFence', world: true, x1: 31.2, z1: 115.4, x2: 9.2, z2: 81.1, h: 1.7, plinth: 0.3, span: 2.8, post: 0.3, cap: false, color: '#f2f2ef', bar: '#6fa57c' }, { type: 'palaceFence', world: true, x1: 9.2, z1: 81.1, x2: 0.9, z2: 19.6, h: 1.7, plinth: 0.3, span: 2.8, post: 0.3, cap: false, color: '#f2f2ef', bar: '#6fa57c' },   // รั้วเหล็กเขียว ริมถนนทางเข้า (เหนือซุ้ม)
        { type: 'palaceFence', world: true, x1: -5.4, z1: -32.0, x2: -13.5, z2: -80.9, h: 1.7, plinth: 0.3, span: 2.8, post: 0.3, cap: false, color: '#f2f2ef', bar: '#6fa57c' },   // รั้วเหล็กเขียว ริมถนนทางเข้า (ใต้สวนตู้)
        { type: 'palaceFence', world: true, x1: 163.5, z1: 19.6, x2: 31.2, z2: 115.4, h: 2.0, plinth: 0.45, span: 3.0, post: 0.34, cap: false, color: '#f2f2ef', bar: '#6fa57c' },   // รั้วด้านหน้า ติด ถ.สุขุมวิท
        { type: 'wall', h: 2.2, color: '#eceae4', post: '#dcd9d1', span: 3.0, pts: [[-13.5, -80.9], [105.1, -163.2], [158.3, -163.2], [163.5, 19.6]] },   // กำแพงด้านใต้/ตะวันออก (ติดโรงเรียนและอาคารข้างเคียง)
        { type: 'shrubs', gap: 2.6, pts: [[160.5, 21.5], [33.5, 112.5]] },   // แนวพุ่มไม้ริมรั้วหน้า ถ.สุขุมวิท
        { type: 'grove', pts: [[-5.0,-65.0,1.07],[-4.0,-43.2,1.06],[-0.9,-86.2,1.07],[0.4,-78.7,1.03],[2.1,-56.4,1.0],[-0.4,-49.0,1.09],[6.8,-52.5,0.9],[7.4,-44.4,0.81],[6.5,-36.3,0.94],[6.8,24.0,0.9],[9.4,31.1,0.89],[8.9,37.6,0.82],[8.9,49.1,1.09],[9.3,61.0,0.99],[16.0,-98.2,0.89],[15.5,-93.0,1.03],[13.8,-83.9,1.02],[14.3,-36.3,0.83],[14.4,31.0,0.84],[17.0,40.3,0.93],[17.3,47.3,1.1],[15.7,55.5,0.78],[15.5,62.3,0.77],[17.2,66.3,0.92],[13.3,75.0,0.96],[21.8,-97.6,0.96],[20.1,-92.4,0.82],[21.7,-78.2,0.84],[20.1,-42.0,0.97],[21.3,-38.1,0.95],[22.5,-29.3,0.82],[21.2,41.2,1.04],[19.9,45.1,1.03],[20.8,69.5,0.88],[22.8,77.4,0.86],[22.2,83.2,1.07],[21.6,88.3,0.78],[23.9,93.9,0.78],[28.5,-97.8,0.84],[29.3,-34.7,1.03],[26.8,-29.8,0.78],[26.9,-21.8,0.78],[29.7,-17.8,0.98],[27.7,-10.4,0.93],[30.2,84.5,0.88],[27.3,87.5,0.9],[28.0,98.3,0.77],[28.0,101.1,0.98],[30.4,108.4,0.77],[35.1,-24.2,0.93],[35.1,81.1,0.78],[35.0,88.8,1.0],[35.3,96.9,0.79],[35.5,102.8,1.09],[41.8,-115.5,0.87],[45.2,-106.7,0.87],[44.1,76.7,0.82],[45.2,82.6,0.82],[40.9,87.7,0.95],[44.0,95.1,1.08],[42.3,102.8,0.79],[47.7,-115.6,1.08],[50.8,-108.0,1.01],[49.8,-30.4,0.99],[47.8,27.1,1.01],[50.5,34.3,0.86],[50.5,37.8,0.79],[49.7,47.0,0.89],[48.7,72.8,1.07],[52.3,82.8,1.05],[49.6,90.5,0.83],[51.2,96.3,1.07],[59.2,-118.6,0.82],[56.0,-111.9,0.82],[58.7,-107.7,0.81],[57.7,-94.5,0.77],[56.1,-77.0,1.0],[55.8,34.5,0.78],[55.9,41.3,0.84],[55.9,47.2,0.82],[59.0,56.4,0.76],[56.8,62.3,0.88],[59.1,68.0,0.81],[57.3,75.7,0.88],[57.8,83.4,0.93],[57.0,90.7,0.99],[61.6,-121.0,0.9],[66.0,-106.7,1.03],[61.7,-93.9,0.93],[62.8,-73.7,1.04],[65.4,-67.2,0.88],[63.2,35.4,0.96],[61.7,39.5,0.98],[61.8,46.2,0.99],[63.5,69.7,0.88],[65.4,73.6,0.87],[62.4,82.2,0.81],[62.5,87.6,0.91],[73.2,-128.7,1.0],[69.5,-52.1,0.89],[68.7,-32.4,0.95],[70.4,32.1,0.92],[69.9,38.3,0.89],[71.4,76.0,0.94],[72.0,79.6,0.89],[78.4,-132.8,0.97],[78.0,-57.2,0.97],[78.3,-49.3,0.87],[75.8,31.0,1.0],[76.8,68.0,1.03],[77.5,76.1,0.84],[83.9,-98.8,0.79],[84.2,-95.4,0.92],[84.4,-87.0,1.04],[85.6,-70.7,0.89],[86.0,-64.8,0.8],[83.4,-60.0,0.84],[86.8,56.5,0.91],[86.7,62.1,0.81],[82.6,66.3,0.79],[82.9,74.3,1.01],[93.2,-85.8,0.81],[91.7,-74.5,0.89],[91.1,-64.8,0.82],[93.9,-58.9,0.79],[90.7,61.5,0.95],[92.1,65.7,0.97],[100.5,-128.2,1.05],[99.3,-105.6,0.83],[100.5,-98.2,0.94],[98.2,-77.2,0.79],[97.4,-72.6,0.97],[100.6,60.5,0.91],[105.6,-143.8,0.84],[105.6,-135.8,1.05],[105.4,-112.9,0.87],[105.8,-86.9,0.96],[108.4,-76.6,0.89],[103.6,20.8,1.06],[104.1,58.9,0.93],[112.0,-125.7,1.05],[111.8,-115.9,0.87],[112.3,-72.4,0.88],[112.3,11.0,0.96],[112.1,19.0,1.01],[118.1,-112.3,0.94],[118.6,-86.4,1.04],[119.7,-65.6,1.07],[121.4,-53.0,0.81],[118.8,13.2,0.84],[126.8,-30.6,1.08],[136.2,-160.6,1.07],[135.6,-92.1,0.95],[140.4,-158.2,0.8],[139.1,-94.1,0.78],[140.0,-14.5,0.91],[146.3,-156.0,0.85],[148.4,-143.7,0.85],[148.3,-128.0,0.93],[147.4,-123.5,0.84],[148.4,-113.3,0.78],[148.0,-107.1,1.09],[149.5,-94.3,1.03],[146.8,-84.0,0.9],[148.3,-76.8,0.92],[147.0,-70.3,0.87],[146.5,-66.4,1.03],[148.9,-49.5,1.03],[149.5,-45.6,0.86],[148.1,-30.8,0.96],[150.1,-20.8,0.77],[148.8,-18.0,1.05],[147.1,-10.6,1.02],[149.1,2.8,1.02],[149.4,13.9,1.08],[154.3,-141.9,0.97],[155.2,-83.5,0.82],[155.3,-73.1,1.0],[154.1,-63.7,1.0],[154.6,-22.6,0.89],[155.7,-15.1,0.77]] },   // ต้นไม้ในศูนย์ฯ (ด้านหน้าติดสุขุมวิทเป็นสวนร่มรื่น ตามภาพดาวเทียม)
        { type: 'hydrant', world: true, x: -2.6, z: -0.6 },                                                                              // หัวดับเพลิงหน้ารั้ว
        { type: 'curbLine', pts: [[-6.4, 12], [-11.2, -25]] },                                                                          // ขอบทางแดง-ขาว ริมถนนทางเข้า
        { type: 'powerline', h: 10, pts: [[-1.0, 28], [-2.3, 2.6], [-6.2, -28]] },                                                      // เสาไฟฟ้า + สายไฟ ริมรั้ว
        { type: 'tree', world: true, x: -3.2, z: -16, s: 0.95 }, { type: 'tree', world: true, x: -4.0, z: -23, s: 1.05 }, { type: 'tree', world: true, x: -4.7, z: -29, s: 1.0 },   // ต้นไม้ริมรั้ว (เว้นช่วงหน้าตู้ ไม่บังตู้)
        { type: 'tree', world: true, x: 18, z: -5, s: 0.95 }, { type: 'tree', world: true, x: 18.5, z: -25, s: 1.05 }, { type: 'tree', world: true, x: 2.5, z: -27.5, s: 0.9 },
        { type: 'tree', world: true, x: 24, z: -14, s: 1.0 }, { type: 'tree', world: true, x: 26, z: -30, s: 0.95 },
        { type: 'heli', world: true, x: 10, z: -15, rot: 300 },                                                                            // เฮลิคอปเตอร์เล็กจอดแสดงกลางวงกลม (สีโดยประมาณ)
        { type: 'lawn', h: 0.03, round: 6, color: '#8fc06a', pts: [[-115, 10], [-25, 10], [-25, -58], [-115, -58]] },                   // สนามหญ้า ศูนย์บริการวิทยาศาสตร์สุขภาพ (ฝั่งตรงข้ามถนน)
        { type: 'sign', world: true, x: -20.0, z: -22, rot: 90, y: 1.3, w: 7, h: 1.4, text: 'ศูนย์บริการวิทยาศาสตร์สุขภาพ', fg: '#1d4f91', bg: '#f4f5f2', box: '#dfe2de', post: true },   // ป้ายหน้าศูนย์ (ตำแหน่งโดยประมาณ)
        { type: 'shrubs', gap: 3.2, pts: [[-23, 12], [-23, -60]] }, { type: 'shrubs', gap: 3.2, pts: [[-117, 12], [-23, 12]] },          // แนวต้นไม้รอบสนาม
      ] },
    { match: /นิคมอุตสาหกรรมบางพลี/, lat: 13.5651358, lon: 100.7914685, yaw: -17.8,   // นิคมอุตสาหกรรมบางพลี — หัวมุม ถ.เคหะบางพลี (สป.1006) × ซอยนิคมอุตสาหกรรมบางพลี 6
                 // ตามแบบติดตั้ง + ภาพถนน: ตู้ (แบบที่ 1) ชิดรั้วขาวลานจอดรถ บ. ENKEI ใต้ต้นหูกวาง หน้าตู้หันลงซอย 6 (ทิศใต้) · ตำแหน่งขยับ ~8 ม. ให้ห่างขอบถนนตามแบบ (พิกัดแบบเดิม 13.5650960, 100.7914066)
      treeHide: [[[-7.16, 3.88], [11.88, -2.24], [8.55, -12.72], [23.79, -17.61], [45.71, 51.49], [11.43, 62.5]]],   // ไม่ปลูกต้นไม้ริมทางอัตโนมัติในลานจอด / ปากทางเข้า
      ovtHide: [[[-7.79, 3.55], [26.49, -7.45], [45.54, 52.6], [11.26, 63.6]]],   // ลานจอดรถยาว: ไม่วางอาคาร Overture ทับ
      roadNames: [{ text: 'ซอยนิคมอุตสาหกรรมบางพลี 6', e: 20.72, n: -17.36 }],
      props: [   // พิกัดจริง (ตอ., เหนือ) ม. จากตู้ — คำนวณจากกรอบแนวซอย 6 (แนว 107.8°) และแนว ถ.1006 (แนว 17.6°)
        { type: 'lawn', h: 0.04, round: 2.5, color: '#a99a82', wall: '#978873', pts: [[-6.84, 3.56], [12.58, -2.67], [10.86, -8.11], [-6.09, -2.67], [-7.84, 0.42]] },   // ลานดินอัดหัวมุม หน้ารั้วลานจอดรถ ENKEI
        { type: 'lawn', h: 0.055, round: 0.4, color: '#a7a29a', wall: '#96918a', pts: [[-1.92, 1.88], [2.84, 0.35], [1.69, -3.27], [-3.07, -1.74]] },   // พื้นปูอิฐตัวหนอนหน้าตู้
        { type: 'slab', h: 0.1, top: '#b9b5ad', wall: '#a19d95', pts: [[0.46, -3.19], [5.41, -4.78], [5.01, -6.02], [0.06, -4.43]] },   // บ่อพักท่อ / ฝาท่อ (ตามแบบ)
        { type: 'lawn', h: 0.13, color: '#6c6e6f', wall: '#5b5d5e', pts: [[0.6, -3.4], [2.03, -3.85], [1.73, -4.81], [0.3, -4.35]] },
        { type: 'lawn', h: 0.13, color: '#6c6e6f', wall: '#5b5d5e', pts: [[2.27, -3.93], [3.7, -4.39], [3.39, -5.34], [1.97, -4.88]] },
        { type: 'lawn', h: 0.13, color: '#6c6e6f', wall: '#5b5d5e', pts: [[3.93, -4.47], [5.36, -4.92], [5.06, -5.88], [3.63, -5.42]] },
        { type: 'lot', pts: [[-6.98, 4.13], [25.3, -6.23], [43.5, 51.15], [11.23, 61.51]] },   // ลานจอดรถ บ. ENKEI — ยาวขนาน ถ.1006 (~60 ม. ตามภาพดาวเทียม)
        { type: 'stalls', a: [-4.91, 9.98], b: [10.81, 59.55], gap: 2.6, len: 5.0, side: -1 },
        { type: 'stalls', a: [5.28, 6.71], b: [21.0, 56.27], gap: 2.6, len: 5.0, side: -1 },
        { type: 'stalls', a: [21.75, 7.72], b: [35.66, 51.57], gap: 2.6, len: 5.0, side: 1 },   // เส้นช่องจอด 3 แถว
        { type: 'cars', world: true, x: -2.09, z: 10.44, rot: 17.6, n: 20, gap: 2.6, seed: 3, empty: 0.2 },
        { type: 'cars', world: true, x: 8.05, z: 7.18, rot: 17.6, n: 20, gap: 2.6, seed: 7, empty: 0.2 },
        { type: 'cars', world: true, x: 19.77, z: 9.72, rot: 17.6, n: 18, gap: 2.6, seed: 11, empty: 0.2 },   // รถพนักงานจอดเต็มลาน (เก๋ง / กระบะ / SUV)
        { type: 'palaceFence', world: true, x1: -7.35, z1: 3.94, x2: 12.64, z2: -2.48, color: '#f2f2ef', bar: '#c9cdcf', h: 2.0, plinth: 0.45, span: 3.0, post: 0.22, cap: false },   // รั้วขาวรอบลานจอดรถ ENKEI (ใต้ = หลังตู้ / ตะวันตก ริม ถ.1006 / เหนือ / ตะวันออก = แนวรั้วโรงงาน)
        { type: 'palaceFence', world: true, x1: -7.35, z1: 3.94, x2: 11.03, z2: 61.89, color: '#f2f2ef', bar: '#c9cdcf', h: 2.0, plinth: 0.45, span: 3.0, post: 0.22, cap: false },
        { type: 'palaceFence', world: true, x1: 11.03, z1: 61.89, x2: 43.78, z2: 51.37, color: '#f2f2ef', bar: '#c9cdcf', h: 2.0, plinth: 0.45, span: 3.0, post: 0.22, cap: false },
        { type: 'palaceFence', world: true, x1: 43.78, z1: 51.37, x2: 23.65, z2: -12.11, color: '#f2f2ef', bar: '#c9cdcf', h: 2.0, plinth: 0.45, span: 3.0, post: 0.22, cap: false },
        { type: 'slab', h: 0.06, top: '#c6c1b7', wall: '#b3ada2', pts: [[10.99, -8.36], [23.36, -12.33], [25.33, -6.14], [12.95, -2.16]] },   // ลานคอนกรีตปากทางเข้า
        { type: 'lawn', h: 0.09, color: '#e3b53c', wall: '#2b2b2b', pts: [[12.39, -4.61], [24.19, -8.4], [24.31, -8.02], [12.51, -4.23]] },   // ลูกระนาดเหลือง-ดำ
        { type: 'lawn', h: 0.16, color: '#d8d3c9', wall: '#e3b53c', pts: [[15.13, -4.23], [15.99, -4.5], [17.74, 1.03], [16.88, 1.3]] },
        { type: 'lawn', h: 0.16, color: '#d8d3c9', wall: '#e3b53c', pts: [[18.37, -5.27], [19.22, -5.54], [20.98, -0.01], [20.12, 0.26]] },   // เกาะกลางแบ่งช่อง (ขอบเหลือง)
        { type: 'guardhouse', world: true, x: 16.71, z: -0.74, rot: 17.799999999999997, w: 0.85, d: 1.5, h: 2.3, roof: '#7d868c', roofH: 0.45 },
        { type: 'guardhouse', world: true, x: 19.94, z: -1.78, rot: 17.799999999999997, w: 0.85, d: 1.5, h: 2.3, roof: '#7d868c', roofH: 0.45 },   // ป้อม 1–2 บนเกาะ (ตามแบบ)
        { type: 'barrierArm', world: true, x: 15.6, z: -3.75, rot: 17.8, len: 2.7 },
        { type: 'barrierArm', world: true, x: 18.83, z: -4.79, rot: 17.8, len: 2.7 },
        { type: 'barrierArm', world: true, x: 19.26, z: -4.92, rot: 197.8, len: 2.0 },   // ไม้กั้น: ช่องรถยนต์เข้า / ออก / ช่องมอเตอร์ไซค์
        { type: 'carport', world: true, x: 18.53, z: -1.12, rot: 197.8, w: 10.5, d: 4.2, h: 3.9, span: 5.2, color: '#8b9399', trim: '#2f6f4f' },   // หลังคาคลุมจุดไม้กั้น
        { type: 'carport', world: true, x: 32.54, z: 24.21, rot: 107.6, w: 57, d: 3.6, h: 2.5, span: 4.5, color: '#9aa1a3', trim: '#cfd3d4' },   // โรงจอดมอเตอร์ไซค์ยาวริมรั้วโรงงาน
        { type: 'motos', world: true, x: 32.26, z: 24.3, rot: 107.6, n: 58, gap: 0.95, seed: 4 },   // มอเตอร์ไซค์พนักงาน
        { type: 'pipeRun', pts: [[23.25, -11.88], [43.26, 51.23]], pipes: [['#c8302c', 0.95, 0.17], ['#3d8fd1', 0.55, 0.13]] },   // ท่อดับเพลิงแดง + ท่อน้ำฟ้า ริมรั้วโรงงาน
        { type: 'cones', pts: [[19.25, -9.75], [19.95, -7.88], [22.24, -11.24], [23.26, -9.36], [11.86, -7.59]] },   // กรวยจราจร
        { type: 'tree', world: true, x: -6.24, z: 1.48, s: 0.9 },
        { type: 'tree', world: true, x: -4.28, z: 1.06, s: 0.75 },
        { type: 'tree', world: true, x: 9.6, z: -6.13, s: 1.1 },
        { type: 'tree', world: true, x: -8.09, z: 8.9, s: 0.85 },
        { type: 'tree', world: true, x: -6.27, z: 14.62, s: 0.9 },
        { type: 'tree', world: true, x: 3.5, z: 45.09, s: 0.85 },
        { type: 'tree', world: true, x: 5.92, z: 52.71, s: 0.9 },   // ต้นหูกวาง / ต้นไม้ริมทาง (เว้นหน้าตู้)
        { type: 'guardrail', pts: [[-6.85, 2.72], [-7.36, -0.05], [-6.51, -2.01], [-4.17, -3.23], [2.02, -5.22]] },   // ราวกันอันตรายเหล็กลูกฟูก ริมขอบทางหัวมุม
        { type: 'curbLine', pts: [[-8.1, 7.85], [-10.64, -0.15], [-10.58, -2.59], [-9.04, -4.35], [-6.43, -5.39], [9.66, -10.56], [10.44, -10.07], [10.96, -8.45]] },   // ขอบทางแดง-ขาว รอบหัวมุม
        { type: 'road', w: 1.4, y: -0.15, noLine: true, color: '#b8675e', edge: '#d9d3c7', pts: [[-7.45, -3.65], [10.07, -9.27]] },   // ทางจักรยานทาสีแดง ริมซอย
        { type: 'road', w: 1.4, y: -0.15, noLine: true, color: '#b8675e', edge: '#d9d3c7', pts: [[23.78, -13.67], [55.39, -23.82]] },
        { type: 'powerline', h: 11, pts: [[-9.19, -0.2], [-4.15, 16.03], [3.72, 40.82], [11.58, 65.6]] },   // เสาไฟฟ้าคอนกรีต ริม ถ.1006 (คู่เสาที่หัวมุม ตามภาพถนน)
        { type: 'powerline', h: 9, pts: [[-8.58, -0.92]] },
        { type: 'powerline', h: 10, pts: [[-7.32, -3.22], [10.78, -9.03], [36.48, -17.28]] },   // เสาไฟฟ้า + สายไฟ ริมซอย 6
        { type: 'wire', a: [10.78, -9.03, 8.6], b: [0.3, -0.2, 2.75], sag: 0.6 },   // สายไฟเข้าตู้ (เดินลอยอากาศจากเสาริมซอย ~20 ม. ตามแบบ)
        { type: 'streetSign', world: true, x: -7.38, z: -1.1, rot: 287.8, h: 3.5, w: 1.9, ph: 0.5, text: 'นิคมบางพลี 6', sub: 'SOI NIKHOM BANG PHLI 6' },   // ป้ายชื่อซอยเสาสูง (ภาพถนน)
        { type: 'busStop', world: true, x: 0.36, z: 31.39, rot: 287.8, w: 6, d: 1.5, h: 2.6, text: 'ENKEI', fg: '#1d3f8a' },   // ศาลาที่พักผู้โดยสารหน้าลาน ENKEI (ภาพถนน)
        { type: 'box', world: true, x: -1.07, z: 26.39, rot: 287.8, w: 2.6, h: 1.5, d: 1.2, color: '#d6cdb0', band: '#b9ae8f' },   // เครื่องปั่นไฟข้างศาลา
      ] },
    { match: /ปิ่นเกล้า/, lat: 13.7106175, lon: 100.4874110, yaw: -75.1, ovtClear: 0,   // โรงพยาบาลสมเด็จพระปิ่นเกล้า กรมแพทย์ทหารเรือ — ริมกำแพงด้านใน (ด้านซอยตากสิน 22) ติดป้อม รปภ. ใกล้ประตูทางออก 2
                 // ตามแบบติดตั้ง + ภาพถ่ายหน้างาน: ตู้หลังชิดกำแพงบล็อกเทา หน้าตู้หันเข้าในโรงพยาบาล (ทิศตะวันตก) · ซ้าย = ตู้ควบคุม + ต้นลีลาวดี · ขวา = กล่อง CCTV, ชุดวาล์ว, ป้อม รปภ.
      treeHide: [[[-47.5, 14.5], [-4, 14.5], [-4.11, 13.91], [2.78, -11.99], [7, -12], [7, -44], [-47.5, -44]]],   // ไม่ปลูกต้นไม้อัตโนมัติบนลาน/ทางรถหน้าตู้
      ovtHide: [[[-48, 28], [-3.8, 28], [-4.53, 20.53], [4.03, -11.66], [7, -12], [7, -45], [-48, -45]]],    // ไม่วางอาคาร Overture ทับลานจอด/ทางรถในรั้ว
      props: [   // พิกัดจริง (ตอ., เหนือ) ม. จากตู้ — ผังตามภาพดาวเทียม (ผู้ใช้ยืนยัน 26 ต.ค. 69) · ของชิดกำแพงคำนวณตามแนวกำแพง/ซอย 22 (แนว −14.9°) กำแพงห่างหลังตู้ 1.05 ม.
        { type: 'lawn', h: 0.05, color: '#6f7377', wall: '#5d6165', pts: [[-47, 14], [-31, 14], [-31, 8], [-10, 8], [-10, 14], [-4.2, 14], [-4.02, 13.94], [-1.47, 4.37], [-3.21, 3.91], [-1.36, -3.05], [-2.91, -3.46], [-0.88, -11.1], [2.17, -12.05], [-47, -12]] },   // ลานจอดรถ/ทางรถยางมะตอย (ตามภาพดาวเทียม)
        { type: 'lawn', h: 0.05, color: '#6f7377', wall: '#5d6165', pts: [[-47, -11.6], [2.17, -12.05], [2.6, -12.4], [8.2, -12.4], [8.2, -17.4], [-47, -17.4]] },   // ทางเข้า–ออก รพ. (ด้านใต้ของลาน) → ประตู 2 ออก ถ.ตากสิน/ซอย 22
        { type: 'lawn', h: 0.1, color: '#aaa79f', wall: '#8f8c85', pts: [[1.68, -2.24], [-0.17, 4.72], [-2.97, 3.97], [-1.12, -2.99]] },   // ลานปูนหน้าตู้
        { type: 'lawn', h: 0.17, color: '#bebab2', wall: '#a9a59d', pts: [[-1.12, -2.99], [-2.97, 3.97], [-3.21, 3.91], [-1.36, -3.05]] },   // ขอบคันหินลานปูน
        { type: 'lawn', h: 0.12, color: '#7c8a55', wall: '#9a958c', pts: [[-0.17, 4.72], [-4.39, 20.56], [-5.69, 20.22], [-1.47, 4.37]] },   // แนวดินหญ้าริมกำแพง (เหนือตู้)
        { type: 'lawn', h: 0.15, color: '#e6e4de', wall: '#c9c6bf', pts: [[-26.5, -12.4], [-3, -12.4], [-3, -11.6], [-26.5, -11.6]] },   // คันหินขาว แนวขอบลานจอด (ตามแบบ)
        { type: 'lawn', h: 0.22, round: 2.7, color: '#6fa64e', wall: '#d8d4cb', pts: [[-31, 8], [-10, 8], [-10, 13.5], [-31, 13.5]] },   // เกาะกลางสนามหญ้าปลายมน หน้าอาคาร
        { type: 'shrubs', y: 0.22, gap: 1.6, flowers: true, pts: [[-29.5, 8.7], [-11.5, 8.7]] },
        { type: 'tree', world: true, x: -27.5, z: 11.0, s: 0.62 },
        { type: 'tree', world: true, x: -23.3, z: 11.0, s: 0.62 },
        { type: 'tree', world: true, x: -19.1, z: 11.0, s: 0.62 },
        { type: 'tree', world: true, x: -14.9, z: 11.0, s: 0.62 },   // ไม้พุ่ม/ต้นไม้บนเกาะ
        { type: 'stalls', a: [-28.6, 3.3], b: [-10.4, 3.3], gap: 2.6, len: 4.7, side: 1 },
        { type: 'cars', world: true, x: -27.3, z: 5.7, rot: 90, n: 7, gap: 2.6, seed: 31, empty: 0.1 },   // แถวจอดรถหันหน้าเข้าเกาะ
        { type: 'tower', world: true, x: -17.95, z: 18.75, rot: 0, w: 12.5, d: 10.5, h: 11, facade: 'hosp', color: '#eef0ef', roof: '#5f9a6e' },   // อาคารหลังคาเขียว (เหนือเกาะกลาง)
        { type: 'shop', world: true, x: -6.45, z: 21.0, rot: 180, w: 4.5, d: 7.0, h: 3.8, text: 'Punthai' },   // ร้านกาแฟ Punthai
        { type: 'wall', h: 2.6, t: 0.22, color: '#c6c5ca', post: '#d8cfcd', span: 3.3, pts: [[-4.39, 20.56], [4.15, -11.52]] },   // กำแพงบล็อกปูนเทา ริมซอยตากสิน 22 (หลังตู้)
        { type: 'booth', world: true, x: 0.45, z: -6.66, rot: 255.1, w: 7.7, d: 4.65, h: 2.8, roof: '#7a5f52' },   // ป้อม รปภ. (ขนาดตามหลังคาในภาพดาวเทียม)
        { type: 'valves', world: true, x: -0.66, z: -2.19, rot: 255.1, len: 2.25 },   // ชุดวาล์ว/ท่อจ่ายน้ำบนแท่นปูน
        { type: 'box', world: true, x: 1.06, z: -0.96, rot: 255.1, y: 1.85, w: 0.6, h: 0.55, d: 0.3, color: '#d5d9dc', band: '#aeb4b8' },   // กล่อง CCTV สแตนเลสบนกำแพง
        { type: 'box', world: true, x: -0.14, z: 1.31, rot: 255.1, w: 0.66, h: 0.75, d: 0.62, color: '#e4dfd3' },   // ฐานตู้ควบคุม
        { type: 'box', world: true, x: -0.14, z: 1.31, rot: 255.1, y: 0.75, w: 0.62, h: 0.72, d: 0.56, color: '#ecebe6', band: '#d9d8d2' },   // ตู้ควบคุมไฟฟ้า
        { type: 'box', world: true, x: -0.42, z: 1.23, rot: 255.1, y: 0.95, w: 0.4, h: 0.4, d: 0.02, color: '#7f8b92' },
        { type: 'plumeria', world: true, x: -1.25, z: 2.77, s: 1.1 },   // ต้นลีลาวดี (ดอกขาว) ข้างตู้
        { type: 'barrierArm', world: true, x: 3.2, z: -12.5, rot: 90, len: 4.4 },   // ไม้กั้นประตูทางออก 2
        { type: 'sign', world: true, x: 1.8, z: -12.0, rot: 270, y: 2.3, w: 1.6, h: 0.5, text: 'ประตูทางออก 2', fg: '#ffffff', bg: '#1f5c3a', post: true },
        { type: 'barriers', pts: [[6.33, -17.1], [-24, -17.1]] },
        { type: 'barriers', pts: [[-24.5, -17.1], [-24.6, -17.1]] },   // แบริเออร์แดง-ขาว เรียงแนวขอบทางเข้า–ออก ฝั่งงานก่อสร้าง (ภาพถนน)
        { type: 'barriers', pts: [[7.4, -11.9], [3.9, -11.9]] },   // แบริเออร์แดง-ขาว ขอบทางเข้า–ออก ฝั่งซอย
        { type: 'barriers', c1: '#e8662a', c2: '#e8662a', pts: [[5.61, -18.4], [4.78, -21.0]] },   // แบริเออร์ส้ม บนทางเท้าหน้ารั้วก่อสร้าง
        { type: 'lawn', h: 0.04, color: '#b6a385', wall: '#a39073', pts: [[-47, -18], [3.63, -18], [-4.61, -44], [-47, -44]] },   // พื้นที่โครงการก่อสร้างของ รพ. (ในรั้ว)
        { type: 'hoarding', h: 2.4, pts: [[-47, -17.9], [3.77, -17.9], [-4.51, -44], [-47, -44], [-47, -17.9]] },   // รั้วชั่วคราวแผ่นเหล็กลูกฟูก + โครงแดง ล้อมโครงการก่อสร้างของ รพ. · ด้านถนนอยู่แนวหลังทางเท้า (ไม่ล้ำถนน)
        { type: 'tree', world: true, x: -49, z: -4, s: 1.35 },
        { type: 'tree', world: true, x: -53, z: -11, s: 1.5 },
        { type: 'tree', world: true, x: -46, z: -15, s: 1.15 },
        { type: 'tree', world: true, x: -56, z: 19, s: 1.5 },
        { type: 'tree', world: true, x: -36, z: 15.5, s: 1.0 },
        { type: 'tree', world: true, x: -44, z: 8, s: 1.1 },   // ต้นไม้ใหญ่ขอบลานด้านตะวันตก
        { type: 'powerline', h: 10.5, pts: [[9.76, -6.72], [3.33, 17.44], [-3.87, 44.5]] },   // เสาไฟฟ้า + สายสื่อสารระโยงระยาง ริมซอย 22 (เฉพาะช่วงซอย)
        { type: 'powerline', h: 9, pts: [[4.26, -9.21], [-1.39, 12.05], [-7.05, 33.31]] },
        { type: 'powerline', h: 8, pts: [[9.01, -5.88], [1.3, 23.11], [-5.9, 50.17]] },
        { type: 'powerline', h: 10.5, pts: [[6.33, -11.5], [4.39, -17.6], [-3.98, -44], [-12.23, -70]] },   // เสาไฟฟ้าริม ถ.ตากสิน แนวเดียวกับรั้ว (หลังทางเท้า)
        { type: 'footbridge', a: [0.03, -34], b: [37.06, -34], h: 5.6, w: 2.2, stairs: [{ at: 'a', dir: 17.6, run: 9.8 }, { at: 'b', dir: 197.6, run: 9.8 }] },   // สะพานลอยคนข้าม ถ.สมเด็จพระเจ้าตากสิน (บันไดลงตามทางเท้าทั้ง 2 ฝั่ง ตามภาพถนน)
      ] },
    { match: /นิคมอุตสาหกรรมบางปู/, lat: 13.5415050, lon: 100.6623270, yaw: 153.4, stand: 0.81, ovtClear: 0,   // นิคมอุตสาหกรรมบางปู — เขตหอถังสูง/สถานีสูบ มุมถนนพัฒนา 1 × ซอย 6A (ต.แพรกษา)
                 // ตามแบบติดตั้ง (แบบที่ 2 + แผงโซลาร์) + ภาพหน้างาน + ภาพดาวเทียม Google ที่ผู้ใช้ส่ง: ตู้ยกบนแท่นเหล็กสูง 81 ซม. + บันได (กันน้ำท่วม) ชิดรั้วตาข่ายด้านซอย หันหน้าเข้าด้านใน (ทิศเหนือ)
                 // พิกัดผู้ใช้ 13.54155, 100.66235 (หมุดใน Google) → ตู้ชิดรั้วห่างหมุดไปทางซอย ~5.5 ม. · เส้นซอย 6A/6B ใน OSM คลาดไปทางใต้ ~25 ม. → ซ่อนแล้ววาดใหม่ตามภาพดาวเทียม
      roadHide: [903987934, 176784703],
      ovtHide: [[[-28.63, -10.27], [-13.43, -17.88], [-5.59, -2.23], [-20.79, 5.38]]],   // อาคาร Overture ที่ตกบนซอย 6A (ไม่มีจริง)
      treeHide: [[[-36.0, 8.52], [4.24, -11.63], [29.99, 39.78], [-10.25, 59.93]], [[-78.28, -22.31], [100.55, -111.86], [117.57, -77.89], [-61.26, 11.66]], [[-178.86, 33.65], [-54.58, -28.59], [-38.91, 2.71], [-163.19, 64.95]]],   // ไม่ปลูกต้นไม้อัตโนมัติในเขตหอถัง/ริมคลอง/ฝั่งตรงข้ามซอย
      roadNames: [{ text: 'ซอย 6A', e: 6.88, n: -17.53 }],
      props: [   // พิกัดจริง (ตอ., เหนือ) ม. จากตู้ — กรอบแนวซอย 6A (116.6°) × แนวถนนพัฒนา 1 (26.6°)
        { type: 'road', w: 13, y: -0.06, noLine: true, color: '#d9d3c7', edge: '#bdb6aa', pts: [[-39.17, 5.52], [110.6, -69.48]] },   // ทางเท้าซอย 6A
        { type: 'road', w: 8, pts: [[-44.54, 8.21], [110.6, -69.48]] },   // ซอย 6A (ตำแหน่งตามภาพดาวเทียม)
        { type: 'road', w: 13, y: -0.06, noLine: true, color: '#d9d3c7', edge: '#bdb6aa', pts: [[-49.9, 10.9], [-159.89, 60.38]] },
        { type: 'road', w: 8, pts: [[-44.54, 8.21], [-159.89, 60.38]] },   // ซอย 6B (ฝั่งตะวันตกของถนนพัฒนา 1)
        { type: 'lawn', h: 0.03, color: '#7aa957', wall: '#8a9a6c', pts: [[-23.56, 9.9], [5.94, -4.88], [28.2, 39.56], [-1.31, 54.34]] },   // สนามหญ้าในเขตหอถังสูง/สถานีสูบ
        { type: 'lawn', h: 0.03, color: '#79a455', wall: '#8a9a6c', pts: [[2.47, 82.64], [10.78, 78.48], [-23.56, 9.9], [115.48, -59.73], [113.51, -63.66], [-33.85, 10.13]] },   // คันคลอง/แนวหญ้า (ด้านซอย + ด้านถนนพัฒนา 1)
        { type: 'lawn', h: 0.045, round: 2.5, color: '#55716a', wall: '#7d8a80', pts: [[5.86, 80.94], [9.26, 79.24], [-25.4, 10.03], [115.17, -60.35], [114.0, -62.68], [-29.96, 9.41]] },   // คลองเล็กกั้นระหว่างถนนพัฒนา 1 กับเขตหอถัง แล้วเลี้ยวเลียบซอย 6A (ตามภาพดาวเทียม/ภาพถนน)
        { type: 'lawn', h: 0.06, color: '#d4d0c7', wall: '#bdb8ae', pts: [[-30.67, 9.77], [-29.96, 9.41], [5.86, 80.94], [5.15, 81.3]] },   // ขอบคลองดาดคอนกรีต (ฝั่งถนน)
        { type: 'chainlink', h: 2.0, plinth: 0.6, pts: [[-1.31, 54.34], [-23.56, 9.9], [1.38, -2.59]] },   // รั้วตาข่ายบนกำแพงบล็อก: ด้านถนนพัฒนา 1 + ด้านซอย 6A (หลังตู้)
        { type: 'chainlink', h: 2.0, plinth: 0.6, pts: [[3.53, -3.67], [5.94, -4.88], [28.2, 39.56], [-1.31, 54.34]] },
        { type: 'chainlink', h: 1.9, plinth: 0, span: 2.4, pts: [[1.43, -2.62], [3.46, -3.69]] },   // ประตูรั้วตาข่าย (ข้างตู้)
        { type: 'box', world: true, x: 0.25, z: -1.41, rot: 0, w: 0.09, h: 4.6, d: 0.09, color: '#b9bec2' },   // เสาเหล็กรับสายไฟเข้าตู้
        { type: 'box', world: true, x: -5.1, z: -4.38, rot: 0, w: 0.1, h: 5.0, d: 0.1, color: '#c3c8cb' },   // เสาเหล็กใหม่บนทางเท้า (เดินสายลอยอากาศเข้าตู้)
        { type: 'wire', a: [-5.1, -4.38, 4.8], b: [0.25, -1.41, 4.45], sag: 0.35 },   // สายไฟลอยอากาศข้ามคลองเข้าตู้
        { type: 'lampRound', world: true, x: 1.86, z: -0.54, h: 3.3 },   // เสาไฟสนามหัวกลม ข้างตู้
        { type: 'powerline', h: 8.5, pts: [[2.01, -2.01]] },   // เสาคอนกรีตในรั้ว ข้างตู้
        { type: 'pipeRun', noSup: true, pipes: [['#1e2124', 0.06, 0.03]], pts: [[-5.25, 44.12], [-5.38, 44.19], [-22.42, 10.17], [-0.87, -0.63], [-0.54, 0.05]] },   // ท่อ HDPE น้ำตัวอย่างจากมิเตอร์ข้างประตูน้ำ (~50 ม. ตามแนวในแบบ)
        { type: 'pipeRun', noSup: true, pipes: [['#22262a', 0.16, 0.07]], pts: [[0.22, -0.78], [-1.03, -3.29]] },   // ท่อน้ำทิ้งจากตู้ลงคลอง (~2 ม.)
        { type: 'box', world: true, x: 0.42, z: -2.5, rot: 26.6, w: 0.9, h: 0.55, d: 0.9, color: '#a9a69f' },   // บ่อพักคอนกรีตริมคลอง
        { type: 'powerline', h: 10, pts: [[-29.65, 7.8], [-5.77, -4.16], [22.22, -18.17], [49.04, -31.6]] },   // เสาไฟฟ้าคอนกรีตริมทางเท้า ซอย 6A
        { type: 'box', world: true, x: -5.84, z: -4.29, rot: 206.6, y: 1.9, w: 0.42, h: 0.55, d: 0.2, color: '#d7a46c', band: '#c58d55' },   // ตู้มิเตอร์ไฟฟ้าบนเสา
        { type: 'powerline', h: 10.5, pts: [[-33.27, 9.95], [-20.73, 34.98], [-8.19, 60.02], [4.35, 85.06]] },   // เสาไฟฟ้าริมถนนพัฒนา 1
        { type: 'casuarina', world: true, x: -2.57, z: 0.9, s: 1.0 },
        { type: 'casuarina', world: true, x: -8.32, z: 4.61, s: 1.05 },
        { type: 'casuarina', world: true, x: 5.99, z: -9.26, s: 0.92 },
        { type: 'casuarina', world: true, x: -18.16, z: 2.83, s: 0.95 },   // ต้นสนทะเล (ตามภาพหน้างาน)
        { type: 'tree', world: true, x: -18.1, z: 11.86, s: 1.35 },
        { type: 'tree', world: true, x: -16.71, z: 18.44, s: 1.25 },
        { type: 'tree', world: true, x: -8.03, z: 34.22, s: 1.4 },
        { type: 'tree', world: true, x: -10.64, z: 7.79, s: 1.15 },
        { type: 'tree', world: true, x: 0.02, z: 26.83, s: 1.2 },
        { type: 'tree', world: true, x: -3.55, z: 44.28, s: 1.2 },   // ต้นไม้ใหญ่ในเขตหอถัง ริมรั้วด้านถนน (ภาพดาวเทียม/ภาพถนน)
        { type: 'lattice', world: true, x: -2.9, z: 9.84, rot: 26.6, h: 36, base: 3.2 },   // เสาโครงเหล็กสื่อสาร
        { type: 'chainlink', h: 2.0, plinth: 0.25, pts: [[-7.2, 8.41], [-1.47, 5.55], [1.39, 11.27], [-4.33, 14.13], [-7.2, 8.41]] },   // รั้วล้อมฐานเสาสื่อสาร
        { type: 'waterTower', world: true, x: -9.34, z: 18.65, rot: 26.6, h: 22, col: 3.6, r: 5.0 },   // หอถังสูงสีชมพู
        { type: 'booth', world: true, x: 8.73, z: 17.44, rot: 206.6, w: 14, d: 10, h: 4.2, roof: '#5f6367', trim: '#8e2b25' },   // อาคารสูบน้ำ (ผนังขาว ช่องระบายลม หลังคาจั่ว)
        { type: 'slab', h: 3.2, top: '#bdb9b1', wall: '#d2cec6', pts: [[7.4, 30.41], [22.15, 23.02], [29.32, 37.32], [14.56, 44.71]] },   // ถังพักน้ำคอนกรีต (ด้านเหนือ ตามภาพดาวเทียม)
        { type: 'road', w: 1.4, y: -0.12, noLine: true, color: '#cbc7be', edge: '#b9b4aa', pts: [[2.46, -3.13], [9.62, 11.17]] },   // ทางเดินคอนกรีต จากประตูรั้วไปอาคารสูบน้ำ
        { type: 'pipeRun', noSup: true, pipes: [['#2a2d30', 0.18, 0.2]], pts: [[-7.75, 44.14], [-4.71, 42.62]] },   // ท่อเคลือบดำโผล่จากฝั่งคลอง ลอดรั้วเข้ามา
        { type: 'mainValve', world: true, x: -2.66, z: 41.59, rot: 206.6, len: 5, r: 0.2 },   // ประตูน้ำ + วาล์วระบายอากาศ + ราวเหล็ก + มิเตอร์น้ำ (แยกน้ำเข้าตู้วัด)
        { type: 'pipeRun', pipes: [['#2c7fd4', 0.75, 0.2]], pts: [[-0.51, 40.52], [9.77, 35.37]] },   // ท่อเข้าถังเก็บน้ำ
        { type: 'pipeRun', pipes: [['#2c7fd4', 0.55, 0.17]], pts: [[14.06, 26.96], [11.46, 21.77]] },   // ถังเก็บน้ำ → อาคารสูบน้ำ
        { type: 'pipeRun', pipes: [['#2c7fd4', 0.55, 0.17]], pts: [[0.99, 15.83], [0.55, 14.94], [-6.97, 18.7]] },   // อาคารสูบน้ำ → หอถังสูง
        { type: 'pipeRun', pipes: [['#2c7fd4', 0.55, 0.17]], pts: [[-9.11, 16.64], [-14.49, 5.91]] },   // หอถังสูง → จ่ายออกท่อเมนริมซอย 6A
        { type: 'box', world: true, x: -14.49, z: 5.91, rot: 26.6, w: 0.38, h: 0.62, d: 0.38, color: '#2a2d30' },   // ข้องอลงดิน (ลอดรั้วออกไปท่อเมน)
        { type: 'road', w: 5, y: -0.1, noLine: true, color: '#c7bba6', edge: '#b6aa94', pts: [[5.98, -12.62], [36.7, 48.72]] },   // ทางดินด้านตะวันออกของเขตหอถัง
        { type: 'hedgeLine', h: 1.1, d: 1.0, pts: [[-41.23, -1.94], [-14.41, -15.38]] },   // แนวพุ่มไม้หน้าโรงงานฝั่งตรงข้ามซอย (ภาพหน้างาน)
        { type: 'hedgeLine', h: 1.1, d: 1.0, pts: [[-7.26, -18.96], [24.93, -35.08]] },
        { type: 'palaceFence', world: true, x1: -41.55, z1: -2.57, x2: -14.72, z2: -16.0, h: 1.8, plinth: 0.5, span: 2.6, post: 0.3, cap: false, color: '#f2f2ef', bar: '#d9dadb' },
        { type: 'palaceFence', world: true, x1: -7.57, z1: -19.58, x2: 24.62, z2: -35.7, h: 1.8, plinth: 0.5, span: 2.6, post: 0.3, cap: false, color: '#f2f2ef', bar: '#d9dadb' },   // รั้วขาวโรงงานฝั่งตรงข้าม
        { type: 'modernBox', world: true, x: -30.25, z: -29.14, rot: 206.6, w: 40, d: 22, h: 12 },   // อาคารโรงงานกระจกฟ้า-ขาว ฝั่งตรงข้ามซอย
        { type: 'sign', world: true, x: -12.0, z: -19.49, rot: 26.6, y: 1.6, w: 0.75, h: 0.75, text: '+', fg: '#111111', bg: '#f4c430', post: true },   // ป้ายเตือนทางแยก
      ] },
    { match: /จิตรลดา/, lat: 13.772515, lon: 100.520836, yaw: 153, camOff: -27, cabShift: [-0.4, -2.0],   // ตู้ลึกเข้าไปในซอก 2 ม.                 // ในซอกระหว่างปลายอาคารเสาเรียง กับประตู/ป้อมรักษาการณ์ทางเข้าวัง · ตู้หันออกถนน
      bld: { 1537116220: { style: 'colonnade', h: 4.6, noSign: true }, 1537135506: { hide: true } }, noBarrierR: 45,   // 1537135506 = จุดประตู/ป้อม ไม่ใช่ตึก
      palace: { a: [-183.5, 74.8], b: [39.8, -6.8], r: 450 },
      props: [   // กรอบตามตู้: x+ = ขวามือคนยืนหน้าตู้ (ตอ.เฉียงเหนือ), z+ = ไปทางถนน · world: true = พิกัดจริง (ตอ., เหนือ)
        { type: 'road', w: 7, pts: [[-14.7, 33.6],[-14.5, 28.0],[-14.3, 23.2],[-14.0, 14.8],[-13.6, 5.8],[-13.3, -0.6],[-9.7, -83.4]] },                                     // ถ.พระกุเวชมรรคา ทางเข้าพระราชวังจาก ถ.ราชวิถี
        { type: 'road', w: 13, pts: [[-14.7, 33.6], [-14.4, 25.1]] },                 // ปากทางเข้า (กว้าง)
        { type: 'gate', world: true, x: -13.9, z: 8.6, rot: 0, w: 7.6, h: 4 },                                       // ประตูวัง (เสาครีม + บานเหล็กดัด)
        { type: 'guardhouse', world: true, x: -7.7, z: 6.1, rot: 0 },                                    // ป้อมรักษาการณ์ข้างประตู
        { type: 'palaceFence', world: true, x1: -2.0, z1: -3.6, x2: -2.0, z2: 2.3, h: 1.9, plinth: 0.7, span: 2.4 },                          // รั้วขาว: จากข้างตู้ ตรงออกมาด้านหน้า
        { type: 'palaceFence', world: true, x1: -2.0, z1: 2.3, x2: -6.8, z2: 8.65, h: 1.9, plinth: 0.7, span: 2.6 },                          // … เฉียงออกไปทางประตู
        { type: 'palaceFence', world: true, x1: -6.8, z1: 8.65, x2: -9.1, z2: 9.0, h: 1.9, plinth: 0.7, span: 2.4 },                          // … แล้วชนเสาประตู
        { type: 'tree', x: -10.7, z: 19.3, s: 1.4 }, { type: 'tree', x: -23.7, z: 19.1, s: 1.3 }, { type: 'tree', x: -33.7, z: 9.8, s: 1.6 },
      ] },
  ];

  function cabFix(st) {
    const f = CAB_FIX.find(x => x.match.test(st.name || ''));
    return f ? Object.assign({}, st, { lat: f.lat, lon: f.lon, yaw: f.yaw, propYaw: f.propYaw, camOff: f.camOff || 0, cabShift: f.cabShift || null, pipeSide: f.pipeSide || null, extra: f.extra || null, ovtClear: f.ovtClear != null ? f.ovtClear : 30, ovtHide: f.ovtHide || null, treeHide: f.treeHide || null, stand: f.stand || 0, canopy: f.canopy, props: f.props, hideR: f.hide || 0,
      bld: f.bld, noBarrierR: f.noBarrierR || 0, roadW: f.roadW || null, roadHide: f.roadHide || null, roadKeep: f.roadKeep || null, roadNames: f.roadNames || null, palace: f.palace || null, fixed: true }) : st;
  }

  // ═════════════════════════════════════════════════════════════════════════
  //  เมือง 3 มิติมีสี — สร้างจากข้อมูล OpenStreetMap รอบสถานี (แนวเดียวกับ Longdo: procedural จาก OSM)
  //  อาคาร: ผนังสีตามประเภท + หน้าต่าง (กลางคืนไฟติด) · หลังคาจั่ว/ปั้นหยา/เรียบ · วัด = หลังคาทรงไทย
  //  ต้นไม้: จุดต้นไม้ OSM + แนวต้นไม้ + สวน/ป่า + ต้นไม้ริมถนน · ถังน้ำบนหลังคาตึกแถว
  // ═════════════════════════════════════════════════════════════════════════
  const R_CITY = 550;                         // รัศมีที่สร้างเมืองมีสี (ม.) — นอกนี้ใช้กล่องของแผนที่ฐาน
  const _osmCache = {};
  async function fetchOSM(lat, lon, r) {
    const key = lat.toFixed(5) + ',' + lon.toFixed(5) + ',' + r;
    if (_osmCache[key]) return _osmCache[key];
    if (CFG.osmStatic) { const j = await (await fetch(CFG.osmStatic)).json(); return (_osmCache[key] = j); }
    const A = `(around:${r},${lat},${lon})`;
    const q = `[out:json][timeout:50];(` +
      `way["building"]${A};relation["building"]["type"="multipolygon"]${A};` +
      `node["natural"="tree"]${A};way["natural"="tree_row"]${A};` +
      `way["leisure"~"^(park|garden|golf_course)$"]${A};` +
      `way["landuse"~"^(grass|forest|recreation_ground|cemetery|meadow|village_green|orchard)$"]${A};` +
      `way["natural"~"^(wood|scrub|grassland)$"]${A};` +
      `way["highway"~"^(trunk|primary|secondary|tertiary|residential|unclassified|living_street)$"]${A};` +
      `node["man_made"="stupa"]${A};way["man_made"="stupa"]${A};` +
      `way["amenity"="place_of_worship"]${A};relation["amenity"="place_of_worship"]${A};` +
      `way["railway"~"^(light_rail|subway|monorail|rail)$"]${A};way["barrier"~"^(fence|wall|retaining_wall)$"]${A};` +
      `way["amenity"~"^(hospital|school|university|college|clinic)$"]${A};relation["amenity"~"^(hospital|school|university|college|clinic)$"]${A};` +
      `);out body geom qt;`;
    let lastErr;
    for (const url of CFG.overpass) {
      try {
        const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
        if (res.ok) return (_osmCache[key] = await res.json());
        lastErr = new Error('HTTP ' + res.status);
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('Overpass');
  }

  // ── ข้อมูลเมืองที่สร้างไว้ล่วงหน้า (เร็ว เปิดได้ทุกเครื่อง) → ถ้าไม่มีค่อยดึงสดจาก Overpass ──
  let _cityIdx = null;
  function cityIndex() {
    if (!_cityIdx) _cityIdx = fetch(CFG.cityBase + 'index.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    return _cityIdx;
  }
  function decodeCity(j) {                    // รูปแบบย่อ v2 → รูปแบบเดียวกับ Overpass
    const lat0 = j.c[0], lon0 = j.c[1], kx = j.k[0], kz = j.k[1];
    const dec = g => { const out = []; let x = 0, z = 0; for (let i = 0; i < g.length; i += 2) { x += g[i]; z += g[i + 1]; out.push({ lat: lat0 + z / 10 / kz, lon: lon0 + x / 10 / kx }); } return out; };
    return { elements: j.e.map(e => {
      const o = { type: e.y === 'w' ? 'way' : e.y === 'n' ? 'node' : 'relation', id: e.id, tags: e.t };
      if (e.y === 'n') { const q = dec(e.g)[0]; o.lat = q.lat; o.lon = q.lon; }
      else if (e.y === 'w') o.geometry = dec(e.g);
      else o.members = (e.m || []).map(m => ({ type: 'way', role: m[0], geometry: dec(m[1]) }));
      return o;
    }) };
  }
  async function getOSM(st) {
    if (CFG.osmStatic) return { osm: await fetchOSM(st.lat, st.lon, R_CITY + 120), src: 'test' };
    if (st.cityFile) {                                   // ใช้ข้อมูลเมืองที่เตรียมไว้ของสถานีใกล้เคียง (ไม่ต้องรอ Overpass)
      try { const r = await fetch(CFG.cityBase + st.cityFile); if (r.ok) { const j = await r.json(); return { osm: decodeCity(j), src: 'prebuilt', updated: null }; } } catch (e) { console.warn('[SD3D] cityFile', e); }
    }
    try {
      const idx = await cityIndex();
      if (idx && idx.stations) {
        const kx = 111320 * Math.cos(st.lat * Math.PI / 180); let best = null;
        for (const s of idx.stations) { const d = Math.hypot((s.lat - st.lat) * 110540, (s.lon - st.lon) * kx); if (!best || d < best.d) best = { d, s }; }
        if (best && best.d < 150 && best.s.file) {
          const r = await fetch(CFG.cityBase + best.s.file);
          if (r.ok) return { osm: decodeCity(await r.json()), src: 'prebuilt', updated: best.s.updated };
        }
      }
    } catch (e) { console.warn('[FRC3D] ข้อมูลล่วงหน้า', e); }
    return { osm: await fetchOSM(st.lat, st.lon, R_CITY + 120), src: 'overpass' };
  }

  // ── เครื่องมือเรขาคณิต (หน่วยเมตร: x = ตะวันออก, z = ใต้) ─────────────────
  function hash(n) { let x = (n | 0) ^ 0x9e3779b9; x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  function areaXZ(r) { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  function pip(x, z, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if (((a[1] > z) !== (b[1] > z)) && (x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0])) c = !c; } return c; }
  function hull(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  function obb(ring) {                          // กรอบสี่เหลี่ยมเล็กที่สุดที่ครอบรูปอาคาร (ใช้วางหลังคาจั่ว)
    const h = hull(ring); let best = null;
    for (let i = 0; i < h.length; i++) {
      const a = h[i], b = h[(i + 1) % h.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      let mnU = 1e9, mxU = -1e9, mnV = 1e9, mxV = -1e9;
      for (const q of h) { const u = q[0] * ux + q[1] * uz, v = -q[0] * uz + q[1] * ux; mnU = Math.min(mnU, u); mxU = Math.max(mxU, u); mnV = Math.min(mnV, v); mxV = Math.max(mxV, v); }
      const ar = (mxU - mnU) * (mxV - mnV);
      if (!best || ar < best.area) best = { area: ar, ux, uz, cu: (mnU + mxU) / 2, cv: (mnV + mxV) / 2, hl: (mxU - mnU) / 2, hw: (mxV - mnV) / 2 };
    }
    if (!best) return null;
    if (best.hw > best.hl) {                   // ให้แกน u เป็นด้านยาวเสมอ
      const { ux, uz, cu, cv } = best; best.ux = -uz; best.uz = ux; best.cu = cv; best.cv = -cu; const t = best.hl; best.hl = best.hw; best.hw = t;
    }
    best.cx = best.cu * best.ux - best.cv * best.uz; best.cz = best.cu * best.uz + best.cv * best.ux;
    return best;
  }
  function segDist(px, pz, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz; let t = L2 ? ((px - a[0]) * dx + (pz - a[1]) * dz) / L2 : 0; t = Math.max(0, Math.min(1, t)); const x = a[0] + t * dx, z = a[1] + t * dz; return [Math.hypot(px - x, pz - z), x, z]; }
  function ringDist(px, pz, r) { if (pip(px, pz, r)) return 0; let d = 1e9; for (let i = 0; i < r.length; i++) d = Math.min(d, segDist(px, pz, r[i], r[(i + 1) % r.length])[0]); return d; }
  function num(v) { const m = String(v == null ? '' : v).replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; }
  function toRings(el, P) {
    const ringOf = g => { const r = g.map(p => P(p.lat, p.lon)); if (r.length > 2 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop(); return r; };
    if (el.type === 'way' && el.geometry && el.geometry.length > 3) return { outer: [ringOf(el.geometry)], inner: [] };
    if (el.type === 'relation' && el.members) {
      const join = list => {                     // ต่อเส้น outer/inner ที่ถูกแบ่งเป็นท่อนๆ ให้เป็นวง
        const segs = list.filter(m => m.geometry && m.geometry.length > 1).map(m => m.geometry.slice()), out = [];
        while (segs.length) {
          let cur = segs.shift();
          for (let guard = 0; guard < 200; guard++) {
            const a = cur[0], b = cur[cur.length - 1];
            if (a.lat === b.lat && a.lon === b.lon) break;
            const i = segs.findIndex(s => (s[0].lat === b.lat && s[0].lon === b.lon) || (s[s.length - 1].lat === b.lat && s[s.length - 1].lon === b.lon));
            if (i < 0) break;
            let s = segs.splice(i, 1)[0]; if (!(s[0].lat === b.lat && s[0].lon === b.lon)) s = s.reverse();
            cur = cur.concat(s.slice(1));
          }
          if (cur.length > 3) out.push(ringOf(cur));
        }
        return out;
      };
      return { outer: join(el.members.filter(m => m.role !== 'inner')), inner: join(el.members.filter(m => m.role === 'inner')) };
    }
    return null;
  }

  // ── สีและความสูงตามประเภทอาคาร ─────────────────────────────────────────────
  const WALL = {
    house: ['#f1e4c8', '#efd9b4', '#f4ecd9', '#e9dcc6', '#f3e1cf', '#e6eef0'],
    shop: ['#ece6da', '#e6d8bf', '#dfe5e9', '#ecd8cf', '#e2e6d4', '#f0e0c4', '#d8d4cc', '#e9e1ef', '#f2e9d0'],
    apt: ['#ebe4d6', '#e4ddd0', '#efe8dc', '#dfe3e6', '#f1ece2'],
    office: ['#dfe6ec', '#d5dde4', '#e6eaee'],
    ind: ['#d5dade', '#cfd6dc', '#dcdfe1', '#c9d3db'],
    school: ['#f3dcb2', '#f0d3a1', '#efe0c0', '#f2e6c9'],
    hosp: ['#f7f8f8', '#f1f4f6'],
    civic: ['#f1e6cf', '#ecdfc3', '#f3ecdc'],
    temple: ['#fbf8f0'],
  };
  const ROOF_TILE = ['#a8573a', '#9a4e36', '#b66b47', '#8a5244', '#7d6b63', '#6c7f92', '#5f7489', '#8e9aa3', '#9b5a3f', '#7a8f7c'];
  const ROOF_FLAT = ['#9c978e', '#a49e93', '#918d86', '#a8a297', '#95938e', '#a09588'];
  const AWNING = ['#c0392b', '#2e6fbd', '#1e8449', '#d4ac0d', '#8e44ad', '#d35400', '#16a085', '#7f8c8d'];
  function classify(t) {
    const b = (t.building || 'yes').toLowerCase(), am = (t.amenity || '').toLowerCase();
    if (b === 'roof' || b === 'carport') return 'roof';
    if (/^(temple|wat|monastery|shrine|church|chapel|mosque|cathedral|religious)$/.test(b) || am === 'place_of_worship' || am === 'monastery') return 'temple';
    if (/^(house|detached|semidetached_house|bungalow|hut|cabin|shed|farm|terrace|houseboat|static_caravan)$/.test(b)) return 'house';
    if (/^(apartments|residential|dormitory|hotel|condominium)$/.test(b)) return 'apt';
    if (/^(commercial|retail|supermarket|kiosk|shop|shophouse)$/.test(b)) return 'shop';
    if (/^(office)$/.test(b)) return 'office';
    if (/^(industrial|warehouse|factory|hangar|manufacture|garage|garages|parking|service|storage_tank|transformer_tower)$/.test(b)) return 'ind';
    if (/^(school|university|college|kindergarten)$/.test(b) || /school|university|college|kindergarten/.test(am)) return 'school';
    if (/^(hospital|clinic)$/.test(b) || /hospital|clinic/.test(am)) return 'hosp';
    if (/^(government|civic|public|train_station|transportation|fire_station|police)$/.test(b)) return 'civic';
    return 'yes';
  }
  function pick(arr, r) { return arr[Math.floor(r * arr.length) % arr.length]; }

  // ── ลายผนัง (ช่อง 3.6 ม. × ชั้น 3.2 ม.) — กลางวัน + กลางคืน (ไฟติดบางห้อง) ──
  //    แต่ละแบบเป็นภาพ 4×4 ช่อง สุ่มรายละเอียดต่างกัน เพื่อไม่ให้ซ้ำจนดูเป็นลาย
  function roundPoly(pts, r) {                 // ลบมุมรูปหลายเหลี่ยมให้โค้ง (เส้นโค้งกำลังสองที่แต่ละมุม)
    const n = pts.length, out = [];
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
      const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]); if (!l1 || !l2) { out.push(b); continue; }
      const rr = Math.min(r, l1 * 0.45, l2 * 0.45);
      const p0 = [b[0] + (a[0] - b[0]) * rr / l1, b[1] + (a[1] - b[1]) * rr / l1], p2 = [b[0] + (c[0] - b[0]) * rr / l2, b[1] + (c[1] - b[1]) * rr / l2];
      for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; out.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p2[1]]); }
    }
    return out;
  }
  const _texCache = {};
  function facade(T, type) {
    if (_texCache[type]) return _texCache[type];
    const CL = CFG.cityStyle === 'clean';
    const NT = { '#dad6cf': '#d9dcde', '#c9c4ba': '#c6cbce', '#e8e5df': '#e7e9ea', '#d9d4cb': '#d7dadc', '#e3dfd8': '#e3e5e6', '#d7d2c9': '#d5d8da' }, NC = c => CL && NT[c] ? NT[c] : c;   // โทนเทาเย็นแทนครีม                                   // แบบขาวเทา: กระจกใสสีเดียว ไม่มีม่าน/ป้ายสี
    const N = 4, S = 128;
    const make = night => {
      const c = document.createElement('canvas'); c.width = c.height = N * S; const g = c.getContext('2d');
      g.fillStyle = night ? '#000' : '#fff'; g.fillRect(0, 0, N * S, N * S);
      const r = rng(type.length * 977 + (night ? 5 : 1)), rr = rng(type.length * 977 + 1);   // rr: ตำแหน่งเหมือนกันทั้งกลางวัน/คืน
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const x = i * S, y = j * S, lit = r() < 0.45, warm = r() < 0.7, q = rr(), q2 = rr(), q3 = rr();
        const L = (cx, cy, w, h) => { if (night && lit) { g.fillStyle = warm ? '#ffd58a' : '#d4e8ff'; g.fillRect(cx, cy, w, h); } };
        if (type === 'win' || type === 'apt' || type === 'house') {
          const ww = type === 'house' ? 46 : 62, wh = type === 'house' ? 50 : 56, wx = x + (S - ww) / 2, wy = y + 30;
          if (!night) {
            g.fillStyle = NC('#dad6cf'); g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);          // กรอบปูน
            if (CL) { const gr = g.createLinearGradient(wx, wy, wx + ww * 0.4, wy + wh); gr.addColorStop(0, '#c4d4dc'); gr.addColorStop(0.55, '#a3b9c5'); gr.addColorStop(1, '#8ea6b3'); g.fillStyle = gr; }
            else g.fillStyle = q < 0.25 ? '#7f95a8' : '#5f7486';
            g.fillRect(wx, wy, ww, wh);   // กระจก
            g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(wx, wy, ww, 9);
            g.fillStyle = NC('#c9c4ba'); g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
            if (q2 < 0.35) { g.fillStyle = NC('#e8e5df'); g.fillRect(wx + ww - 6, wy + wh + 10, 30, 20); g.fillStyle = '#aab0b5'; for (let k = 0; k < 4; k++) g.fillRect(wx + ww - 2, wy + wh + 13 + k * 4, 22, 1.5); }   // คอมแอร์
            if (type === 'apt') { g.fillStyle = NC('#d9d4cb'); g.fillRect(x + 6, y + 96, S - 12, 8); g.fillStyle = '#9aa0a6'; for (let k = 10; k < S - 10; k += 9) g.fillRect(x + k, y + 98, 2, -22); g.fillRect(x + 6, y + 74, S - 12, 3); }   // ระเบียง
            if (!CL && q3 < 0.2 && type !== 'house') { g.fillStyle = '#b07a52'; g.fillRect(wx, wy, ww, wh); }      // ม่าน
            g.fillStyle = NC('#e3dfd8'); g.fillRect(x, y + S - 6, S, 6);                                          // แนวพื้นชั้น
          } else L(wx, wy, ww, wh);
        } else if (type === 'glass') {
          if (!night) {
            const gr = g.createLinearGradient(x, y, x + S * 0.3, y + S); gr.addColorStop(0, q < 0.5 ? '#c9dbe3' : '#bcd1da'); gr.addColorStop(0.55, q < 0.5 ? '#9fbccb' : '#a9c4d0'); gr.addColorStop(1, '#86a6b6');
            g.fillStyle = gr; g.fillRect(x, y, S, S);                                   // กระจกใส สะท้อนฟ้า (ฟ้าอมเทาอ่อน)
            g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(x, y + S * 0.7); g.lineTo(x + S * 0.6, y); g.lineTo(x + S * 0.8, y); g.lineTo(x, y + S); g.fill();
            g.fillStyle = '#c8d0d6'; g.fillRect(x, y, 4, S); g.fillRect(x + S / 2 - 1, y, 2, S); g.fillRect(x, y + S - 10, S, 10);
          } else { if (lit) { g.fillStyle = warm ? '#ffe3a8' : '#dcecff'; g.fillRect(x + 4, y, S - 4, S - 10); } }
        } else if (type === 'hosp') {
          if (!night) { g.fillStyle = '#6e8fa8'; g.fillRect(x, y + 34, S, 50); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y + 34, S, 8); g.fillStyle = '#e9edf0'; g.fillRect(x + S - 6, y + 34, 6, 50); }
          else L(x, y + 34, S - 6, 50);
        } else if (type === 'shopG') {                       // ชั้นล่างตึกแถว: ประตูเหล็กม้วน / หน้าร้านกระจก + กันสาดสี + ป้าย
          if (!night) {
            const aw = CL ? '#d3d7d9' : AWNING[Math.floor(q * AWNING.length)];
            g.fillStyle = aw; g.fillRect(x, y + 6, S, 22);                                               // ป้ายร้าน
            g.fillStyle = CL ? 'rgba(120,132,140,.55)' : 'rgba(255,255,255,.85)'; for (let k = 0; k < 3; k++) g.fillRect(x + 18 + k * 30, y + 13, 20, 7);
            if (q2 < 0.45) { g.fillStyle = '#a7adb3'; g.fillRect(x + 6, y + 34, S - 12, S - 34); g.fillStyle = '#8c9298'; for (let k = y + 38; k < y + S; k += 6) g.fillRect(x + 6, k, S - 12, 2); }   // ประตูม้วน
            else { g.fillStyle = CL ? '#8fa5b1' : '#41505c'; g.fillRect(x + 6, y + 34, S - 12, S - 34); g.fillStyle = CL ? 'rgba(255,255,255,.3)' : 'rgba(255,240,200,.35)'; g.fillRect(x + 12, y + 44, S - 24, S - 54); g.fillStyle = NC('#d7d2c9'); g.fillRect(x + S / 2 - 2, y + 34, 4, S - 34); }
          } else if (q2 >= 0.45 || lit) { g.fillStyle = '#ffd48a'; g.fillRect(x + 8, y + 36, S - 16, S - 36); g.fillStyle = '#fff2c4'; g.fillRect(x, y + 6, S, 22); }
        } else if (type === 'ind') {                          // โกดัง: ลอนเมทัลชีท
          if (!night) { g.fillStyle = '#c3cad0'; for (let k = 0; k < S; k += 10) g.fillRect(x + k, y, 4, S); if (j === 0 && q < 0.3) { g.fillStyle = '#7d868e'; g.fillRect(x + 20, y + 40, 88, 88); } }
        } else if (type === 'palace') {                       // อาคารในวัง: ผนังขาว ประตู-หน้าต่างบานเกล็ดสูงสีเขียวเข้ม กรอบขาวนูน
          if (!night) {
            g.fillStyle = '#e4e0d6'; g.fillRect(x + 38, y + 14, 52, 104); g.fillStyle = '#2f4f3e'; g.fillRect(x + 44, y + 22, 40, 92);
            g.fillStyle = '#3d6450'; for (let k = 26; k < 110; k += 6) g.fillRect(x + 46, y + k, 36, 3);
            g.fillStyle = '#f2efe8'; g.fillRect(x + 63, y + 22, 2, 92); g.fillRect(x + 32, y + 8, 64, 6);
          } else { g.fillStyle = '#ffd68a'; g.fillRect(x + 44, y + 22, 40, 92); }
        } else if (type === 'temple') {                       // วัด: ผนังขาว หน้าต่างสูงกรอบแดง-ทอง ฐานแดง
          if (!night) {
            g.fillStyle = '#b8321f'; g.fillRect(x + 36, y + 22, 56, 92); g.fillStyle = '#e1b043'; g.fillRect(x + 42, y + 28, 44, 80);
            g.fillStyle = '#9b2a1a'; g.fillRect(x + 46, y + 32, 36, 72); g.fillStyle = '#e1b043'; g.beginPath(); g.moveTo(x + 32, y + 24); g.lineTo(x + 64, y + 4); g.lineTo(x + 96, y + 24); g.fill();
          } else { g.fillStyle = '#ffcf80'; g.fillRect(x + 46, y + 32, 36, 72); }
        }
      }
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / N, 1 / N); t.anisotropy = 8; return t;
    };
    return (_texCache[type] = { day: make(false), night: make(true) });
  }
  function tileTexture(T) {
    if (_texCache._tile) return _texCache._tile;
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, 64, 5); g.fillStyle = '#e4e4e4'; g.fillRect(0, 5, 64, 3);
    g.fillStyle = '#d6d6d6'; for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 2, 64);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return (_texCache._tile = t);
  }

  function buildCity(osm, P, opts) {
    const T = window.THREE;
    const B = {};                                       // ถังเรขาคณิตแยกตามวัสดุ
    const bucket = k => B[k] || (B[k] = { p: [], n: [], c: [], uv: [] });
    const push = (G, a, b, c, color, uvs) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      G.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); G.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      for (let i = 0; i < 3; i++) { const cc = Array.isArray(color) ? color[i] : color; G.c.push(cc.r, cc.g, cc.b); }
      if (uvs) G.uv.push(...uvs); else G.uv.push(0, 0, 0, 0, 0, 0);
    };
    const tri = (G, a, b, c, color, up, uvs) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * up[0] + ny * up[1] + nz * up[2] < 0) push(G, a, c, b, color, uvs && [uvs[0], uvs[1], uvs[4], uvs[5], uvs[2], uvs[3]]); else push(G, a, b, c, color, uvs);
    };
    const quad = (G, a, b, c, d, color, up, uv) => { tri(G, a, b, c, color, up, uv && [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]); tri(G, a, c, d, color, up, uv && [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]); };
    const C = h => new T.Color(h);
    const bInfo = [], trees = [], tanks = [], stupas = [], lamps = [], pillars = [], wcols = [];
    // แถบผนังเรียบรอบรูปหลายเหลี่ยม (คิ้ว/ฐาน) — ยื่นออก off ม.
    const band = (ring, y0, y1, col, off) => {
      const cx0 = ring.reduce((s2, q) => s2 + q[0], 0) / ring.length, cz0 = ring.reduce((s2, q) => s2 + q[1], 0) / ring.length;
      const r2 = off ? ring.map(q => { const dx = q[0] - cx0, dz = q[1] - cz0, L = Math.hypot(dx, dz) || 1; return [q[0] + dx / L * off, q[1] + dz / L * off]; }) : ring;
      for (let i = 0; i < r2.length; i++) {
        const a = r2[i], b = r2[(i + 1) % r2.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
        let n = [b[1] - a[1], 0, -(b[0] - a[0])]; if (((a[0] + b[0]) / 2 - cx0) * n[0] + ((a[1] + b[1]) / 2 - cz0) * n[2] < 0) n = [-n[0], 0, -n[2]];
        quad(bucket('plain'), [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col, n);
      }
      if (off) { const v2s = r2.map(q => new T.Vector2(q[0], q[1])); let tr2 = []; try { tr2 = T.ShapeUtils.triangulateShape(v2s, []); } catch (e) {}
        for (const f of tr2) { tri(bucket('plain'), [r2[f[0]][0], y1, r2[f[0]][1]], [r2[f[1]][0], y1, r2[f[1]][1]], [r2[f[2]][0], y1, r2[f[2]][1]], col, [0, 1, 0]);
          tri(bucket('plain'), [r2[f[0]][0], y0, r2[f[0]][1]], [r2[f[1]][0], y0, r2[f[1]][1]], [r2[f[2]][0], y0, r2[f[2]][1]], col.clone().multiplyScalar(0.8), [0, -1, 0]); } }
    };
    const PAL = opts.palace ? (() => { const pa = opts.palace; return { a: [pa.a[0], -pa.a[1]], b: [pa.b[0], -pa.b[1]], r: pa.r || 400 }; })() : null;   // เขตวัง: ฝั่งขวาของเส้น a→b (พิกัด ตอ./เหนือ)
    const r0 = opts.stationXZ, hideR = opts.radius, els = osm.elements || [];

    // ── ผนัง: ชั้นล่าง (ร้านค้า) แยกจากชั้นบน ──
    const walls = (ring, y0, y1, colTop, type, groundType) => {
      const dark = colTop.clone().multiplyScalar(0.74); let acc = 0;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
        const u0 = acc / 3.6, u1 = (acc + L) / 3.6; acc += L;
        const seg = (ya, yb, ty, ca, cb) => {
          const G = bucket('w_' + ty), A0 = [a[0], ya, a[1]], B0 = [b[0], ya, b[1]], A1 = [a[0], yb, a[1]], B1 = [b[0], yb, b[1]];
          const v0 = ya / 3.2, v1 = yb / 3.2;
          push(G, A0, B1, B0, [ca, cb, ca], [u0, v0, u1, v1, u1, v0]);
          push(G, A0, A1, B1, [ca, cb, cb], [u0, v0, u0, v1, u1, v1]);
        };
        const gH = Math.min(y1, y0 + 3.6);
        if (groundType && y1 - y0 > 4.5) { seg(y0, gH, groundType, dark, colTop); seg(gH, y1, type, colTop, colTop); }
        else seg(y0, y1, type, y0 > 0.5 ? colTop : dark, colTop);
      }
    };
    // ── หลังคาจั่ว/ปั้นหยา ตามกรอบ OBB ──
    const pitched = (ob, shape, h, roofC, wallC, ov, pitch, maxRise) => {
      const hl = ob.hl + ov, hw = ob.hw + ov, rise = Math.min(hw * pitch, maxRise);
      const W2 = (u, v, y) => [ob.cx + u * ob.ux - v * ob.uz, y, ob.cz + u * ob.uz + v * ob.ux];
      const baseY = h - 0.15, topY = baseY + rise, ridge = shape === 'gabled' ? hl : Math.max(0, hl - hw);
      const G = bucket('tile'), sl = Math.hypot(hw, rise);
      for (const s of [-1, 1]) {
        const cc = s > 0 ? roofC : roofC.clone().multiplyScalar(0.86);
        quad(G, W2(-ridge, 0, topY), W2(ridge, 0, topY), W2(hl, s * hw, baseY), W2(-hl, s * hw, baseY), cc, [0, 1, 0],
          [-ridge / 1.2, 0, ridge / 1.2, 0, hl / 1.2, sl / 0.45, -hl / 1.2, sl / 0.45]);
      }
      for (const e of [-1, 1]) {
        if (shape === 'gabled') tri(bucket('plain'), W2(e * hl, -hw, baseY), W2(e * hl, hw, baseY), W2(e * ridge, 0, topY), wallC, [e * ob.ux, 0, e * ob.uz]);
        else tri(G, W2(e * hl, -hw, baseY), W2(e * hl, hw, baseY), W2(e * ridge, 0, topY), roofC.clone().multiplyScalar(0.93), [0, 1, 0], [0, 0, hw / 0.6, 0, hw / 1.2, sl / 0.45]);
      }
      // ชายคา (แผ่นใต้ชายคาสีเข้ม ทำให้หลังคาดูมีความหนา)
      const fas = roofC.clone().multiplyScalar(0.6), P4 = [W2(-hl, -hw, baseY), W2(hl, -hw, baseY), W2(hl, hw, baseY), W2(-hl, hw, baseY)];
      for (let i = 0; i < 4; i++) { const a = P4[i], b = P4[(i + 1) % 4]; quad(bucket('plain'), a, b, [b[0], b[1] - 0.18, b[2]], [a[0], a[1] - 0.18, a[2]], fas, [ (a[0] + b[0]) / 2 - ob.cx, 0, (a[2] + b[2]) / 2 - ob.cz ]); }
    };
    // ── หลังคาทรงไทยซ้อนชั้น (วัด) ──
    const thaiRoof = (ob, h) => {
      const orange = C('#cf4b22'), orange2 = C('#b8401c'), green = C('#2f7d4a'), gold = C('#e3b23c'), pedi = C('#c9931f'), red = C('#a52a1a');
      const W2 = (u, v, y) => [ob.cx + u * ob.ux - v * ob.uz, y, ob.cz + u * ob.uz + v * ob.ux];
      const tier = (hl, hw, baseY, rise, ridgeL, endCap) => {
        const topY = baseY + rise, f = 0.7, G = bucket('tile'), sl = Math.hypot(hw, rise);
        for (const s of [-1, 1]) {
          const m0 = W2(-ridgeL, s * hw * (1 - f), baseY + rise * f), m1 = W2(ridgeL, s * hw * (1 - f), baseY + rise * f);
          quad(G, W2(-ridgeL, 0, topY), W2(ridgeL, 0, topY), m1, m0, s > 0 ? orange : orange2, [0, 1, 0], [-ridgeL, 0, ridgeL, 0, ridgeL, sl * f / 0.4, -ridgeL, sl * f / 0.4]);
          quad(G, m0, m1, W2(hl, s * hw, baseY), W2(-hl, s * hw, baseY), green, [0, 1, 0], [-ridgeL, 0, ridgeL, 0, hl, sl * (1 - f) / 0.4, -hl, sl * (1 - f) / 0.4]);
        }
        const rg = 0.16; quad(bucket('plain'), W2(-ridgeL, -rg, topY + 0.04), W2(ridgeL, -rg, topY + 0.04), W2(ridgeL, rg, topY + 0.04), W2(-ridgeL, rg, topY + 0.04), gold, [0, 1, 0]);
        for (const e of endCap) {
          tri(bucket('plain'), W2(e * hl, -hw, baseY), W2(e * hl, hw, baseY), W2(e * ridgeL, 0, topY), pedi, [e * ob.ux, 0, e * ob.uz]);     // หน้าบัน
          for (const s of [-1, 1]) {                                                                                                   // ใบระกาสีทอง
            const a = W2(e * hl, s * hw, baseY), b = W2(e * ridgeL, 0, topY), off = 0.18 * e;
            quad(bucket('plain'), a, b, [b[0] + off * ob.ux, b[1] + 0.25, b[2] + off * ob.uz], [a[0] + off * ob.ux, a[1] + 0.25, a[2] + off * ob.uz], gold, [e * ob.ux, 0.2, e * ob.uz]);
          }
          stupas.push({ chofa: true, p: W2(e * (ridgeL + 0.25), 0, topY), dir: e, ux: ob.ux, uz: ob.uz });
        }
      };
      const hw0 = ob.hw + 1.0, rise0 = Math.min(hw0 * 1.25, 13);
      tier(ob.hl + 1.0, hw0, h - 0.3, rise0, ob.hl + 1.0, [-1, 1]);                                     // ผืนหลัก
      const hw1 = hw0 * 0.82, ext = Math.min(3.2, ob.hl * 0.25);
      for (const e of [-1, 1]) {                                                                         // ชั้นลดหน้า-หลัง (ต่ำลง ยื่นออก)
        const hl1 = ext / 2, cu = e * (ob.hl + 1.0 + hl1 - 0.3);
        const ob1 = Object.assign({}, ob, { cx: ob.cx + cu * ob.ux, cz: ob.cz + cu * ob.uz });
        const W3 = (u, v, y) => [ob1.cx + u * ob.ux - v * ob.uz, y, ob1.cz + u * ob.uz + v * ob.ux];
        const save = W2; void save; void W3;
        const by = h - 1.4, rs = Math.min(hw1 * 1.25, 11), topY = by + rs, G = bucket('tile');
        for (const s of [-1, 1]) quad(G, W3(-hl1, 0, topY), W3(hl1, 0, topY), W3(hl1, s * hw1, by), W3(-hl1, s * hw1, by), s > 0 ? orange : orange2, [0, 1, 0], [0, 0, 2, 0, 2, 20, 0, 20]);
        tri(bucket('plain'), W3(e * hl1, -hw1, by), W3(e * hl1, hw1, by), W3(e * hl1, 0, topY), pedi, [e * ob.ux, 0, e * ob.uz]);
        stupas.push({ chofa: true, p: W3(e * (hl1 + 0.2), 0, topY), dir: e, ux: ob.ux, uz: ob.uz });
      }
      // กันสาดรอบอาคาร (ปีกนก) สีเขียว
      const sk = 2.0, sy0 = h - 2.6, sy1 = h - 0.8;
      for (const [a, b] of [[[-ob.hl, -ob.hw], [ob.hl, -ob.hw]], [[ob.hl, -ob.hw], [ob.hl, ob.hw]], [[ob.hl, ob.hw], [-ob.hl, ob.hw]], [[-ob.hl, ob.hw], [-ob.hl, -ob.hw]]]) {
        const a2 = [a[0] + Math.sign(a[0]) * sk, a[1] + Math.sign(a[1]) * sk], b2 = [b[0] + Math.sign(b[0]) * sk, b[1] + Math.sign(b[1]) * sk];
        quad(bucket('tile'), W2(a[0], a[1], sy1), W2(b[0], b[1], sy1), W2(b2[0], b2[1], sy0), W2(a2[0], a2[1], sy0), green, [0, 1, 0], [0, 0, 8, 0, 8, 6, 0, 6]);
      }
      // ฐานสีแดงรอบอาคาร
      return red;
    };

    // ── เขตวัด ──
    const watAreas = [];
    for (const el of els) {
      const t = el.tags || {}; if (t.amenity !== 'place_of_worship' || t.building) continue;
      if (!(t.religion === 'buddhist' || /^วัด/.test(t.name || ''))) continue;
      const rr = toRings(el, P); if (rr) for (const o of rr.outer) if (o.length > 2) watAreas.push(o);
    }

    // ── 1) อาคาร ──
    for (const el of els) {
      const t = el.tags || {};
      if (!t.building || t.building === 'no' || t['building:part']) continue;
      const rr = toRings(el, P); if (!rr || !rr.outer.length) continue;
      const ovC = opts.bld && opts.bld[el.id];
      if (ovC && ovC.hide) continue;                                                 // ซ่อนอาคาร OSM ที่ไม่ใช่อาคารจริง (ใช้ฉากจัดเองแทน)
      if (t.src === 'ovt' && el.geometry) {                                          // อาคารจาก Overture: ไม่วางทับฉากที่จัดเองรอบตู้ / อาคารที่ผู้ใช้วาด / เขตที่ระบุว่าว่าง
        let sx = 0, sz = 0; const gpts = el.geometry.map(q => P(q.lat, q.lon)); gpts.forEach(q => { sx += q[0]; sz += q[1]; }); sx /= gpts.length; sz /= gpts.length;
        if (opts.ovtClear && Math.hypot(sx - opts.cabXZ[0], sz - opts.cabXZ[1]) < opts.ovtClear) continue;
        if (opts.ovtHide && opts.ovtHide.some(r => pip(sx, sz, r) || gpts.some(q => pip(q[0], q[1], r)))) continue;
      }
      for (let outer of rr.outer) {
        if (ovC && ovC.maxX != null) {                                              // ตัดอาคารส่วนที่เกินแนว x (ม. ทางตะวันออกของตู้) ออก
          const m = ovC.maxX, o2 = [];
          for (let i = 0; i < outer.length; i++) { const a = outer[i], b = outer[(i + 1) % outer.length], ia = a[0] <= m, ib = b[0] <= m;
            if (ia) o2.push(a); if (ia !== ib) { const t = (m - a[0]) / (b[0] - a[0]); o2.push([m, a[1] + (b[1] - a[1]) * t]); } }
          outer = o2;
        }
        if (outer.length < 3 || ringDist(r0[0], r0[1], outer) > hideR) continue;
        if (opts.hideR > 0 && ringDist(opts.cabXZ[0], opts.cabXZ[1], outer) < opts.hideR) continue;   // พื้นที่ฉากจัดเองรอบตู้
        if (areaXZ(outer) < 0) outer = outer.slice().reverse();
        const inners = rr.inner.filter(hh => hh.length > 2 && pip(hh[0][0], hh[0][1], outer)).map(hh => areaXZ(hh) > 0 ? hh.slice().reverse() : hh);
        const area = Math.abs(areaXZ(outer)) - inners.reduce((s, hh) => s + Math.abs(areaXZ(hh)), 0);
        if (area < 6) continue;
        let kind = classify(t); const rnd = rng((el.id * 2654435761) >>> 0);
        if (kind === 'yes' && watAreas.length) {
          const cx0 = outer.reduce((s2, q) => s2 + q[0], 0) / outer.length, cz0 = outer.reduce((s2, q) => s2 + q[1], 0) / outer.length;
          if (area > 90 && area < 1800 && watAreas.some(w => pip(cx0, cz0, w))) kind = 'temple';
        }
        const ob = obb(outer), rect = ob ? area / (4 * ob.hl * ob.hw) : 0;
        const isRow = kind === 'yes' && ob && ob.hw * 2 <= 7 && ob.hl / Math.max(ob.hw, 0.1) >= 1.8 && area < 260;
        let lv = num(t['building:levels']), h = num(t.height) || num(t['building:height']);
        const minH = num(t.min_height) || (isFinite(num(t['building:min_level'])) ? num(t['building:min_level']) * 3.2 : 0) || 0;
        if (!isFinite(h)) {
          if (!isFinite(lv)) {
            if (kind === 'house') lv = rnd() < 0.55 ? 2 : 1;
            else if (kind === 'apt') lv = area > 1200 ? 6 + Math.floor(rnd() * 10) : 4 + Math.floor(rnd() * 4);
            else if (kind === 'office') lv = 6 + Math.floor(rnd() * 14);
            else if (kind === 'shop') lv = area > 3000 ? 4 : 3 + Math.floor(rnd() * 2);
            else if (kind === 'ind' || kind === 'roof') lv = 1;
            else if (kind === 'school' || kind === 'civic') lv = 3 + Math.floor(rnd() * 2);
            else if (kind === 'hosp') lv = 5 + Math.floor(rnd() * 8);
            else if (kind === 'temple') lv = 2;
            else if (isRow) lv = 3 + (rnd() < 0.45 ? 1 : 0);
            else lv = area < 70 ? 2 : area < 260 ? 2 + Math.floor(rnd() * 2) : area < 1500 ? 2 + Math.floor(rnd() * 3) : 2;   // ไม่มีข้อมูล → อาคารเตี้ย (กทม. ส่วนใหญ่)
          }
          h = kind === 'ind' ? 7 + rnd() * 4 : kind === 'temple' ? 7 : kind === 'roof' ? 4.5 : lv * 3.2 + 0.4;
        }
        h = Math.max(h, minH + 2.5);
        let palB = false;
        if (PAL) {                                                                   // ในเขตพระราชวัง: อาคารเตี้ย 1–2 ชั้น ผนังขาว หลังคาปั้นหยา
          const cx0 = outer.reduce((s2, q) => s2 + q[0], 0) / outer.length, cz0 = outer.reduce((s2, q) => s2 + q[1], 0) / outer.length;
          const dx = PAL.b[0] - PAL.a[0], dz = PAL.b[1] - PAL.a[1];
          if ((dx * (cz0 - PAL.a[1]) - dz * (cx0 - PAL.a[0])) > 0 && Math.hypot(cx0, cz0) < PAL.r) { palB = true; h = area > 500 ? 7.2 : 4.4 + rnd() * 2.6; kind = 'house'; }
        }
        const ov = opts.bld && opts.bld[el.id];
        if (ov && ov.h) h = ov.h;
        let shape = (t['roof:shape'] || '').toLowerCase();
        if (kind === 'temple') shape = 'thai';
        else if (kind === 'roof') shape = 'slab';
        else if (!shape) shape = (kind === 'house' || (kind === 'yes' && !isRow && area < 160 && h <= 7.5)) ? (rnd() < 0.55 ? 'gabled' : 'hipped') : 'flat';
        if (shape === 'half-hipped' || shape === 'mansard' || shape === 'pyramidal') shape = 'hipped';
        if ((shape === 'gabled' || shape === 'hipped' || shape === 'thai') && (!ob || rect < 0.62 || ob.hw < 1.5)) shape = 'flat';
        if (!/^(gabled|hipped|thai|slab|flat)$/.test(shape)) shape = 'flat';
        let wallC, roofC;
        try { wallC = C(t['building:colour'] || t['building:color'] || pick(WALL[kind] || WALL.shop, rnd())); } catch (e) { wallC = C(pick(WALL.shop, rnd())); }
        try { roofC = C(t['roof:colour'] || t['roof:color'] || (shape === 'flat' ? pick(ROOF_FLAT, rnd()) : kind === 'ind' ? pick(['#7d97ab', '#8aa0b0', '#6f8a9e'], rnd()) : pick(ROOF_TILE, rnd()))); } catch (e) { roofC = C(pick(ROOF_FLAT, rnd())); }
        if (palB) { wallC = C(pick(['#f6f3ec', '#f1ece1', '#f8f6f0'], rnd())); roofC = C(pick(['#b9532c', '#a3482a', '#7f6a58', '#5d7c68'], rnd())); shape = ob && rect >= 0.62 && ob.hw >= 1.5 ? 'hipped' : 'flat'; }
        const modern = ov && ov.style === 'modern';
        if (modern) { kind = 'office'; wallC = C('#eef3f5'); roofC = C('#cfd5d8'); shape = 'flat'; }
        if (ov && ov.style === 'glass') { kind = 'office'; wallC = C(ov.color || '#f4f7f8'); roofC = C('#b9c0c4'); shape = 'flat'; }
        if (ov && ov.style === 'hospital') { kind = 'hosp'; wallC = C(ov.color || '#f6f6f3'); roofC = C('#cfcbc4'); shape = 'flat'; }
        if (CFG.cityStyle === 'clean' && kind !== 'temple' && (!ov || !ov.style) && !palB) { wallC = C(pick(['#f1f2f1', '#ebeceb', '#f5f5f4', '#e6e8e8', '#eff0f0'], rnd())); roofC = C(shape === 'flat' ? pick(['#c8cbcc', '#c1c5c7', '#cdd0d1'], rnd()) : pick(['#b9bec2', '#aab1b6', '#c3c7ca'], rnd())); }   // ขาวเทา
        if (ov && ov.wall) wallC = C(ov.wall); if (ov && ov.roof) roofC = C(ov.roof);           // สีผนัง/หลังคาจริงรายอาคาร
        if (CFG.cityStyle === 'minimal' && kind !== 'temple' && !ov) { wallC = C(pick(['#f5f3ef', '#efece6', '#f8f6f2', '#ebe8e2'], rnd())); roofC = C(shape === 'flat' ? '#dfdbd4' : '#cdc6bb'); }   // แบบเรียบ
        bInfo.push({ outer, inners, h, kind, area, name: ov && ov.noSign ? null : t.name, noSign: ov && ov.noSign });
        if (ov && ov.style === 'colonnade') {                               // อาคารชั้นเดียวสีขาว มีระเบียงเสาเรียงด้านหน้า (หันหาถนน/ทิศหน้าตู้)
          const wc = C(ov.color || '#f7f5ef'), fd = opts.yawFix != null ? [Math.sin(opts.yawFix), Math.cos(opts.yawFix)] : [0, 1];
          const cx0 = outer.reduce((s2, q) => s2 + q[0], 0) / outer.length, cz0 = outer.reduce((s2, q) => s2 + q[1], 0) / outer.length, nO = outer.length;
          let fi = 0, fbest = -9, fn = [0, 1];
          for (let i = 0; i < nO; i++) {
            const a = outer[i], b = outer[(i + 1) % nO], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue;
            let n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; if (((a[0] + b[0]) / 2 - cx0) * n[0] + ((a[1] + b[1]) / 2 - cz0) * n[1] < 0) n = [-n[0], -n[1]];
            const sc = (n[0] * fd[0] + n[1] * fd[1]) * Math.min(1, L / 6); if (sc > fbest) { fbest = sc; fi = i; fn = n; }
          }
          const dep = ov.depth || 2.8, i2 = (fi + 1) % nO, eH = h - 0.95, a = outer[fi], b = outer[i2], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const core = outer.map((q, i) => (i === fi || i === i2) ? [q[0] - fn[0] * dep, q[1] - fn[1] * dep] : q);
          band(outer, 0, 0.45, C('#e4dfd4'), 0.35);                                    // ฐานยก + บันได
          walls(core, 0.45, eH, wc, 'palace', null);                                   // ผนังด้านใน (ประตูบานเกล็ดสูง)
          band(outer, eH, h, wc, 0.05); band(outer, h, h + 0.22, C('#ece8de'), 0.4);    // คิ้วบน + ชายคาแบน
          band(outer, h + 0.22, h + 0.75, wc, 0.1);                                    // ผนังกันตก
          const nc = Math.max(3, Math.round(L / 3.0));
          for (let k = 0; k <= nc; k++) { const u = 0.5 + (L - 1) * k / nc; wcols.push({ x: a[0] + (b[0] - a[0]) * u / L - fn[0] * 0.35, z: a[1] + (b[1] - a[1]) * u / L - fn[1] * 0.35, y: 0.45, h: eH - 0.45, r: 0.24 }); }
          continue;
        }
        if (ov && (ov.style === 'shed' || ov.style === 'pavilion')) {     // อาคารเปิดโล่ง: เสารอบอาคาร + ผนังเฉพาะบางส่วน
          const pil = ov.style === 'pavilion' ? 0.3 : 0.12, step = ov.style === 'pavilion' ? 4.5 : 3.5;
          for (let i = 0; i < outer.length; i++) { const a = outer[i], b = outer[(i + 1) % outer.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < L; d += step) pillars.push({ x: a[0] + (b[0] - a[0]) * d / L, z: a[1] + (b[1] - a[1]) * d / L, h: ov.style === 'pavilion' ? 3.8 : h, r: pil }); }
          const cx0 = outer.reduce((s2, q) => s2 + q[0], 0) / outer.length, cz0 = outer.reduce((s2, q) => s2 + q[1], 0) / outer.length;
          if (ov.style === 'pavilion') {
            const wc = C('#f6f5f1'), core = outer.map(q => [cx0 + (q[0] - cx0) * 0.55, cz0 + (q[1] - cz0) * 0.55]);
            walls(core, 0, 3.8, C('#ece7dd'), 'win', null); walls(outer, 3.8, h, wc, 'ind', null);
            roofC = C('#e4e0d8'); wallC = wc;
          } else {
            const back = outer.map(q => [cx0 + (q[0] - cx0) * 0.7, cz0 + (q[1] - cz0) * 0.7]);
            walls(back, 0, h * 0.7, C('#cfc6b6'), 'ind', null); walls(outer, h - 0.8, h, C('#c8c2b6'), 'ind', null);
            roofC = C('#9eaab2'); wallC = C('#c8c2b6');
          }
          const v2s = outer.map(q => new T.Vector2(q[0], q[1])); let tr2 = []; try { tr2 = T.ShapeUtils.triangulateShape(v2s, []); } catch (e) {}
          for (const f of tr2) tri(bucket('plain'), [outer[f[0]][0], h, outer[f[0]][1]], [outer[f[1]][0], h, outer[f[1]][1]], [outer[f[2]][0], h, outer[f[2]][1]], roofC, [0, 1, 0]);
          if (ov.style === 'shed' && ob) pitched(ob, 'gabled', h, roofC, wallC, 0.6, 0.18, ov.rise != null ? ov.rise : 2);
          continue;
        }
        // ผนัง
        const ftype = palB ? 'palace' : kind === 'office' ? 'glass' : kind === 'hosp' ? 'hosp' : kind === 'ind' ? 'ind' : kind === 'temple' ? 'temple' : kind === 'house' ? 'house' : kind === 'apt' ? 'apt' : 'win';
        const gtype = (isRow || kind === 'shop' || (kind === 'apt' && rnd() < 0.4) || (kind === 'yes' && area < 600 && rnd() < 0.5)) ? 'shopG' : null;
        if (shape === 'slab') {
          for (const q of [outer[0], outer[Math.floor(outer.length / 2)]]) pillars.push({ x: q[0], z: q[1], h: h - 0.35, r: 0.15 });
        } else for (const ring of [outer, ...inners]) walls(ring, minH, h, wallC, ftype, gtype);
        if (modern) {                                                                 // อาคารสมัยใหม่: ผนังกระจก + คิ้วขาวรอบทุกชั้น + ฐานขาว + ครีบแนวตั้ง
          const wc = C('#f7f8f8'); band(outer, 0, 3.6, C('#e9ecee'), 0.15);
          for (let y = 3.6; y < h - 0.5; y += 3.6) band(outer, y, y + 0.35, wc, 0.35);
          band(outer, h - 0.9, h + 0.6, wc, 0.4);
          for (let i = 0; i < outer.length; i++) { const a = outer[i], b2 = outer[(i + 1) % outer.length], L2 = Math.hypot(b2[0] - a[0], b2[1] - a[1]); for (let d = 3; d < L2 - 1; d += 6) wcols.push({ x: a[0] + (b2[0] - a[0]) * d / L2, z: a[1] + (b2[1] - a[1]) * d / L2, y: 3.6, h: h - 4.4, r: 0.18 }); }
        }
        // ฝาหลังคา
        const v2 = outer.map(q => new T.Vector2(q[0], q[1])), holes = inners.map(hh => hh.map(q => new T.Vector2(q[0], q[1])));
        let tris = []; try { tris = T.ShapeUtils.triangulateShape(v2, holes); } catch (e) {}
        const all = outer.concat(...inners), capC = shape === 'flat' || shape === 'slab' ? roofC : wallC.clone().multiplyScalar(0.9);
        for (const f of tris) tri(bucket('plain'), [all[f[0]][0], h, all[f[0]][1]], [all[f[1]][0], h, all[f[1]][1]], [all[f[2]][0], h, all[f[2]][1]], capC, [0, 1, 0]);
        if (shape === 'slab') for (const f of tris) tri(bucket('plain'), [all[f[0]][0], h - 0.35, all[f[0]][1]], [all[f[1]][0], h - 0.35, all[f[1]][1]], [all[f[2]][0], h - 0.35, all[f[2]][1]], roofC.clone().multiplyScalar(0.7), [0, -1, 0]);
        if (shape === 'flat' && area > 25) {
          const pc = wallC.clone().multiplyScalar(0.9), pt = wallC.clone().multiplyScalar(0.8);
          for (let i = 0; i < outer.length; i++) {                                     // ขอบกันตก (สีผนัง)
            const a = outer[i], b = outer[(i + 1) % outer.length], n = [b[1] - a[1], 0, -(b[0] - a[0])];
            quad(bucket('plain'), [a[0], h, a[1]], [b[0], h, b[1]], [b[0], h + 0.7, b[1]], [a[0], h + 0.7, a[1]], pc, n);
            const L = Math.hypot(n[0], n[2]) || 1, ix = -n[0] / L * 0.2, iz = -n[2] / L * 0.2;
            quad(bucket('plain'), [a[0], h + 0.7, a[1]], [b[0], h + 0.7, b[1]], [b[0] + ix, h + 0.7, b[1] + iz], [a[0] + ix, h + 0.7, a[1] + iz], pt, [0, 1, 0]);
          }
          if (ob) {
            const nTank = area < 400 ? (rnd() < 0.75 ? 1 : 2) : Math.min(6, Math.floor(area / 450) + 1);
            for (let k = 0; k < nTank; k++) for (let tries = 0; tries < 8; tries++) {
              const x = ob.cx + (rnd() * 2 - 1) * ob.hl * 0.8 * ob.ux - (rnd() * 2 - 1) * ob.hw * 0.8 * ob.uz;
              const z = ob.cz + (rnd() * 2 - 1) * ob.hl * 0.8 * ob.uz + (rnd() * 2 - 1) * ob.hw * 0.8 * ob.ux;
              if (pip(x, z, outer)) { tanks.push({ x, z, y: h, big: area > 1500, kind: rnd() < 0.5 ? 'blue' : rnd() < 0.6 ? 'steel' : 'ac' }); break; }
            }
            if (area > 600 && h > 15 && rnd() < 0.6) {                                    // ห้องเครื่องลิฟต์บนดาดฟ้า
              const w = Math.min(ob.hl, 5), d = Math.min(ob.hw, 4), W2 = (u, v, y) => [ob.cx + u * ob.ux - v * ob.uz, y, ob.cz + u * ob.uz + v * ob.ux];
              const hc = wallC.clone().multiplyScalar(0.95), P4 = [W2(-w / 2, -d / 2, 0), W2(w / 2, -d / 2, 0), W2(w / 2, d / 2, 0), W2(-w / 2, d / 2, 0)];
              let r4 = P4.map(p => [p[0], p[2]]); if (areaXZ(r4) < 0) r4 = r4.reverse(); walls(r4, h, h + 3, hc, 'ind', null);
              quad(bucket('plain'), [P4[0][0], h + 3, P4[0][2]], [P4[1][0], h + 3, P4[1][2]], [P4[2][0], h + 3, P4[2][2]], [P4[3][0], h + 3, P4[3][2]], roofC, [0, 1, 0]);
            }
          }
        }
        if (ob && (shape === 'gabled' || shape === 'hipped')) pitched(ob, shape, h, roofC, wallC, 0.5, 0.58, 5.5);
        if (ob && shape === 'thai') thaiRoof(ob, h);
      }
    }
    // ── ตู้อยู่ในตัวอาคาร (พิกัดคลาด) → ขยับออกมาที่ขอบอาคาร +2 ม. ──
    for (const b of bInfo) {
      if (opts.fixed || !pip(opts.cabXZ[0], opts.cabXZ[1], b.outer)) continue;
      let best = null;
      for (let i = 0; i < b.outer.length; i++) { const a = b.outer[i], c = b.outer[(i + 1) % b.outer.length], d = segDist(opts.cabXZ[0], opts.cabXZ[1], a, c); if (!best || d[0] < best[0]) best = [d[0], d[1], d[2], a, c]; }
      if (best) { const [, x, z, a, c] = best, L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; opts.cabXZ = [x + (c[1] - a[1]) / L * 2.2, z - (c[0] - a[0]) / L * 2.2]; }
      break;
    }

    // ── 2) ถนน: ผิวยางมะตอย + ทางเท้า + เส้นจราจร + เสาไฟ ──
    const ROADW = { trunk: 20, primary: 16, secondary: 12, tertiary: 9, residential: 6, unclassified: 6, living_street: 5 };
    const asph = C('#62666b'), asph2 = C('#6b6f74'), walk = C('#d9d3c7'), curb = C('#bdb6aa'), lineW = C('#f4f4f2'), lineY = C('#e8c547');
    let bestRoad = null; const roadSegs = [];
    const ribbon = (G, a, b, w, y, col) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) return;
      const nx = -(b[1] - a[1]) / L * w / 2, nz = (b[0] - a[0]) / L * w / 2;
      quad(G, [a[0] + nx, y, a[1] + nz], [b[0] + nx, y, b[1] + nz], [b[0] - nx, y, b[1] - nz], [a[0] - nx, y, a[1] - nz], col, [0, 1, 0]);
    };
    const disc = (G, p, r, y, col, nSeg) => { const n = nSeg || 10; for (let i = 0; i < n; i++) { const a1 = i / n * 6.283, a2 = (i + 1) / n * 6.283; tri(G, [p[0], y, p[1]], [p[0] + Math.cos(a1) * r, y, p[1] + Math.sin(a1) * r], [p[0] + Math.cos(a2) * r, y, p[1] + Math.sin(a2) * r], col, [0, 1, 0]); } };
    for (const el of els) {
      const t = el.tags || {}; let w = ROADW[t.highway]; if (!w || el.type !== 'way' || !el.geometry) continue;
      if (opts.roadW && opts.roadW[el.id]) w = opts.roadW[el.id]; else if (+t.lanes > 0) w = Math.max(w, +t.lanes * 3.3);
      if (opts.roadHide && opts.roadHide.includes(el.id)) continue;                   // ถนนที่ไม่มีจริง (ฉากจัดเอง)
      const line = el.geometry.map(p => P(p.lat, p.lon));
      if (opts.roadKeep && opts.roadKeep[el.id]) line.length = Math.min(line.length, opts.roadKeep[el.id]);   // ตัดถนนให้จบที่จุดที่ n (เช่น ทางรถตันในศูนย์)
      if (!line.some((q, i) => i < line.length - 1 && segDist(r0[0], r0[1], q, line[i + 1])[0] < hideR + 40)) continue;
      for (let i = 0; i < line.length - 1; i++) { roadSegs.push([line[i], line[i + 1], w >= 16 ? 3 : w >= 12 ? 2.5 : w >= 9 ? 2 : 1, w]); const d = segDist(opts.cabXZ[0], opts.cabXZ[1], line[i], line[i + 1]); if (!bestRoad || d[0] < bestRoad[0]) bestRoad = d; }
      const elev = /^(yes|viaduct)$/.test(t.bridge || '') ? 7 : 0, G = bucket('road'), yA = elev + 0.2, yW = elev + 0.05;
      if (t.tunnel) continue;
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1];
        if (!elev) { ribbon(G, a, b, w + 5.0, yW, walk); }
        ribbon(G, a, b, w + 0.5, yA - 0.07, curb); ribbon(G, a, b, w, yA, w >= 12 ? asph : asph2);
        if (elev) {                                                                   // สะพาน: พื้น + เสา
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (let d = 0; d < L; d += 25) pillars.push({ x: a[0] + (b[0] - a[0]) * d / L, z: a[1] + (b[1] - a[1]) * d / L, h: elev, r: 0.7 });
        }
        // เส้นจราจร: ถนนใหญ่เส้นคู่เหลือง / ถนนรองเส้นประขาว
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (w >= 12) { const ox = -(b[1] - a[1]) / L * 0.18, oz = (b[0] - a[0]) / L * 0.18; for (const s of [-1, 1]) ribbon(G, [a[0] + ox * s, a[1] + oz * s], [b[0] + ox * s, b[1] + oz * s], 0.15, yA + 0.08, lineY); }
        else if (w >= 6) for (let d = 1; d < L - 2; d += 6) ribbon(G, [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L], [a[0] + (b[0] - a[0]) * (d + 3) / L, a[1] + (b[1] - a[1]) * (d + 3) / L], 0.15, yA + 0.08, lineW);
        if (w >= 9 && !elev) {                                                         // เส้นขอบทาง + เสาไฟ
          const ox = -(b[1] - a[1]) / L * (w / 2 - 0.5), oz = (b[0] - a[0]) / L * (w / 2 - 0.5);
          for (const s of [-1, 1]) ribbon(G, [a[0] + ox * s, a[1] + oz * s], [b[0] + ox * s, b[1] + oz * s], 0.12, yA + 0.08, lineW);
          for (let d = 10; d < L; d += 38) { const s = (Math.floor(d / 38) % 2) ? 1 : -1, f = (w / 2 + 1.2) / (w / 2 - 0.5); lamps.push({ x: a[0] + (b[0] - a[0]) * d / L + ox * s * f, z: a[1] + (b[1] - a[1]) * d / L + oz * s * f, yaw: Math.atan2(-ox * s, -oz * s) }); }
        }
      }
      for (let i = 1; i < line.length - 1; i++) { if (!elev) disc(G, line[i], (w + 5) / 2, yW, walk); disc(G, line[i], w / 2, yA, w >= 12 ? asph : asph2); }   // รอยต่อโค้ง
      if (opts.roadKeep && opts.roadKeep[el.id]) { const e = line[line.length - 1]; disc(G, e, (w + 5) / 2, yW, walk, 28); disc(G, e, (w + 0.5) / 2, yA - 0.07, curb, 28); disc(G, e, w / 2, yA, w >= 12 ? asph : asph2, 28); }   // ปลายทางตัน: หัวมน
    }
    opts.cabYaw = opts.yawFix != null ? opts.yawFix : bestRoad && bestRoad[0] > 0.5 && bestRoad[0] < 60 ? Math.atan2(bestRoad[1] - opts.cabXZ[0], bestRoad[2] - opts.cabXZ[1]) : 0;

    // ── ป้ายชื่ออาคาร (โรงพยาบาล/โรงเรียน/วัด/ห้าง…) หันหาถนน ──
    const signs = [];
    {
      const named = [];
      for (const el of els) {                                              // พื้นที่ รพ./โรงเรียน ที่มีชื่อ → อาคารใหญ่สุดในพื้นที่
        const t = el.tags || {}; if (t.building || !t.name || !/^(hospital|school|university|college|clinic|place_of_worship)$/.test(t.amenity || '')) continue;
        const rr = toRings(el, P); if (!rr) continue;
        for (const o of rr.outer) { let best = null; for (const b of bInfo) { if (b.name || b.noSign) continue; const cx = b.outer.reduce((s2, q) => s2 + q[0], 0) / b.outer.length, cz = b.outer.reduce((s2, q) => s2 + q[1], 0) / b.outer.length; if (pip(cx, cz, o) && (!best || b.area > best.area)) best = b; } if (best) best.areaName = t.name; }
      }
      for (const b of bInfo) { const nm = b.name || b.areaName; if (nm && b.area > 120 && b.h > 3) named.push([b, nm]); }
      named.sort((a, b) => b[0].area - a[0].area);
      for (const [b, nm] of named.slice(0, 24)) {
        let best = null;
        for (let i = 0; i < b.outer.length; i++) {
          const a = b.outer[i], c = b.outer[(i + 1) % b.outer.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 6) continue;
          const nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
          let best2 = -1, rx = 0, rz = 0, dmin = 1e9;
          for (const sg of roadSegs) { const d = segDist(mx, mz, sg[0], sg[1]); const v = sg[2] / (1 + d[0] / 40); if (v > best2) { best2 = v; dmin = d[0]; rx = d[1] - mx; rz = d[2] - mz; } }
          const rl = Math.hypot(rx, rz) || 1, face = (nx * rx + nz * rz) / rl, sc2 = L * Math.max(0.05, face) * best2;
          if (!best || sc2 > best.sc) best = { sc: sc2, a, c, L, nx, nz, mx, mz };
        }
        if (best) signs.push({ b, nm, ...best });
      }
    }

    // ── รั้ว/กำแพง (barrier) ──
    const fences = [];
    for (const el of els) {
      const t = el.tags || {}; if (!/^(fence|wall|retaining_wall)$/.test(t.barrier || '') || el.type !== 'way' || !el.geometry) continue;
      const line = el.geometry.map(p => P(p.lat, p.lon));
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1];
        if (segDist(r0[0], r0[1], a, b)[0] > hideR) continue;
        if (opts.noBarrierR && segDist(opts.cabXZ[0], opts.cabXZ[1], a, b)[0] < opts.noBarrierR) continue;
        if (t.barrier === 'fence') fences.push([a, b]);
        else { const hh = t.barrier === 'retaining_wall' ? 1.0 : 2.2, wc = C('#d9d3c9'), n = [b[1] - a[1], 0, -(b[0] - a[0])];
          quad(bucket('plain'), [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], hh, b[1]], [a[0], hh, a[1]], wc, n); quad(bucket('plain'), [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], hh, b[1]], [a[0], hh, a[1]], wc, [-n[0], 0, -n[2]]); }
      }
    }

    // ── 3) รถไฟฟ้า (BTS/MRT/ARL/รถไฟ) — ยกระดับ = ทางวิ่งคอนกรีต + เสา ──
    for (const el of els) {
      const t = el.tags || {}; if (!/^(light_rail|subway|monorail|rail)$/.test(t.railway || '') || el.type !== 'way' || !el.geometry || t.tunnel) continue;
      if (t.railway === 'subway' && !(t.bridge || +t.layer > 0)) continue;           // MRT ใต้ดิน
      const line = el.geometry.map(p => P(p.lat, p.lon));
      if (!line.some((q, i) => i < line.length - 1 && segDist(r0[0], r0[1], q, line[i + 1])[0] < hideR + 40)) continue;
      const elev = (t.bridge || +t.layer > 0 || t.railway !== 'rail') ? 12 : 0;
      const G = bucket('plain'), deck = C('#cfcbc3'), deckS = C('#a9a59e'), rail = C('#5a5550'), ballast = C('#8e877c');
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) continue;
        const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
        if (elev) {
          ribbon(G, a, b, 4.6, elev, deck);
          for (const s of [-1, 1]) {                                                    // ขอบ/ผนังข้างทางวิ่ง
            const A = [a[0] + nx * 2.3 * s, a[1] + nz * 2.3 * s], Bp = [b[0] + nx * 2.3 * s, b[1] + nz * 2.3 * s];
            quad(G, [A[0], elev - 1.4, A[1]], [Bp[0], elev - 1.4, Bp[1]], [Bp[0], elev + 0.6, Bp[1]], [A[0], elev + 0.6, A[1]], deckS, [nx * s, 0, nz * s]);
          }
          for (let d = 0; d < L; d += 30) pillars.push({ x: a[0] + (b[0] - a[0]) * d / L, z: a[1] + (b[1] - a[1]) * d / L, h: elev - 1.4, r: 0.9 });
        } else ribbon(G, a, b, 3.2, 0.08, ballast);
        for (const s of [-0.75, 0.75]) ribbon(G, [a[0] + nx * s, a[1] + nz * s], [b[0] + nx * s, b[1] + nz * s], 0.12, elev + 0.12, rail);
      }
    }

    // ── 4) เจดีย์ ──
    for (const el of els) {
      const t = el.tags || {}; if (t.man_made !== 'stupa') continue;
      let x, z, r = 4;
      if (el.type === 'node') [x, z] = P(el.lat, el.lon);
      else if (el.geometry) { const rr = el.geometry.map(p => P(p.lat, p.lon)); x = rr.reduce((s, q) => s + q[0], 0) / rr.length; z = rr.reduce((s, q) => s + q[1], 0) / rr.length; r = Math.max(2.5, Math.sqrt(Math.abs(areaXZ(rr)) / Math.PI)); }
      if (x == null || Math.hypot(x - r0[0], z - r0[1]) > hideR) continue;
      stupas.push({ x, z, r, h: num(t.height) || r * 4.5, gold: /gold/i.test(t['building:colour'] || t.colour || '') || hash(el.id) < 0.4 });
    }

    // ── 5) ต้นไม้ ──
    const RG = new Map(), RGS = 20;                                                    // ดัชนีตารางของช่วงถนน (ค้นหาเร็ว)
    roadSegs.forEach((sg, i) => { const pad = sg[3] / 2 + 4, x0 = Math.floor((Math.min(sg[0][0], sg[1][0]) - pad) / RGS), x1 = Math.floor((Math.max(sg[0][0], sg[1][0]) + pad) / RGS), z0 = Math.floor((Math.min(sg[0][1], sg[1][1]) - pad) / RGS), z1 = Math.floor((Math.max(sg[0][1], sg[1][1]) + pad) / RGS);
      if ((x1 - x0) * (z1 - z0) > 400) return; for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const k = gx + ',' + gz; if (!RG.has(k)) RG.set(k, []); RG.get(k).push(i); } });
    const nearRoad = (x, z, extra) => { const l = RG.get(Math.floor(x / RGS) + ',' + Math.floor(z / RGS)); if (!l) return false; for (const i of l) { const sg = roadSegs[i]; if (segDist(x, z, sg[0], sg[1])[0] < sg[3] / 2 + extra) return true; } return false; };
    const grid = new Map(), GS = 25;
    bInfo.forEach((b, i) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of b.outer) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } b.bb = [x0, z0, x1, z1]; for (let gx = Math.floor(x0 / GS); gx <= Math.floor(x1 / GS); gx++) for (let gz = Math.floor(z0 / GS); gz <= Math.floor(z1 / GS); gz++) { const k = gx + ',' + gz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });
    const inBuilding = (x, z, pad) => { const l = grid.get(Math.floor(x / GS) + ',' + Math.floor(z / GS)); if (!l) return false; for (const i of l) { const b = bInfo[i]; if (x < b.bb[0] - pad || x > b.bb[2] + pad || z < b.bb[1] - pad || z > b.bb[3] + pad) continue; if (pip(x, z, b.outer)) return true; if (pad > 0 && (pip(x + pad, z, b.outer) || pip(x - pad, z, b.outer) || pip(x, z + pad, b.outer) || pip(x, z - pad, b.outer))) return true; } return false; };
    const addTree = (x, z, s, seed) => {
      if (trees.length >= 7500 || Math.hypot(x - r0[0], z - r0[1]) > hideR + 20 || Math.hypot(x - opts.cabXZ[0], z - opts.cabXZ[1]) < Math.max(15, (opts.hideR || 0) + 4)) return;
      if (inBuilding(x, z, 1.2)) return;
      if (opts.treeHide && opts.treeHide.some(r => pip(x, z, r))) return;                // ไม่ปลูกต้นไม้อัตโนมัติในพื้นที่ที่จัดฉากเอง (ลานจอด/ทางเข้า)
      if (nearRoad(x, z, 1.0)) return;                                                 // ไม่ให้ต้นไม้ขึ้นบนผิวถนน (ทุกเส้น ตามความกว้างจริง)
      { const fx = Math.sin(opts.cabYaw || 0), fz = Math.cos(opts.cabYaw || 0), dx = x - opts.cabXZ[0], dz = z - opts.cabXZ[1], fwd = dx * fx + dz * fz, lat = Math.abs(-dx * fz + dz * fx);
        if (fwd > 0 && fwd < 45 && lat < 7 + fwd * 0.25) return; }                 // ไม่ให้ต้นไม้บังมุมกล้องหน้าตู้
      trees.push({ x, z, s: s * (0.8 + hash(seed) * 0.5), c: hash(seed + 7), type: hash(seed + 3) < 0.12 ? 'palm' : hash(seed + 5) < 0.35 ? 'round' : 'tall' });
    };
    for (const el of els) {
      const t = el.tags || {};
      if (el.type === 'node' && t.natural === 'tree') { const [x, z] = P(el.lat, el.lon); addTree(x, z, 1.1, el.id); continue; }
      if (el.type !== 'way' || !el.geometry) continue;
      const line = el.geometry.map(p => P(p.lat, p.lon));
      if (t.natural === 'tree_row') { for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < L; d += 7) addTree(a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L, 1, el.id + i * 31 + d); } continue; }
      const hw = ROADW[t.highway];
      if (hw) {
        if (/^(yes|viaduct)$/.test(t.bridge || '') || t.tunnel) continue;
        if (opts.roadHide && opts.roadHide.includes(el.id)) continue;                 // ไม่ปลูกต้นไม้ริมถนนที่ซ่อน
        for (let i = 0; i < line.length - 1; i++) {
          const a = line[i], b = line[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue;
          const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
          for (let d = 6; d < L - 3; d += 15) for (const s of [-1, 1]) {
            const sd = el.id * 7 + i * 131 + Math.round(d) * 3 + (s > 0 ? 1 : 0);
            if (hash(sd) < 0.4) continue;
            const off = hw / 2 + 1.6 + hash(sd + 1) * 0.8;
            addTree(a[0] + (b[0] - a[0]) * d / L + nx * s * off, a[1] + (b[1] - a[1]) * d / L + nz * s * off, 0.95, sd);
          }
        }
        continue;
      }
      const green = /^(park|garden|golf_course)$/.test(t.leisure || '') || /^(grass|forest|recreation_ground|cemetery|meadow|village_green|orchard)$/.test(t.landuse || '') || /^(wood|scrub|grassland)$/.test(t.natural || '');
      if (green && line.length > 3) {
        const sp = t.landuse === 'forest' || t.natural === 'wood' ? 6 : t.landuse === 'orchard' ? 7 : /grass|meadow|grassland/.test((t.landuse || '') + (t.natural || '')) ? 22 : 10;
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of line) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
        x0 = Math.max(x0, r0[0] - hideR); x1 = Math.min(x1, r0[0] + hideR); z0 = Math.max(z0, r0[1] - hideR); z1 = Math.min(z1, r0[1] + hideR);
        const rr = rng(el.id >>> 0);
        for (let x = x0; x < x1; x += sp) for (let z = z0; z < z1; z += sp) { const jx = x + (rr() - 0.5) * sp * 0.9, jz = z + (rr() - 0.5) * sp * 0.9; if (pip(jx, jz, line)) addTree(jx, jz, sp <= 7 ? 1.15 : 1.25, Math.round(jx * 13 + jz * 7)); }
      }
    }

    // ── 5b) รถบนถนน (ของประกอบฉาก) ──
    const nz2 = (x, z) => (Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.017 - 0.7) + Math.sin((x + z) * 0.011 + 2.1) * 0.7 + Math.sin(x * 0.053 - z * 0.041) * 0.35) / 2.05;
    const cars = [];
    {
      // (ไม่สุ่มต้นไม้/พุ่มไม้บนที่ว่าง — ที่ว่างในข้อมูลอาจเป็นอาคารที่ OSM ยังไม่มี ใช้ข้อมูลจริงเท่านั้น)
      // รถบนถนน (ถนนตั้งแต่ 9 ม.) — จอด/วิ่งตามช่องจราจร ไม่ใส่ใกล้ตู้
      const CC = ['#f4f4f2', '#f4f4f2', '#c9ccd0', '#1f2328', '#8f969c', '#b8302a', '#2c4a7a', '#d9d4c8', '#e8e6e0', '#3b5d3a'];
      for (const sg of roadSegs) {
        const w = sg[3]; if (w < 9 || cars.length > 700) continue;
        const a = sg[0], b = sg[1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 8) continue;
        const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nzz = ux, lanes = Math.max(2, Math.floor(w / 3.3)), lw = w / lanes;
        for (let ln = 0; ln < lanes; ln++) {
          const off = -w / 2 + lw * (ln + 0.5), dir = off < 0 ? 1 : -1;
          for (let d = 4 + hash(Math.round(a[0] * 3 + ln)) * 20; d < L - 3; d += 14 + hash(Math.round(d * 7 + a[1] + ln)) * 34) {
            const x = a[0] + ux * d + nx * off, z = a[1] + uz * d + nzz * off;
            if (Math.hypot(x - opts.cabXZ[0], z - opts.cabXZ[1]) < 26 || Math.hypot(x - r0[0], z - r0[1]) > hideR - 5) continue;
            const hs = hash(Math.round(x * 31 + z * 17));
            cars.push([x, z, Math.atan2(ux * dir, uz * dir), CC[Math.floor(hs * CC.length)], hs < 0.12 ? 'truck' : hs < 0.2 ? 'van' : 'car']);
          }
        }
      }
    }

    // ── 6) รวมเป็น mesh ──
    const grp = new T.Group(), wallMats = [], nightMats = [];
    const geo = G => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(G.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(G.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(G.uv, 2)); return g; };
    for (const [k, G] of Object.entries(B)) {
      if (!G.p.length) continue;
      let mat;
      if (k.startsWith('w_') && CFG.cityStyle === 'minimal') mat = new T.MeshLambertMaterial({ vertexColors: true });       // แบบเรียบ: ไม่มีลายหน้าต่าง
      else if (k.startsWith('w_')) { const tx = facade(T, k.slice(2)); mat = new T.MeshLambertMaterial({ vertexColors: true, map: tx.day, emissive: 0xffffff, emissiveMap: tx.night, emissiveIntensity: 0 }); wallMats.push(mat); }
      else if (k === 'tile') mat = new T.MeshLambertMaterial({ vertexColors: true, map: tileTexture(T), side: T.DoubleSide });
      else if (k === 'road') { mat = new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); }
      else mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      grp.add(new T.Mesh(geo(G), mat));
    }
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), cc = new T.Color(), Y = new T.Vector3(0, 1, 0);
    // ต้นไม้ 3 แบบ: ทรงพุ่มสูง / ทรงกลม / ปาล์ม
    if (trees.length) {
      const trunkG = new T.CylinderGeometry(0.14, 0.24, 1, 6); trunkG.translate(0, 0.5, 0);
      const crownA = new T.IcosahedronGeometry(1, 0), crownB = new T.DodecahedronGeometry(1, 0), palmG = new T.ConeGeometry(1, 0.6, 8, 1, true); palmG.translate(0, -0.3, 0);
      const trunk = new T.InstancedMesh(trunkG, new T.MeshLambertMaterial({ color: '#7a5a3c' }), trees.length);
      const sets = { tall: [], round: [], palm: [] }; trees.forEach(tr => sets[tr.type].push(tr));
      const greens = ['#4f8f3a', '#5e9c3f', '#3f7d35', '#6aa84a', '#4a8a46', '#71a63f', '#3d7543', '#5a8f2f'];
      trees.forEach((tr, i) => { const th = (tr.type === 'palm' ? 6.5 : 2.3) * tr.s; ps.set(tr.x, 0, tr.z); sc.set(tr.type === 'palm' ? 0.8 : 1, th, tr.type === 'palm' ? 0.8 : 1); q.identity(); m4.compose(ps, q, sc); trunk.setMatrixAt(i, m4); });
      grp.add(trunk);
      for (const [type, list] of Object.entries(sets)) {
        if (!list.length) continue;
        const parts = type === 'round' ? 1 : type === 'tall' ? 2 : 1;
        const im = new T.InstancedMesh(type === 'palm' ? palmG : type === 'round' ? crownB : crownA, new T.MeshLambertMaterial({ color: '#ffffff', side: type === 'palm' ? T.DoubleSide : T.FrontSide }), list.length * parts);
        let n = 0;
        for (const tr of list) {
          const th = (type === 'palm' ? 6.5 : 2.3) * tr.s, cr = (type === 'palm' ? 2.6 : 2.5) * tr.s;
          for (let p = 0; p < parts; p++) {
            const yy = type === 'palm' ? th + 0.2 : th + cr * (p === 0 ? 0.6 : 1.25), rs = p === 0 ? 1 : 0.68;
            ps.set(tr.x + (p ? (tr.c - 0.5) * 0.8 : 0), yy, tr.z + (p ? (0.5 - tr.c) * 0.8 : 0)); sc.set(cr * rs, cr * rs * (type === 'palm' ? 1 : 0.92), cr * rs);
            q.setFromAxisAngle(Y, tr.c * 6.28 + p); m4.compose(ps, q, sc); im.setMatrixAt(n, m4);
            im.setColorAt(n, cc.set(greens[Math.floor((tr.c + p * 0.37) * greens.length) % greens.length])); n++;
          }
        }
        if (im.instanceColor) im.instanceColor.needsUpdate = true; grp.add(im);
      }
    }
    // ถังน้ำ / คอมแอร์บนดาดฟ้า
    if (tanks.length) {
      const tg = new T.CylinderGeometry(0.55, 0.55, 1.3, 12); tg.translate(0, 1.15, 0);
      const ag = new T.BoxGeometry(0.9, 0.7, 0.4); ag.translate(0, 0.85, 0);
      const tk = tanks.filter(k => k.kind !== 'ac'), ac = tanks.filter(k => k.kind === 'ac');
      if (tk.length) { const im = new T.InstancedMesh(tg, new T.MeshLambertMaterial({ color: '#ffffff' }), tk.length); tk.forEach((k, i) => { const s = k.big ? 1.6 : 1; m4.makeScale(s, s, s).setPosition(k.x, k.y, k.z); im.setMatrixAt(i, m4); im.setColorAt(i, cc.set(k.kind === 'blue' ? '#2f6fb3' : '#c9ced3')); }); if (im.instanceColor) im.instanceColor.needsUpdate = true; grp.add(im); }
      if (ac.length) { const im = new T.InstancedMesh(ag, new T.MeshLambertMaterial({ color: '#e6e6e2' }), ac.length); ac.forEach((k, i) => { m4.makeRotationY(hash(i) * 3).setPosition(k.x, k.y, k.z); im.setMatrixAt(i, m4); }); grp.add(im); }
    }
    // เสา (สะพาน/รางรถไฟฟ้า/โรงจอดรถ)
    if (pillars.length) { const pg = new T.CylinderGeometry(1, 1, 1, 10); pg.translate(0, 0.5, 0); const im = new T.InstancedMesh(pg, new T.MeshLambertMaterial({ color: '#c4c0b8' }), pillars.length); pillars.forEach((p, i) => { m4.makeScale(p.r, p.h, p.r).setPosition(p.x, 0, p.z); im.setMatrixAt(i, m4); }); grp.add(im); }
    // เสากลมสีขาว (ระเบียงอาคาร) + บัวหัวเสา/ฐานเสา
    if (wcols.length) {
      const cg = new T.CylinderGeometry(1, 1.08, 1, 14); cg.translate(0, 0.5, 0); const capG = new T.BoxGeometry(1, 1, 1); capG.translate(0, 0.5, 0);
      const wm = new T.MeshLambertMaterial({ color: '#f6f4ee' }), im = new T.InstancedMesh(cg, wm, wcols.length), ic = new T.InstancedMesh(capG, wm, wcols.length * 2);
      wcols.forEach((p, i) => { m4.makeScale(p.r, p.h, p.r).setPosition(p.x, p.y || 0, p.z); im.setMatrixAt(i, m4);
        m4.makeScale(p.r * 2.6, 0.22, p.r * 2.6).setPosition(p.x, (p.y || 0) + p.h - 0.22, p.z); ic.setMatrixAt(i * 2, m4);
        m4.makeScale(p.r * 2.6, 0.25, p.r * 2.6).setPosition(p.x, p.y || 0, p.z); ic.setMatrixAt(i * 2 + 1, m4); });
      grp.add(im); grp.add(ic);
    }
    // เสาไฟถนน (กลางคืนหัวโคมสว่าง)
    {                                                                                // เอาเสาไฟที่บังแนวกล้องหน้าตู้ออก
      const fx = Math.sin(opts.cabYaw || 0), fz = Math.cos(opts.cabYaw || 0);
      for (let i = lamps.length - 1; i >= 0; i--) { const dx = lamps[i].x - opts.cabXZ[0], dz = lamps[i].z - opts.cabXZ[1], fwd = dx * fx + dz * fz, lat = Math.abs(-dx * fz + dz * fx); if (fwd > 0 && fwd < 45 && lat < 3.5 + fwd * 0.2) lamps.splice(i, 1); }
    }
    // พื้น: ระบายสีเขียวเฉพาะพื้นที่ที่ OSM ระบุว่าเป็นสนาม/สวน/กอล์ฟ/ป่า + ลานปูนรอบอาคาร · ส่วนอื่นโปร่งใส (เห็นแผนที่ฐาน รวมแม่น้ำ/คลองจริง)
    {
      const S = 2048, R = hideR, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
      const X = x => (x - r0[0] + R) / (2 * R) * S, Zc = z => (z - r0[1] + R) / (2 * R) * S, k = S / (2 * R);
      const path = ring => { g.beginPath(); ring.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Zc(q[1]))); g.closePath(); };
      const rr = rng(((r0[0] * 1000) | 0) ^ 0x5bd1e995);
      for (const el of els) {
        const t = el.tags || {};
        const kind = /^(golf_course)$/.test(t.leisure || '') ? 'golf' : (/^(forest)$/.test(t.landuse || '') || /^(wood)$/.test(t.natural || '')) ? 'wood'
          : (/^(park|garden|pitch|recreation_ground)$/.test(t.leisure || '') || /^(grass|recreation_ground|cemetery|meadow|village_green|orchard)$/.test(t.landuse || '') || /^(scrub|grassland)$/.test(t.natural || '')) ? 'grass' : null;
        if (!kind) continue;
        const rings = toRings(el, P); if (!rings) continue;
        for (const o of rings.outer) {
          if (o.length < 3) continue;
          g.save(); path(o); g.clip();
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of o) { x0 = Math.min(x0, X(q[0])); x1 = Math.max(x1, X(q[0])); y0 = Math.min(y0, Zc(q[1])); y1 = Math.max(y1, Zc(q[1])); }
          g.fillStyle = kind === 'golf' ? '#9cc07a' : kind === 'wood' ? '#7fa463' : '#a9c98a'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
          const n = Math.min(400, ((x1 - x0) * (y1 - y0)) / 900 | 0);
          for (let i = 0; i < n; i++) { const x = x0 + rr() * (x1 - x0), y = y0 + rr() * (y1 - y0), r = (3 + rr() * 9) * k * 2, c = rr() < 0.5 ? 'rgba(120,160,90,' : 'rgba(190,210,150,';
            const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c + '0.35)'); gr.addColorStop(1, c + '0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
          if (kind === 'golf') { g.strokeStyle = 'rgba(80,120,60,.25)'; g.lineWidth = 3 * k; for (let yy = y0; yy < y1; yy += 12 * k) { g.beginPath(); g.moveTo(x0, yy); g.lineTo(x1, yy); g.stroke(); } }
          g.restore(); g.strokeStyle = 'rgba(110,140,85,.55)'; g.lineWidth = 1.2 * k; path(o); g.stroke();
        }
      }
      g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = 'rgba(226,222,212,0.92)'; g.lineWidth = 6 * k;     // ลานปูนรอบอาคาร ~3 ม.
      for (const b of bInfo) { path(b.outer); g.fill(); g.stroke(); }
      const tx = new T.CanvasTexture(cv); tx.anisotropy = 8;
      const gg = new T.CircleGeometry(R, 72); gg.rotateX(-Math.PI / 2);
      const gm = new T.Mesh(gg, new T.MeshLambertMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })); gm.position.set(r0[0], 0.015, r0[1]); gm.renderOrder = -1; grp.add(gm);
    }
    // รถบนถนน (ตัวถัง + ห้องโดยสาร/ตู้ทึบ + กระจก)
    if (cars.length) {
      const bodyG = new T.BoxGeometry(1.8, 0.75, 4.4); bodyG.translate(0, 0.62, 0);
      const cabG = new T.BoxGeometry(1.62, 0.62, 2.3); cabG.translate(0, 1.3, -0.2);
      const boxG = new T.BoxGeometry(2.0, 2.0, 3.6); boxG.translate(0, 1.6, -0.7);
      const winG = new T.BoxGeometry(1.64, 0.4, 2.1); winG.translate(0, 1.3, -0.2);
      const mk = (geo, list, colFn) => { if (!list.length) return; const im = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color: '#ffffff' }), list.length);
        list.forEach((c, i) => { m4.makeRotationY(c[2]).setPosition(c[0], 0.2, c[1]); im.setMatrixAt(i, m4); im.setColorAt(i, cc.set(colFn(c))); }); if (im.instanceColor) im.instanceColor.needsUpdate = true; grp.add(im); };
      mk(bodyG, cars, c => c[3]); mk(cabG, cars.filter(c => c[4] !== 'truck'), c => c[3]); mk(winG, cars.filter(c => c[4] !== 'truck'), () => '#34424c');
      mk(boxG, cars.filter(c => c[4] === 'truck'), () => '#eeeeea');
    }
    // เส้นขอบอาคาร (ขอบดาดฟ้า + มุมตึก) ให้ภาพคมขึ้น
    {
      const pv = [];
      for (const b of bInfo) {
        const o = b.outer, n = o.length; if (n < 3 || b.h < 2.5) continue;
        for (let i = 0; i < n; i++) {
          const a = o[i], c = o[(i + 1) % n], pr = o[(i - 1 + n) % n];
          pv.push(a[0], b.h + 0.02, a[1], c[0], b.h + 0.02, c[1]);
          const d1 = Math.atan2(a[1] - pr[1], a[0] - pr[0]), d2 = Math.atan2(c[1] - a[1], c[0] - a[0]); let dd = Math.abs(d2 - d1); if (dd > Math.PI) dd = 2 * Math.PI - dd;
          if (dd > 0.35) pv.push(a[0], 0.05, a[1], a[0], b.h, a[1]);
        }
      }
      if (pv.length) { const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pv, 3)); grp.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#5f5b55', transparent: true, opacity: 0.45 }))); }
    }
    if (lamps.length) {
      const pg = new T.CylinderGeometry(0.06, 0.09, 8, 6); pg.translate(0, 4, 0);
      const hg = new T.BoxGeometry(0.5, 0.12, 1.4); hg.translate(0, 7.9, 0.6);
      const pm = new T.InstancedMesh(pg, new T.MeshLambertMaterial({ color: '#80868c' }), lamps.length);
      const hm = new T.MeshLambertMaterial({ color: '#f2f2ee', emissive: '#ffd27a', emissiveIntensity: 0 });
      const hh = new T.InstancedMesh(hg, hm, lamps.length); nightMats.push([hm, 1.3]);
      lamps.forEach((l, i) => { m4.makeRotationY(l.yaw).setPosition(l.x, 0, l.z); pm.setMatrixAt(i, m4); hh.setMatrixAt(i, m4); });
      grp.add(pm, hh);
    }
    // เจดีย์ + ช่อฟ้า
    const goldM = new T.MeshLambertMaterial({ color: '#e2b13c' });
    for (const s of stupas) {
      if (s.chofa) { const c = new T.Mesh(new T.ConeGeometry(0.22, 1.7, 6), goldM); c.position.set(s.p[0], s.p[1] + 0.75, s.p[2]); c.rotation.set(s.dir * 0.4 * s.uz, 0, -s.dir * 0.4 * s.ux); grp.add(c); continue; }
      const pts = [], H = s.h, Rr = s.r;
      [[0, 0], [1.05, 0], [1.05, 0.06], [0.9, 0.1], [0.92, 0.2], [0.95, 0.34], [0.82, 0.5], [0.46, 0.58], [0.34, 0.64], [0.36, 0.67], [0.24, 0.72], [0.14, 0.86], [0.04, 0.97], [0.01, 1]].forEach(([r, y]) => pts.push(new T.Vector2(r * Rr, y * H)));
      const m = new T.Mesh(new T.LatheGeometry(pts, 24), new T.MeshLambertMaterial({ color: s.gold ? '#e0b142' : '#f4f1ea' })); m.position.set(s.x, 0, s.z); grp.add(m);
      if (!s.gold) { const sp = new T.Mesh(new T.ConeGeometry(Rr * 0.16, H * 0.3, 12), goldM); sp.position.set(s.x, H * 0.85, s.z); grp.add(sp); }
    }
    if (fences.length) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
      g.clearRect(0, 0, 64, 64); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 6); g.fillRect(0, 50, 64, 5); for (let x = 2; x < 64; x += 16) g.fillRect(x, 0, 6, 64);
      const tx = new T.CanvasTexture(c); tx.wrapS = tx.wrapT = T.RepeatWrapping;
      const G = { p: [], n: [], c: [], uv: [] }, wc = C('#f1f1ee');
      for (const [a, b] of fences) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = L / 0.8; push(G, [a[0], 0.3, a[1]], [b[0], 2.2, b[1]], [b[0], 0.3, b[1]], wc, [0, 0, u, 1, u, 0]); push(G, [a[0], 0.3, a[1]], [a[0], 2.2, a[1]], [b[0], 2.2, b[1]], wc, [0, 0, 0, 1, u, 1]); }
      grp.add(new T.Mesh(geo(G), new T.MeshLambertMaterial({ vertexColors: true, map: tx, alphaTest: 0.5, side: T.DoubleSide })));
    }
    for (const sg of signs) {
      const kind = sg.b.kind, w = Math.min(sg.L * 0.85, Math.max(6, sg.nm.length * 0.95), 34), hgt = Math.max(1.1, Math.min(3.2, w / 6.5));
      const col = kind === 'hosp' ? ['#0f8a6c', '#ffffff'] : kind === 'temple' ? ['#f2c14e', '#8e1f12'] : kind === 'school' ? ['#16407a', '#ffffff'] : ['#ffffff', '#1f4f8f'];
      const m = new T.Mesh(new T.PlaneGeometry(w, hgt), new T.MeshBasicMaterial({ map: signTexture(T, sg.nm, null, col[0], col[1]) }));
      const y = sg.b.h > 7 ? sg.b.h - hgt / 2 - 0.7 : sg.b.h + hgt / 2 + 0.3;
      m.position.set(sg.mx + sg.nx * 0.18, y, sg.mz + sg.nz * 0.18); m.rotation.y = Math.atan2(sg.nx, sg.nz); grp.add(m);
    }
    return { grp, wallMats, nightMats, nBuild: bInfo.length, nTree: trees.length, cabXZ: opts.cabXZ, cabYaw: opts.cabYaw || 0 };
  }

  // ── custom layer: วาด three.js ร่วมกับแผนที่ (depth เดียวกับอาคาร) ────────

  // ── อาคารสุทธิอุทกากร สำนักงานใหญ่ กปน. (12 ชั้น · โมเดลจาก stakeholder_building.js วางบนรอยอาคารจริง) ──
  function buildHQ(T, hq) {
    const grp = new T.Group(), inner = new T.Group(); grp.add(inner);
    inner.position.set(hq.cx, 0, hq.cz); inner.rotation.y = hq.rot;
    const B = window.SUTHI.build(T, { W: hq.W, D: hq.D });
    inner.add(B.grp);
    const site = window.SUTHI.buildSite(T, { softShadow: true }); grp.add(site.grp);   // โรงงานผลิตน้ำบางเขน · สนามกีฬา · คลองประปา
    // แถบชั้น 5 เน้นสี (จุดจัดงาน)
    const bb = B.bbox, FH = B.FH;
    const band5 = new T.Mesh(new T.BoxGeometry(bb.x1 - bb.x0 + 1.6, 0.4, bb.z1 - bb.z0 + 1.6), new T.MeshBasicMaterial({ color: 0x3fd0ff, transparent: true, opacity: 0.85 }));
    band5.position.set((bb.x0 + bb.x1) / 2, 4 * FH + 0.25, (bb.z0 + bb.z1) / 2); inner.add(band5);
    const dropMat = new T.MeshStandardMaterial();
    return { grp, dropMat, band5, H: B.H, setShowcase(on, night) { B.setNight(!!night); } };
  }

  function cabinetLayer(st) {
    const T = window.THREE, ml = window.maplibregl;
    const merc = ml.MercatorCoordinate.fromLngLat([st.lon, st.lat], 0);
    const mpu = merc.meterInMercatorCoordinateUnits();
    const color = frcHex(st.frc);
    let renderer, scene, camera, cab, cabRoot, propsRoot, beam, beamMat, ring, ringMat, city = null, night = false, lights = {};
    return {
      id: 'frc3d-cabinet', type: 'custom', renderingMode: '3d',
      onAdd(map, gl) {
        camera = new T.Camera(); scene = new T.Scene();
        lights.hemi = new T.HemisphereLight(0xffffff, 0x6b6b60, 0.78); scene.add(lights.hemi);
        lights.sun = new T.DirectionalLight(0xfff4e0, 0.62); lights.sun.position.set(-40, 70, 25); scene.add(lights.sun);
        cabRoot = new T.Group(); scene.add(cabRoot);
        cab = st.hq ? buildHQ(T, st.hq) : buildCabinet(T, color, { canopy: st.canopy, pipeSide: st.pipeSide, stand: st.stand || 0 }); cabRoot.add(cab.grp);
        propsRoot = new T.Group(); scene.add(propsRoot);
        if (st.props) { const pr = buildProps(T, st.props, st.propYaw != null ? st.propYaw : st.yaw); propsRoot.add(pr.grp); cab.grp.position.y = pr.raise; }
        cabRoot.rotation.y = st.yaw != null ? st.yaw * Math.PI / 180 : 0; cab.grp.rotation.y = 0;
        propsRoot.rotation.y = st.propYaw != null ? st.propYaw * Math.PI / 180 : cabRoot.rotation.y;     // ฉากประกอบวางตามกรอบของตัวเอง (หมุนตู้ได้โดยฉากไม่หมุนตาม)
        // ลำแสงเหนือตู้ — หาตำแหน่งได้เมื่อซูมออก
        beamMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.0, depthWrite: false, side: T.DoubleSide });
        beam = new T.Mesh(new T.CylinderGeometry(0.35, 0.9, BEAM_H, 24, 1, true), beamMat);
        beam.position.y = 2.0 + BEAM_H / 2; cabRoot.add(beam);
        // วงแสงบนพื้นรอบตู้ (กะพริบช้าๆ)
        ringMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide });
        ring = new T.Mesh(new T.RingGeometry(1.6, 2.1, 48), ringMat);
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; cabRoot.add(ring);
        renderer = new T.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
        if (st.hq) { lights.sun.intensity = 0.72; lights.sun.position.set(-40, 70, 25); }   // แดดแรงขึ้นเล็กน้อย ให้ผนังอาคารมีมิติ
        renderer.autoClear = false;
        this.map = map;
      },
      setCity(c) { if (city) scene.remove(city.grp); city = c; if (c) { scene.add(c.grp); propsRoot.position.set(c.cabXZ[0], 0, c.cabXZ[1]); const sh = st.cabShift || [0, 0]; cabRoot.position.set(c.cabXZ[0] + sh[0], 0, c.cabXZ[1] - sh[1]); /* cabShift = เลื่อนตู้ [ตอ., เหนือ] ม. โดยฉากไม่เลื่อนตาม */ cabRoot.rotation.y = c.cabYaw; propsRoot.rotation.y = st.propYaw != null ? st.propYaw * Math.PI / 180 : c.cabYaw; this.setNight(night); } this.map && this.map.triggerRepaint(); },
      camLocal() {                                     // กล้องแผนที่ในพิกัดโมเดล (เมตร · x ตะวันออก y ขึ้น z ใต้) สำหรับต่อภาพเข้าฉากชั้น 5
        const m = this.map, cp = m.transform.getCameraPosition(), P = ml.MercatorCoordinate.fromLngLat(cp.lngLat, cp.altitude), C = ml.MercatorCoordinate.fromLngLat(m.getCenter(), 0), s = mpu;
        const toL = q => new T.Vector3((q.x - merc.x) / s, (q.z - merc.z) / s, (q.y - merc.y) / s);
        cab.grp.updateMatrixWorld(true); const inv = new T.Matrix4().copy(cab.grp.matrixWorld).invert();
        return { pos: toL(P).applyMatrix4(inv).toArray(), tgt: toL(C).applyMatrix4(inv).toArray(), fov: (m.transform && m.transform.fov) || 36.87 };
      },
      setShowcase(on) { if (!cab) return; this._show = on; cab.setShowcase(on || night, night); this.map && this.map.triggerRepaint(); },
      setNight(on) {
        if (!lights.hemi) return;
        if (city) { city.wallMats.forEach(m => { m.emissiveIntensity = on ? 0.85 : 0; }); city.nightMats.forEach(([m, v]) => { m.emissiveIntensity = on ? v : 0; }); }
        night = on; beamMat.blending = on ? T.AdditiveBlending : T.NormalBlending; beamMat.needsUpdate = true;
        lights.hemi.intensity = on ? 0.42 : 0.78; lights.sun.intensity = on ? 0.18 : (st.hq ? 0.72 : 0.62);
        cab.dropMat.emissiveIntensity = on ? 0.9 : 0.15;
        cab.setShowcase(on || this._show, on);
      },
      render(gl, matrix) {
        const z = this.map.getZoom();
        // ขยายขนาดตู้เมื่อซูมออก (ขนาดจริงเมื่อซูมใกล้ ≥ 18.5) — ไม่งั้นมองไม่เห็นในภาพเมือง
        const k = st.hq ? 1 : exag(z), a = st.hq ? 0 : beamAlpha(z);
        beamMat.opacity = a; beam.visible = a > 0.01;
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 450);
        ringMat.opacity = (0.35 + 0.35 * pulse) * (night ? 1 : 0.8) * (z > 21.5 ? Math.max(0, 1 - (z - 21.5) * 1.2) : 1);   // ซูมใกล้หน้าตู้: จางวงแสงพื้นออก ให้ตู้เด่น
        ring.scale.setScalar((st.hq ? 34 : 1) * (1 + 0.25 * pulse));
        if (cab.band5) cab.band5.material.opacity = 0.55 + 0.4 * pulse;
        cabRoot.scale.setScalar(k);              // ขยายเฉพาะตู้ — เมืองคงขนาดจริง
        const s = mpu;
        const l = new T.Matrix4()
          .makeTranslation(merc.x, merc.y, merc.z)
          .scale(new T.Vector3(s, -s, s))
          .multiply(new T.Matrix4().makeRotationX(Math.PI / 2));
        camera.projectionMatrix = new T.Matrix4().fromArray(matrix).multiply(l);
        if (this.onFrame && !st.hq) {                                                          // ตำแหน่งจอจริงของตู้ (ใช้วางป้ายค่าให้ตรงตู้)
          cabRoot.updateMatrixWorld(true); const cv = this.map.getCanvas(), W = cv.clientWidth, H = cv.clientHeight, y0 = cab.grp.position.y;
          const pj = (x, y, zz) => { const v = new T.Vector3(x, y0 + y, zz).applyMatrix4(cabRoot.matrixWorld).applyMatrix4(camera.projectionMatrix); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, ok: v.z < 1 }; };
          this.onFrame({ top: pj(0, 2.5, 0), side: pj(0.78, 1.25, 0.42), z });
        }
        renderer.resetState();
        renderer.render(scene, camera);
        if (!(window.MWA_FLOOR5 && window.MWA_FLOOR5.isOn())) this.map.triggerRepaint();   // พักแผนที่ระหว่างดูชั้น 5
      },
    };
  }

  // ── โหมดกลางคืน: ปรับสีชั้นแผนที่ (เก็บค่าเดิมไว้คืน) ──────────────────────
  function applyNight(map, on, saved) {
    const style = map.getStyle(); if (!style) return;
    for (const L of style.layers) {
      const id = L.id.toLowerCase(), set = (p, v) => {
        try { const k = L.id + '|' + p; if (!(k in saved)) saved[k] = map.getPaintProperty(L.id, p); map.setPaintProperty(L.id, p, on ? v : saved[k]); } catch (e) {}
      };
      if (L.type === 'background') set('background-color', '#151a22');
      else if (L.type === 'fill') set('fill-color', /water|ocean|river/.test(id) ? '#0c2742' : /park|grass|wood|forest|landcover|green/.test(id) ? '#17291f' : '#1d222b');
      else if (L.type === 'line') set('line-color', /water|river|canal/.test(id) ? '#123a60' : /rail/.test(id) ? '#4a4f5a' : /road|street|highway|motorway|trunk|primary|secondary|tertiary|minor|path|bridge|tunnel/.test(id) ? '#3a404c' : '#2c313a');
      else if (L.type === 'fill-extrusion') set('fill-extrusion-color', '#3b414b');
      else if (L.type === 'symbol') { set('text-color', '#d6dde7'); set('text-halo-color', '#0d1117'); }
    }
  }

  function ensureBuildings(map) {
    const st = map.getStyle(); if (!st) return;
    const has = st.layers.some(l => l.type === 'fill-extrusion');
    const src = Object.keys(st.sources).find(k => st.sources[k].type === 'vector');
    if (has || !src) return;
    map.addLayer({
      id: 'frc3d-buildings', type: 'fill-extrusion', source: src, 'source-layer': 'building', minzoom: 13.5,
      paint: {
        'fill-extrusion-color': '#d9d6d1',
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.92,
      },
    });
  }

  // ── เปิดหน้าต่าง 3D ───────────────────────────────────────────────────────
  let _cur = null;
  async function open(st) {
    if (!st || !isFinite(st.lat) || !isFinite(st.lon)) { alert('ไม่มีพิกัดสถานี'); return; }
    st = cabFix(st);
    close(); injectCss();
    const wrap = document.createElement('div'); wrap.id = 'frc3d-wrap';
    const tsTxt = st.ts ? new Date(st.ts).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : (st.note || '');
    wrap.innerHTML =
      '<div id="frc3d-map"></div>' +
      '<div id="frc3d-bar">' +
        '<div class="frc3d-title">' + esc(st.name || 'สถานี') + '<span class="rm">' + (st.hq ? 'MWA Innovation Day 2027 · ภาพจำลองการจัดงานชั้น 5' : 'ภาพจำลองจุดติดตั้งสถานีตรวจวัดคุณภาพน้ำประปาออนไลน์') + '</span><small>มุมมอง 3 มิติ · ' + st.lat.toFixed(5) + ', ' + st.lon.toFixed(5) + (st.note ? ' · ' + esc(st.note) : st.sample ? ' · ค่าตัวอย่าง' : '') + '</small></div>' +
        '<div class="frc3d-sp"></div>' +
        '<button class="frc3d-btn" data-a="replay" title="บินใหม่">' + ui('play') + '<span class="tx">บินใหม่</span></button>' +
        '<button class="frc3d-btn" data-a="orbit" title="หมุนรอบ">' + ui('orbit') + '<span class="tx">หมุนรอบ</span></button>' +
        '<button class="frc3d-btn" data-a="night" title="กลางคืน">' + ui('moon') + '<span class="tx">กลางคืน</span></button>' +
        '<button class="frc3d-btn" data-a="near" title="ดูอาคาร">' + ui('search') + '<span class="tx">ดูอาคาร</span></button>' +
        '<button class="frc3d-btn frc3d-f5" data-a="inside" title="ชั้น 5 · ผังการจัดงาน">' + ui('layers') + '<span class="tx">ชั้น 5</span></button>' +
        '<button class="frc3d-btn frc3d-close" data-a="close" title="ปิด" aria-label="ปิด">' + ui('x') + '<span class="tx">ปิด</span></button>' +
      '</div>' +
      '<div id="frc3d-msg">กำลังโหลดแผนที่ 3 มิติ…</div><div id="frc3d-chip"></div>' +
      '<div id="frc3d-attr">© <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors</div>';
    document.body.appendChild(wrap);
    const msg = wrap.querySelector('#frc3d-msg');
    const state = { wrap, map: null, orbit: true, spin: false, night: false, saved: {}, layer: null, st };
    _cur = state;
    state.t0 = performance.now();
    state.osmP = getOSM(st); state.osmP.catch(() => {});      // เริ่มโหลดข้อมูลเมืองพร้อมกับแผนที่
    wrap.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (a) act(a.dataset.a, a); });
    document.addEventListener('keydown', onKey);

    try { await ensureLibs(); } catch (e) { msg.textContent = '⚠ ' + e.message; return; }
    if (_cur !== state) return;
    const ml = window.maplibregl;
    const map = new ml.Map({
      container: wrap.querySelector('#frc3d-map'), style: CFG.styleUrl,
      center: [st.lon, st.lat], zoom: INTRO_Z, pitch: 48, bearing: -30, maxPitch: 82, maxZoom: 23.6,
      antialias: true, attributionControl: false,
      pixelRatio: Math.min(window.devicePixelRatio || 1, MOBILE ? 1.6 : 2),   // มือถือจอ 3x: ลดความละเอียดเรนเดอร์ → ลื่นขึ้นมาก
    });
    state.map = map;
    map.addControl(new ml.NavigationControl({ visualizePitch: true }), 'bottom-left');
    map.on('error', e => { if (!map.loaded()) msg.textContent = '⚠ โหลดแผนที่ไม่สำเร็จ (ตรวจอินเทอร์เน็ต)'; console.warn('[FRC3D]', e && e.error); });
    map.on('load', () => {
      msg.remove();
      ensureBuildings(map);
      state.layer = cabinetLayer(st); map.addLayer(state.layer);
      // ป้ายค่าเหนือตู้
      const c = frcHex(st.frc), el = document.createElement('div');
      el.className = 'frc3d-card'; el.style.setProperty('--c', st.hq ? '#1d5fc0' : c);
      if (st.hq) { el.dataset.a = 'inside'; el.style.cursor = 'pointer'; el.title = 'ดูชั้น 5'; }
      el.innerHTML = st.hq ? ('<div class="n">' + esc(st.name) + '</div><div class="v"><b style="color:#1d5fc0">ชั้น 5</b><span>MWA Innovation Day 2027 · บูธ 22 บูธ</span></div><div class="s">แตะเพื่อดูผังการจัดงาน ▸</div>') : '<div class="n">' + esc(st.name || '') + '</div>' +
        '<div class="v"><b>' + (st.frc != null ? Number(st.frc).toFixed(2) : '—') + '</b><span>mg/L คลอรีนอิสระ · ' + frcText(st.frc) + '</span></div>' +
        (st.ec != null ? '<div class="s">ความนำไฟฟ้า ' + Math.round(st.ec) + ' µS/cm</div>' : '') +
        (tsTxt ? '<div class="s">' + tsTxt + '</div>' : '');
      const mk = new ml.Marker({ element: el, anchor: 'bottom', offset: [0, -70] }).setLngLat([st.lon, st.lat]).addTo(map);
      // ยกป้ายให้อยู่เหนือตู้/ลำแสงตามระดับซูม
      const lift = () => {
        const z = map.getZoom(), k = exag(z);
        const mpp = 40075016.686 * Math.cos(st.lat * Math.PI / 180) / (512 * Math.pow(2, z));
        const h = st.hq ? 78 : (beamAlpha(z) > 0.05 ? (2 + BEAM_H) : 4.4) * k;
        const px = h / mpp * Math.sin(map.getPitch() * Math.PI / 180);
        const y = map.project(mk.getLngLat()).y, room = y - el.offsetHeight - 78;   // ไม่ให้ป้ายชนแถบเมนูด้านบน
        mk.setOffset([0, -Math.round(Math.max(30, Math.min(room, px + 14)))]);
      };
      state.layer.onFrame = P => {                                                   // ซูมใกล้: ปักป้ายด้วยตำแหน่งจอจริงของตู้ (ไม่คลาดเมื่อมองหน้าตู้)
        if (P.z < 20.3 || !P.top.ok) { if (el.classList.contains('side')) el.classList.remove('side'); return; }
        const base = map.project(mk.getLngLat()), w = el.offsetWidth, hh = el.offsetHeight;
        if (P.top.y - hh - 16 > 78) { el.classList.remove('side'); mk.setOffset([Math.round(P.top.x - base.x), Math.round(P.top.y - base.y - 10)]); }
        else { el.classList.add('side'); mk.setOffset([Math.round(P.side.x - base.x + 16 + w / 2), Math.round(P.side.y - base.y + hh / 2)]); }
      };
      map.on('move', lift); lift();
      neutralLanduse(map);
      intro(state);                                   // ภาพมุมสูงหมุนช้าๆ ระหว่างโหลดเมือง แล้วบินเข้าหน้าตู้
      loadCity(state, mk);
    });
    ['mousedown', 'touchstart', 'wheel'].forEach(ev => map.getCanvas().addEventListener(ev, () => { state.userTook = true; state.phase = 'user'; setOrbit(state, false); if (state.onUser) state.onUser(); }, { passive: true }));
  }

  // ── โหลดข้อมูลอาคาร OSM แล้วสร้างเมืองมีสี ─────────────────────────────────
  async function loadCity(state, mk) {
    const st = state.st, map = state.map, chip = state.wrap.querySelector('#frc3d-chip');
    const say = (t, ms) => { chip.textContent = t; chip.style.display = 'block'; if (ms) setTimeout(() => { if (chip.textContent === t) chip.style.display = 'none'; }, ms); };
    say('🏗 กำลังโหลดข้อมูลเมือง 3 มิติ…');
    const kx = 111320 * Math.cos(st.lat * Math.PI / 180), kz = 110540;
    const P = (la, lo) => [(lo - st.lon) * kx, -(la - st.lat) * kz];
    try {
      const got = await state.osmP, osm = got.osm;
      if (st.extra && !osm._extra) {                 // อาคาร/ต้นไม้ที่ OSM ยังไม่มี (ผู้ใช้วาดเทียบ Google Earth) → เพิ่มเป็น element แบบ OSM
        osm._extra = true; const ll = q => ({ lat: st.lat + q[1] / kz, lon: st.lon + q[0] / kx }); let id = -9000000;
        for (const [lv, h, ring] of st.extra.b || []) { const g = ring.map(ll); g.push(g[0]); const t = { building: 'yes', 'building:levels': String(lv) }; if (h) t.height = String(h); osm.elements.push({ type: 'way', id: id--, tags: t, geometry: g }); }
        for (const q of st.extra.t || []) { const p = ll(q); osm.elements.push({ type: 'node', id: id--, tags: { natural: 'tree' }, lat: p.lat, lon: p.lon }); }
      }
      if (_cur !== state) return;
      const tLoad = performance.now() - state.t0;
      const t0 = performance.now();
      const c = buildCity(osm, P, { stationXZ: [0, 0], radius: R_CITY, cabXZ: [0, 0], yawFix: st.yaw != null ? st.yaw * Math.PI / 180 : null, hideR: st.hideR || 0, fixed: !!st.fixed, bld: st.bld || null, noBarrierR: st.noBarrierR || 0, roadW: st.roadW, roadHide: st.roadHide, roadKeep: st.roadKeep, palace: st.palace, ovtClear: st.fixed ? st.ovtClear : 0,
        ovtHide: [...(st.ovtHide || []), ...((st.extra && st.extra.b) || []).map(b => b[2])].map(r => r.map(q => [q[0], -q[1]])), treeHide: (st.treeHide || []).map(r => r.map(q => [q[0], -q[1]])) });
      state.cabYaw = c.cabYaw;
      if (_cur !== state) return;
      state.layer.setCity(c); hideBase(map, st, R_CITY);
      const sh = st.cabShift || [0, 0], cx = c.cabXZ[0] + sh[0], cz = c.cabXZ[1] - sh[1]; state.cabLL = [st.lon + cx / kx, st.lat - cz / kz]; if (cx || cz) mk.setLngLat(state.cabLL);
      try { roadLabels(state, osm, P, cx, cz, kx, kz); } catch (e) { console.warn('[FRC3D] ชื่อถนน', e); }
      if (st.hq && window.SUTHI && window.SUTHI.SITE_LABELS) for (const l of window.SUTHI.SITE_LABELS) {   // ป้ายชื่อส่วนต่างๆ ของโรงงาน
        const el = document.createElement('div'); el.className = 'frc3d-site'; el.textContent = l.text;
        new window.maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([st.lon + l.x / kx, st.lat - l.z / kz]).addTo(map);
      }
      state.cityReady = true; setTimeout(() => flyIn(state), st.hq ? 900 : INTRO_HOLD);   // เมืองขึ้นแล้ว → ค้างภาพมุมสูง 2 วิ ก่อนบิน
      console.log('[FRC3D] เมือง:', c.nBuild, 'อาคาร,', c.nTree, 'ต้นไม้ · ข้อมูล', got.src, Math.round(tLoad), 'ms · สร้าง', Math.round(performance.now() - t0), 'ms');
      const srcTxt = got.src === 'prebuilt' ? 'ข้อมูล OSM เตรียมไว้' + (got.updated ? ' (อัปเดต ' + new Date(got.updated).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) + ')' : '') : 'ข้อมูล OSM สด';
      say('🏙 อาคาร ' + c.nBuild.toLocaleString() + ' หลัง · ต้นไม้ ' + c.nTree.toLocaleString() + ' ต้น · ' + srcTxt + ' · ' + (tLoad / 1000).toFixed(1) + ' วิ', 6000);
    } catch (e) {
      console.warn('[FRC3D] OSM', e);
      say('⚠ ดึงข้อมูลอาคารไม่สำเร็จ (Overpass ไม่ว่าง) — แสดงแบบกล่องไปก่อน ลองกด ✕ แล้วเปิดใหม่', 9000);
      state.cityReady = true; flyIn(state);
    }
  }
  // ── ป้ายชื่อถนน (จากชื่อใน OSM · ข้อมูลเมืองรุ่นที่เก็บชื่อถนน) + ชื่อที่กำหนดเองรายสถานี (roadNames) ──
  function roadLabels(state, osm, P, cx, cz, kx, kz) {
    const map = state.map, st = state.st, ml = window.maplibregl, out = new Map();
    const MAJOR = /^(motorway|trunk|primary|secondary|tertiary)/;
    for (const el of osm.elements || []) {
      const t = el.tags || {}, nm = t['name:th'] || t.name;
      if (!t.highway || !nm || el.type !== 'way' || !el.geometry || el.geometry.length < 2 || t.tunnel) continue;
      if (state.st && state.st.roadHide && state.st.roadHide.includes(el.id)) continue;   // ถนนที่ซ่อน (ข้อมูล OSM คลาดตำแหน่ง) ไม่ติดป้าย
      const line = el.geometry.map(q => P(q.lat, q.lon));
      let best = null;                                   // จุดบนถนนที่ใกล้ตู้ที่สุด
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((cx - a[0]) * dx + (cz - a[1]) * dz) / L2)), px = a[0] + dx * u, pz = a[1] + dz * u, d = Math.hypot(px - cx, pz - cz);
        if (!best || d < best.d) best = { d, i, u, px, pz };
      }
      const lim = MAJOR.test(t.highway) ? 380 : 220;
      if (!best || best.d > lim) continue;
      // เลื่อนป้ายไปตามถนนห่างจากตู้ ~32 ม. (ไม่ทับป้ายค่าตู้) ไปทางที่ถนนยาวกว่า
      const walk = (dir, dist) => { let i = best.i, x = best.px, z = best.pz, left = dist;
        while (left > 0) { const j = dir > 0 ? i + 1 : i; const q = line[j]; if (!q) break; const seg = Math.hypot(q[0] - x, q[1] - z);
          if (seg >= left) { x += (q[0] - x) * left / seg; z += (q[1] - z) * left / seg; left = 0; break; } left -= seg; x = q[0]; z = q[1]; i = dir > 0 ? i + 1 : i - 1; if (i < 0 || i >= line.length - 1) break; }
        return { x, z, left }; };
      const sh = best.d < 25 ? 32 : 0, fw = walk(1, sh), bw = walk(-1, sh), pick = fw.left <= bw.left ? fw : bw;
      const alt = [pick, walk(1, sh + 55), walk(-1, sh + 55), walk(1, sh + 110), walk(-1, sh + 110)].filter(q => q.left <= 0 || q === pick);   // ตำแหน่งสำรอง (หลบป้ายค่าตู้)
      const prev = out.get(nm); if (!prev || best.d < prev.d) out.set(nm, { d: best.d, alt, major: MAJOR.test(t.highway) });
    }
    for (const r of st.roadNames || []) out.set(r.text, { d: 0, alt: [{ x: cx + r.e, z: cz - r.n }], major: true });   // กำหนดเองรายสถานี (ตอ., เหนือ จากตู้)
    const list = [...out.entries()].sort((a, b) => (b[1].major - a[1].major) || a[1].d - b[1].d).slice(0, 6);
    state.roadMk = list.map(([nm, r]) => { const el = document.createElement('div'); el.className = 'frc3d-road'; el.textContent = nm; el.style.zIndex = 1;
      const lls = r.alt.map(q => [st.lon + q.x / kx, st.lat - q.z / kz]); return { mk: new ml.Marker({ element: el, anchor: 'center' }).setLngLat(lls[0]).addTo(map), lls, ll: lls[0], el }; });
    const upd = () => { const c = map.getCenter(), b = map.getBearing() * Math.PI / 180, z = map.getZoom(), kxm = 111320 * Math.cos(c.lat * Math.PI / 180);
      const card = state.wrap.querySelector('.frc3d-card'), cr = card && card.getBoundingClientRect(), shown = [], W = state.wrap.clientWidth, H = state.wrap.clientHeight;
      for (const m of state.roadMk) {
        let ok = false;
        for (const ll of z > 15 ? m.lls : []) {                                        // ลองทีละตำแหน่ง: อยู่หน้ากล้อง · อยู่ในจอ · ไม่ทับป้ายค่าตู้/ป้ายถนนอื่น
          const dx = (ll[0] - c.lng) * kxm, dy = (ll[1] - c.lat) * 110540, d = Math.hypot(dx, dy);
          if (!(d < 12 || (dx * Math.sin(b) + dy * Math.cos(b)) / d > -0.25)) continue;
          const pt = map.project(ll), w = m.w || (m.w = m.el.offsetWidth || 120), h = 22;
          if (pt.x < 10 || pt.y < 90 || pt.x > W - 10 || pt.y > H - 40) continue;
          const r = { left: pt.x - w / 2, right: pt.x + w / 2, top: pt.y - h / 2, bottom: pt.y + h / 2 }, ro = state.wrap.getBoundingClientRect();
          const rr = { left: r.left + ro.left, right: r.right + ro.left, top: r.top + ro.top, bottom: r.bottom + ro.top };
          const hit = q => q && rr.left < q.right + 6 && rr.right > q.left - 6 && rr.top < q.bottom + 6 && rr.bottom > q.top - 6;
          if (hit(cr) || shown.some(hit)) continue;
          if (m.ll !== ll) { m.ll = ll; m.mk.setLngLat(ll); }
          shown.push(rr); ok = true; break;
        }
        m.el.style.display = ok ? '' : 'none';
      } };
    map.on('move', upd); upd();
    if (list.length) console.log('[FRC3D] ชื่อถนน:', list.map(x => x[0]).join(', '));
  }
  // สีพื้นที่ รพ./โรงเรียน (ชมพู/เหลือง) ในแผนที่ฐาน → สีลานปูน ให้เข้ากับฉาก 3 มิติ
  function neutralLanduse(map) {
    const cv = document.createElement('canvas').getContext('2d');
    for (const L of map.getStyle().layers) if (L.type === 'background') { try { map.setPaintProperty(L.id, 'background-color', '#e7e3da'); } catch (e) {} }   // พื้นเมืองโทนปูน/ดิน แทนสีขาว
    for (const L of map.getStyle().layers) {
      if (L.type !== 'fill' || /water|park|grass|wood|forest|green|ocean/i.test(L.id)) continue;
      let v; try { v = map.getPaintProperty(L.id, 'fill-color'); } catch (e) { continue; }
      if (typeof v !== 'string') continue;
      cv.fillStyle = '#000'; cv.fillStyle = v; const hx = cv.fillStyle; if (!/^#[0-9a-f]{6}$/i.test(hx)) continue;
      const r = parseInt(hx.slice(1, 3), 16), g = parseInt(hx.slice(3, 5), 16), b = parseInt(hx.slice(5, 7), 16);
      if ((r - g > 12 && b - g > 4) || /hospital|school|university|college|education/i.test(L.id)) { try { map.setPaintProperty(L.id, 'fill-color', '#ece7de'); } catch (e) {} }
    }
  }
  // ซ่อนกล่องอาคารของแผนที่ฐานในรัศมีที่เราสร้างเมืองเอง (กันซ้อนกัน)
  function hideBase(map, st, r) {
    const pt = { type: 'Point', coordinates: [st.lon, st.lat] }, cond = ['>', ['distance', pt], r];
    for (const L of map.getStyle().layers) {
      const isB = L['source-layer'] === 'building' || (/building/i.test(L.id) && (L.type === 'fill-extrusion' || L.type === 'fill'));
      if (!isB) continue;
      const f = map.getFilter(L.id);
      try { map.setFilter(L.id, f ? ['all', f, cond] : cond); } catch (e) { try { map.setFilter(L.id, cond); } catch (e2) { try { map.setLayoutProperty(L.id, 'visibility', 'none'); } catch (e3) {} } }
    }
  }

  // ── การเคลื่อนกล้อง: ภาพมุมสูง → บินโค้งเข้าหาหน้าตู้ → แกว่งช้าๆ ──────────────
  const easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function frontBearing(state) { if (state.st.hq) return state.st.hq.bearing; const y = state.cabYaw != null ? state.cabYaw : (state.st.yaw || 0) * Math.PI / 180; return Math.atan2(-Math.sin(y), Math.cos(y)) * 180 / Math.PI + (state.st.camOff || 0); }   // camOff = เลื่อนมุมกล้องออกจากแนวหน้าตู้ (กันฉากบัง)
  function intro(state) {
    const m = state.map; if (!m) return;
    state.phase = 'intro';
    const spin = () => { if (_cur !== state || state.phase !== 'intro') return; m.rotateTo(m.getBearing() + 18, { duration: 6000, easing: t => t }); m.once('moveend', spin); };
    spin();
    setTimeout(() => { if (_cur === state && state.phase === 'intro' && !state.cityReady) { state.cityReady = true; flyIn(state); } }, 25000);   // กันรอนานเกิน
  }
  function flyIn(state) {                            // บินต่อเนื่องช็อตเดียว: ภาพสูง → หมุนโค้งลง → หยุดที่มุมหน้าตู้ (front view)
    const m = state.map; if (!m || _cur !== state || state.userTook) return;
    state.phase = 'fly'; m.stop();
    if (state.st.hq) {                                   // บินเข้าหาอาคาร (ไม่ใช่ตู้)
      const h = state.st.hq, kxm = 111320 * Math.cos(state.st.lat * Math.PI / 180), c = [state.st.lon + h.cx / kxm, state.st.lat - h.cz / 110540];
      state.cabLL = c; let b0 = m.getBearing(); while (b0 - h.bearing > 180) b0 -= 360; while (h.bearing - b0 > 180) b0 += 360; if (Math.abs(h.bearing - b0) < 90) m.setBearing(h.bearing - 140);
      const D = 6000;
      m.flyTo({ center: c, zoom: h.zoom || 17.7, pitch: 62, bearing: h.bearing, duration: D, curve: 1.5, essential: true, easing: t => 1 - Math.pow(1 - t, 3) * (1 - t * 0.35) });
      if (CFG.autoInside !== false) setTimeout(() => { if (_cur === state && state.phase === 'fly' && window.MWA_FLOOR5) m.stop(); }, D * 0.68);   // ช่วงท้ายของการบินช้ามาก → ส่งต่อเข้าชั้น 5 ระหว่างกล้องยังเคลื่อนอยู่ ไม่ค้างหน้าอาคาร
      m.once('moveend', () => { if (_cur !== state || state.phase !== 'fly') return; state.phase = 'idle'; state.swayAmp = 10; if (state.onArrive) state.onArrive(); else autoInside(state); if (state.orbit) setTimeout(() => sway(state, h.bearing, 1), 600); });
      return;
    }
    const c = state.cabLL || [state.st.lon, state.st.lat], ff = frontBearing(state) - (state.st.camOff || 0);
    const br = ff * Math.PI / 180, kxm = 111320 * Math.cos(c[1] * Math.PI / 180), back = 6.8;   // จุดกลางจอ = พื้นด้านหลังตู้ → ตัวตู้อยู่กลางจอพอดี
    const cc = [c[0] + Math.sin(br) * back / kxm, c[1] + Math.cos(br) * back / 110540];
    let b0 = m.getBearing(); while (b0 - ff > 180) b0 -= 360; while (ff - b0 > 180) b0 += 360;
    if (Math.abs(ff - b0) < 90) m.setBearing(ff - 140);                              // ให้มีการหมุนโค้งเข้าหา (สวยกว่าพุ่งตรง)
    const D = 10500;
    m.flyTo({ center: cc, zoom: 22.35, pitch: 76, bearing: ff, duration: D, curve: 1.55, essential: true, easing: t => 1 - Math.pow(1 - t, 3) * (1 - t * 0.35) });
    setTimeout(() => { if (_cur === state && state.phase === 'fly') state.layer && state.layer.setShowcase(true); }, D * 0.72);   // เปิดไฟหลังคาตอนใกล้ถึง
    m.once('moveend', () => { if (_cur !== state || state.phase !== 'fly') return; state.phase = 'idle'; state.swayAmp = 5; if (state.onArrive) state.onArrive(); else autoInside(state); if (state.orbit) setTimeout(() => sway(state, ff, 1), 1200); });
  }
  function playInside(state, opt) {                  // เปิดฉากภายในตู้ + พักแผนที่เมืองระหว่างเล่น (ประหยัด GPU บนมือถือ)
    if (!window.MWA_FLOOR5) return false;
    const done = opt.onDone, prev = state.phase;
    const ok = window.MWA_FLOOR5.play(Object.assign({}, opt, { onDone: r => {
      if (_cur === state) { state.wrap.classList.remove('frc3d-inside-on'); if (state.phase === 'inside') state.phase = prev === 'inside' ? 'idle' : prev; try { state.map && state.map.triggerRepaint(); } catch (e) {}
        if (state.phase === 'idle' && state.orbit && !_tour) { const ff = frontBearing(state) - (state.st.camOff || 0); setTimeout(() => sway(state, ff, 1), 600); } }
      if (done) done(r); } }));
    if (ok) { state.phase = 'inside'; try { state.map && state.map.stop(); } catch (e) {} setTimeout(() => { if (_cur === state && window.MWA_FLOOR5.isOn()) state.wrap.classList.add('frc3d-inside-on'); }, 900); }
    return ok;
  }
  function autoInside(state) {                       // เปิดดูสถานีเดียว: ถึงหน้าตู้ 2.5 วิ → เข้าภายในตู้เอง 1 รอบ แล้วกลับมาหน้าตู้
    if (CFG.autoInside === false) return;
    setTimeout(() => {
      if (_cur !== state || _tour || state.phase !== 'idle' || state.userTook || state.insideShown) return;
      if (!window.MWA_FLOOR5 || window.MWA_FLOOR5.isOn()) return;
      state.insideShown = true; let fromCam = null; try { if (state.st.hq && state.layer && state.layer.camLocal) fromCam = state.layer.camLocal(); } catch (e) {}
      playInside(state, { st: state.st, mode: 'auto', fromCam });
    }, state.st.hq ? 0 : 2500);
  }
  function sway(state, fb, dir) {                    // แกว่งซ้าย-ขวาเล็กน้อยหน้าตู้ (ไม่หมุนรอบ)
    const m = state.map; if (!m || _cur !== state || state.phase !== 'idle' || !state.orbit || state.spin) return;
    m.rotateTo(fb + dir * (state.swayAmp || 14), { duration: 7000, easing: easeIO }); m.once('moveend', () => sway(state, fb, -dir));
  }
  function fly(state) {                              // ▶ บินใหม่: กลับไปมุมสูงแล้วบินเข้าอีกรอบ
    const m = state.map; if (!m) return;
    state.userTook = false; state.spin = false; m.stop();
    const c = state.cabLL || [state.st.lon, state.st.lat];
    m.jumpTo({ center: c, zoom: INTRO_Z, pitch: 48, bearing: frontBearing(state) - 160 });
    state.phase = 'intro'; setTimeout(() => flyIn(state), state.st.hq ? 900 : INTRO_HOLD);
  }
  function orbitStep(state) {
    const m = state.map; if (!m || !state.orbit || !state.spin || _cur !== state) return;
    m.rotateTo(m.getBearing() + 12, { duration: 4000, easing: t => t });
    m.once('moveend', () => orbitStep(state));
  }
  function setOrbit(state, on) {                    // 🔄 หมุนรอบตู้ 360°
    state.orbit = on; state.spin = on;
    const b = state.wrap.querySelector('[data-a="orbit"]'); if (b) b.classList.toggle('on', on);
    if (on) { state.phase = 'idle'; orbitStep(state); } else if (state.map) state.map.stop();
  }
  function act(a, btn) {
    const s = _cur; if (!s) return;
    if (a === 'close') return close();
    if (!s.map) return;
    if (a === 'replay') { s.orbit = true; s.spin = false; s.wrap.querySelector('[data-a="orbit"]').classList.remove('on'); fly(s); }
    else if (a === 'orbit') setOrbit(s, !s.orbit);
    else if (a === 'inside') { if (!window.MWA_FLOOR5) return; if (s.onUser) s.onUser(); let fromCam = null; try { if (s.st.hq && s.layer && s.layer.camLocal) fromCam = s.layer.camLocal(); } catch (e) {} playInside(s, { st: s.st, mode: 'tour', fromCam }); }   // ภายในตู้ (frc3d_inside.js) — นำชมทีละชิ้น
    else if (a === 'near' && s.st.hq) { s.spin = false; s.phase = 'idle'; s.map.stop(); const h = s.st.hq, kxm = 111320 * Math.cos(s.st.lat * Math.PI / 180); s.map.easeTo({ center: [s.st.lon + h.cx / kxm, s.st.lat - h.cz / 110540], zoom: 18.9, pitch: 72, bearing: h.bearing + 20, duration: 3000, easing: easeIO }); }
    else if (a === 'near') { s.spin = false; s.phase = 'idle'; s.map.stop(); { const c = s.cabLL || [s.st.lon, s.st.lat], ff = frontBearing(s) - (s.st.camOff || 0), br = ff * Math.PI / 180, kxm = 111320 * Math.cos(c[1] * Math.PI / 180);
      s.layer && s.layer.setShowcase(true); s.map.easeTo({ center: [c[0] + Math.sin(br) * 6.8 / kxm, c[1] + Math.cos(br) * 6.8 / 110540], zoom: 22.35, pitch: 76, bearing: ff, duration: 3000, easing: easeIO }); } }   // ดูตู้ใกล้ๆ: เต็มจอ เห็นสติกเกอร์ชัด
    else if (a === 'night') {
      s.night = !s.night; btn.classList.toggle('on', s.night); btn.innerHTML = s.night ? '☀<span class="tx"> กลางวัน</span>' : '🌙<span class="tx">กลางคืน</span>';
      s.wrap.classList.toggle('frc3d-night', s.night);
      applyNight(s.map, s.night, s.saved); if (s.layer) s.layer.setNight(s.night);
    }
  }
  function onKey(e) { if (e.key === 'Escape') close(); }
  function close() {
    if (window.MWA_FLOOR5) window.MWA_FLOOR5.stop();
    if (_tour && !_tour.switching) stopTour();
    if (!_cur) return;
    try { _cur.map && _cur.map.remove(); } catch (e) {}
    _cur.wrap.remove(); _cur = null;
    document.removeEventListener('keydown', onKey);
  }
  function release() {                               // มือถือ: เข้าชั้น 5 แล้วคืนหน่วยความจำของแผนที่ (ไม่หยุดฉากชั้น 5)
    if (!_cur) return; const c = _cur; _cur = null;
    try { c.map && c.map.remove(); } catch (e) {}
    c.wrap.remove(); document.removeEventListener('keydown', onKey);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // ── ทัวร์สถานี: เปิดทีละสถานี → บินเข้าหน้าตู้ → ค้างไว้ → สถานีถัดไป (ใช้กับปุ่ม "3D สถานี" และเล่นเองตอนไม่มีคนใช้) ──
  //   FRC3D.tour(list, { auto, hold, onEnd })  · auto = แตะ/คลิก/กดแป้น/ขยับเมาส์ ที่ใดก็ได้ → จบทัวร์กลับหน้าเดิม
  let _tour = null;
  function tourCss() {
    if (document.getElementById('frc3d-tour-css')) return;
    const c = document.createElement('style'); c.id = 'frc3d-tour-css';
    c.textContent =
'#frc3d-fade{position:fixed;inset:0;z-index:1000001;background:#0b1220;opacity:0;pointer-events:none;transition:opacity .6s ease}' +
'#frc3d-fade.on{opacity:1}' +
'#frc3d-wrap.frc3d-kiosk .frc3d-btn,#frc3d-wrap.frc3d-touring .maplibregl-ctrl-bottom-left{display:none}' +
'@media (max-width:560px){#frc3d-tour .d{display:none}#frc3d-tour{gap:6px;padding-left:12px}#frc3d-tour button{padding:5px 10px}}' +
'#frc3d-tour{position:fixed;left:50%;bottom:52px;transform:translateX(-50%);z-index:1000002;display:flex;align-items:center;gap:8px;' +
'background:rgba(15,20,32,.82);color:#fff;padding:7px 8px 7px 14px;border-radius:999px;font:600 13px Sarabun,"Noto Sans Thai",sans-serif;' +
'box-shadow:0 6px 22px rgba(0,0,0,.28);backdrop-filter:blur(6px);white-space:nowrap;max-width:calc(100vw - 24px)}' +
'#frc3d-tour .t{overflow:hidden;text-overflow:ellipsis}#frc3d-tour .d{display:flex;gap:5px;margin:0 4px}' +
'#frc3d-tour .d i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.35)}#frc3d-tour .d i.on{background:#fff}' +
'#frc3d-tour button{border:0;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;font:inherit;padding:5px 12px;cursor:pointer}' +
'#frc3d-tour button:hover{background:rgba(255,255,255,.26)}#frc3d-tour .h{font-weight:400;opacity:.8;font-size:12px;padding-right:6px}' +
'#frc3d-tour .bar{position:absolute;left:16px;right:16px;bottom:2px;height:2px;border-radius:2px;background:rgba(255,255,255,.15);overflow:hidden}' +
'#frc3d-tour .bar b{display:block;height:100%;width:0;background:#7fd3ff}';
    document.head.appendChild(c);
  }
  function tour(list, opt) {
    opt = opt || {};
    stopTour(true);
    list = (list || []).filter(s => s && isFinite(s.lat) && isFinite(s.lon));
    if (!list.length) return null;
    tourCss();
    const T = _tour = { list, opt, i: -1, hold: opt.hold || 6000, timers: [], switching: false };
    T.fade = document.createElement('div'); T.fade.id = 'frc3d-fade';
    T.hud = document.createElement('div'); T.hud.id = 'frc3d-tour';
    T.hud.innerHTML = '<span class="t"></span><span class="d">' + list.map(() => '<i></i>').join('') + '</span>' +
      (opt.auto ? '<span class="h">แตะที่ใดก็ได้เพื่อกลับแผนที่</span>'
                : '<button data-t="prev" title="สถานีก่อนหน้า">◀</button><button data-t="next">ถัดไป ▶</button><button data-t="stop">✕ จบทัวร์</button>') +
      '<span class="bar"><b></b></span>';
    document.body.append(T.fade, T.hud);
    T.hud.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; e.stopPropagation();
      if (b.dataset.t === 'next') step(T, 1); else if (b.dataset.t === 'prev') step(T, -1); else stopTour(); });
    if (opt.auto) {                                    // เล่นเอง: ผู้ใช้กลับมาแตะ/กดอะไรก็ตาม → จบทัวร์ทันที
      let mx = null;
      T.onInput = e => {
        if (window.MWA_FLOOR5 && window.MWA_FLOOR5.isOn()) { if (e.type === 'mousemove' || e.type === 'wheel') return; if (e.target && e.target.closest && e.target.closest('#frc3d-inside [data-f]')) return; }   // ฉากภายในตู้: ให้กดปุ่มได้
        if (e.type === 'mousemove') { if (!mx) { mx = [e.clientX, e.clientY]; return; } if (Math.hypot(e.clientX - mx[0], e.clientY - mx[1]) < 12) return; }
        e.preventDefault && e.type !== 'wheel' && e.type !== 'mousemove' && e.preventDefault(); e.stopPropagation && e.stopPropagation();
        stopTour();
      };
      T.evs = ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'wheel', 'mousemove'];
      setTimeout(() => { if (_tour === T) T.evs.forEach(ev => window.addEventListener(ev, T.onInput, { capture: true, passive: false })); }, 400);
    }
    step(T, 1);
    return T;
  }
  function tourTimer(T, fn, ms) { const id = setTimeout(fn, ms); T.timers.push(id); return id; }
  function tourBar(T, ms) {                         // แถบเวลาเล็กๆ ใต้ HUD (นับถอยหลังก่อนไปสถานีถัดไป)
    const b = T.hud.querySelector('.bar b'); if (!b) return;
    b.style.transition = 'none'; b.style.width = '0';
    if (ms) { void b.offsetWidth; b.style.transition = 'width ' + ms + 'ms linear'; b.style.width = '100%'; }
  }
  function step(T, d) {
    if (_tour !== T) return;
    T.timers.forEach(clearTimeout); T.timers = []; tourBar(T, 0);
    T.i += d;
    if (T.i >= T.list.length) return stopTour(false, true);       // ครบรอบ → จบ
    if (T.i < 0) T.i = T.list.length - 1;
    const st = T.list[T.i];
    T.hud.querySelector('.t').textContent = '🏙 ' + (T.i + 1) + '/' + T.list.length + ' · ' + (st.short || st.name || 'สถานี');
    T.hud.querySelectorAll('.d i').forEach((e, k) => e.classList.toggle('on', k === T.i));
    const go = () => {
      if (_tour !== T) return;
      T.switching = true; open(Object.assign({}, st)); T.switching = false;
      const S = _cur; if (!S) return;
      S.wrap.classList.add('frc3d-touring'); if (T.opt.auto) S.wrap.classList.add('frc3d-kiosk');                      // เล่นเอง: ซ่อนปุ่มควบคุม ให้ภาพสะอาด
      S.onArrive = () => { if (_tour !== T || _cur !== S) return;
        const after = () => { tourBar(T, T.hold); tourTimer(T, () => step(T, 1), T.hold); };
        if (!window.MWA_FLOOR5 || T.opt.inside === false) return after();
        tourBar(T, 2500);
        tourTimer(T, () => {                                  // ค้างหน้าตู้ 2.5 วิ → เข้าภายในตู้ (เล่นเองจนจบ → สถานีถัดไป)
          if (_tour !== T || _cur !== S) return;
          const ok = playInside(S, { st: S.st, mode: 'auto',
            onDetail: () => { if (_tour !== T) return; T.timers.forEach(clearTimeout); T.timers = []; tourBar(T, 0); },   // กด "ดูภายในตู้" → หยุดนับเวลา
            onDone: r => { if (_tour !== T || _cur !== S) return; if (r === 'end') step(T, 1); else if (r === 'closed') { if (T.opt.auto) stopTour(); else after(); } } });
          if (!ok) after();
        }, 2500); };
      S.onUser = () => { if (_tour !== T || T.opt.auto) return; T.timers.forEach(clearTimeout); T.timers = []; tourBar(T, 0);    // ผู้ใช้หมุน/ซูมเอง → หยุดรอ กด "ถัดไป"
        T.hud.querySelector('.t').textContent = '⏸ ' + (T.i + 1) + '/' + T.list.length + ' · ' + (st.short || st.name || 'สถานี'); };
      tourTimer(T, () => T.fade.classList.remove('on'), 450);
      tourTimer(T, () => { if (_cur === S && S.phase !== 'user' && !(window.MWA_FLOOR5 && window.MWA_FLOOR5.isOn())) step(T, 1); }, 60000);     // กันค้าง (โหลดแผนที่ไม่ขึ้น ฯลฯ)
    };
    if (T.i === 0 && d === 1 && !_cur) { T.fade.classList.add('on'); tourTimer(T, go, 350); }
    else { T.fade.classList.add('on'); tourTimer(T, go, 650); }
  }
  function stopTour(silent, finished) {
    const T = _tour; if (!T) return;
    _tour = null;
    if (window.MWA_FLOOR5) window.MWA_FLOOR5.stop();
    T.timers.forEach(clearTimeout);
    if (T.evs) T.evs.forEach(ev => window.removeEventListener(ev, T.onInput, { capture: true }));
    T.hud.remove();
    if (!silent) {
      T.fade.classList.add('on');
      setTimeout(() => { close(); T.fade.classList.remove('on'); setTimeout(() => T.fade.remove(), 650); }, finished ? 650 : 250);
    } else T.fade.remove();
    if (T.opt.onEnd) try { T.opt.onEnd({ finished: !!finished }); } catch (e) {}
  }

  window.SD3D = {
    rec: {                                                                             // สำหรับบันทึกคลิป (กำหนดกล้องเองทีละเฟรม)
      view: () => { const st = _cur; if (!st) return null; const c = st.cabLL || [st.st.lon, st.st.lat], ff = frontBearing(st) - (st.st.camOff || 0), br = ff * Math.PI / 180, kxm = 111320 * Math.cos(c[1] * Math.PI / 180);
        return { c, ff, cc: [c[0] + Math.sin(br) * 6.8 / kxm, c[1] + Math.cos(br) * 6.8 / 110540], ready: !!st.cityReady }; },
      hold: () => { const st = _cur; st.userTook = true; st.phase = 'user'; st.map.stop(); },
      showcase: on => _cur && _cur.layer && _cur.layer.setShowcase(on),
      camLocal: () => _cur && _cur.layer && _cur.layer.camLocal(), phase: () => _cur && _cur.phase,
      night: on => { const st = _cur; if (!!st.night !== !!on) { const b = st.wrap.querySelector('[data-a="night"]'); b && b.click(); } },
    },
    preload: function (cityFile) {                                                     // ดาวน์โหลดไลบรารี/ข้อมูลไว้ล่วงหน้าระหว่างอยู่หน้าแรก (ยังไม่รัน) → กดเริ่มแล้วแผนที่ขึ้นทันที
      if (this._pre) return; this._pre = true;
      const hint = (href, as, cors) => { const l = document.createElement('link'); l.rel = 'preload'; l.as = as; l.href = href; if (cors) l.crossOrigin = 'anonymous'; document.head.appendChild(l); };
      if (!window.maplibregl) { hint(CFG.mlJs, 'script'); hint(CFG.mlCss, 'style'); }
      if (!window.THREE) hint(CFG.threeJs, 'script');
      try { fetch(CFG.styleUrl).catch(() => {}); } catch (e) {}
      if (cityFile) try { fetch(CFG.cityBase + cityFile).catch(() => {}); } catch (e) {}
    },
    open, close, release, frcHex, map: () => _cur && _cur.map, act: a => _cur && act(a),
    tour, stopTour: () => stopTour(), isOpen: () => !!_cur, touring: () => !!_tour };
})();
