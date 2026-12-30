"""Animated characters, rendered to sprite sheets.  python characters.py <out dir> [name ...]"""
from common import *
import common
from PIL import Image

OUT = sys.argv[1]
ONLY = sys.argv[2:]
os.makedirs(OUT, exist_ok=True)
pi, TAU = math.pi, 2 * math.pi
V = Vector
sin, cos = math.sin, math.cos


def C(name, col, rough=.6, **k):
    return mat(name, col, rough, **k)


def clay(m, name, mt, vox=.03, smooth=6):
    """Fuse overlapping primitives into one soft clay-like skin."""
    o = m.obj(name, mt, True)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = vox; r.use_smooth_shade = True
    q = o.modifiers.new('s', 'SMOOTH'); q.factor = .6; q.iterations = smooth
    return o


def ik(a, f, l1, l2, bend):
    """Two-bone leg in the XZ plane: returns the knee."""
    a, f = V(a), V(f); d = f - a; L = max(1e-4, min(d.length, (l1 + l2) * .999))
    c = max(-1, min(1, (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L)))
    t = math.atan2(d.z, d.x) + bend * math.acos(c)
    return a + V((cos(t) * l1, 0, sin(t) * l1))


def step(p, stride, lift, duty=.55):
    p %= 1
    if p < duty:
        return stride * (.5 - p / duty), 0
    u = (p - duty) / (1 - duty)
    return stride * (u - .5), lift * sin(pi * u)


WHITE = lambda: C('fluff', (.86, .84, .82), 1, bump=.8, bscale=45, sheen=.7)
RED = lambda: C('velvet', (.58, .012, .02), .75, sheen=.6, bump=.15, bscale=60)
GOLD = lambda: C('goldc', (.95, .62, .18), .2, metal=1)
BLACK = lambda: C('blk', (.012, .012, .015), .3, coat=.6)
SKIN = lambda: C('skin', (.80, .46, .33), .5, sss=.15)


def eyes(c, dx, dy, r, look=(0, 0)):
    m = Mesh(); h = Mesh()
    for s in (-1, 1):
        m.ball((c[0] + (dx if dy == 0 else 0), c[1] + s * dy if dy else c[1], c[2]), r, 12, 8)
    return m


def santa_hat(top, r, tilt=(0, 0), flop=.0, M4=None):
    x, y, z = top
    pts = [V((x, y, z)), V((x - r * .1, y, z + r * .75)), V((x - r * .55 - flop, y, z + r * 1.35)), V((x - r * 1.35 - flop, y - .02, z + r * 1.1)), V((x - r * 1.7 - flop, y - .03, z + r * .45))]
    Mesh().tube(pts, [r, r * .78, r * .48, r * .25, r * .12], 18, M4).obj('hat', RED(), True, sub=2)
    Mesh().tube([(x + r * 1.02 * cos(a / 20 * TAU), y + r * 1.02 * sin(a / 20 * TAU), z + .01) for a in range(21)], r * .27, 10, M4).obj('brim', WHITE(), True)
    Mesh().ball(pts[-1], r * .3, 14, 10, M4).obj('pom', WHITE(), True)


# ------------------------------------------------------------------ reindeer
def deer(p, mode='gallop', harness=True, head=0.0, turn=0.0):
    fur = C('deer', (.34, .165, .075), .9, sheen=.5, bump=.3, bscale=70, vary=.25)
    lite = C('deerl', (.66, .5, .36), .95, sheen=.5)
    dark = C('hoof', (.035, .022, .016), .5)
    bob = {'gallop': .07 * sin(TAU * p), 'walk': .02 * sin(TAU * 2 * p), 'stand': 0}[mode]
    pitch = {'gallop': .10 * sin(TAU * p + 1.2), 'walk': 0, 'stand': 0}[mode]
    z0 = 1.12 + bob
    B = lambda x, y, z: V((x * cos(pitch) - z * sin(pitch), y, z0 + x * sin(pitch) + z * cos(pitch)))
    b = Mesh()
    b.tube([B(-.60, 0, .04), B(-.50, 0, .02), B(-.2, 0, -.02), B(.15, 0, -.02), B(.42, 0, .03), B(.58, 0, .10)], [.10, .215, .225, .235, .235, .14], 20)
    hz = head * -.95                                   # 0 up, 1 grazing
    nk = [B(.45, 0, .08), B(.66, 0, .30 + hz * .35), B(.80, 0, .56 + hz * .95)]
    b.tube(nk, [.19, .125, .098], 16)
    hd = nk[-1]
    yaw = turn
    H = Matrix.Translation(hd) @ Matrix.Rotation(-yaw, 4, 'Z') @ Matrix.Rotation(.35 + head * .75, 4, 'Y')
    b.ball((.05, 0, .06), .125, 18, 12, H, (1.15, .85, .95)); b.tube([(.08, 0, .04), (.24, 0, .01), (.33, 0, .0)], [.095, .068, .058], 14, H)
    feet = Mesh(); 
    for i, (x, y) in enumerate(((.42, .11), (.42, -.11), (-.46, .11), (-.46, -.11))):
        front = i < 2
        if mode == 'gallop':
            ph = p + (0, .12, .52, .62)[i]
            fx = .50 * cos(TAU * ph) + (.05 if front else -.05); fz = .30 + .24 * sin(TAU * ph)
        elif mode == 'walk':
            fx, fz = step(p + (0, .5, .25, .75)[i], .62, .15); 
        else:
            fx, fz = (.03, -.02, .04, -.05)[i], 0
        hip = B(x, y, -.08)
        F = V((x + fx, y, fz + .09))
        if (F - hip).length > .99: F = hip + (F - hip).normalized() * .99
        K = ik(hip, F, .5, .5, 1 if front else -1); K.y = y
        b.tube([hip + V((0, 0, .08)), hip.lerp(K, .5), K, K.lerp(F, .5), F], [.115 if front else .14, .078, .047, .036, .036], 12)
        d = (F - K).normalized()
        feet.tube([F - d * .01, F + d * .085], [.044, .055], 12)
    clay(b, 'deer', fur, .022, 5); feet.obj('hoof', dark, True)
    l = Mesh().ball(B(-.68, 0, .12), .075, 12, 8, scale=(.8, .7, 1.4)).ball(B(.60, 0, .0), .13, 14, 10, scale=(.7, .95, 1.35)); l.obj('tail', lite, True)
    Mesh().tube([(.27, 0, -.012), (.332, 0, -.008)], [.054, .054], 14, H).obj('muz', lite, True)
    ears = Mesh()
    for s in (-1, 1): ears.ball((-.03, s * .15, .13), .075, 12, 8, H, (.45, 1.25, .6))
    ears.obj('ear', fur, True)
    Mesh().ball((.13, .083, .085), .024, 12, 8, H).ball((.13, -.083, .085), .024, 12, 8, H).obj('eye', BLACK(), True)
    Mesh().ball((.135, .098, .095), .007, 8, 6, H).ball((.135, -.100, .095), .007, 8, 6, H).obj('gl', emit('glint', (1, 1, 1), 2))
    Mesh().ball((.355, 0, .025), .038, 14, 10, H, (.8, 1.1, .8)).obj('nose', BLACK(), True)
    ant = Mesh()
    for s in (-1, 1):
        main = [(-.02, s * .06, .15), (-.09, s * .16, .30), (-.10, s * .24, .46), (.0, s * .28, .62), (.10, s * .27, .70)]
        ant.tube(main, [.022, .02, .018, .014, .006], 8, H)
        ant.tube([main[1], (.05, s * .19, .40), (.10, s * .2, .47)], [.016, .012, .005], 8, H)
        ant.tube([main[2], (-.22, s * .28, .56), (-.25, s * .3, .66)], [.016, .012, .005], 8, H)
        ant.tube([main[3], (-.08, s * .32, .74)], [.013, .005], 8, H)
    ant.obj('ant', C('antler', (.50, .36, .22), .7, bump=.3, bscale=50), True)
    if harness:
        h = Mesh()
        for x, r in ((.30, .252), (-.12, .240)):
            h.tube([B(x, r * cos(a / 28 * TAU), .0 + r * sin(a / 28 * TAU)) for a in range(29)], .026, 8)
        h.tube([B(.30, -.245, .05), B(-.12, -.235, .05)], .02, 8); h.tube([B(.30, .245, .05), B(-.12, .235, .05)], .02, 8)
        h.obj('har', RED(), True)
        g = Mesh()
        for a in range(9):
            t = -pi / 2 + (a - 4) * .33; g.ball(B(.315, .275 * cos(t + pi) if False else -.275 * cos(t + pi / 2) * 0 + .272 * sin((a - 4) * .33), -.272 * cos((a - 4) * .33)), .03, 12, 8)
        g.obj('bells', GOLD(), True)
    A = H @ V((.36, 0, .025))
    return {'nose': [A.x, A.z]}


# ------------------------------------------------------------------ people
def person(p, kind, mode='run', wave=0.0, sack=False):
    """Small biped facing +X. kind: santa | elf | nutcracker"""
    S = {'santa': dict(leg=.42, tor=.62, r=.34, head=.19, coat=RED(), trous=RED(), boot=BLACK()),
         'elf': dict(leg=.30, tor=.34, r=.155, head=.165, coat=C('elfg', (.02, .30, .08), .75, sheen=.5), trous=C('elfs', (.75, .72, .66), .8), boot=C('elfb', (.45, .02, .03), .5)),
         'nut': dict(leg=.42, tor=.44, r=.165, head=.15, coat=C('ncoat', (.55, .015, .02), .25, coat=.8), trous=C('ntr', (.05, .07, .28), .25, coat=.8), boot=BLACK())}[kind]
    leg, tor, r, hr = S['leg'], S['tor'], S['r'], S['head']
    if mode == 'run': stride, lift, lean, bob = leg * 1.9, leg * .55, .22, .05 * abs(sin(TAU * p))
    elif mode == 'tiptoe': stride, lift, lean, bob = leg * 1.2, leg * .5, .18, .05 * abs(sin(TAU * p))
    elif mode == 'march': stride, lift, lean, bob = leg * 1.25, leg * .5, .0, .02 * abs(sin(TAU * p))
    elif mode == 'sit': stride = lift = lean = bob = 0
    else: stride, lift, lean, bob = 0, 0, 0, .012 * sin(TAU * p)
    hipz = leg * 1.02 + .06 + bob
    B = Matrix.Translation((0, 0, hipz)) @ Matrix.Rotation(lean, 4, 'Y')
    tr, bt = Mesh(), Mesh()
    for i, s in enumerate((1, -1)):
        hip = V((0, s * r * .48, hipz + .02))
        if mode == 'sit':
            F = V((leg * 1.2, s * r * .5, hipz - leg * .5))
        else:
            fx, fz = step(p + i * .5, stride, lift, .42 if mode == 'run' else .55); F = V((fx, s * r * .48, fz + .07))
        if mode == 'march':
            q = (p + i * .5) % 1
            if q > .55: F = V((fx * .9 + .05, s * r * .48, .07 + lift * 1.1 * sin(pi * (q - .55) / .45)))
        K = ik(hip, F, leg * .56, leg * .56, 1 if mode != 'march' or True else -1); K.y = hip.y
        w = r * (.42 if kind == 'santa' else .36)
        tr.tube([hip, K, F + V((0, 0, .05))], [w, w * .82, w * .7], 14)
        dz = .0
        if kind == 'elf':
            bt.tube([F + V((-.04, 0, .03)), F + V((.05, 0, -.02)), F + V((.13, 0, -.02)), F + V((.18, 0, .04)), F + V((.155, 0, .085))], [.045, .05, .038, .02, .008], 12)
        else:
            u = .1 if kind == 'santa' else .06
            bt.tube([F + V((0, 0, u * 1.6)), F + V((0, 0, .01))], [u * .95, u * .9], 14); bt.ball(F + V((u * .7, 0, -.015)), u * .95, 14, 10, scale=(1.5, .9, .62))
    tr.obj('tr', S['trous'], True, sub=1); bt.obj('bt', S['boot'], True, sub=1)
    t = Mesh()
    if kind == 'santa':
        t.ball((.05, 0, tor * .42), r, 28, 20, B, (1.02, 1, .98)); t.tube([(0, 0, tor * .5), (0, 0, tor * .98)], [r * .92, r * .52], 20, B)
        t.tube([(0, 0, .06), (.0, 0, -.12)], [r * .95, r * 1.02], 24, B)
    elif kind == 'elf':
        t.tube([(0, 0, -.07), (0, 0, .08), (0, 0, tor * .6), (0, 0, tor)], [r * 1.25, r * .92, r * .9, r * .5], 20, B)
    else:
        t.tube([(0, 0, -.05), (0, 0, .1), (0, 0, tor * .75), (0, 0, tor)], [r * 1.05, r * .85, r * 1.1, r * .55], 20, B)
    clay(t, 'torso', S['coat'], .018, 4)
    # belt, trims
    if kind == 'santa':
        Mesh().tube([(.04 + r * 1.0 * cos(a / 32 * TAU), r * .99 * sin(a / 32 * TAU), tor * .30) for a in range(33)], .042, 8, B).obj('belt', BLACK(), True)
        Mesh().box((.05 + r, -.0, tor * .30), (.03, .13, .11), B).obj('buckle', GOLD(), bevel=.01)
        Mesh().tube([(r * 1.03 * cos(a / 32 * TAU), r * 1.03 * sin(a / 32 * TAU), -.12) for a in range(33)], .055, 8, B).obj('hem', WHITE(), True)
    elif kind == 'elf':
        Mesh().tube([(r * .95 * cos(a / 24 * TAU), r * .95 * sin(a / 24 * TAU), .07) for a in range(25)], .02, 8, B).obj('belt', BLACK(), True)
        Mesh().lathe([(r * .5, tor), (r * 1.15, tor * .86), (r * 1.1, tor * .84)], 9, M=B).obj('collar', RED())
    else:
        Mesh().tube([(r * .9 * cos(a / 24 * TAU), r * .9 * sin(a / 24 * TAU), .08) for a in range(25)], .022, 8, B).obj('belt', C('wh', (.85, .83, .78), .3, coat=.5), True)
        g = Mesh()
        for s in (-1, 1): g.ball((0, s * r * 1.15, tor * .86), .075, 16, 8, B, (1, 1, .4))
        for i in range(4): g.ball((r * (1.0 + .02 * i), 0, tor * (.3 + i * .15)), .02, 10, 7, B)
        g.obj('ep', GOLD(), True)
    # arms
    am, gl = Mesh(), Mesh()
    al = tor * .56 if kind != 'santa' else .34
    for i, s in enumerate((1, -1)):
        sh = V((0, s * r * (.62 if kind == 'santa' else .85), tor * .84))
        sw = sin(TAU * (p + i * .5)) * (.9 if mode in ('run', 'march') else .3)
        el = sh + V((-sin(sw) * al, s * .06, -cos(sw) * al)); hd = el + V((cos(sw * .6) * al * .85, -s * .02, .10 + .1 * abs(sw)))
        if mode == 'march': hd = el + V((-sin(sw) * al * .9, 0, -cos(sw) * al * .9))
        if wave and s == -1:
            w = .35 * sin(TAU * p * 1); el = sh + V((.10, -.24, .10)); hd = el + V((.03 + .22 * w, -.07, al * .95))
        if mode == 'sit' and s == 1: el = sh + V((.2, .02, -.2)); hd = el + V((.3, 0, .02))
        if sack and s == 1: el = sh + V((-.05, .08, -.12)); hd = sh + V((-.12, .02, .12))
        ar = r * (.34 if kind == 'santa' else .36)
        am.tube([sh, el, hd], [ar, ar * .95, ar * .85], 14, B); gl.ball(hd + (hd - el).normalized() * ar * .7, ar * 1.05, 14, 10, B)
        if kind == 'santa': Mesh().ball(hd, ar * 1.12, 14, 10, B, (1, 1, .7)).obj('cu', WHITE(), True)
    am.obj('am', S['coat'], True, sub=1); gl.obj('gl', {'santa': C('mitt', (.02, .16, .06), .9, sheen=.4), 'elf': SKIN(), 'nut': C('wh', (.85, .83, .78), .3, coat=.5)}[kind], True)
    # head
    Hm = B @ Matrix.Translation((.03, 0, tor + hr * .82)) @ Matrix.Rotation(-lean * .8, 4, 'Y') @ Matrix.Rotation(-.5 if wave else -.28, 4, 'Z')
    Mesh().ball((0, 0, 0), hr, 24, 18, Hm, (1, .96, 1.02)).obj('hd', SKIN() if kind != 'nut' else C('nskin', (.78, .47, .33), .3, coat=.6), True)
    Mesh().ball((hr * 1.0, 0, -.01), hr * .2, 14, 10, Hm).obj('ns', C('nosep', (.82, .33, .25), .5, sss=.2), True)
    ey = Mesh(); gt = Mesh()
    for s in (-1, 1):
        ey.ball((hr * .88, s * hr * .36, hr * .2), hr * .115, 12, 9, Hm, (.7, 1, 1.25)); gt.ball((hr * .97, s * hr * .33 - .004, hr * .26), hr * .034, 8, 6, Hm)
    ey.obj('ey', BLACK(), True); gt.obj('gt', emit('glint', (1, 1, 1), 2))
    ck = Mesh()
    for s in (-1, 1): ck.ball((hr * .78, s * hr * .52, -hr * .16), hr * .2, 12, 9, Hm, (.6, 1, .8))
    ck.obj('ck', C('cheek', (.85, .25, .2), .6, sss=.2), True)
    if kind == 'santa':
        bd = Mesh(); bd.ball((hr * .45, 0, -hr * .85), hr * .85, 18, 14, Hm, (.75, .95, 1.1)).ball((hr * .5, 0, -hr * 1.5), hr * .5, 16, 12, Hm, (.7, .9, 1.1))
        for s in (-1, 1): bd.ball((hr * .25, s * hr * .72, -hr * .35), hr * .42, 14, 10, Hm); bd.ball((hr * .98, s * hr * .26, -hr * .3), hr * .26, 14, 10, Hm, (.7, 1.5, .7))
        clay(bd, 'beard', WHITE(), .014, 2)
        br = Mesh()
        for s in (-1, 1): br.ball((hr * .92, s * hr * .37, hr * .48), hr * .13, 10, 8, Hm, (.6, 1.6, .6))
        br.obj('br', WHITE(), True); santa_hat((0, 0, hr * .55), hr * .98, M4=Hm, flop=.02 * sin(TAU * p))
    elif kind == 'elf':
        for s in (-1, 1): Mesh().tube([(0, s * hr * .85, 0), (-.03, s * hr * 1.35, .05), (-.05, s * hr * 1.75, .10)], [.045, .03, .005], 10, Hm).obj('er', SKIN(), True)
        f = .05 * sin(TAU * 2 * p)
        Mesh().tube([(0, 0, hr * .52), (-.02, 0, hr * 1.15), (-.10, 0, hr * 1.8 + f), (-.22, 0, hr * 1.95 + f), (-.30, 0, hr * 1.6 + f)], [hr * 1.03, hr * .75, hr * .38, hr * .17, .01], 18, Hm).obj('eh', S['coat'], True, sub=1)
        Mesh().tube([(hr * 1.02 * cos(a / 20 * TAU), hr * .98 * sin(a / 20 * TAU), hr * .55) for a in range(21)], .03, 10, Hm).obj('eb', RED(), True)
        Mesh().ball((-.30, 0, hr * 1.55 + f), .035, 12, 9, Hm).obj('jb', GOLD(), True)
        Mesh().tube([(hr * .93, s * hr * .3, -hr * .32 - .03 * (1 - s * s * 1.0)) for s in np.linspace(-1, 1, 7)], .008, 6, Hm).obj('sm', C('mouth', (.3, .03, .03), .5))
    else:
        Mesh().lathe([(hr * 1.0, hr * .4), (hr * 1.05, hr * .5), (hr * 1.12, hr * 2.3), (hr * .95, hr * 2.5), (0, hr * 2.55)], 26, M=Hm).obj('sh', BLACK(), True, bevel=.01)
        Mesh().ball((hr * 1.08, 0, hr * 1.3), hr * .3, 14, 10, Hm, (.35, 1, 1.2)).tube([(hr * 1.06 * cos(a / 24 * TAU), hr * 1.06 * sin(a / 24 * TAU), hr * .5) for a in range(25)], .015, 8, Hm).obj('sb', GOLD(), True)
        Mesh().box((hr * .9, 0, -hr * .62), (.06, hr * .8, hr * .5), Hm).obj('jaw', C('wh', (.85, .83, .78), .3, coat=.5), bevel=.01)
        clay(Mesh().ball((hr * .5, 0, -hr * 1.1), hr * .6, 14, 10, Hm, (.8, 1.1, .8)).ball((-hr * .5, 0, 0), hr * .85, 14, 10, Hm, (.8, 1.1, 1)), 'nb', WHITE(), .012, 2)
    if sack:
        sm = Mesh(); q = B @ V((-.52, .06, tor * .72))
        sm.ball(q, .40, 22, 16, scale=(1, .85, 1.08)).tube([q + V((.12, 0, .30)), q + V((.27, 0, .50)), q + V((.36, 0, .46))], [.18, .06, .08], 14)
        clay(sm, 'sack', C('sack', (.40, .26, .13), .95, bump=.8, bscale=60, sheen=.3), .025, 6)


def sleigh(p):
    red = C('slr', (.55, .012, .022), .16, coat=1.0)
    k = Mesh(); n = 26; prof = []
    # body side silhouette swept across the width
    side = [(-1.15, .62), (-1.12, .98), (-1.02, 1.38), (-.84, 1.52), (-.72, 1.40), (-.68, 1.08), (-.40, .92), (.10, .90), (.42, .96), (.66, 1.14), (.86, 1.42), (1.10, 1.52), (1.26, 1.38), (1.20, 1.20), (1.06, 1.20), (.98, .92), (.72, .60), (.2, .50), (-.7, .50)]
    for y in (-.46, .46): prof.append([(x, y, z) for x, z in side])
    N_ = len(side); f = [(i, (i + 1) % N_, (i + 1) % N_ + N_, i + N_) for i in range(N_)] + [tuple(range(N_))[::-1], tuple(range(N_, 2 * N_))]
    o = Mesh().add(prof[0] + prof[1], f).obj('sl', red, True, bevel=.035, sub=0)
    tr = Mesh()
    for y in (-.485, .485):
        tr.tube([(x, y, z) for x, z in side[:16]], .028, 8)
        tr.tube([(-.55, y * 1.01, .74), (-.2, y * 1.01, .68), (.2, y * 1.01, .70), (.5, y * 1.01, .82), (.62, y * 1.01, .98), (.5, y * 1.01, 1.04), (.44, y * 1.01, .95)], [.008, .018, .018, .018, .016, .012, .005], 7)
        tr.tube([(-.95, y, .72), (-1.0, y, .98), (-.93, y, 1.2), (-.85, y, 1.12), (-.88, y, 1.02)], [.008, .016, .016, .012, .005], 7)
        # runners
        tr.tube([(-1.35, y, .12), (-1.0, y, .06), (.6, y, .06), (1.05, y, .14), (1.38, y, .40), (1.46, y, .70), (1.32, y, .86), (1.20, y, .76), (1.26, y, .66)], [.02, .035, .035, .035, .032, .028, .024, .018, .01], 9)
        for x in (-.7, 0, .6): tr.tube([(x, y, .06), (x + .06, y * .9, .30), (x, y * .85, .54)], .022, 8)
    tr.obj('trg', GOLD(), True)
    # presents + sack behind Santa
    q = V((-.62, .02, 1.42)); s = Mesh().ball(q, .50, 24, 16, scale=(.95, .88, 1.05)).tube([q + V((0, 0, .38)), q + V((-.05, 0, .62)), q + V((-.10, 0, .75))], [.26, .10, .17], 16)
    clay(s, 'sack', C('sack', (.40, .26, .13), .95, bump=.8, bscale=60, sheen=.3), .03, 6)
    cols = [C('g1', (.03, .28, .12), .35, coat=.4), C('g2', (.05, .12, .45), .35, coat=.4), C('g3', (.8, .75, .62), .4)]
    for i, (x, y, z, w, a) in enumerate([(-.25, -.2, 1.10, .3, .3), (-.98, -.12, 1.64, .26, -.2), (-.30, .2, 1.30, .28, .5)]):
        M4 = Matrix.Translation((x, y, z)) @ Euler((.1, .15, a)).to_matrix().to_4x4()
        Mesh().box((0, 0, 0), (w, w, w), M4).obj('g', cols[i], bevel=.01); Mesh().box((0, 0, 0), (w * .2, w * 1.03, w * 1.03), M4).box((0, 0, 0), (w * 1.03, w * .2, w * 1.03), M4).obj('gr', GOLD() if i else RED())
    old = set(bpy.data.objects)
    person(p, 'santa', 'sit', wave=1)
    M4 = Matrix.Translation((.22, 0, .56))
    for ob in set(bpy.data.objects) - old: ob.matrix_world = M4 @ ob.matrix_world


def ginger(p):
    g = C('ging', (.48, .21, .07), .85, bump=.35, bscale=45, vary=.2); ic = C('icing', (.9, .88, .85), .5, sss=.2)
    a = TAU * p; lean = .10 * sin(a); bob = .07 * abs(sin(a))
    B = Matrix.Translation((0, 0, bob)) @ Matrix.Rotation(lean, 4, 'Y')
    sw = sin(a) * .55; m = Mesh()
    sc = lambda c, r: m.ball(c, r, 22, 14, B, (1, .42, 1))
    sc((0, 0, .98), .27)
    m.tube([(0, 0, .74), (0, 0, .42)], [.17, .2], 18, B)
    L = [((-.09, 0, .40), (-.16 - max(0, -sw) * .15, 0, .10 + max(0, sw) * .25)), ((.09, 0, .40), (.16 + max(0, sw) * .15, 0, .10 + max(0, -sw) * .25))]
    A = [((-.13, 0, .68), (-.42, 0, .70 + sw * .35)), ((.13, 0, .68), (.42, 0, .70 - sw * .35))]
    for q in L + A: m.tube([q[0], q[1]], [.115, .105], 14, B); m.ball(q[1], .115, 14, 10, B)
    ob = clay(m, 'g', g, .018, 4); ob.scale = (1, .55, 1)
    y = -.112
    i = Mesh()
    for q in L + A:
        d = (V(q[1]) - V(q[0])).normalized(); n = V((-d.z, 0, d.x)); e = V(q[1]) + d * -.02
        i.tube([e + n * (.10 * t) + d * (.022 * (1 if k % 2 else -1)) + V((0, -.088, 0)) for k, t in enumerate(np.linspace(-.9, .9, 7))], .011, 7, B)
    i.tube([(.13 * t, y + .02 + .02 * t * t, .90 - .055 * (1 - t * t)) for t in np.linspace(-1, 1, 9)], .012, 7, B)
    i.obj('ic', ic, True)
    Mesh().ball((-.09, y + .0, 1.03), .03, 12, 9, B).ball((.09, y + .0, 1.03), .03, 12, 9, B).obj('e', BLACK(), True)
    Mesh().ball((0, y, .66), .03, 12, 9, B).ball((0, y, .52), .03, 12, 9, B).obj('bt', RED(), True)
    Mesh().ball((-.055, y + .005, .775), .055, 12, 9, B, (1.1, .5, .7)).ball((.055, y + .005, .775), .055, 12, 9, B, (1.1, .5, .7)).obj('bow', C('elfg', (.02, .30, .08), .75, sheen=.5), True)


def penguin(p, slide=False):
    a = TAU * p; roll = .16 * sin(a)
    B = Matrix.Rotation(roll, 4, 'X') if not slide else Matrix.Translation((.0, 0, .33)) @ Matrix.Rotation(pi / 2 * .93, 4, 'Y') @ Matrix.Translation((.0, 0, -.4))
    b = Mesh().ball((0, 0, .38), .27, 24, 18, B, (.95, .95, 1.25)).ball((.03, 0, .78), .185, 22, 16, B)
    clay(b, 'pb', C('pbk', (.018, .022, .035), .45, sheen=.4), .018, 4)
    Mesh().ball((.065, 0, .35), .235, 22, 16, B, (.95, .88, 1.2)).ball((.095, -.058, .79), .125, 16, 12, B, (1, .8, .95)).ball((.095, .058, .79), .125, 16, 12, B, (1, .8, .95)).obj('pw', C('pwh', (.88, .88, .88), .7), True)
    Mesh().tube([(.17, 0, .76), (.30, 0, .74)], [.05, .008], 12, B).obj('bk', C('beak', (.95, .42, .03), .4), True)
    e = Mesh()
    for s in (-1, 1): e.ball((.205, s * .082, .835), .026, 10, 8, B)
    e.obj('e', BLACK(), True)
    w = Mesh()
    for s in (-1, 1):
        o = .16 + .12 * sin(a * 2) if not slide else .5
        w.tube([(0, s * .23, .58), (-.03, s * (.29 + o * .5), .40), (-.06, s * (.30 + o), .24)], [.05, .06, .025], 12, B)
    w.obj('wg', C('pbk', (.018, .022, .035), .45, sheen=.4), True, sub=1)
    f = Mesh()
    for i, s in enumerate((-1, 1)):
        x, z = step(p + i * .5, .16, .08) if not slide else (0, 0)
        f.ball((.06 + x, s * .11, .03 + z), .085, 14, 8, None if not slide else B, (1.4, .9, .35))
    f.obj('ft', C('beak', (.95, .42, .03), .4), True)
    Mesh().tube([(.02 + .18 * cos(t / 20 * TAU), .18 * sin(t / 20 * TAU), .635) for t in range(21)], .045, 10, B).tube([(.12, -.16, .63), (.16, -.22, .48), (.15, -.23, .36)], .04, 10, B).obj('sc', RED(), True)
    santa_hat((.0, 0, .90), .125, M4=B)


def elephant(p, trumpet=0.0, walk=True):
    sk = C('ele', (.78, .77, .80), .8, bump=.35, bscale=16, vary=.08, sss=.06); pk = C('elep', (.80, .50, .50), .8)
    bob = .025 * sin(TAU * 2 * p) if walk else 0
    z0 = 1.42 + bob
    b = Mesh()
    b.ball((-.10, 0, z0), .70, 28, 20, scale=(1.25, .88, .92)).ball((.45, 0, z0 + .08), .52, 24, 18, scale=(1, .85, .95))
    hy = trumpet * .22; H = Matrix.Translation((.98, 0, z0 + .34 + trumpet * .06)) @ Matrix.Rotation(-hy, 4, 'Y') @ Matrix.Rotation(-.18, 4, 'Z')
    b.ball((0, 0, 0), .43, 24, 18, H, (.95, .9, 1.02)).ball((.12, 0, .16), .30, 20, 14, H)
    sw = .10 * sin(TAU * p)
    down = [(.30, 0, -.08), (.52, 0, -.34), (.60, 0, -.72), (.58 + sw, 0, -1.04), (.70 + sw * 1.5, 0, -1.24), (.86 + sw * 1.6, 0, -1.22)]
    up = [(.30, 0, -.08), (.62, 0, -.22), (.86, 0, -.05), (.98, 0, .28), (1.04, 0, .60), (1.18, 0, .80)]
    t = trumpet; tk = [V(q).lerp(V(w), t) for q, w in zip(down, up)]
    fine = []
    for i in range(len(tk) - 1):
        p0, p1, p2, p3 = tk[max(0, i - 1)], tk[i], tk[i + 1], tk[min(len(tk) - 1, i + 2)]
        for u in np.linspace(0, 1, 6)[:-1]: fine.append(.5 * ((2 * p1) + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
    fine.append(tk[-1])
    b.tube(fine, list(np.linspace(.21, .075, len(fine))), 16, H)
    b.tube([(.18, 0, -.28), (.34, 0, -.42)], [.17, .08], 12, H)
    nails = Mesh()
    for i, (x, y) in enumerate(((.55, .27), (.55, -.27), (-.62, .27), (-.62, -.27))):
        fx, fz = step(p + (0, .5, .25, .75)[i], .55, .16, .62) if walk else (0, 0)
        hip = V((x, y, z0 - .3)); F = V((x + fx, y, fz + .14)); K = ik(hip, F, .52, .52, 1 if i < 2 else -1); K = K.lerp(hip.lerp(F, .5), .45); K.y = y
        b.tube([hip + V((0, 0, .15)), K, F, F + V((0, 0, -.13))], [.27, .20, .185, .215], 16)
        for q in (-.5, 0, .5): nails.ball(F + V((.205 * cos(q), .205 * sin(q) , -.095)), .05, 10, 7, scale=(.5, .8, .8))
    clay(b, 'el', sk, .035, 7); nails.obj('nl', C('nail', (.85, .74, .66), .5), True)
    # ears: thin curved fans
    flap = .22 * sin(TAU * p) + trumpet * .5
    for s in (-1, 1):
        E = H @ Matrix.Translation((-.10, s * .36, .10)) @ Matrix.Rotation(-s * (.38 + flap * .7), 4, 'Z')
        for mt, sc, off in ((sk, 1, 0), (pk, .74, .045)):
            vs, fs = [V((0, 0, 0))], []
            for j in range(1, 9):
                for i in range(25):
                    a = i / 24 * TAU; rr = j / 8 * (.50 + .10 * sin(a) + .06 * cos(2 * a)) * sc
                    vs.append(V((-.26 + rr * cos(a) * .92 + .0, s * (.05 + off * 1.0 + .10 * (j / 8) ** 2 * sin(a * 1.5) * .4), -.06 + rr * sin(a) * 1.12)))
            for i in range(24): fs.append((0, 1 + i, 2 + i))
            for j in range(7):
                for i in range(24): q = 1 + j * 25 + i; fs.append((q, q + 25, q + 26, q + 1))
            e = Mesh().add(vs, fs, E).obj('ear', mt, True); so = e.modifiers.new('t', 'SOLIDIFY'); so.thickness = .055 if mt is sk else .01; so.offset = 0
    e, g = Mesh(), Mesh()
    for s in (-1, 1): e.ball((.33, s * .235, .12), .042, 14, 10, H); g.ball((.362, s * .25 - .008, .14), .013, 8, 6, H)
    e.obj('eye', BLACK(), True); g.obj('g', emit('glint', (1, 1, 1), 2))
    for s in (-1, 1): Mesh().tube([(.28, s * .17, -.24), (.44, s * .20, -.38), (.60, s * .20, -.38), (.70, s * .19, -.30)], [.055, .05, .036, .006], 12, H).obj('tusk', C('ivory', (.88, .82, .68), .35, coat=.3), True)
    Mesh().tube([(-.92, 0, z0 + .15), (-1.08, 0, z0 - .1), (-1.10 + sw * .6, 0, z0 - .42)], [.05, .03, .022], 10).ball((-1.10 + sw * .6, 0, z0 - .48), .06, 10, 8, scale=(.8, .8, 1.5)).obj('tl', sk, True)
    # blanket
    vs, fs = [], []; nu, nv = 22, 16
    for tr, nm in ((0, RED()), (1, GOLD())):
        m = Mesh()
        if tr == 0:
            for j in range(nv + 1):
                for i in range(nu + 1):
                    a = (i / nu - .5) * 2.75; x = -.52 + .82 * j / nv; k = math.sqrt(max(.05, 1 - ((x + .10) / .90) ** 2))
                    vs.append((x, .655 * k * sin(a) * 1.03, z0 + .675 * k * cos(a) + .01))
            for j in range(nv):
                for i in range(nu): q = j * (nu + 1) + i; fs.append((q, q + 1, q + nu + 2, q + nu + 1))
            o = m.add(vs, fs).obj('blk', nm, True); so = o.modifiers.new('t', 'SOLIDIFY'); so.thickness = .05; so.offset = 1
        else:
            r0 = [V(vs[j * (nu + 1) + i]) for i in (0,) for j in range(nv + 1)]; r1 = [V(vs[j * (nu + 1) + nu]) for j in range(nv + 1)]
            c0 = [V(vs[i]) for i in range(nu + 1)]; c1 = [V(vs[nv * (nu + 1) + i]) for i in range(nu + 1)]
            for r_ in (r0, r1, c0, c1): m.tube([q + V((0, q.y * .05, .02)) for q in r_], .032, 8)
            for r_ in (r0, r1):
                for q in r_[::2]: m.ball(q + V((0, q.y * .07, -.07)), .036, 10, 8)
            m.obj('bt', nm, True)
    santa_hat((-.02, 0, .40), .27, M4=H, flop=.03 * sin(TAU * p))
    T = H @ tk[-1]
    return {'trunk': [T.x, T.z], 'back': [-.1, z0 + .75]}


def engine(p):
    gr = C('eng', (.02, .17, .085), .2, coat=.9); rd = C('engr', (.55, .015, .02), .25, coat=.8); bk = C('engb', (.02, .02, .024), .35, metal=.3)
    Mesh().tube([(-.35, 0, 1.15), (1.55, 0, 1.15)], .46, 32).obj('boiler', gr, True, bevel=.02)
    Mesh().tube([(1.52, 0, 1.15), (1.62, 0, 1.15)], [.48, .42], 32).lathe([(.14, 1.55), (.13, 1.95), (.26, 2.25), (.27, 2.36), (.2, 2.36)], 24, (1.2, 0, 0)).obj('front', bk, True)
    g = Mesh()
    for x in (.05, .55, 1.05, 1.5): g.tube([(x, .47 * cos(a / 32 * TAU), 1.15 + .47 * sin(a / 32 * TAU)) for a in range(33)], .018, 8)
    g.ball((.62, 0, 1.62), .19, 20, 14, scale=(1, 1, 1.1)).ball((.2, 0, 1.62), .13, 16, 12).ball((1.63, 0, 1.15), .09, 14, 10)
    g.tube([(1.2 + .27 * cos(a / 24 * TAU), .27 * sin(a / 24 * TAU), 2.36) for a in range(25)], .02, 8); g.obj('eg', GOLD(), True)
    Mesh().box((-.85, 0, 1.25), (1.05, 1.15, 1.15)).obj('cab', rd, bevel=.03)
    Mesh().box((-.85, 0, 2.02), (1.35, 1.4, .09)).obj('roof', bk, bevel=.03); Mesh().box((-.85, 0, 2.11), (1.3, 1.35, .12)).obj('rs', C('snowc', SNOW, .7, bump=.3, bscale=6), True, bevel=.05)
    Mesh().box((-.85, -.58, 1.48), (.62, .03, .48)).obj('w', emit('cabw', (1, .62, .25), 1.6)); Mesh().box((-.85, -.6, 1.48), (.05, .03, .5)).box((-.85, -.6, 1.2), (.75, .06, .05)).box((-.85, -.6, 1.75), (.75, .06, .05)).obj('wf', GOLD())
    Mesh().box((.1, 0, .62), (3.0, .85, .16)).obj('ch', bk, bevel=.02); Mesh().add([(1.6, -.45, .6), (1.6, .45, .6), (1.6, -.45, .12), (1.6, .45, .12), (2.05, 0, .10), (1.72, 0, .6)], [(0, 2, 4, 5), (5, 4, 3, 1), (0, 1, 3, 2), (2, 3, 4), (0, 5, 1)]).obj('cow', rd)
    Mesh().tube([(1.42, 0, 1.72), (1.66, 0, 1.72)], .13, 18).obj('hl', GOLD(), True); Mesh().ball((1.67, 0, 1.72), .10, 14, 10, scale=(.4, 1, 1)).obj('hlg', emit('hlg', (1, .85, .55), 5))
    wheels([(-.85, .36), (0, .36), (.8, .36), (1.4, .22)], p)
    a = p * TAU; c = [V((x + .2 * cos(a), -.52, .37 + .2 * sin(a))) for x in (-.85, 0, .8)]
    Mesh().tube(c, .035, 8).obj('rod', GOLD(), True)
    garl([(1.45, -.47, 1.22), (.6, -.47, 1.12), (-.3, -.47, 1.22)]); 
    Mesh().tube([(1.66, .22 * cos(t / 20 * TAU), 1.15 + .22 * sin(t / 20 * TAU)) for t in range(21)], .055, 8).obj('wr', C('wreath', (.02, .16, .05), .9, bump=.9, bscale=30), True)


def garl(pts):
    m = Mesh(); b = {}
    for i in range(24):
        t = i / 23 * (len(pts) - 1); j = min(len(pts) - 2, int(t)); q = V(pts[j]).lerp(V(pts[j + 1]), t - j) - V((0, .02, .10 * sin(pi * (t - j))))
        m.ball(q, .045, 7, 5)
        if i % 2: b.setdefault(i // 2 % 3, Mesh()).ball(q + V((0, -.045, 0)), .022, 8, 6)
    m.obj('gl', C('wreath', (.02, .16, .05), .9, bump=.9, bscale=30))
    for k, q in b.items(): q.obj('gb', emit(f'tb{k}', [(1, .1, .05), (1, .7, .2), (.15, .5, 1)][k], 4))


def wheels(ws, p):
    r_, g = Mesh(), Mesh()
    for x, r in ws:
        for y in (-.46, .46):
            r_.tube([(x, y - .05, r), (x, y + .05, r)], r, 28); g.tube([(x + r * .86 * cos(a / 28 * TAU), y - .06, r + r * .86 * sin(a / 28 * TAU)) for a in range(29)], .016, 6)
            for k in range(6): a = p * TAU + k * TAU / 6; g.tube([(x, y - .058, r), (x + r * .84 * cos(a), y - .058, r + r * .84 * sin(a))], .014, 6)
    r_.obj('wh', C('whl', (.45, .015, .02), .3, coat=.6), bevel=.01); g.obj('whg', GOLD(), True)


def coach(p, kind=0):
    col = [C('c0', (.52, .015, .02), .2, coat=.9), C('c1', (.03, .10, .36), .2, coat=.9), C('eng', (.02, .17, .085), .2, coat=.9)][kind]
    Mesh().box((0, 0, .60), (2.7, .95, .14)).tube([(-1.5, 0, .6), (1.5, 0, .6)], .04, 8).obj('b', C('engb', (.02, .02, .024), .35, metal=.3), bevel=.02)
    if kind < 2:
        Mesh().box((0, 0, 1.18), (2.55, 1.05, 1.05)).obj('c', col, bevel=.04)
        Mesh().box((0, 0, 1.76), (2.75, 1.25, .1)).obj('r', C('engb', (.02, .02, .024), .35, metal=.3), bevel=.03); Mesh().box((0, 0, 1.87), (2.7, 1.2, .16)).obj('rs', C('snowc', SNOW, .7, bump=.3, bscale=6), True, bevel=.07)
        w, f = Mesh(), Mesh()
        for x in (-.9, -.3, .3, .9):
            w.box((x, -.53, 1.32), (.42, .03, .46)); f.box((x, -.55, 1.32), (.03, .03, .48)).box((x, -.55, 1.07), (.5, .05, .04)).box((x, -.55, 1.57), (.5, .05, .04)).box((x - .23, -.55, 1.32), (.035, .04, .5)).box((x + .23, -.55, 1.32), (.035, .04, .5))
        w.obj('w', emit('cabw', (1, .62, .25), 1.6)); f.box((0, -.535, .86), (2.5, .03, .03)); f.obj('f', GOLD())
        garl([(-1.3, -.62, 1.74), (-.65, -.62, 1.74), (0, -.62, 1.74), (.65, -.62, 1.74), (1.3, -.62, 1.74)])
    else:
        Mesh().box((0, -.48, .85), (2.6, .05, .4)).box((0, .48, .85), (2.6, .05, .4)).box((-1.3, 0, .85), (.05, .95, .4)).box((1.3, 0, .85), (.05, .95, .4)).obj('t', col, bevel=.01)
        rr = random.Random(4); cs = [RED(), C('elfg', (.02, .30, .08), .75, sheen=.5), C('g2', (.05, .12, .45), .35, coat=.4), C('g3', (.8, .75, .62), .4), C('g5', (.75, .4, .08), .3, metal=.4)]
        for i, (x, z, s) in enumerate([(-1.0, 1.05, .55), (-.42, 1.02, .5), (.15, 1.08, .6), (.80, 1.05, .56), (-.72, 1.52, .42), (-.12, 1.56, .44), (.5, 1.56, .46), (.2, 1.96, .34), (-.4, 1.93, .32)]):
            M4 = Matrix.Translation((x, rr.uniform(-.12, .05), z)) @ Matrix.Rotation(rr.uniform(-.3, .3), 4, 'Z')
            Mesh().box((0, 0, 0), (s, s, s * .9), M4).obj('g', cs[i % 5], bevel=.012); Mesh().box((0, 0, 0), (s * .18, s * 1.02, s * .92), M4).box((0, 0, 0), (s * 1.02, s * .18, s * .92), M4).obj('gr', cs[3] if i % 5 != 3 else cs[0])
            bw = Mesh()
            for a in range(5): bw.ball(M4 @ V((s * .13 * cos(a * 1.257), s * .13 * sin(a * 1.257), s * .5)), s * .09, 8, 6)
            bw.obj('bw', cs[3] if i % 5 != 3 else cs[0], True)
    wheels([(-.85, .26), (.85, .26)], p)


def box_part(part):
    red = C('bigbox', (.60, .012, .022), .28, coat=.7); gold = GOLD()
    Rz = Matrix.Rotation(.5, 4, 'Z')
    if part == 'base':
        # hollow, so names can be thrown in
        walls = Mesh().box((0, 0, .02), (1, 1, .04), Rz); strips = Mesh()
        for s in (-1, 1):
            walls.box((s * .48, 0, .45), (.04, 1, .9), Rz).box((0, s * .48, .45), (.92, .04, .9), Rz)
            strips.box((s * .48, 0, .45), (.054, .17, .906), Rz).box((0, s * .48, .45), (.17, .054, .906), Rz)
        walls.obj('b', red, bevel=.008); strips.obj('r', gold, bevel=.004)
    else:
        Mesh().box((0, 0, .12), (1.09, 1.09, .24), Rz).obj('l', red, bevel=.015); Mesh().box((0, 0, .12), (.18, 1.1, .244), Rz).box((0, 0, .12), (1.104, .18, .248), Rz).obj('r', gold, bevel=.004)
        m = Mesh()
        for i in range(8):
            a = i * pi / 4 + .2; L = .30 if i % 2 else .38; w = .07
            m.tube([(0, 0, .25), (L * .55 * cos(a), L * .55 * sin(a), .25 + L * .95), (L * 1.1 * cos(a), L * 1.1 * sin(a), .25 + L * .55), (0, 0, .26)], [.012, w, w, .012], 10)
        m.ball((0, 0, .32), .085, 14, 10); m.obj('bow', gold, True, sub=2)


def parachute(p):
    cs = [RED(), C('pwh', (.88, .88, .88), .7)]
    for k in range(12):
        m = Mesh(); vs, fs = [], []
        for j in range(9):
            for i in range(5):
                a = (k + i / 4) / 12 * TAU; t = j / 8 * pi / 2; pf = 1 + .05 * sin(pi * i / 4) * (j / 8)
                vs.append((.72 * pf * sin(t) * cos(a), .72 * pf * sin(t) * sin(a), 1.25 + .52 * cos(t) - (.05 * sin(pi * i / 4) if j == 8 else 0) * -1))
        for j in range(8):
            for i in range(4): q = j * 5 + i; fs.append((q, q + 5, q + 6, q + 1))
        o = m.add(vs, fs).obj('p', cs[k % 2], True); so = o.modifiers.new('t', 'SOLIDIFY'); so.thickness = .01
    ln = Mesh()
    for k in range(12): a = k / 12 * TAU; ln.tube([(.72 * cos(a), .72 * sin(a), 1.25), (0, 0, .50)], .005, 4)
    ln.obj('l', C('cord', (.7, .65, .55), .8))
    R4 = Matrix.Rotation(.4, 4, 'Z')
    Mesh().box((0, 0, .22), (.46, .46, .44), R4).obj('g', C('elfg', (.02, .30, .08), .75, sheen=.5), bevel=.01); Mesh().box((0, 0, .22), (.09, .47, .45), R4).box((0, 0, .22), (.47, .09, .45), R4).ball((0, 0, .47), .09, 12, 8).obj('r', GOLD(), bevel=.003)


def snowman(p):
    sn = C('snowc2', SNOW, .7, bump=.35, bscale=9, sss=.3)
    Mesh().ball((0, 0, .5), .56, 30, 22).ball((0, 0, 1.22), .42, 30, 22).ball((0, 0, 1.80), .31, 30, 22).obj('s', sn, True)
    H = Matrix.Translation((0, 0, 1.80)) @ Matrix.Rotation(-pi / 2 * .72, 4, 'Z')
    Mesh().lathe([(0, .20), (.44, .20), (.44, .25), (.265, .26), (.255, .70), (0, .71)], 30, M=H).ball((.27, -.1, .07), .042, M=H).ball((.27, .1, .07), .042, M=H).ball((.40, 0, -.52), .045, M=H).ball((.42, 0, -.70), .045, M=H).obj('k', BLACK(), True, bevel=.01)
    m = Mesh()
    for t in np.linspace(-1, 1, 6): m.ball((.283 - .02 * t * t, .15 * t, -.10 - .045 * (1 - t * t)), .02, M=H)
    m.obj('mo', BLACK(), True); Mesh().tube([(.27, 0, .0), (.62, 0, -.03)], [.05, .004], 12, H).obj('n', C('carrot', (.85, .24, .03), .6), True)
    Mesh().tube([(.262 * cos(a / 24 * TAU), .262 * sin(a / 24 * TAU), .275) for a in range(25)], .035, 8, H).obj('hb', RED(), True)
    Mesh().tube([(.32 * cos(a / 24 * TAU), .32 * sin(a / 24 * TAU), -.24) for a in range(25)], .08, 12, H).tube([(.30, .13, -.24), (.42, .17, -.45), (.45, .18, -.78)], .07, 12, H).obj('sc', C('scarfg', (.02, .28, .10), .9, sheen=.6, bump=.6, bscale=80), True)
    w = .35 * sin(TAU * p); a = Mesh(); a.tube([(.36, 0, 1.30), (.70, -.05, 1.52), (.86 + w * .5, -.05, 1.95)], [.03, .024, .012], 8).tube([(.82 + w * .4, -.05, 1.82), (1.0 + w * .45, -.05, 1.98)], .011, 6).tube([(-.36, 0, 1.30), (-.75, -.05, 1.25), (-1.0, -.08, 1.02)], [.03, .024, .012], 8).tube([(-.85, -.06, 1.17), (-1.05, -.06, 1.22)], .011, 6)
    a.obj('a', C('stick', (.12, .065, .03), .9, bump=.6, bscale=20), True)


def ufo(p):
    Mesh().lathe([(0, .30), (.5, .32), (1.2, .45), (1.25, .5), (1.2, .55), (.55, .72), (.5, .74)], 48).obj('u', C('ufo', (.55, .58, .65), .18, metal=.9), True)
    Mesh().ball((0, 0, .70), .5, 28, 18, scale=(1, 1, .85)).obj('d', C('dome', (.08, .5, .3), .08, coat=1), True)
    k = int(p * 4 + .5)
    for c in range(3):
        m = Mesh()
        for i in range(c + (k % 3), 15 + c, 3): a = i / 15 * TAU; m.ball((1.13 * cos(a), 1.13 * sin(a), .455), .055, 10, 8)
        m.obj('l', emit(f'ul{c}', [(1, .1, .05), (.1, 1, .2), (1, .75, .2)][c], 5))
    santa_hat((0, 0, 1.02), .27)


# name: (fn(phase), frames, view yaw, [x0, x1, z0, z1] in metres, px per metre)
D = {
    'deer_fly':  (lambda p: deer(p, 'gallop'), 12, .30, (-1.15, 1.45, -.25, 2.55), 170),
    'deer_walk': (lambda p: deer(p, 'walk', harness=False), 12, .35, (-1.05, 1.35, -.08, 2.5), 160),
    'deer_graze': (lambda p: deer(0, 'stand', False, head=.5 - .5 * cos(pi * min(1, p * 1.15)), turn=0), 8, .35, (-1.05, 1.5, -.08, 2.5), 160),
    'deer_look': (lambda p: deer(0, 'stand', False, head=0, turn=1.05 * smoothstep(0, .9, p)), 8, .35, (-1.05, 1.35, -.08, 2.5), 160),
    'sleigh':    (sleigh, 8, .25, (-1.6, 1.65, -.02, 2.55), 230),
    'santa_tiptoe': (lambda p: person(p, 'santa', 'tiptoe', sack=True), 12, .45, (-1.15, .85, -.05, 1.85), 260),
    'santa_wave': (lambda p: person(p, 'santa', 'stand', wave=1), 8, .85, (-.85, .85, -.05, 1.9), 280),
    'elf_run':   (lambda p: person(p, 'elf', 'run'), 10, .5, (-.6, .6, -.05, 1.4), 280),
    'elf_wave':  (lambda p: person(p, 'elf', 'stand', wave=1), 8, 1.0, (-.65, .65, -.05, 1.4), 280),
    'nut_march': (lambda p: person(p, 'nut', 'march'), 10, .5, (-.6, .6, -.05, 1.75), 250),
    'ginger_run': (ginger, 10, .25, (-.7, .7, -.05, 1.4), 260),
    'penguin_walk': (penguin, 10, .5, (-.5, .5, -.05, 1.3), 280),
    'penguin_slide': (lambda p: penguin(0, True), 1, .4, (-.85, .85, -.05, .75), 280),
    'snowman':   (snowman, 8, 0, (-1.3, 1.3, -.08, 2.6), 200),
    'elephant_walk': (lambda p: elephant(p), 12, .42, (-1.5, 2.2, -.05, 2.75), 240),
    'elephant_trumpet': (lambda p: elephant(0, min(1, p * 1.15), False), 8, .42, (-1.5, 2.35, -.05, 3.15), 240),
    'engine':    (engine, 6, .10, (-1.6, 2.2, -.02, 2.5), 260),
    'coach0':    (lambda p: coach(p, 0), 6, .10, (-1.65, 1.65, -.02, 2.05), 260),
    'coach1':    (lambda p: coach(p, 1), 6, .10, (-1.65, 1.65, -.02, 2.05), 260),
    'coach2':    (lambda p: coach(p, 2), 6, .10, (-1.65, 1.65, -.02, 2.3), 260),
    'giftbox':   (lambda p: box_part('base'), 1, 0, (-.8, .8, -.35, 1.15), 640),
    'giftlid':   (lambda p: box_part('lid'), 1, 0, (-.9, .9, -.4, .95), 640),
    'parachute': (parachute, 1, 0, (-.85, .85, -.05, 1.9), 260),
    'ufo':       (ufo, 3, 0, (-1.4, 1.4, .1, 1.7), 200),
}


def setup():
    s = reset(); common._mats.clear()
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.62, .72, 1, 1); b.inputs[1].default_value = .55
    lamp('AREA', (-3.5, -5, 6), 430, (1, .93, .84), None, size=2.5, rot=(math.radians(48), 0, math.radians(-35)))
    lamp('AREA', (4, 3.5, 4.5), 420, (.72, .82, 1), None, size=2, rot=(math.radians(-55), 0, math.radians(-48) + pi))
    lamp('AREA', (4.5, -4, 1.5), 90, (1, .8, .6), None, size=3, rot=(math.radians(80), 0, math.radians(48)))
    return s


for name, (fn, nf, yaw, (x0, x1, z0, z1), ppm) in D.items():
    if ONLY and name not in ONLY: continue
    fw, fh = int(round((x1 - x0) * ppm)), int(round((z1 - z0) * ppm))
    cols = min(nf, max(1, 4096 // fw)); rows = -(-nf // cols)
    sheet = Image.new('RGBA', (cols * fw, rows * fh)); marks = []
    for i in range(nf):
        s = setup()
        keep = set(bpy.data.objects)
        mk = fn(i / nf)
        Rz = Matrix.Rotation(-yaw, 4, 'Z')
        for o in set(bpy.data.objects) - keep: o.matrix_world = Rz @ o.matrix_world
        c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = x1 - x0; o = bpy.data.objects.new('c', c)
        tilt = .16 if name.startswith('gift') else .07
        zc = (z0 + z1) / 2; o.location = ((x0 + x1) / 2, -12 * cos(tilt), zc + 12 * sin(tilt)); o.rotation_euler = (pi / 2 - tilt, 0, 0)
        s.collection.objects.link(o); s.camera = o
        s.render.resolution_x, s.render.resolution_y = fw, fh
        s.view_settings.view_transform = 'Standard'
        s.cycles.samples = 36; s.cycles.use_denoising = True; s.cycles.max_bounces = 4; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .04
        s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
        f = f'/tmp/spr_{name}.png'; s.render.filepath = f
        sys.stdout.flush(); bpy.ops.render.render(write_still=True)
        sheet.paste(Image.open(f), ((i % cols) * fw, (i // cols) * fh))
        if mk: marks.append({k: [round((v[0] * cos(yaw) - x0) / (x1 - x0), 4), round((z1 - v[1]) / (z1 - z0), 4)] for k, v in mk.items()})
    sheet.save(f'{OUT}/{name}.webp', quality=90, method=5, alpha_quality=95)
    json.dump({'n': nf, 'cols': cols, 'rows': rows, 'w': round(x1 - x0, 3), 'h': round(z1 - z0, 3), 'ox': round(-x0 / (x1 - x0), 4), 'oy': round(z1 / (z1 - z0), 4), **({'marks': marks} if marks else {})}, open(f'{OUT}/{name}.json', 'w'))
    print('SPRITE', name, flush=True)
