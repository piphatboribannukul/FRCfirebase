"""Rebuild stakeholder_people.{bin,webp} from full-resolution Microsoft Rocketbox textures (MIT).
Meshes come from stakeholder_people.src.bin (the original conversion); this script only changes textures/UV cells:
sharper heads, Asian faces, black hair, and white / yellow / light-blue / navy shirts with a staff lanyard.
  python3 tools/build_people.py <rocketbox clone> <old bin> <out dir>"""
import sys, glob, struct, json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
RB, OLD, OUT = sys.argv[1:4]
def tex(code, part, size):
    f = glob.glob(f'{RB}/Assets/**/{code}_{part}_color.tga', recursive=True)[0]
    return np.asarray(Image.open(f).convert('RGBA').resize((size, size), Image.LANCZOS)).astype(np.float32)
CODE = dict(Business_Male_01='m005', Business_Male_02='m008', Business_Male_03='m020', Business_Male_06='m025', Male_Adult_08='m014', Business_Female_01='f014', Business_Female_03='f016', Business_Female_04='f020', Female_Adult_05='f005')
FACE = dict(m005='m008', m020='m017', m025='m017', m014='m008', f020='f005')          # donor faces
HS, BS, HR = 768, 768, 384
yy, xx = np.mgrid[0:HS, 0:HS] / HS
SKIN = np.array([206, 158, 124.])                                                                 # target light-tan skin
def lum(a): return a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11
def skinmask(a, lo=95): r, g, b = a[..., 0], a[..., 1], a[..., 2]; return ((r > lo) & (r > g * 1.12) & (g > b * 1.02) & (r - b > (24 if lo < 90 else 0))).astype(np.float32)
def blur(m, r): return np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255
def tone(a, m, k=.55):
    s = m > .5
    if s.sum() < 50: return a
    mean = a[s][:, :3].mean(0); o = a.copy(); g = 1 + (SKIN / mean - 1) * k; o[..., :3] = a[..., :3] * (1 + (g - 1) * m[..., None]); return o
def head(code):
    a = tex(code, 'head', HS); d = FACE.get(code)
    if d:                                                                                         # blend the donor's inner face, colour-matched
        b = tex(d, 'head', HS); big = 1.22 if code in ('m025', 'm020') else 1; r = np.sqrt(((xx - .5) / (.125 * big)) ** 2 + ((yy - .35) / (.17 * (1.08 if big > 1 else 1))) ** 2); m = blur(np.clip((1.08 - r) / .25, 0, 1), 6)
        core = (r < .8) & (skinmask(a) > 0) & (skinmask(b) > 0); b[..., :3] *= a[core][:, :3].mean(0) / b[core][:, :3].mean(0); a[..., :3] += (b[..., :3] - a[..., :3]) * m[..., None]
    a = tone(a, blur(skinmask(a), 3))
    hair = blur((1 - skinmask(a, 62 if code == 'f014' else 150 if code == 'm014' else 95)) * (yy < .62) * (np.hypot((xx - .5) / .17, (yy - .43) / .16) > 1), 2)
    L = lum(a)[..., None]; dark = np.concatenate([L * .42 + 5, L * .41 + 5, L * .44 + 7], 2); a[..., :3] += (dark - a[..., :3]) * hair[..., None]
    e = np.hypot(xx - .262, yy - .928) < .024; a[e, :3] = a[e, :3] * np.array([.55, .42, .34])      # brown eyes
    a[..., 3] = 255; return a
def hair(code):
    try: a = tex(code, 'opacity', HR)
    except IndexError: return np.zeros((HR, HR, 4), np.float32)
    L = lum(a)[..., None]; a[..., :3] = np.concatenate([L * .45 + 6, L * .44 + 6, L * .47 + 8], 2); return a
def body(code, shirt=None, lanyard=False):
    a = tex(code, 'body', BS); y, x = np.mgrid[0:BS, 0:BS] / BS; sk = skinmask(a)
    if code == 'f005':
        hands = ((y < .285) & ((x < .2) | (x > .8))) | ((y > .14) & (y < .285) & ((x < .33) | (x > .67)) & (sk > 0) & (a[..., 2] < 120)); jacket = ~hands & (y < .78) & (x > .28) & (x < .72) | (~hands & (y > .27) & (y < .53)); jeans = (y > .54) & ((x < .29) | (x > .71))
        L = lum(a); a[jeans, :3] = (L[jeans] * .28 + 10)[:, None]
        if shirt is not None:
            pink = jacket & (a[..., 0] > a[..., 2] * 1.05); a[pink, :3] = np.clip(L[pink] / 178, .3, 1.08)[:, None] * np.array(shirt)
        a = tone(a, blur((sk > 0) & hands, 2))
    elif code in ('m025', 'm014') and shirt is not None:
        L = lum(a); m = (L > 60) & (sk < .5) & (~((y < .46) & ((x < .3) | (x > .7)))) & ((x > .3) & (x < .7) | (y > .43)); m &= ~((y > .69) & ((x < .3) | (x > .7)) & (L < 90))
        if code == 'm014': m &= ~((y > .73) & ((x < .3) | (x > .7)))
        ref = np.percentile(L[m], 80); a[m, :3] = np.clip(L[m] / ref, .25, 1.12)[:, None] * np.array(shirt); a = tone(a, blur(sk, 2))
    else: a = tone(a, blur(sk * (((x < .25) | (x > .75))), 2))
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    if lanyard:
        d = ImageDraw.Draw(im); q = lambda u, v: (u * BS, v * BS); y0 = .43 if code == 'm025' else .5
        for s in (-1, 1): d.line([q(.5 + s * .038, y0), q(.5 + s * .012, y0 + .16)], fill=(20, 84, 176, 255), width=8)
        d.rounded_rectangle([*q(.475, y0 + .16), *q(.525, y0 + .235)], 5, fill=(248, 250, 252, 255), outline=(150, 165, 185, 255), width=2); d.rectangle([*q(.478, y0 + .164), *q(.522, y0 + .183)], fill=(20, 104, 196, 255)); d.rectangle([*q(.487, y0 + .19), *q(.501, y0 + .213)], fill=(190, 160, 135, 255))
    a = np.asarray(im).astype(np.float32).copy(); a[..., 3] = 255; return a
W, Y, B, N = (238, 240, 243), (246, 206, 74), (150, 196, 236), (36, 58, 108)
VAR = [('Business_Male_01', 'm005', {}, 'suit'), ('Business_Male_02', 'm008', {}, 'suit'), ('Business_Male_03', 'm020', {}, 'suit'),
  ('Business_Male_06', 'm025', dict(shirt=W), 'white'), ('Business_Male_06', 'm025', dict(shirt=Y), 'yellow'), ('Business_Male_06', 'm025', dict(shirt=B, lanyard=True), 'staff'),
  ('Male_Adult_08', 'm014', dict(shirt=W), 'white'), ('Male_Adult_08', 'm014', dict(shirt=N, lanyard=True), 'staff'),
  ('Business_Female_01', 'f014', {}, 'suit'), ('Business_Female_03', 'f016', {}, 'suit'), ('Business_Female_04', 'f020', {}, 'suit'), ('Female_Adult_05', 'f005', dict(shirt=W), 'white'), ('Female_Adult_05', 'f005', dict(shirt=B), 'staff')]
A = np.zeros((4096, 4096, 4), np.float32); slot = lambda i: ((i % 5) * 768 + 4 * (i % 5), (i // 5) * 768 + 4 * (i // 5))
codes = list(CODE.values()); hp, rp, bp = {}, {}, []
def put(img, x, y): h, w = img.shape[:2]; A[y:y + h, x:x + w] = img
for i, c in enumerate(codes): hp[c] = slot(i); put(head(c), *hp[c])
for i, v in enumerate(VAR): p = slot(9 + i); bp.append(p); put(body(v[1], **v[2]), *p)
for i, c in enumerate(codes): x, y = slot(22 + i // 4); rp[c] = (x + (i % 2) * 384, y + (i // 2 % 2) * 384); put(hair(c), *rp[c])
Image.fromarray(np.clip(A, 0, 255).astype(np.uint8)).save(f'{OUT}/stakeholder_people.webp', quality=84, method=6, alpha_quality=80)
b = open(OLD, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; H = json.loads(b[8:8 + n]); base = 8 + n + ((4 - n % 4) % 4); data = bytearray(b[base:]); T = {t['name']: t for t in H['types']}; idx = {t['name']: i for i, t in enumerate(H['types'])}; types = []
for vi, (nm, c, _, dress) in enumerate(VAR):
    t = dict(T[nm]); uv = np.frombuffer(b, '<u2', t['v'] * 2, base + t['uv']).reshape(-1, 2) / 65535.; i = idx[nm]; X = uv[:, 0] * 3072 - (i % 3) * 1024; Yp = (1 - uv[:, 1]) * 1536 - (i // 3) * 512
    out = np.zeros_like(uv); isb = X < 512; ish = (X >= 512) & (X < 768); isr = X >= 768
    for m, x0, w, (px, py), S in ((isb, 0, 512, bp[vi], 768), (ish, 512, 256, hp[c], 768), (isr, 768, 256, rp[c], 384)):
        out[m, 0] = px + np.clip((X[m] - x0) / w, .001, .999) * S; out[m, 1] = py + np.clip(Yp[m] / w, .001, .999) * S
    q = np.round(np.stack([out[:, 0] / 4096, 1 - out[:, 1] / 4096], 1) * 65535).astype('<u2')
    while len(data) % 4: data.append(0)
    t['uv'] = len(data); data += q.tobytes(); t['name'] = f'{nm}#{dress}{vi}'; t['dress'] = dress; types.append(t)
H['types'] = types; H['aw'] = H['ah'] = 4096; j = json.dumps(H, separators=(',', ':')).encode()
open(f'{OUT}/stakeholder_people.bin', 'wb').write(b[:4] + struct.pack('<I', len(j)) + j + b'\0' * ((4 - len(j) % 4) % 4) + bytes(data))
