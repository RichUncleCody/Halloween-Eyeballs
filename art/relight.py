"""Turn two photo-like pictures of one place, lights off and lights on, into a
scene whose lights can be dimmed, blinked and recoloured live.

  python relight.py <unlit.png> <lit.png> <depth.npy> <scene> <out dir>

What the lit picture adds is shared out between the lights near each spot:
houses' windows (l1), lamps (l2) and four strings of bulbs. The bulbs' own
places are found in the lit picture. depth.npy is a relative depth map (nearer
= larger) from a depth model. The layout below is for the Christmas market.
"""
import sys, json, os, random
import cv2
import numpy as np
from repaint import pack, blur, lum, smooth, nearest
from PIL import Image
W, H = 5529, 2037
K = W / 1900                              # the outlines below were read off a 1900 px wide copy
NEAR, FAR, HORIZON = 14, 2400, -5.1       # depth range and eye level, as in the rendered scenes
inch = lambda x, y: (x / W * 152 - 76, 19 - y / H * 56)
enc = lambda d: np.clip(np.log(np.maximum(d, 1e-3) / NEAR) / np.log(FAR / NEAR), 0, 1)
gauss = lambda x, s: cv2.resize(cv2.GaussianBlur(cv2.resize(x, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA), (0, 0), s / 4), (W, H)) if s > 12 else cv2.GaussianBlur(x, (0, 0), s)


def area(*polys):
    m = np.zeros((H, W), np.uint8)
    for p in polys: cv2.fillPoly(m, [(np.array(p) * K).astype(np.int32)], 1)
    return m > 0


def read(p):
    im = cv2.resize(cv2.imread(p)[..., ::-1], (W, H), interpolation=cv2.INTER_CUBIC)
    return (im.astype(np.float32) / 255) ** 2.2


def align(L, U):
    """Bend L until its outlines sit on those of U (they are a few pixels off)."""
    size = (W // 2, H // 2)
    def edges(x):
        v = np.log(cv2.resize(lum(x), size, interpolation=cv2.INTER_AREA) + .03); v = cv2.GaussianBlur(v, (0, 0), 1.5)
        e = np.hypot(cv2.Sobel(v, cv2.CV_32F, 1, 0), cv2.Sobel(v, cv2.CV_32F, 0, 1)); return (np.clip(e / (gauss_(e, 25) * 3 + .02), 0, 1) * 255).astype(np.uint8)
    gauss_ = lambda x, r: cv2.GaussianBlur(x, (0, 0), r)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setFinestScale(1); dis.setPatchSize(16)
    f = dis.calc(edges(U), edges(L), None); f = np.dstack([gauss_(cv2.medianBlur(f[..., i], 5), 14) for i in (0, 1)]).clip(-14, 14)
    f = cv2.resize(f, (W, H)) * 2
    print('bent by up to', np.abs(f).max(), 'px, on average', np.abs(f).mean())
    y, x = np.mgrid[:H, :W].astype(np.float32)
    return cv2.remap(L, x + f[..., 0], y + f[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0, 1)


if __name__ == '__main__':
    U, L = read(sys.argv[1]), read(sys.argv[2]); s, out = sys.argv[4:6]
    L = align(L, U)
    disp = cv2.resize(np.load(sys.argv[3]).astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)
    X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    tree = area([(935, 60), (1022, 432), (848, 432)])
    ride = area([(1335, 335), (1600, 215), (1605, 95), (1700, 95), (1705, 215), (1900, 290), (1900, 702), (1335, 702)])
    ground = area([(560, 470), (840, 440), (1040, 440), (1330, 420), (1340, 700), (520, 700)])

    # ---- sky: what looks like the open sky in both pictures and hangs together
    far_ = disp < np.percentile(disp, 22)
    top = (Y < 340 * K) & ~tree & ~ride
    dist = np.zeros((H, W), np.float32)
    for q in (U ** (1 / 2.2), L ** (1 / 2.2)):
        seed = (disp < disp.min() + .045 * np.ptp(disp)) & (Y < 200 * K)
        seed = cv2.erode(seed.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0
        w = seed.astype(np.float32); f = lambda x: gauss(x, 160)
        ref = f(q * w[..., None]) / np.maximum(f(w), 1e-4)[..., None]
        ref = nearest(ref, f(w) > .02)
        dist = np.maximum(dist, np.abs(q - ref).max(-1))
    a = smooth(dist, .06, .17)
    body = (disp > disp.min() + .07 * np.ptp(disp)).astype(np.uint8)      # snowy roofs against a pale sky: trust the depth, except at the very edge
    body = cv2.morphologyEx(body, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
    a = np.where(cv2.erode(body, np.ones((13, 13), np.uint8)) > 0, 1, a).astype(np.float32)
    n, lab, st, _ = cv2.connectedComponentsWithStats((a < .55).astype(np.uint8), connectivity=8)
    keep = np.unique(lab[seed]); keep = keep[keep > 0]
    small = (st[:, cv2.CC_STAT_AREA] > 60) & (np.bincount(lab.ravel(), (far_ & top & (Y < 260 * K)).ravel(), minlength=n) > .8 * st[:, cv2.CC_STAT_AREA])   # gaps between twigs
    small[0] = False
    open_ = np.isin(lab, np.union1d(keep, np.nonzero(small)[0]))
    al = np.where(cv2.dilate(open_.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0, a, 1).astype(np.float32)
    al[int(330 * K):] = 1

    # ---- daylight
    Uc = nearest(U, al > .97)
    amb = -np.log(1 - np.minimum(Uc, .985)) / 1.6
    v = lum(amb); amb *= .20 / np.percentile(v[ground], 50)
    white = np.median(amb[ground], 0); white = white / lum(white)

    # ---- lights: what is brighter in the lit picture than the dusk explains
    g = np.array([.45, .5, .05], np.float32)
    solid = al > .97
    dusk = np.array([np.percentile((L[..., c] / (U[..., c] + .02))[ground], 14) for c in range(3)])
    R = np.maximum(((L - (U + .01) * dusk) @ g), 0) * solid
    lit = L @ g; warm = L[..., 0] > L[..., 2] * 1.25
    dots = lit - cv2.morphologyEx(lit, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19)))
    spot = (dots > .16) & warm & solid
    n, lab, st, cen = cv2.connectedComponentsWithStats(spot.astype(np.uint8), connectivity=8)
    ok = (st[:, cv2.CC_STAT_AREA] >= 14) & (st[:, cv2.CC_STAT_WIDTH] < 34) & (st[:, cv2.CC_STAT_HEIGHT] < 34); ok[0] = False
    cy, cx = cen[:, 1].astype(int).clip(0, H - 1), cen[:, 0].astype(int).clip(0, W - 1)
    houses = (Y < 338 * K) & ~tree & ~ride & ~area([(1110, 296), (1335, 296), (1335, 420), (1110, 420)])
    ok &= ~houses[cy, cx]
    inside = area([(225, 500), (420, 460), (470, 610), (440, 702), (215, 702)], [(400, 400), (505, 395), (505, 450), (400, 450)])   # goods on the stalls
    ok &= ~inside[cy, cx] & ~(ground & ~tree)[cy, cx]
    pale = gauss(lum(U), 4)[cy, cx] > .33; ok &= ~pale | ride[cy, cx]                      # sparkling snow
    front = area([(0, 380), (560, 380), (560, 560), (0, 580)])                       # the garlands on the nearest stalls
    rnd = random.Random(4); col = np.zeros(n, int)
    for i in np.nonzero(ok)[0]: col[i] = rnd.choice([1, 2, 3, 4]) if (tree | front)[cy[i], cx[i]] else 4
    src = {}
    bulb = np.where(np.isin(lab, np.nonzero(ok)[0]), col[lab], 0).astype(np.uint8)
    disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
    for i in (1, 2, 3, 4): bulb = np.where((bulb == 0) & (cv2.morphologyEx((bulb == i).astype(np.uint8), cv2.MORPH_CLOSE, disc) > 0), i, bulb)
    for i, k in enumerate(('red', 'green', 'blue', 'gold')): src[k] = np.where(bulb == i + 1, 1., 0.).astype(np.float32)
    glow = (lit > .42) & warm & (bulb == 0) & (R > .2)
    src['l1'] = np.where(glow & houses, lit, 0).astype(np.float32)
    src['l2'] = np.where(glow & ~houses & ~tree, lit, 0).astype(np.float32)
    # a light reaches what is near it, and nearby things only if they are at a similar distance
    share = {k: gauss(x, 14) * .5 + gauss(x, 60) * 3 + gauss(x, 220) * 6 + 1e-6 * (k == 'l2') for k, x in src.items()}
    for k in ('red', 'green', 'blue', 'gold'): share[k] = np.where(tree, (gauss(src[k], 9) * 4 + share[k]) ** 3 * 200, share[k])
    total = sum(share.values())
    layers = {}
    any_ = np.clip(cv2.GaussianBlur((bulb > 0).astype(np.float32), (0, 0), 1.2) * 1.6, 0, 1)
    det = lum(Uc) + .015; low = gauss(det, 5)
    soft = gauss(np.minimum(R, .7), 1.5) * np.clip(det / low, .6, 1.6) ** .6     # the cast light, with the crisp surface of the unlit picture
    for k in share:
        own = cv2.GaussianBlur(src[k], (0, 0), 1.2)
        x = soft * share[k] / total * {'l1': .9, 'l2': .7}.get(k, 1.2)
        mask = np.clip(cv2.GaussianBlur((src[k] > 0).astype(np.float32), (0, 0), 1.2) * 1.3, 0, 1)
        bright = {'l1': .7, 'l2': .7}.get(k, 1.1)
        layers[k] = np.where(al > .5, x * (1 - np.maximum(mask, any_)) + np.maximum(own * bright, x) * mask, 0)

    # ---- depth: tie the model's relative depth to the ground, whose distance is known
    _, iy = inch(X, Y); inv = np.maximum(HORIZON - iy, .05) / 4.3 / 110 * 1.0
    A = np.stack([disp[ground], np.ones(ground.sum(), np.float32)], 1)[::97]
    k, b = np.linalg.lstsq(A, inv[ground][::97], rcond=None)[0]
    z = enc(1 / np.maximum(disp * k + b, 1 / 1500.))
    z = np.where(al > .5, np.minimum(z, .93), 1)
    print('sky', round(float((al < .5).mean()), 3), len(keep), 'bulbs', np.bincount(col[1:]))
    print('depth fit', k, b, [round(float(z[int(y * K), int(x * K)]), 3) for x, y in ((935, 425), (935, 600), (300, 480), (420, 250), (1030, 150), (1650, 600))])

    Image.fromarray(np.dstack([pack(amb), (al * 255 + .5).astype(np.uint8)]), 'RGBA').save(f'{out}/{s}-a.webp', quality=88, method=5, alpha_quality=90, exact=True)
    for k, x in layers.items(): Image.fromarray(pack(x), 'L').save(f'{out}/{s}-{k}.webp', quality=88, method=5)
    Image.fromarray((z * 255 + .5).astype(np.uint8), 'L').save(f'{out}/{s}-d.webp', quality=92, method=5)
    json.dump({'white': [round(float(c), 4) for c in white]}, open(f'{out}/{s}-levels.json', 'w'))

    # ---- where things are (the front lane, depth -1, passes in front of the stall and the carousel)
    p = lambda x, y, sc: [round(float(q), 4) for q in (*inch(x, y), sc, enc(110 / sc))]
    n, lab, st, cen = cv2.connectedComponentsWithStats(cv2.dilate((src['l1'] > 0).astype(np.uint8), np.ones((7, 7), np.uint8)))
    wins = [[*p(*cen[i], 1.2)[:2], 1.2, round(float(z[int(cen[i][1]), int(cen[i][0])]), 4), round(st[i][2] / W * 152, 3), round(st[i][3] / H * 56, 3)] for i in range(1, n) if st[i][2] > 22 and st[i][3] > 26 and st[i][4] > 500]
    at = lambda x, y, k: [*[round(float(q), 3) for q in inch(x * K, y * K)], k, round(float(z[int(y * K), int(x * K)]), 4)]
    path = lambda y0, front=False, n=61: [[round(float(x), 3), y0, round((HORIZON - y0) * .237, 4), -1 if front else round(float(enc(110 / ((HORIZON - y0) * .237))), 4)] for x in np.linspace(-92, 92, n)]
    meta = {'windows': wins, 'chimneys': [at(1412, 104, .9), at(1692, 14, 1.3), at(1095, 157, .7)], 'lamps': [at(400, 508, .55), at(263, 545, .55), at(1369, 414, .5), at(1548, 438, .5), at(1731, 449, .5)],
            'stars': [at(935, 74, 1.1)], 'bulbs': [], 'paths': {'front': path(-34.6, True), 'train': path(-35.2, True), 'mid': [p[:3] + [.13] for p in path(-15.6)], 'street': path(-11.5)}, 'near': NEAR, 'far': FAR, 'horizon': HORIZON}
    # the turning carousel: a film of this part of the lit picture (888 x 848 of 2944 x 1088 pixels)
    k = 152 / 2944
    meta['films'] = [{'id': 'carousel', 'box': [round(2056 * k - 76, 3), -37, 76, round(19 - 240 / 1088 * 56, 3)], 'gain': .42}]
    os.makedirs(f'{out}/video', exist_ok=True)
    m = cv2.GaussianBlur(area([(1340, 340), (1365, 330), (1600, 218), (1700, 218), (1905, 296), (1905, 702), (1420, 702), (1352, 590), (1352, 545), (1385, 520), (1385, 425), (1360, 425)]).astype(np.float32), (0, 0), 14)
    x0, y0 = round(2056 / 2944 * W), round(240 / 1088 * H)
    Image.fromarray((cv2.resize(m[y0:, x0:], (504, 480), interpolation=cv2.INTER_AREA) * 255).astype(np.uint8), 'L').save(f'{out}/video/carousel-mask.webp', quality=90)
    json.dump(meta, open(f'{out}/{s}.json', 'w'))
