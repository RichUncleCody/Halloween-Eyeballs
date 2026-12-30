"""Swap a scene's artwork for a repainted (photo-like) version of it.

  python repaint.py guide  <art dir> <scene> <out.png> [width]
  python repaint.py import <art dir> <scene> <painted.png> <out dir> [lit.png]

`guide` writes the picture to repaint: the scene in soft ambient light, with
the open sky filled in. `import` takes the repainted picture, which has to keep
every shape in place, and writes new ambient and light layers. Depth and the
positions of windows, lamps and paths stay as they are, so the train, Santa and
everything else still pass behind the right trees and houses. Only the skyline
is traced again, because painted treetops and ridges never match to the pixel.
`lit.png` is the same picture with its windows alight: it puts rooms behind them.
"""
import sys, json, os
import cv2  # pip install opencv-python-headless
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SKY = np.array([.10, .13, .21])
LIGHTS = ('l1', 'red', 'green', 'blue', 'gold', 'l2')


def cube(im):
    return (np.asarray(im, np.float32) / 255) ** 3


def pack(x):
    return (np.clip(x, 0, 1) ** (1 / 3) * 255 + .5).astype(np.uint8)


def blur(x, r):
    x = x.astype(np.float64)
    for _ in range(2):
        for ax in (0, 1):
            x = np.moveaxis(x, ax, 0)
            c = np.cumsum(np.pad(x, ((r + 1, r), (0, 0)), mode='edge'), 0)
            x = np.moveaxis((c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1), 0, ax)
    return x.astype(np.float32)


def lum(x):
    return x @ np.array([.25, .6, .15], np.float32)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def skyline(p, al, far_off, keep, band):
    """Coverage of the repainted picture: open sky is what looks like the sky
    just above it and hangs together with it, within `band` pixels of the old edge."""
    old = (al > .5).astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * band + 1,) * 2)
    solid, clear = cv2.erode(old, k, borderValue=1), 1 - cv2.dilate(old, k)
    q = (np.clip(p, 0, 1) ** (1 / 2.2)).astype(np.float32)
    w = clear.astype(np.float32)
    far = lambda x: cv2.GaussianBlur(x, (0, 0), band * 2.5)
    sky = far(q * w[..., None]) / np.maximum(far(w), 1e-5)[..., None]
    diff = np.abs(q - sky).max(-1)
    a = np.where(solid > 0, 1, np.where(clear > 0, 0, smooth(diff, .05, .14))).astype(np.float32)
    e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))   # drop rock and shade that only looks like sky
    core = cv2.dilate(cv2.morphologyEx((a < .6).astype(np.uint8), cv2.MORPH_OPEN, e), np.ones((5, 5), np.uint8))
    a = np.where((core > 0) | (old == 0), a, 1).astype(np.float32)
    n, lab = cv2.connectedComponents((a < .6).astype(np.uint8), connectivity=8)
    open_ = np.isin(lab, np.unique(lab[clear > 0]))             # not blue shadows inside the trees
    a = np.where(open_ | (cv2.dilate(open_.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0), a, 1)
    # ridges are only off by a few pixels: no holes through a mountain
    a = np.where(far_off & (al > .5) & (cv2.distanceTransform(old, cv2.DIST_L2, 5) > 9), 1, a)
    shut = cv2.morphologyEx((a > .6).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    a = np.where(far_off & (shut > 0) & (a < .6), 1, a).astype(np.float32)
    return np.maximum(a, np.where(keep, al, 0)), sky ** 2.2


def nearest(x, ok):
    """Fill x where ok is false with the closest value that is ok."""
    _, lab = cv2.distanceTransformWithLabels((~ok).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    v = np.zeros((lab.max() + 1,) + x.shape[2:], x.dtype); v[lab[ok]] = x[ok]
    return np.where(ok if x.ndim == 2 else ok[..., None], x, v[lab])


def load(d, s):
    im = Image.open(f'{d}/{s}-a.webp').convert('RGBA')
    return cube(im.convert('RGB')), np.asarray(im.getchannel('A'), np.float32) / 255


if __name__ == '__main__':
    mode, d, s, path = sys.argv[1:5]
    amb, al = load(d, s)
    if mode == 'guide':
        w = int(sys.argv[5]) if len(sys.argv) > 5 else amb.shape[1]
        x = 1 - np.exp(-amb * 1.6)
        x = x * al[..., None] + SKY * (1 - al[..., None])
        im = Image.fromarray((np.clip(x, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
        im.resize((w, round(w * im.height / im.width)), Image.LANCZOS).save(path)
        sys.exit()
    out = sys.argv[5]; os.makedirs(out, exist_ok=True)
    h, w = al.shape
    p = (np.asarray(Image.open(path).convert('RGB').resize((w, h), Image.LANCZOS), np.float32) / 255) ** 2.2
    grey = {g: cube(Image.open(f'{d}/{s}-{g}.webp').convert('L')) for g in LIGHTS}
    bulbs = np.max([grey[g] for g in LIGHTS if g != 'l2'], 0) > .25
    z = np.asarray(Image.open(f'{d}/{s}-d.webp').convert('L'))
    far_off = nearest(z, al > .97) > 195
    indoors = al.mean() > .99                                 # a room has no skyline
    al2 = al if indoors else skyline(p, al, far_off, bulbs, max(6, w // 180))[0]
    # the pixels along the edge lose the sky that shines through them
    solid = al2 > .97
    p = np.where((al2 > 0)[..., None], nearest(p, solid), p)
    new = -np.log(1 - np.minimum(p, .985)) / 1.6              # undo the guide's tone curve
    # keep the overall light level of each area, so the live lighting still fits
    r = max(8, w // 60)
    k = blur(lum(amb) * al, r) / np.maximum(blur(lum(new) * al, r), 1e-3)
    new *= np.clip(k, .5, 2)[..., None]
    Image.fromarray(np.dstack([pack(new), (al2 * 255 + .5).astype(np.uint8)]), 'RGBA').save(f'{out}/{s}-a.webp', quality=88, method=5, alpha_quality=90, exact=True)
    # lights fall on the new surfaces: carry over the detail the painting added
    det = (lum(new) + .02) / (lum(amb) + .02)
    det = np.clip(det / np.maximum(blur(det, max(4, w // 250)), 1e-3), .45, 1.9)
    if len(sys.argv) > 6:
        q = lum((np.asarray(Image.open(sys.argv[6]).convert('RGB').resize((w, h), Image.LANCZOS), np.float32) / 255) ** 2.2)
        guide = 1 - np.exp(-lum(amb) * 1.6)
        pane = ((grey['l1'] > .22) & (guide < .02)).astype(np.uint8)
        pane = cv2.morphologyEx(pane, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(pane, np.ones((9, 9), np.uint8)))
        lab = np.where(pane > 0, lab, 0); cnt = np.maximum(np.bincount(lab.ravel(), minlength=n), 1)
        mean = np.bincount(lab.ravel(), q.ravel(), minlength=n) / cnt
        room = np.clip(q / np.maximum(mean[lab], .02), .12, 2.2)
        m = cv2.GaussianBlur(pane.astype(np.float32), (0, 0), .8)
        grey['l1'] = grey['l1'] * (1 - m) + grey['l1'] * room * .62 * m
    if indoors:
        # small old highlights and the embers have nothing to do with the new surfaces
        for g in LIGHTS:
            hot = cv2.dilate((grey[g] > (.35 if g == 'l1' else .2)).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
            base = cv2.medianBlur(pack(nearest(grey[g], ~hot)), 31)
            base = cube(cv2.GaussianBlur(base, (0, 0), 3))
            grey[g] = np.where(hot & (g != 'l1'), np.maximum(grey[g], base), base)
        old = cube(cv2.medianBlur(pack(lum(amb)), 31))
        det = (lum(new) + .004) / (old + .004)
        det = np.clip(det / np.maximum(blur(det, w // 60), 1e-3), .15, 2.6)
    for g in LIGHTS:
        x = nearest(grey[g], al > .97) if g in ('l1', 'l2') else grey[g]
        glow = np.clip((x - .45) / .3, 0, 1)                   # bulbs and panes glow by themselves
        Image.fromarray(pack(x * (det * (1 - glow) + glow)), 'L').save(f'{out}/{s}-{g}.webp', quality=88, method=5)
    z = np.where(al2 > .5, nearest(z, al > .97), 255).astype(np.uint8)
    Image.fromarray(z, 'L').save(f'{out}/{s}-d.webp', quality=92, method=5)
    # the colour of white (snow) in this light: lets lamplight show the colour of what it falls on
    v = lum(new)
    snow = np.median(new[(v > np.percentile(v[al2 > .97], 70)) & (al2 > .97)], 0)
    if indoors: snow = np.ones(3, np.float32)                 # painted in neutral light
    lv = json.load(open(f'{d}/{s}-levels.json')); lv['white'] = [round(float(c), 4) for c in snow / lum(snow)]
    json.dump(lv, open(f'{out}/{s}-levels.json', 'w'))
    if os.path.abspath(out) != os.path.abspath(d):
        open(f'{out}/{s}.json', 'w').write(open(f'{d}/{s}.json').read())
