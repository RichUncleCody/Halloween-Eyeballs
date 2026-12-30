"""Denoise a rendered panorama per light group and pack it for the browser.

  python pack.py <render.exr> <scene name> <out dir> [near far]

a.webp : ambient light (RGB) + coverage (alpha, 0 = open sky)
l1, red, green, blue, gold, l2 .webp : brightness of each light group (grey)
d.webp : depth (log encoded)
Light is normalised and stored as its cube root, which keeps the shadows free
of banding. The light groups are separate grey files because WebP stores colour
at half resolution, which would smear one group into the next.
"""
import sys, os, glob, json, ctypes as C
import numpy as np, OpenEXR
from PIL import Image

import importlib.util
root = os.path.dirname(importlib.util.find_spec('bpy').origin)
L = C.CDLL(sorted(glob.glob(root + '/lib/libOpenImageDenoise.so*'))[0])
P = C.c_void_p; S = C.c_size_t
L.oidnNewDevice.restype = P; L.oidnNewDevice.argtypes = [C.c_int]
L.oidnCommitDevice.argtypes = [P]
L.oidnNewFilter.restype = P; L.oidnNewFilter.argtypes = [P, C.c_char_p]
L.oidnSetSharedFilterImage.argtypes = [P, C.c_char_p, P, C.c_int, S, S, S, S, S]
L.oidnSetFilterBool.argtypes = [P, C.c_char_p, C.c_bool]
L.oidnCommitFilter.argtypes = L.oidnExecuteFilter.argtypes = L.oidnReleaseFilter.argtypes = [P]
L.oidnGetDeviceError.argtypes = [P, C.POINTER(C.c_char_p)]; L.oidnGetDeviceError.restype = C.c_int
dev = L.oidnNewDevice(0); L.oidnCommitDevice(dev)


def denoise(img, alb, nrm):
    h, w, _ = img.shape
    out = np.zeros_like(img)
    f = L.oidnNewFilter(dev, b'RT')
    for n, a in ((b'color', img), (b'albedo', alb), (b'normal', nrm), (b'output', out)):
        L.oidnSetSharedFilterImage(f, n, a.ctypes.data, 3, w, h, 0, 0, 0)
    L.oidnSetFilterBool(f, b'hdr', True)
    L.oidnCommitFilter(f); L.oidnExecuteFilter(f); L.oidnReleaseFilter(f)
    m = C.c_char_p()
    if L.oidnGetDeviceError(dev, C.byref(m)):
        raise RuntimeError(m.value)
    return out


def load(path):
    f = OpenEXR.File(path)
    ch = {}
    for p in f.parts:
        for k, c in p.channels.items():
            ch[k.replace('ViewLayer.', '')] = c.pixels
    return ch


def rgb(ch, k):
    a = ch[k] if k in ch else np.stack([ch[k + '.X'], ch[k + '.Y'], ch[k + '.Z']], -1)
    return np.ascontiguousarray(a[..., :3].astype(np.float32))


if __name__ == '__main__':
    src, name, out = sys.argv[1:4]
    near, far = map(float, sys.argv[4:6])
    os.makedirs(out, exist_ok=True)
    ch = load(src)
    alb, nrm = rgb(ch, 'Denoising Albedo'), rgb(ch, 'Denoising Normal')
    alpha = np.clip(ch['Combined'][..., 3].astype(np.float32), 0, 1)
    levels = {}
    den = {g: np.maximum(denoise(rgb(ch, 'Combined_' + g), alb, nrm), 0) for g in ['amb', 'l1', 'red', 'green', 'blue', 'gold', 'l2']}
    q = lambda x: (np.clip(x, 0, 1) ** (1 / 3) * 255 + 0.5).astype(np.uint8)

    def norm(x, pct=99.7, gate=1e-4):
        v = x[x > gate]
        return float(np.percentile(v, pct)) if v.size > 100 else 1.0

    a = den['amb'] / np.maximum(alpha, 1e-2)[..., None]
    levels['amb'] = norm(a.max(-1), 99.8)
    A = np.dstack([q(a / levels['amb']), (alpha * 255 + .5).astype(np.uint8)])
    Image.fromarray(A, 'RGBA').save(f'{out}/{name}-a.webp', quality=88, method=5, alpha_quality=90, exact=True)
    for g in ('l1', 'red', 'green', 'blue', 'gold', 'l2'):
        # luminance relative to the group's own (single) light colour
        x = den[g].max(-1) / np.maximum(alpha, 1e-2)
        levels[g] = norm(x, 99.6)
        Image.fromarray(q(x / levels[g]), 'L').save(f'{out}/{name}-{g}.webp', quality=88, method=5)
    z = ch['Depth.Z'].astype(np.float32)
    d = np.clip(np.log(np.maximum(z, 1e-3) / near) / np.log(far / near), 0, 1)
    d[z > 1e9] = 1
    Image.fromarray((d * 255 + .5).astype(np.uint8), 'L').save(f'{out}/{name}-d.webp', quality=92, method=5)
    json.dump(levels, open(f'{out}/{name}-levels.json', 'w'))
    # a flat preview for the artist
    pre = a * 1.0 / levels['amb'] * .8
    tint = {'l1': (1, .6, .25), 'red': (1, .1, .08), 'green': (.1, 1, .2), 'blue': (.15, .35, 1), 'gold': (1, .75, .3), 'l2': (1, .7, .35)}
    for g, c in tint.items():
        x = den[g].max(-1) / levels[g] / np.maximum(alpha, 1e-2)
        pre = pre + np.minimum(x, 1.6)[..., None] * np.array(c) * .8
    pre = pre * alpha[..., None] + (1 - alpha[..., None]) * np.array([.02, .035, .09])
    pre = 1 - np.exp(-pre * 1.5)
    im = Image.fromarray((np.clip(pre, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
    im.save(os.path.splitext(src)[0] + '_pre.png')
    print(levels)
