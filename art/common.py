"""Shared Blender helpers for the Christmas artwork (run with `pip install bpy`).

Every scene is one wide panorama in "wall inches": the camera is a window
VIEW_DIST inches in front of the wall, so an object's place in the picture is
also its place on the real wall of screens. Lights are rendered into separate
light groups, so the browser can blink, dim and recolour them live.
"""
import bpy, bmesh, math, json, os, random, sys, time
import numpy as np
from mathutils import Vector, Matrix, Euler

X0, X1, Y_TOP, Y_BOT = -76.0, 76.0, 19.0, -37.0
VIEW_DIST = 110.0
GROUPS = ['amb', 'l1', 'red', 'green', 'blue', 'gold', 'l2']


class Pano:
    def __init__(self, horizon, near, far, width=6144):
        self.hy, self.near, self.far = horizon, near, far
        self.w = width
        self.h = int(round(width * (Y_TOP - Y_BOT) / (X1 - X0) / 2) * 2)

    def project(self, p):
        """world -> (wall x, wall y, inches per metre, encoded depth)"""
        s = VIEW_DIST / p[1]
        return [round(p[0] * s, 3), round(self.hy + p[2] * s, 3), round(s, 4), round(self.enc(p[1]), 4)]

    def enc(self, d):
        return max(0.0, min(1.0, math.log(max(d, 1e-3) / self.near) / math.log(self.far / self.near)))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Raw'
    s.cycles.max_bounces = 5
    s.cycles.diffuse_bounces = 3
    s.cycles.glossy_bounces = 2
    s.cycles.transmission_bounces = 3
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.cycles.sample_clamp_indirect = 4
    s.cycles.use_light_tree = True
    return s


def camera(s, pano):
    c = bpy.data.cameras.new('cam')
    c.sensor_fit = 'HORIZONTAL'
    c.sensor_width = X1 - X0
    c.lens = VIEW_DIST
    c.shift_y = ((Y_TOP + Y_BOT) / 2 - pano.hy) / (X1 - X0)
    c.clip_start, c.clip_end = 0.05, 9000
    o = bpy.data.objects.new('cam', c)
    o.rotation_euler = (math.pi / 2, 0, 0)
    s.collection.objects.link(o)
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = pano.w, pano.h
    return o


# ---------------------------------------------------------------- materials
class N:
    """Tiny node-graph builder."""
    def __init__(self, mat):
        self.nt = mat.node_tree
        self.nt.nodes.clear()

    def new(self, kind, **kw):
        n = self.nt.nodes.new(kind)
        ins = kw.pop('i', {})
        for k, v in kw.items():
            setattr(n, k, v)
        for k, v in ins.items():
            self.set(n, k, v)
        return n

    def set(self, n, k, v):
        sock = n.inputs[k]
        if isinstance(v, bpy.types.NodeSocket):
            self.nt.links.new(v, sock)
        elif isinstance(v, bpy.types.Node):
            self.nt.links.new(v.outputs[0], sock)
        else:
            if isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == 'RGBA':
                v = (*v, 1)
            sock.default_value = v

    def math(self, op, a, b=0.0, clamp=False):
        n = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.set(n, 0, a); self.set(n, 1, b)
        return n.outputs[0]

    def mix(self, f, a, b):
        n = self.new('ShaderNodeMix', data_type='RGBA')
        self.set(n, 0, f); self.set(n, 6, a); self.set(n, 7, b)
        return n.outputs[2]

    def noise(self, scale, detail=4, co=None, rough=0.55):
        n = self.new('ShaderNodeTexNoise', i={'Scale': scale, 'Detail': detail, 'Roughness': rough})
        self.set(n, 'Vector', co if co is not None else self.new('ShaderNodeNewGeometry').outputs['Position'])
        return n.outputs[0]

    def ramp(self, f, a, b):
        n = self.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        self.set(n, 0, f); self.set(n, 1, a); self.set(n, 2, b)
        return n.outputs[0]

    def out(self, sh):
        o = self.new('ShaderNodeOutputMaterial')
        self.nt.links.new(sh.outputs[0] if isinstance(sh, bpy.types.Node) else sh, o.inputs[0])


SNOW = (0.86, 0.9, 0.97)
_mats = {}


def mat(name, color, rough=0.7, snow=None, bump=0.0, bscale=8.0, metal=0.0, sss=0.0, vary=0.0, planks=0.0,
        bricks=0.0, coat=0.0, sheen=0.0, obj=False, spec=0.4, color2=None, wood=False):
    """snow=(lo,hi): normal.z range over which snow covers the surface."""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = N(m)
    geo = n.new('ShaderNodeNewGeometry')
    pos = n.new('ShaderNodeTexCoord').outputs['Object'] if obj else geo.outputs['Position']
    col = (*color, 1)
    hgt = None
    if vary:
        dark = tuple(c * (1 - vary) for c in color)
        col = n.mix(n.ramp(n.noise(bscale * 0.35, 5, pos), 0.35, 0.65), dark, color2 or color)
    if wood:
        st = n.new('ShaderNodeMapping', i={'Vector': pos, 'Scale': (1.0, 14.0, 14.0)})
        g = n.noise(bscale, 6, st.outputs[0], 0.65)
        col = n.mix(n.ramp(g, 0.35, 0.68), tuple(c * 0.45 for c in color), color)
        hgt = g
    if planks:
        sep = n.new('ShaderNodeSeparateXYZ', i={0: pos})
        f = n.math('FRACT', n.math('DIVIDE', sep.outputs[2], planks))
        groove = n.ramp(f, 0.0, 0.12)
        col = n.mix(groove, tuple(c * 0.35 for c in color), col)
        hgt = n.math('ADD', groove, n.math('MULTIPLY', f, -0.5))
    if bricks:
        co = n.new('ShaderNodeTexCoord').outputs['UV']
        b = n.new('ShaderNodeTexBrick', i={'Vector': co, 'Scale': 1.0 / bricks, 'Color1': color, 'Color2': color2 or tuple(c * 0.6 for c in color),
                                           'Mortar': (0.32, 0.29, 0.27), 'Mortar Size': 0.018, 'Mortar Smooth': 0.3, 'Bias': 0.0,
                                           'Brick Width': 0.62, 'Row Height': 0.22})
        col = n.mix(n.math('MULTIPLY', n.noise(9, 6, pos), 0.55), b.outputs[0], tuple(c * 0.35 for c in color))
        hgt = n.math('ADD', n.math('MULTIPLY', b.outputs[1], -1.6), n.math('MULTIPLY', n.noise(40, 5, pos), 0.7))
    r = rough
    if snow:
        nz = n.new('ShaderNodeSeparateXYZ', i={0: geo.outputs['Normal']}).outputs[2]
        f = n.ramp(n.math('ADD', nz, n.math('MULTIPLY', n.math('SUBTRACT', n.noise(2.2, 4), 0.5), 0.6)), snow[0], snow[1])
        col = n.mix(f, col, SNOW)
        r = n.math('ADD', n.math('MULTIPLY', f, 0.75 - rough), rough)
    if bump and hgt is None:
        hgt = n.noise(bscale, 6, pos)
    p = n.new('ShaderNodeBsdfPrincipled', i={'Base Color': col, 'Roughness': r, 'Metallic': metal, 'Specular IOR Level': spec})
    if sss:
        n.set(p, 'Subsurface Weight', sss); n.set(p, 'Subsurface Radius', (0.5, 0.6, 0.8)); n.set(p, 'Subsurface Scale', 0.12)
    if coat:
        n.set(p, 'Coat Weight', coat); n.set(p, 'Coat Roughness', 0.08)
    if sheen:
        n.set(p, 'Sheen Weight', sheen); n.set(p, 'Sheen Roughness', 0.4)
    if hgt is not None:
        b = n.new('ShaderNodeBump', i={'Height': hgt, 'Strength': bump or 0.5, 'Distance': 0.05})
        n.set(p, 'Normal', b.outputs[0])
    n.out(p)
    _mats[name] = m
    return m


def emit(name, color, strength):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = N(m)
    n.out(n.new('ShaderNodeEmission', i={'Color': color, 'Strength': strength}))
    _mats[name] = m
    return m


# ----------------------------------------------------------------- geometry
def link(o, group=None):
    bpy.context.scene.collection.objects.link(o)
    if group:
        o.lightgroup = group
    return o


def obj(name, verts, faces, m, smooth=False, uvs=None, group=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.materials.append(m)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if uvs == 'box':
        box_uv(me)
    me.update()
    return link(bpy.data.objects.new(name, me), group)


def box_uv(me):
    uv = me.uv_layers.new(name='UVMap')
    me.update()
    for p in me.polygons:
        a = max(range(3), key=lambda i: abs(p.normal[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (c.y, c.z) if a == 0 else (c.x, c.z) if a == 1 else (c.x, c.y)


class Mesh:
    """Accumulates primitives, then becomes one object."""
    def __init__(self):
        self.v, self.f = [], []

    def add(self, v, f, M=None):
        k = len(self.v)
        self.v += [tuple(M @ Vector(p)) for p in v] if M is not None else [tuple(p) for p in v]
        self.f += [tuple(i + k for i in q) for q in f]
        return self

    def box(self, c, s, M=None, rot=None):
        x, y, z = (q / 2 for q in s)
        v = [Vector((a * x, b * y, d * z)) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]
        if rot:
            R = Euler(rot).to_matrix(); v = [R @ p for p in v]
        v = [p + Vector(c) for p in v]
        return self.add(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], M)

    def ball(self, c, r, seg=8, rings=5, M=None, scale=(1, 1, 1)):
        v, f = [], []
        for i in range(rings + 1):
            t = math.pi * i / rings
            for j in range(seg):
                a = 2 * math.pi * j / seg
                v.append((c[0] + r * scale[0] * math.sin(t) * math.cos(a), c[1] + r * scale[1] * math.sin(t) * math.sin(a), c[2] + r * scale[2] * math.cos(t)))
        for i in range(rings):
            for j in range(seg):
                a, b = i * seg + j, i * seg + (j + 1) % seg
                f.append((a, a + seg, b + seg, b))
        return self.add(v, f, M)

    def tube(self, pts, rad, seg=8, M=None, cap=True):
        """Tube through pts; rad is a number or a list."""
        pts = [Vector(p) for p in pts]
        n = len(pts)
        rs = rad if isinstance(rad, (list, tuple)) else [rad] * n
        v, f = [], []
        up = Vector((0, 0, 1))
        prev = None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
            if prev is None:
                a = d.cross(up if abs(d.z) < 0.95 else Vector((1, 0, 0))).normalized()
            else:
                a = (prev - d * prev.dot(d)).normalized()
            prev = a
            b = d.cross(a)
            for j in range(seg):
                t = 2 * math.pi * j / seg
                v.append(p + (a * math.cos(t) + b * math.sin(t)) * rs[i])
        for i in range(n - 1):
            for j in range(seg):
                a, b = i * seg + j, i * seg + (j + 1) % seg
                f.append((a, b, b + seg, a + seg))
        if cap:
            f.append(tuple(range(seg))[::-1])
            f.append(tuple((n - 1) * seg + j for j in range(seg)))
        return self.add(v, f, M)

    def lathe(self, prof, seg=24, c=(0, 0, 0), M=None):
        """prof: [(radius, z), ...]"""
        v = [(c[0] + r * math.cos(2 * math.pi * j / seg), c[1] + r * math.sin(2 * math.pi * j / seg), c[2] + z) for r, z in prof for j in range(seg)]
        f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(prof) - 1) for j in range(seg)]
        return self.add(v, f, M)

    def obj(self, name, m, smooth=False, uvs=None, group=None, bevel=0, sub=0):
        if not self.v:
            return None
        o = obj(name, self.v, self.f, m, smooth, uvs, group)
        if bevel:
            b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'
        if sub:
            q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = sub
        return o


def inst(o, loc, rot=0.0, scale=1.0):
    c = bpy.data.objects.new(o.name + '_i', o.data)
    c.location = loc
    c.rotation_euler = (0, 0, rot)
    c.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return link(c, o.lightgroup or None)


def lamp(kind, loc, energy, color, group, size=0.2, rot=None, angle=None):
    l = bpy.data.lights.new('l', kind)
    l.energy, l.color = energy, color
    if kind == 'POINT':
        l.shadow_soft_size = size
    if kind == 'SUN':
        l.angle = angle or 0.03
    if kind == 'AREA':
        l.size = size
    o = bpy.data.objects.new('l', l)
    o.location = loc
    if rot:
        o.rotation_euler = rot
    return link(o, group)


# ------------------------------------------------------------ numpy noise
def _hash(ix, iy, seed):
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 974711) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffff) / 65535.0


def vnoise(x, y, seed=0):
    x, y = np.asarray(x, float), np.asarray(y, float)
    ix, iy = np.floor(x), np.floor(y)
    fx, fy = x - ix, y - iy
    u, v = fx**3 * (fx * (fx * 6 - 15) + 10), fy**3 * (fy * (fy * 6 - 15) + 10)
    a, b = _hash(ix, iy, seed), _hash(ix + 1, iy, seed)
    c, d = _hash(ix, iy + 1, seed), _hash(ix + 1, iy + 1, seed)
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v


def fbm(x, y, oct=5, seed=0, ridged=False):
    s, a, t = 0, 1, 0
    for i in range(oct):
        q = vnoise(x * 2**i + i * 17.3, y * 2**i - i * 9.1, seed + i)
        s = s + a * ((1 - abs(2 * q - 1)) ** 2 if ridged else q)
        t += a; a *= 0.5
    return s / t


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def terrain(name, H, ds, m, spread=0.82, nx=500):
    """Fan-shaped grid covering the camera's view, rows at distances ds."""
    d = np.asarray(ds)[:, None]
    u = np.linspace(-spread, spread, nx)[None, :]
    X = d * u; Y = np.broadcast_to(d, X.shape)
    Z = H(X, Y)
    v = np.stack([X, Y, Z], -1).reshape(-1, 3)
    r, c = len(ds), nx
    i = np.arange((r - 1) * c).reshape(r - 1, c)[:, :-1].ravel()
    f = np.stack([i, i + 1, i + c + 1, i + c], 1)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
    me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f)) * 4)
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    me.update(calc_edges=True)
    me.materials.append(m)
    return link(bpy.data.objects.new(name, me))


# -------------------------------------------------------------------- pines
def pine(name, h=8.0, seed=1, needle=(0.035, 0.09, 0.05), snowy=(0.5, 1.0), dens=1.0, r0=0.3):
    """Conifer built from drooping branches with needle twigs."""
    rng = random.Random(seed)
    nm = mat('needle' + str(needle) + str(snowy), needle, 0.75, snow=snowy, vary=0.5, bscale=3)
    bark = mat('bark', (0.12, 0.075, 0.05), 0.9, snow=(0.5, 0.9), bump=0.6, bscale=14)
    tr, br = Mesh(), Mesh()
    tr.tube([(0, 0, -0.5), (0, 0, h * 0.5), (0, 0, h)], [h * 0.022, h * 0.013, 0.01], 8)
    z = h * 0.08
    while z < h * 0.965:
        f = 1 - z / h
        n = max(4, int((5 + 9 * f) * dens))
        L0 = h * r0 * (f ** 0.78) + 0.03
        a0 = rng.random() * 7
        for k in range(n):
            a = a0 + 2 * math.pi * k / n + rng.uniform(-.2, .2)
            L = L0 * rng.uniform(0.75, 1.12)
            zz = z + rng.uniform(-.5, .5) * h * 0.025
            ca, sa = math.cos(a), math.sin(a)
            droop = rng.uniform(.28, .5) * (0.5 + f)
            pts = []
            for q in range(6):
                t = q / 5
                rr = L * t
                pts.append(Vector((ca * rr, sa * rr, zz - droop * L * t + 0.28 * L * t * t)))
            side = Vector((-sa, ca, 0))
            tw = max(4, int(7 * L / (h * .12)))
            for q in range(tw):
                t = (q + 0.6) / tw
                i = min(4, int(t * 5)); u = t * 5 - i
                p = pts[i].lerp(pts[i + 1], u)
                dirn = (pts[i + 1] - pts[i]).normalized()
                wl = (L * 0.36 + h * .012) * (1 - t * 0.75) * rng.uniform(.8, 1.2)
                for sg in (-1, 1):
                    e = p + (side * sg * 0.85 + dirn * 0.75).normalized() * wl + Vector((0, 0, -0.16 * wl))
                    w = dirn * wl * 0.2
                    br.add([p - w, p + w, e + Vector((0, 0, 0)), p + Vector((0, 0, wl * 0.13))], [(0, 1, 2), (0, 2, 3), (1, 3, 2)])
            br.add([pts[4] - side * L * .05, pts[4] + side * L * .05, pts[5] + (pts[5] - pts[4]) * .6], [(0, 1, 2)])
        z += h * (0.022 + 0.03 * f) / dens
    a = tr.obj(name + '_t', bark, True)
    b = br.obj(name, nm)
    bpy.context.scene.collection.objects.unlink(a)
    bpy.context.scene.collection.objects.unlink(b)
    return a, b


def put_pine(p, loc, rot=0, scale=1.0):
    for o in p:
        inst(o, loc, rot, scale)


# ------------------------------------------------------------------- render
def lightgroups(s, groups=GROUPS):
    vl = s.view_layers[0]
    for g in groups:
        vl.lightgroups.add(name=g)


def render(s, out, samples, scale=100, border=None):
    """Render to <out>_<group>.exr (denoised per light group) plus depth."""
    vl = s.view_layers[0]
    s.render.resolution_percentage = scale
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.03
    s.cycles.use_denoising = False
    vl.use_pass_z = True
    vl.cycles.denoising_store_passes = True
    s.render.use_persistent_data = False
    if border:
        s.render.use_border = True
        s.render.use_crop_to_border = True
        s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = border
    s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    s.render.image_settings.color_depth = '16'
    s.render.filepath = out + '.exr'
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print('RENDER', round(time.time() - t, 1), 's', flush=True)
