"""Swap a scene's artwork for a repainted (photo-like) version of it.

  python repaint.py guide  <art dir> <scene> <out.png> [width]
  python repaint.py import <art dir> <scene> <painted.png> <out dir>

`guide` writes the picture to repaint: the scene in soft ambient light, with
the open sky filled in. `import` takes the repainted picture, which has to keep
every shape in place, and writes new ambient and light layers. Depth, coverage
and the positions of windows, lamps and paths stay as they are, so the train,
Santa and everything else still pass behind the right trees and houses.
"""
import sys, json, shutil, os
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
    new = -np.log(1 - np.minimum(p, .985)) / 1.6              # undo the guide's tone curve
    # keep the overall light level of each area, so the live lighting still fits
    r = max(8, w // 60)
    k = blur(lum(amb) * al, r) / np.maximum(blur(lum(new) * al, r), 1e-3)
    new *= np.clip(k, .5, 2)[..., None]
    Image.fromarray(np.dstack([pack(new), (al * 255 + .5).astype(np.uint8)]), 'RGBA').save(f'{out}/{s}-a.webp', quality=88, method=5, alpha_quality=90, exact=True)
    # lights fall on the new surfaces: carry over the detail the painting added
    det = (lum(new) + .02) / (lum(amb) + .02)
    det = np.clip(det / np.maximum(blur(det, max(4, w // 250)), 1e-3), .45, 1.9)
    for g in LIGHTS:
        x = cube(Image.open(f'{d}/{s}-{g}.webp').convert('L'))
        glow = np.clip((x - .45) / .3, 0, 1)                   # bulbs and panes glow by themselves
        Image.fromarray(pack(x * (det * (1 - glow) + glow)), 'L').save(f'{out}/{s}-{g}.webp', quality=88, method=5)
    for f in (f'{s}-d.webp', f'{s}.json', f'{s}-levels.json'):
        if os.path.abspath(out) != os.path.abspath(d): shutil.copy(f'{d}/{f}', f'{out}/{f}')
