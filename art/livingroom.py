"""Cosy living room panorama with the big fireplace on the centre screen."""
from common import *

OUT, SAMPLES, PCT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
R = random.Random(5)
s = reset()
P = Pano(1.0, 1.4, 9.0)
camera(s, P)
lightgroups(s)
A = {'windows': [], 'paths': {}}
W = 5.0                      # distance to the fireplace wall
k = W / VIEW_DIST            # metres per wall inch at the wall
FZ = (-15.2 - P.hy) * k      # floor height
X = lambda ix: ix * k
Z = lambda iy: (iy - P.hy) * k
LG = ['red', 'green', 'blue', 'gold']
BULB = {g: emit('bulb_' + g, (1, 1, 1), 7) for g in LG}
bulbs = {g: Mesh() for g in LG}

# -------------------------------------------------------------- materials
floor = mat('floor', (.28, .14, .065), .32, wood=True, bscale=1.6, bump=.12, coat=.25)
panel = mat('panel', (.10, .16, .145), .5, vary=.15, bump=.05, bscale=30)
trim = mat('trimw', (.16, .24, .215), .45)
brick = mat('brick', (.40, .15, .09), .85, bricks=.42, bump=.9, color2=(.22, .08, .055))
soot = mat('soot', (.035, .028, .025), .95, bricks=.42, bump=.9, color2=(.02, .018, .016))
hearth = mat('hearth', (.2, .19, .185), .6, vary=.4, bump=.4, bscale=10)
oak = mat('oak', (.30, .15, .065), .45, wood=True, bscale=2.2, bump=.35, coat=.15, obj=True)
red = mat('redknit', (.50, .025, .03), .95, bump=.8, bscale=90, sheen=.6)
cream = mat('fur', (.80, .76, .70), 1.0, bump=1.0, bscale=55, sheen=.8)
greenk = mat('greenknit', (.03, .20, .08), .95, bump=.8, bscale=90, sheen=.6)
brass = mat('brass', (.85, .55, .2), .22, metal=1)
iron = mat('iron', (.03, .03, .032), .45, metal=.6, bump=.2, bscale=40)
wax = mat('wax', (.85, .78, .66), .5, sss=.4)
log = mat('log', (.13, .07, .04), .95, bump=1.0, bscale=22, vary=.6)
logend = mat('logend', (.42, .26, .14), .9, vary=.3, bscale=30)

# ------------------------------------------------------------------ shell
fl = Mesh()
for i in range(-22, 23):                       # boards run towards the viewer
    o = Mesh().box((i * .17, 3.2, FZ - .02), (.166, 5.2, .04)).obj('b', floor, bevel=.004)
OPW, OPH = X(17.5), Z(1.8) - FZ               # fireplace opening half width, height
BRW = X(25.0)
# panelled wall
Mesh().box((-2.75, W + .06, FZ + 1.5), (3.5, .1, 3)).box((2.75, W + .06, FZ + 1.5), (3.5, .1, 3)).obj('wall', panel)
for i in range(-8, 9):
    x = i * .47
    if abs(x) < BRW + .05: continue
    Mesh().box((x, W - .01, FZ + 1.5), (.05, .05, 3)).obj('stile', trim, bevel=.006)
Mesh().box((-2.75, W - .02, FZ + .09), (3.5, .06, .18)).box((2.75, W - .02, FZ + .09), (3.5, .06, .18)).box((-2.75, W - .02, FZ + 1.02), (3.5, .06, .07)).box((2.75, W - .02, FZ + 1.02), (3.5, .06, .07)).obj('skirt', trim, bevel=.01)
# chimney breast, built round the opening
D = .34
yb = W - D
b = Mesh()
b.box((-(OPW + BRW) / 2, W - D / 2, FZ + OPH / 2), (BRW - OPW, D, OPH)).box(((OPW + BRW) / 2, W - D / 2, FZ + OPH / 2), (BRW - OPW, D, OPH))
b.box((0, W - D / 2, FZ + (OPH + 2.2) / 2), (BRW * 2, D, 2.2 - OPH)).obj('breast', brick, uvs='box')
# soldier-course arch over the opening
ar = Mesh()
for i in range(-10, 11):
    ar.box((i * OPW * 2.12 / 21, yb - .012, FZ + OPH + .07), (OPW * 2.12 / 21 - .012, .05, .17))
ar.obj('arch', mat('archb', (.46, .19, .11), .8, vary=.4, bscale=12, bump=.5), bevel=.006)
fb = Mesh()                                   # firebox
fb.box((0, W + .5, FZ + .5), (OPW * 2 + .1, .1, 1.2)).box((-OPW - .02, W + .12, FZ + .5), (.05, .9, 1.2)).box((OPW + .02, W + .12, FZ + .5), (.05, .9, 1.2))
fb.obj('firebox', soot, uvs='box')
Mesh().box((0, W + .1, FZ + .005), (OPW * 2, .95, .05)).obj('fbf', soot, uvs='box')
Mesh().box((0, yb - .24, FZ + .03), (BRW * 2 + .2, .5, .07)).obj('hearth', hearth, bevel=.015)
# mantel beam
MZ = Z(8.3)
Mesh().box((0, yb - .10, MZ), (BRW * 2 + .22, .30, .115)).obj('mantel', oak, bevel=.018)
for sx in (-1, 1):
    Mesh().box((sx * (BRW - .1), yb - .06, MZ - .12), (.10, .17, .14)).obj('corbel', oak, bevel=.02)
MT = MZ + .058

# ------------------------------------------------------------ logs + grate
g = Mesh()
for i in range(-5, 6):
    g.tube([(i * .085, W - .16, FZ + .16), (i * .085, W - .15, FZ + .1), (i * .085, W + .2, FZ + .1)], .011, 6)
g.tube([(-.5, W - .15, FZ + .1), (.5, W - .15, FZ + .1)], .013, 6)
for sx in (-1, 1):
    g.tube([(sx * .46, W - .2, FZ + .03), (sx * .46, W - .2, FZ + .3)], .015, 8); g.ball((sx * .46, W - .2, FZ + .33), .035)
g.obj('grate', iron, True)


def logs(p, q, r, seed):
    p, q = Vector(p), Vector(q); n = 26
    rr = random.Random(seed)
    m = Mesh()
    pts = [p.lerp(q, i / n) + Vector((0, 0, .012 * math.sin(i * .5 + seed))) for i in range(n + 1)]
    m.tube(pts, [r * (1 + .07 * math.sin(i * 1.3 + seed) + rr.uniform(-.03, .03)) for i in range(n + 1)], 18, cap=False).obj('log', log, True)
    d = (q - p).normalized()
    for c, sg in ((pts[0], -1), (pts[-1], 1)):
        a = d.orthogonal().normalized(); b2 = d.cross(a)
        obj('le', [c + d * sg * .003 + (a * math.cos(t / 9 * math.pi) + b2 * math.sin(t / 9 * math.pi)) * r * .97 for t in range(18)], [tuple(range(18))], logend)


logs((-.42, W - .05, FZ + .185), (.44, W - .03, FZ + .18), .075, 1)
logs((-.38, W + .11, FZ + .18), (.40, W + .12, FZ + .19), .07, 2)
logs((-.33, W + .01, FZ + .31), (.27, W + .06, FZ + .325), .064, 3)
logs((-.12, W - .09, FZ + .30), (.36, W + .12, FZ + .40), .05, 4)
em = Mesh()                                   # embers under the grate
for i in range(170):
    em.ball((R.uniform(-.42, .42), W + R.uniform(-.14, .2), FZ + .045 + R.uniform(0, .03)), R.uniform(.008, .024), 6, 4)
em.obj('embers', emit('ember', (1, 1, 1), 2.2), group='l1')

# ------------------------------------------------------------- stockings


def stocking(x, m, seed):
    y = yb - .275
    z = MZ - .055
    pts = [(x, y, z - .015), (x, y, z - .10), (x + .004, y - .004, z - .20), (x + .018, y - .012, z - .275), (x + .06, y - .018, z - .315), (x + .115, y - .02, z - .325), (x + .145, y - .02, z - .322)]
    o = Mesh().tube(pts, [.056, .055, .054, .062, .058, .047, .02], 16).obj('stk', m, True, sub=2); o.scale = (1, 1, 1)
    c = Mesh().tube([(x, y, z + .012), (x, y, z - .055)], [.066, .068], 18).obj('cuff', cream, True, bevel=.012, sub=1)
    Mesh().tube([(x, y, z + .01), (x, y - .01, z + .045), (x, y + .02, z + .06)], .004, 5).obj('hk', brass)


for i, x in enumerate((-.86, -.52, .52, .86)):
    stocking(x - .04, (red, greenk, greenk, red)[i], i)

# ---------------------------------------------------------------- garland
fir = mat('fir', (.025, .10, .045), .7, vary=.5, bscale=20)


def garland(pts, r, dens, lights=.05):
    gm = Mesh(); pts = [Vector(p) for p in pts]
    for a, c in zip(pts, pts[1:]):
        L = (c - a).length; d = (c - a).normalized(); sd = d.orthogonal().normalized(); s2 = d.cross(sd)
        for i in range(int(L * dens)):
            p = a + (c - a) * R.random(); t = R.random() * 6.283
            o = (sd * math.cos(t) + s2 * math.sin(t))
            tip = p + (o + d * R.uniform(-.9, .9)).normalized() * r * R.uniform(.6, 1.25)
            w = d * r * .06
            gm.add([p - w, p + w, tip], [(0, 1, 2)])
    gm.obj('gar', fir)
    ln = 0
    for a, c in zip(pts, pts[1:]):
        m = max(1, int((c - a).length / lights))
        for i in range(m):
            q = a.lerp(c, i / m) + Vector((R.uniform(-1, 1) * r * .5, -r * .75, R.uniform(-.8, .6) * r))
            bulbs[LG[ln % 4]].ball(q, .0085, 8, 6); ln += 1


gp = []
for i in range(61):
    t = i / 60; x = (-1 + 2 * t) * (BRW + .08)
    gp.append((x, yb - .235, MZ + .03 - .052 * abs(math.sin(t * math.pi * 4))))
garland(gp, .062, 5200)
bb = Mesh()
for i in range(46):
    x = R.uniform(-1, 1) * BRW
    bb.ball((x, yb - .29, MZ + R.uniform(-.05, .05)), .013, 10, 7)
bb.obj('berries', mat('berry', (.6, .01, .015), .2, coat=.6), True)

# ------------------------------------------------------------ mantel props
fl2 = Mesh()


def candle(x, y, z, h, r=.022):
    Mesh().lathe([(0, 0), (r * 1.9, 0), (r * 1.9, .008), (r * .9, .014), (r * .9, .02)], 20, (x, y, z)).obj('cs', brass, True)
    Mesh().lathe([(r, .015), (r, h), (r * .8, h + .004), (0, h - .004)], 20, (x, y, z)).obj('cn', wax, True)
    Mesh().tube([(x, y, z + h - .004), (x, y, z + h + .012)], .0015, 4).obj('wk', iron)
    fl2.ball((x, y, z + h + .030), .0085, 10, 8, scale=(1, 1, 2.3))
    A.setdefault('candles', []).append(P.project((x, y, z + h + .03)))


for x, h in ((-1.0, .15), (-.92, .10), (.93, .13), (1.02, .18), (-.30, .07), (.31, .07)):
    candle(x, yb - .10, MT, h)
# nutcrackers


def nutcracker(x, sc, c):
    M4 = Matrix.Translation((x, yb - .1, MT)) @ Matrix.Scale(sc, 4)
    coat = mat('nc' + str(c), c, .3, coat=.6); wh = mat('ncw', (.85, .82, .76), .3, coat=.4); bk = mat('ncb', (.015, .015, .02), .25, coat=.7); skin = mat('ncs', (.75, .45, .32), .4, coat=.3)
    m = Mesh()
    for sx in (-1, 1): m.tube([(sx * .022, 0, .01), (sx * .022, 0, .085)], .016, 10, M4)
    m.lathe([(.028, .27), (.036, .272), (.036, .33), (.030, .345), (0, .346)], 16, M=M4); m.box((0, 0, .005), (.1, .07, .01), M4); m.obj('ncl', bk, True, bevel=.002)
    m = Mesh().lathe([(0, .08), (.036, .082), (.032, .13), (.042, .185), (.03, .197), (0, .198)], 16, M=M4)
    for sx in (-1, 1): m.tube([(sx * .044, 0, .182), (sx * .054, -.005, .14), (sx * .05, -.012, .1)], .012, 8, M4)
    m.obj('ncc', coat, True)
    Mesh().ball((0, 0, .235), .032, 14, 10, M4, (1, 1, 1.2)).obj('nch', skin, True)
    Mesh().box((0, -.028, .212), (.03, .016, .035), M4).ball((0, -.018, .252), .026, 12, 8, M4, (1.2, .5, .35)).obj('ncbd', wh, True, bevel=.003)
    Mesh().box((0, -.036, .125), (.075, .01, .012), M4).box((0, -.036, .165), (.008, .012, .05), M4).obj('ncg', brass)
    Mesh().ball((-.011, -.031, .243), .0045, M=M4).ball((.011, -.031, .243), .0045, M=M4).obj('nce', bk)


nutcracker(-.72, .92, (.5, .02, .03)); nutcracker(.72, .92, (.03, .1, .38))
# clock in the middle
Mesh().lathe([(0, -.05), (.088, -.05), (.096, -.03), (.096, .02), (.083, .035), (0, .035)], 40, M=Matrix.Translation((0, yb - .1, MT + .15)) @ Matrix.Rotation(-math.pi / 2, 4, 'X')).box((0, yb - .1, MT + .012), (.2, .09, .026)).obj('clock', oak, True, bevel=.004)
Mesh().lathe([(0, 0), (.077, 0)], 40, M=Matrix.Translation((0, yb - .153, MT + .15)) @ Matrix.Rotation(math.pi / 2, 4, 'X')).obj('face', mat('cface', (.85, .8, .68), .4))
tk = Mesh()
for i in range(12):
    a = i * math.pi / 6; tk.box((.066 * math.sin(a), yb - .157, MT + .15 + .066 * math.cos(a)), (.005, .003, .014), rot=(0, a, 0))
tk.obj('ticks', iron)
A['clock'] = P.project((0, yb - .16, MT + .15)) + [round(.077 * P.project((0, yb, 0))[2], 3)]

# wreath above the mantel
wz = MT + .15; wp = [(.15 * math.cos(t / 24 * 6.2832), yb - .06, wz + .15 * math.sin(t / 24 * 6.2832)) for t in range(25)]
garland(wp, .05, 9000, .06)

# ------------------------------------------------------- left: the tree
TX, TY = -1.86, 3.35
tree = pine('xtree', 2.75, 31, needle=(.028, .10, .05), snowy=(8, 9), dens=2.1, r0=.36)
put_pine(tree, (TX, TY, FZ + .06))
Mesh().lathe([(0, 0), (.2, 0), (.17, .16), (.19, .18), (0, .18)], 20, (TX, TY, FZ)).obj('pot', brass, True)
orn = {c: Mesh() for c in ('r', 'g', 's')}
a = 0; zz = .24; kk = 0
while zz < 2.6:
    f = 1 - zz / 2.75; rad = 2.75 * .36 * f ** .78 * .93 + .03; zl = zz + .06 - .25 * rad
    q = Vector((TX + rad * math.cos(a), TY + rad * math.sin(a), FZ + zl))
    bulbs[LG[kk % 4]].ball(q, .013, 8, 6)
    if kk % 3 == 0:
        q2 = Vector((TX + rad * .97 * math.cos(a + .06), TY + rad * .97 * math.sin(a + .06), FZ + zl - .06))
        orn['rgs'[(kk // 3) % 3]].ball(q2, R.uniform(.028, .042), 18, 12)
    kk += 1; a += .105 / max(rad, .08); zz += .115 * .105 / (6.283 * max(rad, .08))
orn['r'].obj('or', mat('orr', (.62, .01, .02), .12, metal=.55, coat=1), True)
orn['g'].obj('og', mat('org', (.9, .55, .15), .15, metal=.9), True)
orn['s'].obj('os', mat('ors', (.75, .78, .82), .1, metal=.95), True)
Mesh().lathe([(0, .012), (.5, .014), (.68, .012), (.70, .0)], 48, (TX, TY, FZ)).obj('skirt2', red, True)

paper = [mat('p0', (.55, .02, .03), .38, coat=.3), mat('p1', (.02, .22, .10), .38, coat=.3), mat('p2', (.75, .68, .55), .5), mat('p3', (.04, .10, .34), .38, coat=.3), mat('p4', (.7, .42, .1), .3, metal=.5)]
ribbon = [mat('r0', (.88, .62, .2), .25, metal=.7), mat('r1', (.85, .82, .78), .3), mat('r2', (.6, .015, .02), .3)]


def gift(x, y, w, d, h, rot, p, r, z=0):
    M4 = Matrix.Translation((x, y, FZ + z)) @ Matrix.Rotation(rot, 4, 'Z')
    Mesh().box((0, 0, h / 2), (w, d, h), M4).obj('gift', paper[p], bevel=.006)
    t = .012 + w * .07
    Mesh().box((0, 0, h / 2), (t, d + .006, h + .006), M4).box((0, 0, h / 2), (w + .006, t, h + .006), M4).obj('rib', ribbon[r], bevel=.002)
    m = Mesh()
    for i in range(6):
        a = i * math.pi / 3; L = w * .24
        m.tube([(0, 0, h), (L * .6 * math.cos(a), L * .6 * math.sin(a), h + L * .75), (L * math.cos(a), L * math.sin(a), h + L * .35), (0, 0, h + .004)], [.004, t * .42, t * .42, .004], 8, M4)
    m.obj('bow', ribbon[r], True, sub=1)


for q in [(-1.50, 2.62, .27, .24, .19, .2, 0, 0), (-1.19, 2.60, .20, .20, .22, -.3, 1, 1), (-1.43, 2.33, .21, .17, .12, .5, 3, 0), (-1.02, 2.42, .22, .15, .09, .15, 2, 2), (-1.21, 2.32, .13, .13, .13, -.5, 4, 2),
          (-1.72, 2.62, .24, .24, .26, .1, 1, 0), (-1.03, 2.72, .19, .19, .19, .35, 3, 1), (-1.36, 2.84, .24, .2, .3, -.1, 2, 2), (-.92, 2.62, .14, .14, .12, .3, 0, 0)]:
    gift(*q)
gift(-1.50, 2.62, .16, .14, .09, .55, 4, 2, .19)

# ---------------------------------------------------- right: cat, cookies
rug = Mesh().lathe([(0, .012), (1.0, .014), (1.12, .012), (1.13, 0)], 64, (1.42, 2.95, FZ)); rug.obj('rug', mat('rug', (.46, .06, .05), 1.0, bump=1.0, bscale=70, sheen=.5, vary=.35, color2=(.62, .5, .36)), True)
# armchair
ch = mat('chair', (.05, .15, .13), .85, sheen=.9, bump=.25, bscale=120)
cx, cy = 2.12, 3.55
M4 = Matrix.Translation((cx, cy, FZ)) @ Matrix.Rotation(-.55, 4, 'Z')
Mesh().box((0, 0, .27), (.78, .74, .3), M4).obj('seat', ch, True, bevel=.06)
Mesh().box((0, -.03, .47), (.6, .62, .16), M4).obj('cush', ch, True, bevel=.07)
Mesh().box((0, .34, .72), (.8, .2, .9), M4, rot=(-.14, 0, 0)).obj('back', ch, True, bevel=.09)
for sx in (-1, 1):
    Mesh().box((sx * .40, -.02, .42), (.17, .76, .52), M4).obj('arm', ch, True, bevel=.07)
    for q in (-.3, .3): Mesh().tube([(sx * .33, q, .13), (sx * .35, q * 1.05, 0)], [.03, .018], 8, M4).obj('leg', oak)
th = Mesh()                                   # tartan throw over the arm
th.box((-.41, -.1, .70), (.24, .42, .02), M4).box((-.505, -.1, .50), (.02, .42, .4), M4).obj('throw', red, True, bevel=.008)
# basket + sleeping cat
bx, by = 1.17, 2.56
bk = Mesh()
for i in range(7):
    z = FZ + .025 + i * .022; rr = .235 + .012 * i
    bk.tube([((bx + rr * (1 + .02 * math.sin(j * 1.5 + i * math.pi)) * math.cos(j / 48 * 6.2832)), by + rr * .8 * math.sin(j / 48 * 6.2832), z) for j in range(49)], .0145, 7)
bk.obj('basket', mat('wicker', (.42, .23, .09), .7, bump=.5, bscale=60), True)
Mesh().ball((bx, by, FZ + .07), .23, 24, 12, scale=(1, .8, .3)).obj('pillow', cream, True)
fur = mat('cat', (.62, .27, .08), .95, bump=.6, bscale=70, sheen=.7, vary=.55, color2=(.75, .42, .17)); mz = mat('catw', (.85, .78, .68), .95, sheen=.6)
c = Mesh()
c.tube([(bx + .13 * math.cos(t) * 1.05, by + .02 + .09 * math.sin(t), FZ + .165 + .012 * math.sin(t * 2)) for t in np.linspace(-.35, 3.7, 16)], [.05, .07, .082, .088, .09, .09, .092, .092, .09, .088, .085, .08, .075, .065, .055, .04], 18).obj('catb', fur, True, sub=1)
hx, hy, hz = bx + .045, by - .085, FZ + .185
Mesh().ball((hx, hy, hz), .062, 22, 16, scale=(1.08, .95, .86)).obj('cath', fur, True)
ears = Mesh()
for sx in (-1, 1):
    ears.add([(hx + sx * .018, hy - .008, hz + .036), (hx + sx * .064, hy - .012, hz + .018), (hx + sx * .038, hy + .024, hz + .03), (hx + sx * .056, hy - .014, hz + .108)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)])
ears.obj('ears', fur)
Mesh().ball((hx - .014, hy - .056, hz - .018), .019, 12, 8).ball((hx + .014, hy - .056, hz - .018), .019, 12, 8).obj('muz', mz, True)
Mesh().ball((hx, hy - .073, hz - .008), .0065, 8, 6).obj('cn', mat('cnose', (.7, .25, .22), .4))
cl = Mesh()
for sx in (-1, 1):
    cl.tube([(hx + sx * (.012 + .026 * t), hy - .056 + .009 * t - .003 * math.sin(math.pi * t), hz + .012 - .008 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 7)], .0021, 5)
cl.obj('lids', iron)
Mesh().tube([(bx - .16, by - .02, FZ + .15), (bx - .12, by - .11, FZ + .14), (bx - .04, by - .15, FZ + .135), (bx + .03, by - .16, FZ + .135)], [.034, .031, .028, .02], 12).obj('tail', fur, True, sub=1)
A['cat'] = P.project((hx, hy, hz))
# stool with milk + cookies
sx0, sy0 = 1.45, 2.42
Mesh().lathe([(0, .165), (.17, .165), (.175, .175), (.175, .195), (.165, .205), (0, .205)], 32, (sx0, sy0, FZ)).obj('stool', oak, True)
lg = Mesh()
for i in range(3):
    a = i * 2.094 + .5; lg.tube([(sx0 + .1 * math.cos(a), sy0 + .1 * math.sin(a), FZ + .17), (sx0 + .16 * math.cos(a), sy0 + .16 * math.sin(a), FZ)], [.02, .014], 8)
lg.obj('sl', oak, True)
china = mat('china', (.82, .84, .86), .12, coat=.6)
Mesh().lathe([(0, .207), (.06, .207), (.098, .22), (.1, .223), (.062, .213), (0, .213)], 32, (sx0 - .035, sy0 - .02, FZ)).obj('plate', china, True)
ck = mat('cookie', (.48, .25, .09), .85, bump=.8, bscale=60, vary=.3); chip = mat('chip', (.06, .025, .012), .4)
co, cp = Mesh(), Mesh()
for i, (x, y, z) in enumerate([(-.05, .02, 0), (.045, .025, 0), (0, -.045, 0), (-.01, .0, .016), (.02, -.005, .032)]):
    q = (sx0 - .035 + x, sy0 - .02 + y, FZ + .222 + z); co.ball(q, .037, 16, 8, scale=(1, 1, .28))
    for j in range(6): cp.ball((q[0] + R.uniform(-.022, .022), q[1] + R.uniform(-.022, .022), q[2] + .008), .0055, 6, 4)
co.obj('ck', ck, True); cp.obj('chips', chip)
Mesh().lathe([(0, .207), (.03, .207), (.034, .31), (.0, .31)], 24, (sx0 + .105, sy0 + .03, FZ)).obj('milk', mat('milk', (.86, .85, .8), .25, coat=.8), True)
A['cookies'] = P.project((sx0 - .035, sy0 - .02, FZ + .24))
# lantern on the floor, far right and by the hearth
for lx, ly in ((-1.27, 4.32), (1.27, 4.32)):
    m = Mesh().box((lx, ly, FZ + .02), (.17, .17, .03)).box((lx, ly, FZ + .29), (.17, .17, .02)).lathe([(.09, .3), (.02, .38), (0, .38)], 4, (lx, ly, FZ))
    for a in (-1, 1):
        for b2 in (-1, 1): m.box((lx + a * .072, ly + b2 * .072, FZ + .155), (.012, .012, .27))
    m.obj('lantern', iron); Mesh().lathe([(0, 0), (.03, 0), (.03, .11), (0, .11)], 16, (lx, ly, FZ + .035)).obj('lc', wax, True)
    fl2.ball((lx, ly, FZ + .165), .011, 10, 8, scale=(1, 1, 2.2)); A['candles'].append(P.project((lx, ly, FZ + .165)))
# fire tools + log pile between the screens
for i in range(9):
    r = i // 4 if i < 7 else 2; q = i % 4 if i < 7 else i - 7
    logs((-1.52 + q * .13 + r * .065, W - .42, FZ + .065 + r * .11), (-1.52 + q * .13 + r * .065, W - .08, FZ + .065 + r * .11), .062, i + 10)

for g2 in LG:
    bulbs[g2].obj('bulbs_' + g2, BULB[g2], True, group=g2)
fl2.obj('flames', emit('flame', (1, 1, 1), 9), True, group='l2')
for x, y, z, _ in []: pass

# ------------------------------------------------------------------ light
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
bgn = w.node_tree.nodes['Background']; bgn.inputs[0].default_value = (.30, .36, .55, 1); bgn.inputs[1].default_value = .10
w.lightgroup = 'amb'
lamp('AREA', (-1.0, .4, FZ + 2.6), 16, (1.0, .80, .62), 'amb', size=1.6, rot=(math.radians(38), 0, math.radians(-10)))
# the fire itself: l1 = body of the flames (the browser draws the flames)
for x, e in ((-.22, 24), (.04, 34), (.26, 22)):
    lamp('POINT', (x, W + .03, FZ + .50), e, (1, 1, 1), 'l1', size=.10)
lamp('POINT', (0, W - .27, FZ + .30), 9, (1, 1, 1), 'l1', size=.08)
lamp('POINT', (0, yb - .55, FZ + .38), 15, (1, 1, 1), 'l1', size=.22)

A['paths']['front'] = [P.project((x, 2.75, FZ)) for x in np.linspace(-2.2, 2.2, 41)]
A['paths']['hearth'] = [P.project((x, 4.05, FZ)) for x in np.linspace(-3.2, 3.2, 41)]
A['paths']['mantel'] = [P.project((x, yb - .2, MT)) for x in np.linspace(-BRW, BRW, 31)]
A['fire'] = P.project((0, W - .02, FZ + .10)) + [round(OPW / k, 3), round(OPH / k, 3)]
A['opening'] = [round(-OPW / k, 3), round((FZ) / k + P.hy, 3), round(OPW / k, 3), round((FZ + OPH) / k + P.hy, 3), P.enc(W - .3)]
A['near'], A['far'], A['horizon'] = P.near, P.far, P.hy
json.dump(A, open(OUT + '.json', 'w'))
render(s, OUT, SAMPLES, PCT)
