"""Turn a film of a character moving in front of a plain grey wall into a sprite sheet.

  python filmed.py <film.npy> <matte.npy> <old sprite.json> <old sprite.webp> <name> <out dir> [key=value ...]

film.npy: (frames, h, w, 3) uint8; matte.npy: (frames, h, w) uint8, how much of
each pixel belongs to the character. A moving loop is cut where two frames look
most alike. Size and standing point are taken from the sprite it replaces.
Options: n (frames kept), lo/hi (loop length to look for), once=1 (a movement
from start to end instead of a loop), end (last frame of such a movement),
px (cell height in pixels), keep=1 (the picture is framed exactly like the old
cell, see CANVAS), sat (colour strength).
"""
import sys, json
import cv2
import numpy as np
from PIL import Image

FIT = .80     # the old cell fills this much of the start picture (keep=1)

if __name__ == '__main__':
    v, a = np.load(sys.argv[1]).astype(np.float32), np.load(sys.argv[2]).astype(np.float32) / 255
    old = json.load(open(sys.argv[3])); sheet = Image.open(sys.argv[4]).convert('RGBA'); name, out = sys.argv[5:7]
    o = dict(q.split('=') for q in sys.argv[7:]); n = int(o.get('n', 16)); H, W = a.shape[1:]
    a = np.clip((a - .06) / .86, 0, 1)
    wall = np.median(np.where(a[..., None] < .01, v, np.nan)[::8].reshape(-1, 3)[~np.isnan(np.where(a[..., None] < .01, v, np.nan)[::8].reshape(-1, 3)[:, 0])], 0)
    if o.get('once'):
        idx = np.linspace(int(o.get('start', 0)), int(o.get('end', len(v) - 1)), n).round().astype(int)
    else:
        lo, hi = int(o.get('lo', 12)), int(o.get('hi', 40))
        t = np.stack([cv2.resize(np.dstack([f * m[..., None] / 255, m]), (128, 128), interpolation=cv2.INTER_AREA) for f, m in zip(v, a)])
        best = (1e9, 0, 0)
        for L in range(lo, min(hi, len(v) - 3) + 1):
            for i in range(1, len(v) - L - 1):
                d = sum(np.abs(t[i + k] - t[i + L + k]).mean() for k in (-1, 0, 1)) * (1 + .002 * L)
                if d < best[0]: best = (d, i, L)
        print(name, 'loop', best[1:], 'difference', round(float(best[0]) * 100, 2), 'typical step', round(float(np.abs(np.diff(t, axis=0)).mean()) * 300, 2))
        idx = (best[1] + np.arange(n) * best[2] / n).round().astype(int)
    v, a = v[idx], a[idx]
    # take the grey wall out of soft edges
    fg = np.clip((v - (1 - a[..., None]) * wall) / np.maximum(a[..., None], .08), 0, 255)
    fg = np.where(a[..., None] > .97, v, fg)
    if o.get('sat'): g = fg.mean(-1, keepdims=True); fg = np.clip(g + (fg - g) * float(o['sat']), 0, 255)
    # frame
    cw, ch = sheet.width // old['cols'], sheet.height // old['rows']
    if o.get('keep'):
        s = min(W * FIT / cw, H * FIT / ch); bw, bh = cw * s, ch * s; x0, y0 = (W - bw) / 2, (H - bh) / 2; mpp = old['h'] / bh       # metres per pixel
        ax, ay = x0 + old['ox'] * bw, y0 + old['oy'] * bh
    else:
        c = np.asarray(sheet.crop((0, 0, cw, ch)))[..., 3] > 40; ys, xs = np.nonzero(c)
        ys2, xs2 = np.nonzero(a[0] > .5); mpp = (np.ptp(ys) / ch * old['h']) / np.ptp(ys2)
        ax = (xs2.min() + xs2.max()) / 2 + (old['ox'] * cw - (xs.min() + xs.max()) / 2) / cw * old['w'] / mpp; ay = ys2.max() + (old['oy'] * ch - ys.max()) / ch * old['h'] / mpp
    ys, xs = np.nonzero(a.max(0) > .04); p = 3
    x0, x1, y0, y1 = max(0, xs.min() - p), min(W, xs.max() + p), max(0, ys.min() - p), min(H, ys.max() + p)
    px = min(int(o.get('px', 9999)), y1 - y0); k = px / (y1 - y0); fw = round((x1 - x0) * k)
    cols = max(1, min(n, 4096 // fw)); rows = -(-n // cols)
    S = np.zeros((rows * px, cols * fw, 4), np.uint8)
    for i in range(n):
        f = np.dstack([fg[i] * a[i][..., None], a[i] * 255])[y0:y1, x0:x1]; f = cv2.resize(f, (fw, px), interpolation=cv2.INTER_AREA)
        rgb = f[..., :3] / np.maximum(f[..., 3:] / 255, 1e-3)
        S[i // cols * px:(i // cols + 1) * px, i % cols * fw:(i % cols + 1) * fw] = np.dstack([rgb, f[..., 3]]).clip(0, 255).astype(np.uint8)
    # colour bleeds a little into the empty parts, so that shrinking shows no fringe
    Image.fromarray(S, 'RGBA').save(f'{out}/{name}.webp', quality=88, method=5, alpha_quality=92)
    m = {'n': n, 'cols': cols, 'rows': rows, 'w': round((x1 - x0) * mpp, 4), 'h': round((y1 - y0) * mpp, 4), 'ox': round((ax - x0) / (x1 - x0), 4), 'oy': round((ay - y0) / (y1 - y0), 4), 'per': old.get('per', old['n'])}
    if o.get('once'): m['once'] = 1
    json.dump(m, open(f'{out}/{name}.json', 'w')); print(m, S.shape)
