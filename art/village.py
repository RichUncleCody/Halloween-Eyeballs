"""Snowy village panorama.  python village.py <out.exr base> <samples> <percent> [border]"""
from common import *

OUT, SAMPLES, PCT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
FOREST = os.path.basename(OUT).startswith('forest')
R = random.Random(12)
s = reset()
P = Pano(-4.0, 40, 2400)
camera(s, P)
lightgroups(s)
anchors = {'windows': [], 'chimneys': [], 'lamps': [], 'bulbs': [], 'paths': {}}

# ------------------------------------------------------------------ ground
POND = (-13, 97, 9.5, 5.5) if not FOREST else (0, 118, 34, 17)


def Hbase(x, y):
    h = -13 + 10.5 * smoothstep(58, 260, y) + 3.0 * np.exp(-((x - 4) / 34) ** 2) * smoothstep(66, 100, y) * (1 - smoothstep(150, 260, y))
    if FOREST:
        h = -13 + 7.5 * smoothstep(60, 105, y) + 3 * smoothstep(150, 260, y)
    n = (fbm(x / 26, y / 26, 4, 3) - .5) * 3.2 * smoothstep(60, 90, y) + (fbm(x / 5, y / 5, 4, 9) - .5) * .55
    big = (fbm(x / 120, y / 160, 4, 21) - .4) * 60 * smoothstep(240, 620, y)
    return h + n + np.maximum(big, -4)


_ph = float(Hbase(np.array(POND[0]), np.array(POND[1]))) - .7


def H(x, y):
    h = Hbase(x, y)
    r = np.sqrt(((x - POND[0]) / POND[2]) ** 2 + ((y - POND[1]) / POND[3]) ** 2)
    w = 1 - smoothstep(1.0, 1.55, r + (fbm(x / 4, y / 4, 3, 5) - .5) * .25)
    h = h * (1 - w) + _ph * w
    k = 1 - smoothstep(1.3, 3.0, np.abs(y - 50))
    return h * (1 - k) + (-13 + .08) * k


def gz(x, y):
    return float(H(np.array(float(x)), np.array(float(y))))


# snow with fine drifts and sparkle-ready roughness
snow = bpy.data.materials.new('groundsnow'); snow.use_nodes = True
n = N(snow)
hg = n.math('ADD', n.math('MULTIPLY', n.noise(0.9, 5), 0.8), n.math('MULTIPLY', n.noise(9, 4), 0.12))
b = n.new('ShaderNodeBump', i={'Height': hg, 'Strength': 0.5, 'Distance': 0.35})
p = n.new('ShaderNodeBsdfPrincipled', i={'Base Color': (*SNOW, 1), 'Roughness': 0.6, 'Normal': b.outputs[0], 'Subsurface Weight': 0.25, 'Subsurface Radius': (.5, .7, 1), 'Subsurface Scale': 0.25, 'Specular IOR Level': 0.35})
n.out(p)
terrain('ground', H, np.concatenate([np.geomspace(39, 260, 520), np.geomspace(262, 760, 160)]), snow, nx=900)

ice = mat('ice', (0.16, 0.27, 0.38), 0.13, vary=.35, bscale=1.2, bump=0.05, spec=.7)
obj('pond', [(POND[0] + POND[2] * 1.25 * math.cos(a / 24 * math.pi), POND[1] + POND[3] * 1.25 * math.sin(a / 24 * math.pi), _ph + .08) for a in range(48)], [tuple(range(48))], ice)

# --------------------------------------------------------------- mountains
rock = mat('rock', (0.075, 0.085, 0.11), 0.9, snow=(0.42, 0.72), vary=0.4, bscale=.03, bump=.4)


def M(x, y):
    e = np.exp(-((y - 1350) / 330) ** 2)
    env = .55 + .5 * fbm(x / 520, y * 0 + 3.3, 3, 77)
    return -20 + 330 * e * env * (fbm(x / 430, y / 430, 7, 41, ridged=True) + .12 * (fbm(x / 60, y / 60, 4, 6) - .5))


terrain('mountains', M, np.linspace(900, 1900, 420), rock, nx=1400)
foot = mat('foot', (0.045, 0.07, 0.075), 0.95, snow=(0.8, 1.12), vary=.6, bscale=.05)
terrain('foothills', lambda x, y: -14 + 62 * np.exp(-((y - 800) / 95) ** 2) * (fbm(x / 170, y / 170, 6, 13)) + 2.5 * vnoise(x / 3, y / 3, 4), np.linspace(660, 940, 160), foot, nx=1800)

# ------------------------------------------------------------------- trees
pines = [pine(f'pine{i}', h, i + 3, r0=r) for i, (h, r) in enumerate([(9, .3), (11, .27), (7.5, .34), (12.5, .25)])]
taken = []   # (x, y, r)


def free(x, y, r):
    return all((x - a) ** 2 + (y - b) ** 2 > (r + c) ** 2 for a, b, c in taken)


def tree(x, y, sc=1.0, k=None):
    put_pine(pines[k if k is not None else R.randrange(4)], (x, y, gz(x, y) - .15), R.random() * 7, sc)
    taken.append((x, y, 1.5 * sc))


# ------------------------------------------------------------------ houses
LG = ['red', 'green', 'blue', 'gold']
BULB = {g: emit('bulb_' + g, (1, 1, 1), 42) for g in LG}
WIN = emit('window', (1, 1, 1), 5.0)
bulbs = {g: Mesh() for g in LG}
panes = Mesh()
wood_dark = mat('trim', (0.09, 0.05, 0.03), .7, snow=(.55, .95), bump=.3, bscale=12)
white = mat('white', (0.62, 0.6, 0.56), .6)
snowcap = mat('snowcap', SNOW, .65, bump=.35, bscale=3.0, sss=.25)
icicle = mat('icicle', (0.6, 0.75, 0.9), .12, spec=.9)
stone = mat('stone', (0.26, 0.2, 0.17), .9, snow=(.6, .95), bricks=1.0, bump=.6, color2=(.16, .13, .12))
WALLS = [(0.36, 0.09, 0.06), (0.10, 0.17, 0.24), (0.42, 0.27, 0.13), (0.12, 0.2, 0.13), (0.45, 0.38, 0.27), (0.24, 0.12, 0.08)]
lampglow = emit('lampglow', (1, 1, 1), 60)
icicles = Mesh()


def string(pts, M4, gap=.42, r=.055, sag=.0, seq=None):
    """Coloured bulbs along a polyline."""
    k = R.randrange(4)
    for a, c in zip(pts, pts[1:]):
        a, c = Vector(a), Vector(c)
        m = max(1, int((c - a).length / gap))
        for i in range(m):
            t = (i + .5) / m
            q = a.lerp(c, t) - Vector((0, 0, sag * 4 * t * (1 - t)))
            g = (seq or LG)[k % len(seq or LG)]
            bulbs[g].ball(M4 @ q, r, 6, 4)
            k += 1


def window(M4, x, y, z, w, h, house):
    """Window on the -y face of a wall at local y."""
    panes.box((x, y - .02, z), (w, .04, h), M4)
    fr = house['frame']
    t = .07
    for c, sz in (((x, y - .07, z + h / 2 + t / 2), (w + 2.6 * t, .16, t * 1.2)), ((x, y - .09, z - h / 2 - t / 2), (w + 3.4 * t, .24, t * 1.2)),
                  ((x - w / 2 - t / 2, y - .06, z), (t, .13, h)), ((x + w / 2 + t / 2, y - .06, z), (t, .13, h)),
                  ((x, y - .05, z), (t * .6, .09, h)), ((x, y - .05, z + h * .08), (w, .09, t * .6))):
        fr.box(c, sz, M4)
    house['snow'].box((x, y - .11, z - h / 2 - t / 2 + .09), (w + 3 * t, .2, .1), M4)
    c = M4 @ Vector((x, y, z))
    a = P.project(c)
    anchors['windows'].append(a + [round(w * a[2], 3), round(h * a[2], 3)])


def house(x, y, w=7, d=6, h=3.0, pitch=.95, rot=0.0, wall=0, chimney=True, lights=True, dormer=False, z=None, porch=False):
    z = gz(x, y) - .1 if z is None else z
    M4 = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Z')
    taken.append((x, y, max(w, d) * .62))
    col = WALLS[wall % len(WALLS)]
    wm = mat(f'wall{wall % len(WALLS)}', col, .75, planks=.3, bump=.5)
    B = {'frame': Mesh(), 'snow': Mesh()}
    rh = w / 2 * pitch            # ridge height; gable faces the camera (-y)
    o = .55                       # overhang
    body = Mesh().box((0, 0, .15), (w + .3, d + .3, .7), M4).obj('base', stone, uvs='box')
    hw, hd = w / 2, d / 2
    v = [(-hw, -hd, 0), (hw, -hd, 0), (hw, hd, 0), (-hw, hd, 0), (-hw, -hd, h), (hw, -hd, h), (hw, hd, h), (-hw, hd, h), (0, -hd, h + rh), (0, hd, h + rh)]
    Mesh().add(v, [(0, 1, 5, 8, 4), (2, 3, 7, 9, 6), (3, 0, 4, 7), (1, 2, 6, 5)], M4).obj('body', wm)
    # roof slabs, fat rounded snow on top
    ex, ez = hw + o, h - o * pitch
    ln = math.hypot(ex, rh + o * pitch); ang = math.atan2(rh + o * pitch, ex)
    roof, sn = Mesh(), Mesh()
    for sg in (-1, 1):
        mid = Vector((sg * ex / 2, 0, (ez + h + rh) / 2))
        roof.box(mid + Vector((0, 0, .06)), (ln, d + 2 * o, .14), M4, rot=(0, sg * ang, 0))
    roof.obj('roof', wood_dark)
    # snow blanket as one draped, lumpy grid
    nx, ny = 26, 14
    vs = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u = i / nx * 2 - 1; q = j / ny * 2 - 1
            X = u * (ex + .1); Y = q * (hd + o + .1)
            ed = min(1, (1 - abs(u)) * 7 + .0) ** .5 * min(1, (1 - abs(q)) * 7) ** .5
            th = .12 + (.30 + .16 * math.sin(X * 1.7 + x) * math.sin(Y * 1.3 + y)) * ed
            Z = h + rh - math.sqrt((abs(X) * pitch) ** 2 + .05) + .12 + th * 1.25
            if ed < .2: Z -= .1 + .1 * math.sin(i * 2.1 + j * 1.3)
            vs.append((X, Y, Z))
    c = nx + 1
    fs = [(j * c + i, j * c + i + 1, (j + 1) * c + i + 1, (j + 1) * c + i) for j in range(ny) for i in range(nx)]
    so = Mesh().add(vs, fs, M4).obj('roofsnow', snowcap, True)
    sd = so.modifiers.new('t', 'SOLIDIFY'); sd.thickness = .16; sd.offset = -1
    # bargeboards
    fb = B['frame']
    for sg in (-1, 1):
        fb.box((sg * ex / 2, -hd - o - .03, (ez + h + rh) / 2 - .02), (ln, .09, .3), M4, rot=(0, sg * ang, 0))
    # door + windows on the gable face, windows on the side
    big = w > 6
    dx = 0 if not big else -w * .0
    Mesh().box((dx, -hd - .04, 1.05), (1.05, .12, 2.1), M4).obj('door', mat(f'door{wall % 3}', [(0.3, .03, .03), (.05, .2, .1), (.05, .1, .25)][wall % 3], .4, coat=.3))
    fb.box((dx, -hd - .06, 2.17), (1.4, .2, .14), M4); fb.box((dx - .6, -hd - .06, 1.05), (.12, .16, 2.2), M4); fb.box((dx + .6, -hd - .06, 1.05), (.12, .16, 2.2), M4)
    # wreath
    wr = Mesh().tube([(dx + .3 * math.cos(a / 12 * 2 * math.pi), -hd - .16, 1.5 + .3 * math.sin(a / 12 * 2 * math.pi)) for a in range(13)], .08, 6, M4)
    wr.obj('wreath', mat('wreath', (0.02, .12, .04), .9, bump=.8, bscale=30))
    Mesh().ball(M4 @ Vector((dx, -hd - .24, 1.2)), .1, 8, 6).obj('bow', mat('bow', (.6, .02, .02), .5))
    for sx in (-1, 1):
        window(M4, sx * w * .31, -hd, 1.55, min(1.35, w * .19), 1.25, B)
    window(M4, 0, -hd, h + rh * .3, 1.0 if rh > 2.2 else .7, 1.1 if rh > 2.2 else .7, B)
    for sg in (-1, 1):
        Ms = M4 @ Matrix.Rotation(sg * math.pi / 2, 4, 'Z')
        for q in ((-.27, .27) if d > 4.5 else (0,)):
            window(Ms, d * q, -hw, 1.55, 1.1, 1.2, B)
    B['frame'].obj('frames', white if wall % 2 == 0 else wood_dark)
    B['snow'].obj('sills', snowcap, True, bevel=.03)
    # icicles
    for sg in (-1, 1):
        for i in range(int(d * 2.4)):
            if R.random() < .7:
                q = (sg * (ex + .02), -hd - o + (i + R.random()) / 2.4, ez + .02); L = R.uniform(.12, .5)
                icicles.tube([M4 @ Vector(q), M4 @ Vector((q[0], q[1], q[2] - L))], [.035, .004], 5, cap=False)
    if lights:
        e = .06
        string([(-ex, -hd - o - .1, ez - e), (0, -hd - o - .1, h + rh - e), (ex, -hd - o - .1, ez - e)], M4)
        for sg in (-1, 1):
            string([(sg * (ex + .04), -hd - o, ez - e), (sg * (ex + .04), hd + o, ez - e)], M4)
    if chimney:
        cx, cy = -w * .27, d * .12
        top = h + rh + .75
        Mesh().box((cx, cy, top / 2 + 1), (.95, .85, top - 2), M4).obj('chim', stone, uvs='box')
        Mesh().box((cx, cy, top + .06), (1.15, 1.05, .16), M4).obj('chimcap', stone, uvs='box')
        Mesh().box((cx, cy, top + .24), (1.1, 1.0, .24), M4).obj('chimsnow', snowcap, True, bevel=.1)
        anchors['chimneys'].append(P.project(M4 @ Vector((cx, cy, top + .35))))
    if porch:
        for sx in (-1, 1):
            Mesh().box((sx * 1.25, -hd - 1.3, 1.15), (.14, .14, 2.3), M4).obj('post', white)
        Mesh().box((0, -hd - .75, 2.42), (3.0, 1.6, .14), M4, rot=(.14, 0, 0)).obj('proof', wood_dark)
        Mesh().box((0, -hd - .78, 2.62), (3.1, 1.7, .26), M4, rot=(.14, 0, 0)).obj('psnow', snowcap, True, bevel=.1)
        string([(-1.5, -hd - 1.62, 2.24), (1.5, -hd - 1.62, 2.24)], M4, gap=.3, seq=['gold'])
    return M4


posts, heads = Mesh(), Mesh()


def lamppost(x, y, sc=1.0):
    z = gz(x, y)
    M4 = Matrix.Translation((x, y, z)) @ Matrix.Scale(sc, 4)
    posts.tube([(0, 0, 0), (0, 0, .5), (0, 0, .55), (0, 0, 2.9)], [.13, .11, .06, .05], 8, M4)
    posts.lathe([(.05, 2.9), (.2, 3.0), (.22, 3.02)], 8, M=M4); posts.lathe([(.3, 3.52), (.02, 3.8)], 8, M=M4)
    for a in range(4):
        c, q = math.cos(a * math.pi / 2 + .78), math.sin(a * math.pi / 2 + .78)
        posts.tube([(c * .2, q * .2, 3.0), (c * .26, q * .26, 3.55)], .02, 5, M4)
    heads.ball(M4 @ Vector((0, 0, 3.27)), .16 * sc, 10, 7)
    Mesh().ball(M4 @ Vector((0, 0, 3.72)), .3 * sc, 10, 6, scale=(1, 1, .5)).obj('ls', snowcap, True)
    anchors['lamps'].append(P.project(M4 @ Vector((0, 0, 3.27))))
    taken.append((x, y, .8))


def fence(x0, y0, x1, y1, h=.85):
    L = math.hypot(x1 - x0, y1 - y0); k = int(L / .32)
    f = Mesh()
    for i in range(k + 1):
        t = i / k; x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        f.box((x, y, gz(x, y) + h / 2), (.13, .05, h))
        f.ball((x, y, gz(x, y) + h + .03), .09, 6, 4, scale=(1.1, .8, .8))
    for q in (.3, .68):
        f.tube([(x0, y0, gz(x0, y0) + h * q), (x1, y1, gz(x1, y1) + h * q)], .035, 4)
    f.obj('fence', white)


def snowman(x, y, sc=1.0):
    z = gz(x, y)
    M4 = Matrix.Translation((x, y, z)) @ Matrix.Scale(sc, 4)
    Mesh().ball((0, 0, .5), .62, 20, 14, M4).ball((0, 0, 1.3), .45, 20, 14, M4).ball((0, 0, 1.92), .31, 20, 14, M4).obj('sm', snowcap, True)
    Mesh().lathe([(.0, 2.13), (.42, 2.13), (.42, 2.18), (.26, 2.19), (.25, 2.62), (0, 2.63)], 20, M=M4).ball((-.1, -.29, 1.99), .042, M=M4).ball((.1, -.29, 1.99), .042, M=M4).ball((0, -.44, 1.42), .045, M=M4).ball((0, -.45, 1.22), .045, M=M4).obj('smh', mat('coal', (.015, .015, .018), .5))
    Mesh().tube([(0, -.28, 1.9), (0, -.65, 1.87)], [.05, .004], 8, M4).obj('nose', mat('carrot', (.75, .2, .03), .6))
    Mesh().tube([(.33 * math.cos(a / 16 * 2 * math.pi), .33 * math.sin(a / 16 * 2 * math.pi), 1.66) for a in range(17)], .085, 8, M4).tube([(.12, -.33, 1.66), (.2, -.45, 1.35), (.22, -.47, 1.05)], .07, 8, M4).obj('scarf', mat('scarf', (.55, .02, .03), .9, sheen=.5))
    Mesh().tube([(.4, 0, 1.4), (.8, -.1, 1.7), (1.05, -.1, 1.95)], [.03, .025, .012], 5, M4).tube([(-.4, 0, 1.4), (-.8, -.1, 1.55), (-1.05, -.15, 1.8)], [.03, .025, .012], 5, M4).tube([(.8, -.1, 1.7), (.98, -.1, 1.72)], .012, 4, M4).obj('arms', wood_dark)
    taken.append((x, y, 1.2))


def deco_tree(x, y, h, seed, r0=.27, star=True, gold_only=False, gap=.75, br=.075):
    t = pine(f'deco{seed}', h, seed, snowy=(.62, 1.05), dens=1.25, r0=r0)
    z = gz(x, y) - .1
    put_pine(t, (x, y, z))
    taken.append((x, y, h * r0 + .3))
    k = 0; a = 0; zz = h * .1
    while zz < h * .95:
        f = 1 - zz / h
        rad = h * r0 * (f ** .78) * .95 + .06
        zl = zz - .22 * rad
        g = ['gold'] if gold_only else LG
        q = Vector((x + rad * math.cos(a), y + rad * math.sin(a), z + zl + R.uniform(-.08, .08)))
        bulbs[g[k % len(g)]].ball(q, br, 7, 5)
        k += 1; a += gap / max(rad, .3); zz += (h * .052) * gap / (2 * math.pi * max(rad, .3))
    if star:
        sc = h * .05; v = []
        for i in range(10):
            rr = sc if i % 2 == 0 else sc * .42; t0 = math.pi / 2 + i * math.pi / 5
            v.append((x + rr * math.cos(t0), y, z + h + sc * .8 + rr * math.sin(t0)))
        v += [(x, y - sc * .3, z + h + sc * .8), (x, y + sc * .3, z + h + sc * .8)]
        obj('star', v, [(i, (i + 1) % 10, 10) for i in range(10)] + [((i + 1) % 10, i, 11) for i in range(10)], emit('starglow', (1, 1, 1), 14), group='gold')
        anchors.setdefault('stars', []).append(P.project((x, y, z + h + sc * .8)))


# ------------------------------------------------------------------ layout
if not FOREST:
    # left screen
    house(-30.5, 62.5, 7.4, 6.4, 2.35, .72, .22, 0, porch=True)
    deco_tree(-23.8, 57.2, 4.6, 101, gap=.42, br=.05)
    snowman(-27.6, 55.0, .95)
    lamppost(-34.6, 55.4, .95)
    fence(-37.5, 56.6, -30.6, 56.2)
    # right screen
    house(30.8, 63, 7.8, 6.2, 2.3, .72, -.2, 1, porch=True)
    lamppost(24.6, 55.6, .95)
    snowman(35.0, 55.3, .8)
    deco_tree(35.8, 59.5, 4.2, 102, gap=.42, br=.05)
    fence(26.2, 56.3, 33.0, 56.8)
    # hidden-by-default gaps get houses too, so other layouts work
    house(-12.5, 70, 7, 6, 2.6, .85, .1, 2)
    house(13.5, 71, 7.4, 6, 2.6, .85, -.12, 3)
    lamppost(0, 62)
    # town square
    deco_tree(2.5, 108, 15.5, 100, r0=.26, gap=1.0, br=.13)
    # church
    cx, cy = 19.5, 128
    z = gz(cx, cy) - .2
    house(cx, cy, 8, 13, 5, 1.25, -.18, 4, chimney=False, z=z)
    Mt = Matrix.Translation((cx - 5.6, cy - 4, z)) @ Matrix.Rotation(-.18, 4, 'Z')
    Mesh().box((0, 0, 5.5), (4, 4, 11), Mt).obj('tower', mat('towerw', (.42, .36, .28), .8, bricks=1.3, bump=.4, color2=(.34, .3, .25)), uvs='box')
    Mesh().box((0, 0, 11.1), (4.6, 4.6, .4), Mt).obj('tcor', white)
    Mesh().add([(-2.3, -2.3, 11.3), (2.3, -2.3, 11.3), (2.3, 2.3, 11.3), (-2.3, 2.3, 11.3), (0, 0, 19.5)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], Mt).obj('spire', mat('spire', (.12, .15, .2), .6, snow=(.05, .45)))
    B = {'frame': Mesh(), 'snow': Mesh()}
    window(Mt, 0, -2, 8.9, 1.2, 2.2, B); window(Mt, 0, -2, 4.6, .9, 1.8, B); B['frame'].obj('tf', white); B['snow'].obj('ts', snowcap)
    Mesh().box((0, 0, 20.2), (.12, .12, 1.8), Mt).box((0, 0, 20.4), (.9, .12, .12), Mt).obj('cross', mat('goldm', (.9, .6, .2), .3, metal=1))
    string([(-2.35, -2.35, 11), (2.35, -2.35, 11), (2.35, 2.35, 11)], Mt, gap=.5, seq=['gold'], r=.07)
    # cottages
    for i, (x, y, w, d, h, r) in enumerate([(-24, 100, 7.5, 6.5, 3, .35), (-13.5, 116, 7, 6, 3.0, .15), (-24, 129, 8, 6.5, 3.4, .3), (-6.5, 133, 7.5, 6, 4.4, .05), (9.5, 141, 8, 7, 4.6, -.1),
                                            (15.5, 103, 7.4, 6.2, 3.1, -.3), (26.5, 108, 7.5, 6.5, 3, -.4), (33, 128, 8, 7, 3.2, -.3), (-36, 118, 8, 6.5, 3, .4), (-14, 152, 8, 7, 4, .1), (24, 156, 8, 7, 3.4, -.2), (4, 166, 9, 7, 3.6, 0),
                                            (-33, 158, 9, 7, 3.4, .2), (40, 160, 8, 7, 3.4, -.2), (44, 106, 7, 6, 3, -.3), (-46, 92, 7, 6, 3, .3), (47, 84, 7, 6, 2.8, -.3), (-46, 72, 7, 6, 2.8, .3)]):
        house(x, y, w, d, h, .95, r, i + 1, lights=y < 145, chimney=i % 3 != 2)
    for x, y in [(-6, 94), (7.5, 95), (-4, 119), (11, 119), (-19.5, 106), (21, 100.5), (0, 141)]:
        lamppost(x, y, 1.15)
    fence(17, 97.5, 27.5, 101.5, 1.0)
    fence(-29, 94, -20.5, 95.5, 1.0)
    for i in range(700):
        y = 66 + 300 * R.random() ** 1.6; x = R.uniform(-.8, .8) * y
        if abs(x) < 30 and 84 < y < 112 and abs(x - 2) < 20: continue
        if abs(x) < 9 and y < 170: continue
        if ((x - POND[0]) / (POND[2] + 3)) ** 2 + ((y - POND[1]) / (POND[3] + 3)) ** 2 < 1.6: continue
        # keep the view up the hill open
        if y < 90 and abs(x) < 24 and abs(x) > 3 and y > 70: pass
        if free(x, y, 2.2): tree(x, y, R.uniform(.55, 1.1) * (1 if y > 85 else .62))
else:
    # cabin by the lake, forest all round
    house(26, 112, 7.5, 6.5, 2.8, .95, -.35, 2, porch=True)
    lamppost(19, 101, 1.1)
    deco_tree(-30.5, 60.5, 5.2, 101, gap=.42, br=.05, gold_only=True)
    deco_tree(33, 60, 5.0, 102, gap=.42, br=.05)
    snowman(27.0, 55, .95)
    lamppost(-25.0, 55.5, .95)
    for i in range(1500):
        y = 60 + 420 * R.random() ** 1.5; x = R.uniform(-.82, .82) * y
        if ((x - POND[0]) / (POND[2] + 4)) ** 2 + ((y - POND[1]) / (POND[3] + 5)) ** 2 < 1.75: continue
        side = abs(x) / y
        if y < 104 and side < .30: continue
        if free(x, y, 1.6): tree(x, y, R.uniform(.7, 1.25) * (1 if y > 80 else .6) * (1.35 if y > 135 and side > .12 else 1))
# far woods on the hills
for i in range(5200):
    y = R.uniform(300, 700); x = R.uniform(-.8, .8) * y
    if vnoise(x / 60, y / 60, 8) < (.34 if FOREST else .42): continue
    put_pine(pines[R.randrange(4)], (x, y, gz(x, y) - .3), R.random() * 7, R.uniform(1.0, 1.9))

for g in LG:
    bulbs[g].obj('bulbs_' + g, BULB[g], group=g)
panes.obj('panes', WIN, group='l1')
heads.obj('heads', lampglow, group='l2')
posts.obj('posts', mat('iron', (.02, .022, .025), .5, snow=(.7, 1.0)))
icicles.obj('icicles', icicle, True)

# railway along the very front
rail, ties = Mesh(), Mesh()
for q in (49.45, 50.55):
    rail.box((0, q, -12.72), (110, .09, .16))
for i in range(-68, 69):
    ties.box((i * .8, 50, -12.86), (.28, 1.9, .16))
rail.obj('rail', mat('railm', (.25, .24, .24), .35, metal=.8)); ties.obj('ties', mat('tie', (.12, .075, .045), .85, snow=(.75, 1.25), bump=.5))

# ------------------------------------------------------------------- light
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
bgn = w.node_tree.nodes['Background']; bgn.inputs[0].default_value = (.16, .25, .52, 1); bgn.inputs[1].default_value = .42
w.lightgroup = 'amb'
lamp('SUN', (0, 0, 50), 1.5, (.62, .74, 1.0), 'amb', rot=(math.radians(58), 0, math.radians(-48)), angle=.02)

# ------------------------------------------------------------------- paths
def path(name, pts, k=40):
    out = []
    pts = [Vector((*p, 0)) for p in pts]
    for i in range(k + 1):
        t = i / k * (len(pts) - 1); j = min(len(pts) - 2, int(t))
        q = pts[j].lerp(pts[j + 1], t - j)
        out.append(P.project((q.x, q.y, gz(q.x, q.y))))
    anchors['paths'][name] = out


path('front', [(-42, 52.5), (42, 52.5)], 60)
path('train', [(-42, 50.0), (42, 50.0)], 60)
path('mid', [(-66, 88), (66, 88)] if not FOREST else [(-66, 98), (66, 98)], 80)
path('street', [(-3, 86), (-1, 100), (-4, 112), (3, 124), (2, 140), (0, 160)] if not FOREST else [(-40, 140), (40, 140)], 40)
anchors['pond'] = P.project((POND[0], POND[1], _ph)) + [POND[2], POND[3]]
anchors['near'], anchors['far'] = P.near, P.far
anchors['horizon'] = P.hy
json.dump(anchors, open(OUT + '.json', 'w'))
border = tuple(map(float, sys.argv[4].split(','))) if len(sys.argv) > 4 else None
print('objects', len(bpy.data.objects), flush=True)
render(s, OUT, SAMPLES, PCT, border)
