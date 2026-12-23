import numpy as np, random, math
from PIL import Image, ImageDraw

W, H = 640, 360
rng = random.Random(1008)
np.random.seed(7)
img = np.zeros((H, W, 3), np.uint8)
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
BY = np.tile(BAYER, (H // 4 + 1, W // 4 + 1))[:H, :W]

def hx(s):
    s = s.lstrip('#'); return np.array([int(s[i:i+2], 16) for i in (0, 2, 4)], np.uint8)

def mask_poly(pts):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon([tuple(map(int, p)) for p in pts], fill=1)
    return np.array(m, bool)

def fill(mask, col): img[mask] = hx(col)

def rect(x, y, w, h, col):
    x0, y0, x1, y1 = max(0, int(x)), max(0, int(y)), min(W, int(x + w)), min(H, int(y + h))
    if x1 > x0 and y1 > y0: img[y0:y1, x0:x1] = hx(col)

def px(x, y, col):
    x, y = int(x), int(y)
    if 0 <= x < W and 0 <= y < H: img[y, x] = hx(col)

def ramp(t, cols):
    """dithered ramp: t in [0,1] array -> colour index with ordered dither"""
    n = len(cols) - 1
    v = np.clip(t, 0, 1) * n
    i = np.floor(v).astype(int); f = v - i
    i = np.where(f > BY[:t.shape[0], :t.shape[1]] if t.ndim == 2 else f > 0.5, i + 1, i)
    i = np.clip(i, 0, n)
    pal = np.array([hx(c) for c in cols])
    return pal[i]

def noise2(w, h, scale, octaves=4, seed=0):
    r = np.random.RandomState(seed); out = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(octaves):
        s = scale / (2 ** o)
        gw, gh = int(w / s) + 2, int(h / s) + 2
        g = r.rand(gh, gw)
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((int(gw * s), int(gh * s)), Image.BICUBIC)
        out += np.array(im, float)[:h, :w] / 255 * amp; tot += amp; amp *= 0.5
    return out / tot

def noise1(n, scale, octaves=4, seed=0):
    return noise2(n, 1, scale, octaves, seed)[0]

# ---------------------------------------------------------------- sky
SKY = ['#0c0a1c', '#141129', '#1c1735', '#272043', '#35284f', '#4a3157', '#663a58', '#8a4652', '#b0584a', '#d37a4c']
yy, xx = np.mgrid[0:H, 0:W]
t = (yy / 205.0) ** 1.6 + 0.10 * np.exp(-((xx - 470) / 260.0) ** 2) * (yy / 205.0)
img[:] = ramp(np.clip(t, 0, 1), SKY)

# stars
for _ in range(110):
    x, y = rng.randrange(W), rng.randrange(0, 95)
    px(x, y, rng.choice(['#8f88b8', '#6d668f', '#c9c3e6']))
for x, y in [(52, 22), (198, 14), (590, 40), (318, 9), (430, 30)]:
    px(x, y, '#f2eefc'); px(x - 1, y, '#7e77a6'); px(x + 1, y, '#7e77a6'); px(x, y - 1, '#7e77a6'); px(x, y + 1, '#7e77a6')

# moon (low, behind clouds, right of centre), pale and slightly blood-tinged
MX, MY, MR = 470, 62, 19
d = np.sqrt((xx - MX) ** 2 + (yy - MY) ** 2)
for r, col, dens in [(MR + 14, '#3c2c55', .35), (MR + 8, '#4c3862', .55), (MR + 3, '#6a4e78', .8)]:
    m = (d < r) & (d >= MR) & (BY < dens)
    img[m] = (img[m] * 0.4 + hx(col) * 0.6).astype(np.uint8)
mn = noise2(W, H, 6, 3, seed=3)
moon = d < MR
shade = ((xx - MX) + (yy - MY) * 0.6) / MR  # lit from upper-left
mt = np.clip(0.75 - shade * 0.35 - (mn - 0.5) * 0.9, 0, 1)
img[moon] = ramp(mt, ['#7c5f7e', '#b2949e', '#d9c3bd', '#f1e3d2', '#fff6e8'])[moon]

# clouds: two noise layers banded across the sky
def cloud_layer(y0, y1, thr, seed, cols, rim, stretch=4.0):
    n = noise2(W, H, 26, 5, seed)
    n = np.array(Image.fromarray((n * 255).astype(np.uint8)).resize((W * 4, H), Image.BILINEAR))[:, :W] / 255.0
    band = np.exp(-((yy - (y0 + y1) / 2) / ((y1 - y0) / 2)) ** 2)
    v = n * band
    m = v > thr
    m2 = v > thr + 0.06
    lit = np.exp(-((xx - MX) / 170.0) ** 2) * np.exp(-((yy - MY) / 70.0) ** 2)
    base = ramp(np.clip((v - thr) * 6, 0, 1), cols)
    img[m] = base[m]
    # rim: top edge of cloud mass facing moon
    top = m & ~np.roll(m, 1, axis=0)
    rimm = top & (lit > 0.15)
    img[rimm] = hx(rim)
    top2 = m2 & ~np.roll(m2, 1, axis=0) & (lit > 0.35)
    img[top2] = hx(rim)

cloud_layer(20, 70, 0.40, 11, ['#2c2444', '#231d3a', '#1b1630'], '#c59aa1')
cloud_layer(70, 120, 0.36, 21, ['#4b3456', '#3b2a4b', '#2e2240'], '#e2a888')
cloud_layer(105, 150, 0.33, 31, ['#7a4358', '#5e3650', '#472b47'], '#f0a877')

# ---------------------------------------------------------------- mountains
def ridge(base_y, amp, scale, seed, col, rim, fog=None, fogcol=None, peak=None):
    r = noise1(W, scale, 5, seed)
    ys = base_y - (r - 0.5) * 2 * amp
    if peak:
        for (px_, ph, pw) in peak:
            ys -= ph * np.clip(1 - np.abs(np.arange(W) - px_) / pw, 0, 1) ** 1.3
    ys = ys.astype(int)
    m = yy >= ys[None, :]
    img[m] = hx(col)
    # rim light on slopes facing the moon
    for x in range(1, W - 1):
        y = ys[x]
        if 0 <= y < H and ((x < MX and ys[x + 1] < y) or (x > MX and ys[x - 1] < y) or abs(x - MX) < 40):
            img[y, x] = hx(rim)
    if fog:
        f = np.clip(1 - (yy - ys[None, :]) / fog, 0, 1)
        fm = m & (f < BY * 0.9 + 0.05)
        img[fm] = hx(fogcol)
    return ys

ridge(150, 22, 90, 41, '#3c2a4a', '#7b5470', peak=[(90, 42, 120), (600, 36, 90)])
ridge(170, 14, 60, 42, '#2b213c', '#5f4460', 30, '#3c2a4a', peak=[(20, 20, 70), (420, 10, 120)])
# mist band in valley
mist = np.exp(-((yy - 186) / 10.0) ** 2) * (0.7 + 0.3 * noise2(W, H, 20, 3, 77))
mm = (mist > BY * 0.9 + 0.25) & (yy > 165)
img[mm] = (img[mm] * 0.6 + hx('#7a5e7a') * 0.4).astype(np.uint8)
ys3 = ridge(192, 9, 50, 43, '#1d1730', '#3f2f4f', peak=[(560, 20, 110)])

# distant pine fringe on the far hill
for x in range(0, W, 2):
    if rng.random() < 0.55:
        h = rng.randint(3, 8); y = ys3[x] + 2
        for j in range(h):
            w = j // 3
            rect(x - w, y - h + j, 2 * w + 1, 1, '#161227')


# ================================================================ village
INK = '#120d1c'

def blend(m, col, a):
    img[m] = (img[m] * (1 - a) + hx(col) * a).astype(np.uint8)

hill = noise1(W, 80, 4, 55)
hill_y = (236 - 26 * np.exp(-((np.arange(W) - 440) / 160.0) ** 2) - (hill - 0.5) * 10).astype(int)
hm = yy >= hill_y[None, :]
gn = noise2(W, H, 4, 3, 56)
gt = np.clip((yy - hill_y[None, :]) / 70.0 + (gn - .5) * 0.5, 0, 1)
img[hm] = ramp(gt, ['#3a2c44', '#2c2238', '#221a2d', '#1a1424', '#130f1b'])[hm]
# moonlit grass crest
for x in range(W):
    y = hill_y[x]
    if 0 <= y < H: img[y, x] = hx('#5a4660')

SH = '#4a3652'  # roof shingle base

def roof_shingles(mask, c1, c2, c3, ox=0):
    pat = np.where((yy % 3) == 0, 2, np.where(((xx + ox + (yy // 3) * 3) % 6) == 0, 1, 0))
    cols = np.array([hx(c1), hx(c2), hx(c3)])
    img[mask] = cols[pat][mask]

def glow(cx, cy, r, col='#e8954a', strength=0.6, a=0.45):
    for gy in range(int(cy - r), int(cy + r) + 1):
        for gx in range(int(cx - r), int(cx + r) + 1):
            if 0 <= gx < W and 0 <= gy < H:
                dd = math.hypot(gx - cx, gy - cy) / r
                if dd < 1 and BY[gy, gx] < (1 - dd) * strength:
                    img[gy, gx] = (img[gy, gx] * (1 - a) + hx(col) * a).astype(np.uint8)

def window(x, y, w, h, lit=True, spill=True):
    rect(x - 1, y - 1, w + 2, h + 2, INK)
    if lit:
        if spill: glow(x + w / 2, y + h / 2, max(w, h) * 1.4 + 2, strength=0.5, a=0.35)
        rect(x - 1, y - 1, w + 2, h + 2, INK)
        rect(x, y, w, h, '#f0aa50'); rect(x, y, w, 1, '#ffe39c'); rect(x, y + h - 1, w, 1, '#b8622c')
        if w >= 4: rect(x + w // 2, y, 1, h, '#4a2420')
        if h >= 6: rect(x, y + h // 2, w, 1, '#4a2420')
        if w >= 3 and h >= 4: rect(x + 1, y + 1, 1, 1, '#fff4c8')
        rect(x - 1, y + h + 1, w + 2, 1, '#2a1c22')  # sill
    else:
        rect(x, y, w, h, '#1e1726'); rect(x, y, w, 1, '#33283c')
        if w >= 4: rect(x + w // 2, y, 1, h, '#120d1c')

smokes = []

PALS = {
    # depth: front wall, side wall (moon facing), timber, roof light, roof mid, roof dark, rim, haze
    'far':  ('#3a3044', '#4c3f56', '#2a2134', '#4a3a58', '#3b2e49', '#2e2339', '#8a6a86', 0.25),
    'mid':  ('#3f3341', '#54445a', '#241a26', '#4d3a58', '#3c2c48', '#2c2038', '#a07c90', 0.10),
    'near': ('#43353f', '#5a4855', '#1e1520', '#523c5a', '#40304a', '#2e2138', '#b48d98', 0.0),
}

def house(x, by, w, h, rh, sw, depth='mid', timber=True, lit=(True, False), chimney=None, stone=False, door=True, seed=0):
    fw, sd, tb, r1, r2, r3, rim, hz = PALS[depth]
    if stone: fw, sd = '#3d3644', '#52485c'
    top = by - h
    dy = sw // 3
    ov = max(1, w // 12)
    # side wall facing the moon (right)
    side = mask_poly([(x + w, top), (x + w + sw, top - dy), (x + w + sw, by - dy), (x + w, by)])
    fill(side, sd)
    sn = side & (noise2(W, H, 3, 2, seed + 5) > 0.6)
    blend(sn, '#20182a', 0.3)
    if timber and sw > 4:
        for i in range(0, sw, max(4, sw // 2)):
            for yy_ in range(top - (i * dy) // max(1, sw), by - (i * dy) // max(1, sw)):
                px(x + w + i, yy_, tb)
        for i in range(sw):
            px(x + w + i, top + h // 2 - (i * dy) // sw, tb)
    if sw > 6 and h > 10:
        window(x + w + sw // 2 - 1, top + h // 3 - dy // 2, max(2, sw // 4), max(3, h // 5), lit[1] and rng.random() < .6, spill=False)
    # side roof plane
    ax, ay = x + w // 2, top - rh
    sroof = mask_poly([(ax, ay), (ax + sw, ay - dy), (x + w + sw + ov, top - dy + ov), (x + w + ov, top + ov)])
    roof_shingles(sroof, r1, r2, r3, ox=seed)
    # eave shadow under roof on side wall
    for i in range(sw + 1):
        px(x + w + i, top + 1 - (i * dy) // max(1, sw), '#1a1320')
    # ridge rim light
    for i in range(sw + 1):
        px(ax + i, ay - (i * dy) // max(1, sw), rim)
    # sloped eave edge highlight
    for i in range(sw + ov + 1):
        px(x + w + ov + i, top + ov - (i * dy) // max(1, sw), r1)
    # front facade (in shadow, moon is behind)
    front = mask_poly([(x, top), (x + w, top), (x + w, by), (x, by)])
    gab = mask_poly([(x, top + 1), (ax, ay + 1), (x + w, top + 1)])
    fill(front | gab, fw)
    nm = (front | gab) & (noise2(W, H, 2.5, 2, seed) > 0.62)
    blend(nm, '#1a1320', 0.25)
    if stone:
        for yy_ in range(top + 2, by, 4):
            for xx_ in range(x + ((yy_ // 4) % 2) * 3, x + w, 6):
                px(xx_, yy_, '#2c2532'); px(xx_ + 1, yy_, '#2c2532')
    if timber:
        rect(x, top, w, 1, tb); rect(x, by - 2, w, 2, tb)
        step = max(5, w // 4)
        for tx in range(x, x + w, step):
            rect(tx, top, 1, h, tb)
        rect(x + w - 1, top, 1, h, tb)
        rect(x, top + h // 2, w, 1, tb)
        for i in range(min(h // 2, step - 1)):
            px(x + 1 + i, top + h // 2 - 1 - i, tb)
            px(x + w - 2 - i, top + h // 2 - 1 - i, tb)
        rect(ax, ay + 3, 1, rh - 3, tb)
        for i in range(2, rh - 1):
            fx = int(i * (w / 2) / rh)
            if i % 4 == 0: rect(ax - fx, ay + i, 2 * fx + 1, 1, tb)
    # front bargeboards, 2px, with overhang
    for i in range(rh + ov + 1):
        fx = int(i * (w / 2) / rh)
        y = ay + i
        rect(ax - fx - 1, y, 2, 1, r3); rect(ax + fx, y, 2, 1, r3)
        px(ax - fx - 2, y, INK)
    px(ax, ay - 1, rim)
    # windows & door
    ww = max(2, w // 6); wh = max(3, h // 4)
    window(x + w // 5, top + max(2, h // 6), ww, wh, lit[0])
    window(x + w - w // 5 - ww, top + max(2, h // 6), ww, wh, lit[1])
    if h > 16:
        window(x + w // 5, by - h // 2 + 3, ww, wh, lit[1] and lit[0])
    if door and h > 10:
        dw = max(3, w // 6); dh = max(5, h * 2 // 5)
        dx0 = x + w // 2 - dw // 2
        rect(dx0 - 1, by - dh - 1, dw + 2, dh + 1, INK)
        rect(dx0, by - dh, dw, dh, '#2c1c1e')
        if w > 40:
            for i in range(dx0 + 1, dx0 + dw, 3): rect(i, by - dh, 1, dh, '#22161a')
            px(dx0 + dw - 2, by - dh // 2, '#a07c58')
    if rh > 10:
        window(ax - 1, ay + rh // 2, 3, max(3, rh // 4), lit[0] and lit[1], spill=False)
    rect(x - 1, top, 1, h + 1, INK); rect(x - 1, by, w + 1, 1, INK)
    if chimney:
        cx = x + w + sw // 2 - 1
        cb = top - dy // 2
        ctop = ay - dy // 2 - chimney
        cw = max(3, w // 10)
        rect(cx, ctop, cw, cb - ctop, '#3a2a30')
        for by_ in range(ctop + 2, cb, 3): rect(cx + (by_ % 2), by_, cw - 1, 1, '#2a1e26'); rect(cx + cw - 1, ctop, 1, cb - ctop, '#5a4858')
        rect(cx - 1, ctop - 1, cw + 2, 2, '#3e3242'); rect(cx - 2, ctop - 1, 1, 2, INK)
        smokes.append((cx + cw // 2, ctop - 2, 30 + chimney * 2))
    # distance haze
    if hz > 0:
        reg = np.zeros((H, W), bool)
        reg[max(0, ay - dy - (chimney or 0) - 2):by + 1, max(0, x - 3):min(W, x + w + sw + ov + 2)] = True
        hzm = reg & (BY < hz)
        blend(hzm, '#5a4668', 0.35)

def smoke(x, y, length=40):
    for i in range(length):
        sx = x + int(i * 0.7 + 1.5 * math.sin(i / 4.0))
        sy = y - i
        r = 1 + i // 9
        for dx in range(-r, r + 1):
            for dy in range(-1, 1):
                X, Y = sx + dx, sy + dy
                if 0 <= X < W and 0 <= Y < H and BY[Y, X] < 0.5 - i / length * 0.45 - abs(dx) / (r + 1) * 0.2:
                    img[Y, X] = (img[Y, X] * 0.6 + hx('#6e5a74') * 0.4).astype(np.uint8)

def chapel(x, by):
    stone, stone_d = '#3e3546', '#564a5e'
    house(x - 44, by, 40, 24, 15, 10, depth='mid', timber=False, stone=True, lit=(True, True), door=False, seed=33)
    # tall gothic window on nave front
    rect(x - 27, by - 20, 6, 14, INK); rect(x - 26, by - 19, 4, 12, '#c8783a'); rect(x - 26, by - 19, 4, 3, '#f0b25a')
    rect(x - 24, by - 19, 1, 12, '#4a2420')
    tw, th = 18, 80
    top = by - th
    rect(x, top, tw, th, stone)
    rect(x + tw, top + 2, 6, th - 2, stone_d)
    for yy_ in range(top + 4, by, 5):
        for xx_ in range(x + (yy_ // 5 % 2) * 3, x + tw, 6):
            px(xx_, yy_, '#2a2332'); px(xx_ + 1, yy_, '#2a2332')
        px(x + tw + 2 + (yy_ // 5 % 2) * 2, yy_ - 1, '#3e3546')
    rect(x + tw + 5, top + 2, 1, th - 2, '#a88a9e')  # moon rim
    rect(x - 1, top, 1, th, INK)
    # buttress steps
    for i, yb in enumerate(range(by - 24, by, 8)):
        rect(x - 3 - i, yb, 3 + i, by - yb, '#342c3c')
    # belfry opening, pointed arch
    bx, bt = x + 4, top + 8
    rect(bx, bt + 3, 10, 15, '#0f0b18')
    rect(bx + 1, bt + 1, 8, 2, '#0f0b18'); rect(bx + 3, bt, 4, 1, '#0f0b18')
    bell = [(x + 6, top + 22), (x + 7, top + 15), (x + 9, top + 13), (x + 11, top + 15), (x + 12, top + 22)]
    fill(mask_poly(bell), '#7a5530')
    rect(x + 6, top + 22, 7, 1, '#b8884a'); rect(x + 8, top + 14, 1, 7, '#c99a55')
    px(x + 9, top + 23, '#4a3420')
    rect(x + 3, top + 25, 12, 2, '#5a4e64')  # ledge
    # clock-like dark rose (no lore: just a round window, unlit)
    cx, cy = x + 9, top + 40
    for a in range(0, 360, 10):
        px(cx + round(4 * math.cos(math.radians(a))), cy + round(4 * math.sin(math.radians(a))), INK)
    rect(cx - 2, cy - 2, 5, 5, '#7a3a2a'); px(cx, cy, '#e08a40')
    window(x + 7, top + 52, 4, 10, True)
    # spire
    sp = mask_poly([(x - 3, top + 1), (x + tw // 2 + 1, top - 42), (x + tw + 8, top - 1), (x + tw + 8, top + 3), (x - 3, top + 3)])
    roof_shingles(sp, '#3a2c46', '#2c2238', '#1e1628')
    for i in range(43):
        px(x + tw // 2 + 1 + int(i * 0.37), top - 42 + i, '#b08aa0')
        px(x + tw // 2 + 1 - int(i * 0.30), top - 42 + i, INK)
    rect(x - 4, top + 2, tw + 13, 2, '#2a2034')
    # iron finial
    cx, cy = x + tw // 2 + 1, top - 49
    rect(cx, cy, 1, 8, '#2a2030')
    for a in range(0, 360, 30):
        if a in (60, 90): continue
        px(cx + round(4 * math.cos(math.radians(a))), cy + round(4 * math.sin(math.radians(a))), '#4a3a48')
    # tattered crimson banners
    for bxx in (x + 1, x + tw - 5):
        for i in range(16):
            wv = int(1.2 * math.sin(i / 2.5 + bxx))
            wdt = 4 if i < 11 else max(1, 4 - (i - 10))
            rect(bxx + wv, top + 30 + i, wdt, 1, '#6a1a26' if i % 3 else '#8e2832')
        rect(bxx - 1, top + 29, 6, 1, '#2a2030')
    return top

def tree(x, by, h, crown, seed, cols=('#d0503f', '#9a2c34', '#63192c', '#3a1028'), bare=False, lean=0.0):
    r = random.Random(seed)
    tips = []
    def br(x0, y0, ang, ln, wd, d):
        x1 = x0 + math.cos(ang) * ln; y1 = y0 - math.sin(ang) * ln
        steps = max(1, int(ln))
        for i in range(steps + 1):
            cx = x0 + (x1 - x0) * i / steps; cy = y0 + (y1 - y0) * i / steps
            rect(cx - wd // 2, cy, max(1, wd), 1, '#1c1320')
            if wd > 2: px(cx + wd // 2 - 1, cy, '#4a3848')
        if d == 0 or ln < 3:
            tips.append((x1, y1)); return
        br(x1, y1, ang + r.uniform(0.3, 0.7), ln * 0.7, max(1, wd * 2 // 3), d - 1)
        br(x1, y1, ang - r.uniform(0.3, 0.7), ln * 0.7, max(1, wd * 2 // 3), d - 1)
        if r.random() < .4: br(x1, y1, ang + r.uniform(-.2, .2), ln * 0.6, max(1, wd // 2), d - 1)
    br(x, by, math.pi / 2 + lean, h * 0.38, max(2, h // 14), 4)
    if bare: return
    # foliage: hand-style leaf clumps, each with dark base, mid body and a moonlit top-right highlight
    clumps = []
    for (tx, ty) in tips:
        for _ in range(max(2, int(crown / 6))):
            rr = r.uniform(crown * 0.07, crown * 0.16) + 1.5
            clumps.append((tx + r.gauss(0, crown * 0.12), ty + r.gauss(0, crown * 0.08), rr))
    clumps.sort(key=lambda c: c[1])
    c0, c1, c2, c3 = [hx(c) for c in cols]
    for (cx, cy, rr) in clumps:
        x0, x1 = int(cx - rr - 2), int(cx + rr + 3); y0, y1 = int(cy - rr - 2), int(cy + rr + 3)
        x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(W, x1), min(H, y1)
        if x1 <= x0 or y1 <= y0: continue
        sx, sy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        reg = img[y0:y1, x0:x1]
        jag = ((sx * 7 + sy * 13) % 5 == 0)
        d0 = np.hypot(sx - cx, (sy - cy) * 1.15)
        reg[(d0 < rr + 0.6) & ~(jag & (d0 > rr - 0.6))] = c3
        d1 = np.hypot(sx - cx - rr * 0.18, (sy - cy + rr * 0.2) * 1.15)
        reg[(d1 < rr * 0.78) & ~(jag & (d1 > rr * 0.6))] = c2
        d2 = np.hypot(sx - cx - rr * 0.32, (sy - cy + rr * 0.38) * 1.15)
        reg[d2 < rr * 0.5] = c1
        d3 = np.hypot(sx - cx - rr * 0.45, (sy - cy + rr * 0.5) * 1.15)
        reg[(d3 < rr * 0.25) & (BY[y0:y1, x0:x1] < 0.6)] = c0

# ---- far cluster high on the hill (left to right, packed)
far = []
x = 210
while x < 640:
    w = rng.randint(10, 15)
    if not (400 < x < 470):
        far.append((x, w))
    x += w + rng.randint(1, 6)
for bx, w in far:
    by = hill_y[min(W - 1, bx + w // 2)] + 4
    house(bx, by, w, rng.randint(7, 10), rng.randint(5, 8), rng.randint(3, 5), depth='far',
          lit=(rng.random() < .6, rng.random() < .3), chimney=3 if rng.random() < .3 else None, door=False, seed=bx)

ctop = chapel(428, hill_y[437] + 6)

tree(395, hill_y[395] + 6, 26, 12, 902)
tree(515, hill_y[515] + 8, 30, 13, 903)

mid = [(140, 32, 20, 13, 9, 6), (182, 26, 17, 11, 7, None), (232, 30, 19, 12, 8, 5), (300, 24, 16, 10, 6, None),
       (338, 30, 18, 12, 8, 5), (470, 32, 20, 13, 9, 6), (512, 26, 16, 11, 7, None), (556, 30, 19, 12, 8, 5)]
for bx, w, h, rh, sw, ch in mid:
    by = hill_y[min(W - 1, bx + w // 2)] + 18
    house(bx, by, w, h, rh, sw, depth='mid', lit=(True, rng.random() < .5), chimney=ch, seed=bx)

# low drystone wall along the mid row
for x in range(130, 600):
    y = hill_y[x] + 19
    if 0 <= y < H and not (360 < x < 395):
        img[y:y + 3, x] = hx('#3a3040')
        if x % 4 == 0: px(x, y, '#5a4a5c')
        px(x, y + 3, INK)

tree(268, hill_y[268] + 22, 34, 14, 904)
tree(118, hill_y[118] + 24, 40, 16, 901)

# ---- road winding from bottom centre up to the chapel
road = mask_poly([(232, 360), (480, 360), (420, 316), (388, 286), (382, 262), (398, 246), (412, 238), (402, 234),
                  (380, 242), (360, 262), (348, 288), (320, 318)])
rt = np.clip((yy - 232) / 128.0, 0, 1)
rn = noise2(W, H, 2, 2, 99)
img[road] = ramp(np.clip(rt * 0.85 + (rn - .5) * 0.3, 0, 1), ['#4e4252', '#433846', '#382e3c', '#2c2431', '#221b27'])[road]
redge = road & ~(np.roll(road, 1, 1) & np.roll(road, -1, 1))
img[redge] = hx('#1a1422')
# cobbles: lit tops
for y in range(236, 360, 2):
    off = (y // 2 % 2) * 2
    cw = 2 + (y - 236) // 30
    for x in range(200 + off, 500, cw + 1):
        if road[y, x] and road[y, min(W - 1, x + cw)] and rng.random() < 0.55:
            rect(x, y, cw, 1, '#5e5060' if y < 300 else '#3e3446')
# moon puddle
pud = mask_poly([(366, 326), (392, 320), (414, 326), (398, 334), (372, 334)])
img[pud] = ramp(np.clip((xx - 366) / 50.0 + 0 * yy, 0, 1), ['#2e2640', '#4a3a60', '#8a7090'])[pud]
rect(388, 326, 8, 1, '#e6d2c8'); rect(390, 328, 4, 1, '#b8a0a8')

# grass tufts & dark verge on the foreground ground
for _ in range(900):
    x = rng.randrange(W); y = rng.randrange(255, 360)
    if hm[y, x] and not road[y, x]:
        h_ = 1 + (y - 255) // 30
        c = '#2e2436' if y < 300 else '#211a29'
        rect(x, y - h_, 1, h_, c)
        if rng.random() < .25: px(x, y - h_, '#4a3a50' if y < 300 else '#33283c')

# ---- foreground houses framing the street
house(-14, 312, 118, 96, 48, 30, depth='near', lit=(True, True), chimney=5, seed=4)
tree(618, 300, 170, 62, 905, lean=0.2)
house(548, 320, 100, 84, 42, 0, depth='near', lit=(False, True), chimney=None, seed=8)
# hanging tavern-style sign (blank) on right house
rect(538, 226, 14, 2, '#1c1320'); rect(540, 228, 1, 4, '#1c1320'); rect(548, 228, 1, 4, '#1c1320')
rect(537, 232, 16, 11, '#3a2620'); rect(538, 233, 14, 9, '#5a3a28'); rect(538, 233, 14, 1, '#7a5238')
# forge lean-to beside the left house
lt = mask_poly([(104, 262), (176, 270), (176, 274), (104, 268)])
roof_shingles(lt, '#523c5a', '#40304a', '#2e2138')
rect(110, 268, 2, 46, '#1c1320'); rect(170, 273, 2, 40, '#1c1320')
rect(112, 270, 58, 44, '#1a131e')
for y in range(276, 312):
    for x in range(116, 168):
        f = 1 - abs(x - 140) / 26.0 - (312 - y) / 46.0
        if f > BY[y, x] * 0.8:
            img[y, x] = hx('#e0703a') if f > 0.55 else hx('#9a3a2a') if f > 0.32 else hx('#4a1c24')
rect(134, 302, 12, 6, '#ffcf70'); rect(137, 299, 6, 3, '#fff0b0')
rect(126, 308, 26, 5, '#2a1c20')  # hearth stones
rect(152, 300, 13, 3, INK); rect(156, 303, 5, 9, INK); rect(152, 300, 13, 1, '#e08a50')  # anvil with lit edge
glow(140, 300, 30, '#e0703a', 0.45, 0.3)
# barrels & crates
for (bx, by_) in [(176, 300), (186, 304)]:
    rect(bx, by_, 8, 11, '#3a2826'); rect(bx, by_ + 2, 8, 1, '#1c1320'); rect(bx, by_ + 8, 8, 1, '#1c1320')
    rect(bx + 6, by_, 1, 11, '#6a4a3a'); rect(bx - 1, by_, 1, 11, INK)
rect(196, 306, 12, 10, '#3e2c28'); rect(196, 306, 12, 1, '#6a5040'); rect(196, 311, 12, 1, '#241820')

def lantern(x, y, tall):
    rect(x, y, 2, tall, '#1a1220'); rect(x + 1, y, 1, tall, '#3a2c3c')
    rect(x - 4, y, 10, 2, '#1a1220')
    glow(x + 1, y + 7, 16, '#e8954a', 0.55, 0.4)
    rect(x - 3, y + 2, 7, 9, INK); rect(x - 2, y + 3, 5, 7, '#ffcc70'); rect(x - 2, y + 3, 5, 1, '#fff2c0')
    rect(x - 4, y + 1, 9, 1, '#2a2030')

lantern(470, 238, 122)
lantern(306, 252, 108)

# wooden fence along left of road
for i, fx in enumerate(range(212, 318, 9)):
    fy = 334 - i * 3
    rect(fx, fy - 12, 2, 14, '#2a1e26'); px(fx, fy - 12, '#5a4450')
for k in (0, 6):
    for x in range(212, 318):
        y = 334 - int((x - 212) / 3) - 9 + k
        px(x, y, '#3a2a32')

# bare gnarled branches entering top-left
tree(-6, 140, 150, 50, 906, bare=True, lean=-0.75)

for sx, sy, ln in smokes:
    smoke(sx, sy, ln)

# crows circling the tower
for cx, cy in [(406, 96), (418, 88), (452, 110), (470, 102), (384, 120)]:
    px(cx, cy, INK); px(cx - 1, cy - 1, INK); px(cx - 2, cy - 1, INK); px(cx + 1, cy - 1, INK); px(cx + 2, cy - 1, INK)

# drifting crimson leaves
for _ in range(45):
    x, y = rng.randrange(W), rng.randrange(40, 340)
    c = rng.choice(['#c83a36', '#9a2532', '#e0583e', '#7a1c2c'])
    px(x, y, c); px(x + 1, y + (rng.random() < .5), c)

# dithered darkening towards the bottom & edges (dialogue box sits there)
v = np.clip((yy - 255) / 105.0, 0, 1) * 0.6 + np.clip(np.abs(xx - 320) / 320.0 - 0.65, 0, 1) * 0.9
dm = v > BY * 0.95 + 0.02
img[dm] = (img[dm] * 0.74).astype(np.uint8)

out = Image.fromarray(img)
out.save('/tmp/art/village_640.png')
out.resize((1920, 1080), Image.NEAREST).save('/tmp/art/village_1920.png')
