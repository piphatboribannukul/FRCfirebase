// Serve the page's Google Fonts (Bai Jamjuree, IBM Plex Sans Thai, Sarabun) from @fontsource packages,
// so headless renders use the same typefaces as visitors' browsers.
const fs = require('fs'), path = require('path');
const NM = path.join(__dirname, '..', 'node_modules', '@fontsource');
const FAM = [['bai-jamjuree', 'Bai Jamjuree', [500, 600, 700]], ['ibm-plex-sans-thai', 'IBM Plex Sans Thai', [400, 500, 600, 700]], ['sarabun', 'Sarabun', [400, 600, 700]], ['noto-sans-thai', 'Noto Sans Thai', [400, 600, 700]]];
function css() {
  let out = '';
  for (const [pkg, name, ws] of FAM) for (const w of ws) {
    const f = path.join(NM, pkg, `${w}.css`); if (!fs.existsSync(f)) continue;
    out += fs.readFileSync(f, 'utf8').replace(/url\(\.\/files\//g, `url(/__fonts/${pkg}/files/`) + '\n';
  }
  return out;
}
async function install(page) {
  const sheet = css();
  await page.route(/fonts\.googleapis\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: sheet }));
  await page.route(/\/__fonts\//, r => { const u = new URL(r.request().url()); const f = path.join(NM, u.pathname.replace('/__fonts/', '')); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: f.endsWith('woff2') ? 'font/woff2' : 'font/woff', body: fs.readFileSync(f) }); });
}
module.exports = { install, css };
