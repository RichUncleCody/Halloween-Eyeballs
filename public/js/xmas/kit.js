// Helpers shared by the Christmas effects: walking lanes, flights, sparkles.
import { clamp, lerp, smooth, ramp, pulse, TAU, makeRng, noise1, fbm1 } from '../util.js';
export { clamp, lerp, smooth, ramp, pulse, TAU, makeRng, noise1, fbm1 };

export const GOLD = [1, .74, .28];

// World: what effects need to know about the wall and the current scene.
export class World {
  constructor() { this.rects = null; this.bounds = null; this.pos = 'C'; this.scene = 'village'; this.meta = null; this.light = [1, 1, 1]; }
  get rect() { return this.rects[this.pos]; }
  get outdoors() { return this.scene !== 'room'; }

  // One long journey over the whole wall: the front of the scene on the side
  // screens, further back (or up on the hearth) while crossing the big one.
  lane(x) {
    const { L, C, R } = this.rects;
    const a = (Math.min(L.x1, C.x0) + C.x0) / 2 - (L.x1 < C.x0 ? 0 : 0), b = (Math.max(R.x0, C.x1) + C.x1) / 2;
    const mid = x > a && x < b;
    const p = this.path(this.outdoors ? (mid ? 'mid' : 'front') : 'front', x);
    if (!this.outdoors && mid) return { y: -15.7, depth: .60, mid };
    let y = p[1];
    // Keep feet on screen when a screen shows a different slice of the scene.
    const r = mid ? C : x < 0 ? L : R;
    if (y < r.y0 + .6 || y > r.y1 - r.h * .35) y = r.y0 + .9;
    return { y, depth: this.outdoors ? p[3] : -1, mid };
  }

  path(name, x) {
    const pts = this.meta?.paths?.[name];
    if (!pts) return [x, -14, 1, -1];
    let i = 0;
    while (i < pts.length - 2 && pts[i + 1][0] < x) i++;
    const a = pts[i], b = pts[i + 1], t = (x - a[0]) / (b[0] - a[0] || 1);
    return a.map((v, k) => (k === 0 ? x : v + (b[k] - v) * clamp(t)));
  }

  // An arch through the middle of the side screens and high over the centre.
  arch(x, lift = .22) {
    const { L, C, R } = this.rects, side = x < 0 ? L : R;
    const sx = Math.abs((side.x0 + side.x1) / 2) || 1, sy = (side.y0 + side.y1) / 2, top = (C.y0 + C.y1) / 2 + C.h * lift;
    return top - (top - sy) * Math.min(2.6, (x / sx) ** 2);
  }
}

// Draw something walking at x. h: height in inches on the side screens.
export function walker(S, W, name, x, h, frame, o = {}) {
  const l = W.lane(x), m = S.sprite(name).meta;
  if (!m) return null;
  const s = (h * (l.mid ? (o.midScale ?? 1.15) : 1)) / m.h;
  S.draw(name, frame, x, l.y + (o.dy || 0) * s, s, { light: W.light, depth: l.depth, ...o });
  return { ...l, s };
}

export function sparkle(S, x, y, size, c, a, o = {}) { S.dot(x, y, size, c[0], c[1], c[2], a, { shape: 1, ...o }); }
export function glow(S, x, y, size, c, a, o = {}) { S.dot(x, y, size, c[0], c[1], c[2], a, { shape: 0, ...o }); }
export function line(S, x0, y0, x1, y1, w, c, a, o = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1e-3;
  S.dot((x0 + x1) / 2, (y0 + y1) / 2, L, c[0], c[1], c[2], a, { shape: 2, add: 0, rot: Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2, sq: w / L, ...o });
}

// Santa's team along a flight path at(t) -> [x, y]. s: inches per metre.
export function team(S, W, t, at, s, { depth = -1, light = [1, 1, 1], mix = null, trail = 1, rows = 4, over = false } = {}) {
  const [x, y] = at(t), [x2, y2] = at(t + .05);
  const v = Math.hypot(x2 - x, y2 - y) / .05 || 1, dir = x2 >= x ? 1 : -1;
  const tilt = (tt) => { const a = at(tt), b = at(tt + .06); return Math.atan2((b[1] - a[1]) * dir, Math.abs(b[0] - a[0])); };
  const o = { depth, light, mix, flip: dir < 0, over };
  // magic dust
  if (trail) for (let k = 0; k < 170 * trail; k++) {
    const age = k * .028 + ((t * 35.7) % 1) * .028, id = Math.floor((t - age) / .028 + .5);
    const r = makeRng(id * 7919 + 13), q = at(t - age), f = 1 - k / (170 * trail);
    const px = q[0] - dir * s * r.range(.2, 2) + r.range(-1, 1) * s * .35 * (1 + age * .6), py = q[1] + s * r.range(.05, .8) - age * age * s * .12 + r.range(-1, 1) * s * .3 * age;
    const tw = .5 + .5 * Math.sin(t * 9 + r.next() * 40);
    sparkle(S, px, py, s * r.range(.18, .6) * (0.5 + f * .5), r.chance(.7) ? GOLD : [.8, .9, 1], f * f * tw * 1.1, { depth });
  }
  const step = 2.25 * s;
  let prev = [x + dir * s * 1.0, y + s * 1.0];
  const spots = [];
  for (let i = 0; i <= rows; i++) {
    const dt = (step * (i + .98) + s * .55) / v, q = at(t + dt);
    spots.push([i, q[0], q[1] + s * .25 + Math.sin(t * 5 - i) * s * .05, tilt(t + dt)]);
  }
  for (const [i, dx, dy] of spots) {
    const nx = dx + dir * s * .1, ny = dy + s * 1.15;
    if (!mix) line(S, prev[0], prev[1], nx, ny, s * .035, [.35, .12, .04], .9, { depth });
    prev = [nx, ny];
  }
  for (const [i, dx, dy, r] of spots.reverse()) {
    const lead = i === rows, ph = t * 15 + i * 3;
    if (!lead) S.draw('deer_fly', ph + 4, dx - dir * s * .28, dy + s * .22, s * .97, { ...o, rot: r, light: light.map((q) => q * .8) });
    S.draw('deer_fly', ph, dx, dy, s, { ...o, rot: r });
    if (lead) {
      const a = r * dir, nx = dx + dir * s * (1.35 * Math.cos(r) - 1.24 * Math.sin(r) * dir), ny = dy + s * (1.24 * Math.cos(r) + 1.35 * Math.sin(r) * dir);
      glow(S, nx, ny, s * 2.2, [1, .06, .03], .75 + .2 * Math.sin(t * 6), { depth }); glow(S, nx, ny, s * .32, [1, .5, .4], 1, { depth });
    }
  }
  S.draw('sleigh', t * 7, x, y, s, { ...o, rot: tilt(t) });
}

// Words spelled out in light bulbs, sized to fit a rectangle.
const wordCache = new Map();
export function bulbText(text, rect, font = '700 200px Xmas') {
  const key = `${text}|${rect.w.toFixed(1)}|${rect.h.toFixed(1)}|${font}`;
  if (wordCache.has(key)) return wordCache.get(key);
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  g.font = font;
  const tw = Math.max(1, g.measureText(text).width);
  c.width = Math.ceil(tw + 60); c.height = 280;
  g.font = font; g.textBaseline = 'alphabetic'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.fillStyle = '#fff';
  g.strokeText(text, 30, 205); g.fillText(text, 30, 205);
  const k = Math.min((rect.w * .86) / tw, (rect.h * .62) / 170), d = g.getImageData(0, 0, c.width, c.height).data;
  const pts = [], step = clamp(Math.sqrt((tw * 170 * .42) / 620), 6.2, 12);
  let row = 0;
  for (let y = step / 2; y < 280; y += step * .87, row++) for (let x = (row % 2) * step / 2; x < c.width; x += step) {
    if (d[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] > 150) pts.push([(x - c.width / 2) * k, (140 - y) * k]);
  }
  const out = { pts, size: step * k };
  if (document.fonts?.check?.(font) !== false) { if (wordCache.size > 40) wordCache.clear(); wordCache.set(key, out); }
  return out;
}
