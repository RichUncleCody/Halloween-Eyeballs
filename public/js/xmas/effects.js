// The Christmas events. Each entry is (api) => ({ frame(t, S, env), overlay(g, t) }).
// frame() queues sprites and particles and adjusts the lighting in env. Every
// position is a function of the seed and the time, so all screens agree.

import { clamp, lerp, smooth, ramp, pulse, TAU, makeRng, noise1, GOLD, walker, sparkle, glow, line, team, bulbText } from './kit.js';

const PI = Math.PI;
const WHITE = [1, .97, .92];
const cyc = (dist, per) => dist / per;

function smoke(S, x, y, t, k, o = {}) {
  // Puffs left behind by a moving chimney: x, y may be functions of time.
  for (let i = 0; i < (o.n || 16); i++) {
    const per = .16, age = i * per + (t % per), id = Math.floor(t / per) - i, r = makeRng(id * 31 + 7), tb = t - age;
    const px = typeof x === 'function' ? x(tb) : x, py = typeof y === 'function' ? y(tb) : y;
    const a = .42 * (1 - i / (o.n || 16)) * smooth(age / .15);
    glow(S, px + r.range(-.2, .2) * k + (o.wind || 0) * age, py + age * k * .85 + r.range(-.1, .1) * k, k * (.55 + age * .85), [.62, .66, .74], a, { add: 0, depth: o.depth ?? -1 });
  }
}

const CARS = [['engine', 0], ['coach2', 3.7], ['coach0', 7.1], ['coach1', 10.5], ['coach0', 13.9]];
function train(S, W, x, s, t, dir, posOf, o = {}) {
  // posOf(x) -> { y, rot, depth }
  for (const [name, off] of [...CARS].reverse()) {
    const cx = x - dir * off * s, p = posOf(cx);
    S.draw(name, (Math.abs(x) * dir * .5 + 600) / s * 1.4, cx, p.y, s * (p.k || 1), { flip: dir < 0, rot: p.rot || 0, depth: p.depth ?? -1, light: o.light || W.light });
    if (off) glow(S, cx, p.y + s * 1.3, s * 3.4, [1, .55, .18], .22, { depth: p.depth ?? -1 });
  }
  const p = posOf(x), c = Math.cos(p.rot || 0);
  const hx = x + dir * 1.75 * s * c, hy = p.y + 1.72 * s + dir * Math.sin(p.rot || 0) * s * 1.6;
  glow(S, hx, hy, s * 1.6, [1, .86, .55], .9, { depth: p.depth ?? -1 });
  for (let i = 1; i < 9; i++) glow(S, hx + dir * i * s * .75, hy - i * s * .06, s * (.7 + i * .42), [1, .82, .5], .13 * (1 - i / 9), { depth: p.depth ?? -1 });
}

// A burst of paper confetti from (x, y).
export function confetti(S, seed, t, x, y, n, power, floor, colors = [[1, .1, .12], [.1, .75, .2], [1, .75, .2], [.95, .95, 1], [.15, .4, 1]]) {
  const r = makeRng(seed);
  for (let i = 0; i < n; i++) {
    const a = r.range(.12, PI - .12), v = power * r.range(.35, 1), g = r.range(9, 15), sp = r.range(2, 9), ph = r.next() * TAU, c = r.pick(colors), sz = r.range(.35, .75), dl = r.range(0, .15);
    const u = t - dl; if (u < 0) continue;
    const k = 1.1, e = (1 - Math.exp(-k * u)) / k;
    const px = x + Math.cos(a) * v * e + Math.sin(u * 2 + ph) * .8, py = y + (Math.sin(a) * v + g / k) * e - (g / k) * u;
    if (py < floor) continue;
    S.dot(px, py, sz, c[0] * .8, c[1] * .8, c[2] * .8, clamp(9 - u), { shape: 2, add: 0, rot: ph + u * sp * .6, sq: .25 + .75 * Math.abs(Math.cos(u * sp + ph)) });
  }
}

export function firework(S, env, seed, t, x, y, R) {
  const r = makeRng(seed), pal = r.pick([[1, .25, .15], [.2, 1, .35], [.35, .55, 1], [1, .75, .25], [1, .35, .8], [.95, .95, 1]]), pal2 = r.pick([pal, [1, .85, .5], [1, 1, 1]]);
  if (t < 0) { const u = t + 1; if (u > 0) for (let i = 0; i < 9; i++) glow(S, x + Math.sin((u - i * .03) * 9) * .2, y - (1 - smooth(u - i * .035)) * R * 3.2, .5, [1, .7, .3], .8 * (1 - i / 9)); return; }
  if (t > 2.6) return;
  const n = 64, e = 1 - Math.exp(-3.2 * t), fade = 1 - ramp(t, .9, 2.6);
  for (let i = 0; i < n; i++) {
    const a = r.next() * TAU, z = r.range(-1, 1), q = Math.sqrt(1 - z * z), sp = r.range(.85, 1.05);
    for (let k = 0; k < 3; k++) {
      const ek = 1 - Math.exp(-3.2 * Math.max(0, t - k * .05));
      const tw = t > 1.2 ? .4 + .6 * Math.sin(t * 40 + i * 9) : 1;
      glow(S, x + Math.cos(a) * q * R * ek * sp, y + z * R * ek * sp - .9 * t * t * R * .16, R * .075 * (1 - k * .25), i % 3 ? pal : pal2, fade * tw * (1 - k * .32) * 1.3);
    }
  }
  if (t < .25) glow(S, x, y, R * 2.4 * (1 - t), [1, .95, .85], (1 - t * 4) * .7);
  for (let i = 0; i < 3; i++) env.flash[i] += pal[i] * Math.exp(-t * 3) * .7;
}

function eyePair(S, x, y, r, look, open, o = {}) {
  for (const s of [-1, 1]) {
    const cx = x + s * r * 1.18, d = { shape: 3, add: 0, rot: PI / 2, depth: o.depth ?? -1 };
    const sq = Math.max(.02, open);
    S.dot(cx, y, r * 2, .85, .80, .68, 1, { ...d, sq });
    if (open > .25) {
      const ix = cx + look[0] * r * .42, iy = y + look[1] * r * .35 * open;
      S.dot(ix, iy, r * 1.12, .95, .42, .05, 1, { ...d, sq: Math.min(1, sq * 1.3) }); S.dot(ix, iy, r * .6, .005, .004, .004, 1, { ...d, sq: Math.min(1, sq * 1.6) });
      S.dot(ix - r * .16, iy + r * .2, r * .2, 1, 1, 1, .9, d);
    }
    glow(S, cx, y, r * 5, [1, .5, .1], .16 * open, { depth: o.depth ?? -1 });
  }
}

function parade(name, { n, gap, h, speed, stride, fps = 0, bounce = 0, midScale }) {
  return (api) => {
    const W = api.world, dir = api.rng.sign(), hs = Array.from({ length: n }, () => api.rng.range(.9, 1.1));
    return { frame(t, S) {
      const { x0, x1 } = W.bounds, span = x1 - x0 + 16 + n * gap, v = Math.max(speed, span / (api.dur - .5));
      for (let i = 0; i < n; i++) {
        const d = t * v - i * gap - 6, x = dir > 0 ? x0 + d : x1 - d;
        if (d < -8 || x < x0 - 12 || x > x1 + 12) continue;
        walker(S, W, name, x, h * hs[i], fps ? t * fps + i * 3 : cyc(d, stride * h) * (S.sprite(name).meta?.per || S.sprite(name).meta?.n || 1) + i, { flip: dir < 0, dy: bounce * Math.abs(Math.sin(t * 6 + i)), midScale });
      }
    } };
  };
}

export function daysToChristmas(ms) {
  const d = new Date(ms), day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  let x = new Date(d.getFullYear(), 11, 25);
  if (day > x) x = new Date(d.getFullYear() + 1, 11, 25);
  return Math.round((x - day) / 864e5);
}

function words(api, list) {
  const W = api.world, idx = { L: 0, C: 1, R: 2 }, seed = api.seed;
  return { frame(t, S, env) {
    const w = api.env(t, .8, 1.2);
    env.dimAll(1 - .72 * w); env.strings *= 1 - .3 * w;
    const text = String(list[idx[W.pos]] || ''), r = W.rect;
    if (!text) return;
    const { pts, size } = bulbText(text, r), cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, start = .5 + idx[W.pos] * 1.1;
    for (let i = 0; i < pts.length; i++) {
      const [px, py] = pts[i], on = ramp(t, start + (px / r.w + .5) * .9, start + (px / r.w + .5) * .9 + .12) * api.env(t, .1, .9);
      if (on <= 0) continue;
      const c = env.colors[(Math.floor((px / r.w + .5) * 5 - t * .8) % 4 + 4) % 4], tw = t > start + 2.4 ? .62 + .5 * Math.sin(t * 5 - px * .6 + (seed % 7)) : 1;
      S.dot(cx + px, cy + py, size * .84, c[0] * .9 + .1, c[1] * .9 + .1, c[2] * .9 + .1, on, { shape: 3, add: 0 });
      glow(S, cx + px, cy + py, size * 2.1, c, on * .20 * tw); glow(S, cx + px, cy + py + size * .1, size * .42, WHITE, on * tw * .5);
    }
  } };
}

export const EFFECTS = {
  santa(api) {
    const W = api.world, dir = api.rng.sign(), wob = api.rng.range(0, 9);
    const f1 = (t) => { const x = (-118 + t * 21) * dir; return [x, W.arch(x) + Math.sin(t * 1.3 + wob) * 1.1 - 2.4]; };
    const f2 = (t) => { const u = t - 14.5, x = (78 - u * 11.5) * dir; return [x, 11.5 + Math.sin(u * .5) * 1.5 - (x * x) * .0012]; };
    return { frame(t, S, env) {
      if (t < 13.5) team(S, W, t, f1, 2.5, { light: W.light.map((v) => v * 1.25 + .12) });
      if (t > 14) team(S, W, t, f2, .62, { depth: .93, light: W.light, trail: .8 });
      env.sparkle *= 1.2;
    } };
  },

  moonride(api) {
    const W = api.world, dir = api.rng.sign();
    return { frame(t, S, env) {
      const w = api.env(t, 3, 3), C = W.rects.C, sq = W.scene === 'market', R = C.h * (sq ? .2 : .29), mx = lerp(C.x0, C.x1, sq ? .25 : .5); // beside the market's tall tree
      env.moon = [lerp(env.moon[0], mx, w), lerp(env.moon[1], C.y1 - R * 1.12, w)]; env.moonR = lerp(env.moonR, R, w); env.snow *= 1 - .7 * w; env.fog *= 1 - .8 * w;
      const at = (q) => { const x = (-64 + (q - 3.2) * 11) * dir; return [x, C.y1 - R * 1.25 + Math.sin(x * .06) * (sq ? .8 : 1.8) * dir]; };
      if (t > 1) team(S, W, t, at, 1.0, { depth: .99, light: [.02, .025, .05], mix: [.008, .010, .022, .93], trail: .7 });
    } };
  },

  express(api) {
    const W = api.world, dir = api.rng.sign();
    return { frame(t, S, env) {
      const { x0, x1 } = W.bounds, s1 = 2.75;
      const v1 = (x1 - x0 + 60) / 13, X1 = (q) => (dir > 0 ? x0 - 8 + q * v1 : x1 + 8 - q * v1);
      if (t < 14) {
        const P = (x) => { const p = W.path('train', x), r = x < 0 ? W.rects.L : W.rects.R, low = p[1] < r.y0 || p[1] > r.y1; return { y: low ? r.y0 + .4 : p[1] + .3, depth: p[3] - .01 }; };
        train(S, W, X1(t), s1, t, dir, P);
        smoke(S, (q) => X1(q) + dir * 1.2 * s1, (q) => P(X1(q)).y + 2.4 * s1, t, s1 * .8, { n: 22 });
      }
      // ...and back again, by air.
      if (t > 13.5) {
        const u = t - 14, back = -dir, X2 = (q) => (back > 0 ? x0 - 18 + q * 13.5 : x1 + 18 - q * 13.5), s2 = 2.3, L = env.spr.map((q) => q * 1.2 + .1);
        const y = (x) => W.arch(x, .12) + Math.sin(x * .11) * 1.6 - 2;
        const P = (x) => ({ y: y(x), rot: Math.atan2(y(x + .5) - y(x - .5), 1) * 1 });
        const P2 = (x) => { const p = P(x); return { ...p, rot: Math.atan2(y(x + .6) - y(x - .6), 1.2) * back }; };
        for (let k = 0; k < 230; k++) {
          const r = makeRng(Math.floor(u * 40) - k + 9000), x = X2(u - k * .025) - back * s2 * r.range(0, 14), f = 1 - k / 230;
          sparkle(S, x, y(x) - r.range(0, 1.2) * s2 * .6 - k * .012, s2 * r.range(.12, .5), r.chance(.6) ? GOLD : [.6, .85, 1], f * (.4 + .6 * Math.sin(t * 8 + k)) * .9);
        }
        train(S, W, X2(u), s2, t, back, (x) => { const p = P2(x); return { ...p, rot: p.rot }; }, { light: L });
        smoke(S, (q) => X2(q) + back * 1.2 * s2, (q) => y(X2(q)) + 2.4 * s2, u, s2 * .7, { n: 18 });
      }
    } };
  },

  herd(api) {
    const W = api.world, dir = api.rng.sign(), C = W.rects.C;
    const herd = Array.from({ length: 9 }, (_, i) => ({ stop: i < 5 ? lerp(C.x0 + 6, C.x1 - 6, (i + .5) / 5) + api.rng.range(-2, 2) : 0, side: i >= 5 ? (i % 2 ? 'L' : 'R') : null, k: api.rng.range(.16, .84), d: api.rng.range(0, 2.4), h: api.rng.range(.86, 1.08), look: api.rng.range(10.5, 12), lookT: api.rng.chance(.75) }));
    return { frame(t, S) {
      for (const a of [...herd].sort((p, q) => p.h - q.h)) {
        const r = a.side ? W.rects[a.side] : C, target = a.side ? lerp(r.x0, r.x1, a.k) : a.stop, h = (a.side ? r.h * .46 : C.h * .235) * a.h;
        const from = a.side ? (dir > 0 ? r.x0 : r.x1) - dir * h : (dir > 0 ? C.x0 : C.x1) - dir * h, to = a.side ? (dir > 0 ? r.x1 : r.x0) + dir * h * 1.2 : (dir > 0 ? C.x1 : C.x0) + dir * h * 1.2;
        const v = h * .40, t1 = Math.abs(target - from) / v, T0 = a.d, leave = 17 + a.d * .7;
        let x, name = 'deer_walk', fr = 0;
        if (t < T0) continue;
        const u = t - T0;
        if (u < t1) { x = from + dir * v * u; fr = u * v / (h * .45) * 12; } else if (t < leave) {
          x = target;
          if (a.lookT && t > a.look && t < leave - .8) { name = 'deer_look'; fr = Math.min(7, Math.max(0, Math.min((t - a.look) * 14, (leave - .8 - t) * 14))); } else { name = 'deer_graze'; const g = Math.min(u - t1, (a.lookT ? a.look : leave) - t); fr = clamp(g * 6, 0, 7) - (g > 1.6 ? Math.max(0, Math.sin(t * 1.4 + a.k * 9)) * 1.4 : 0); }
        } else { const q = t - leave; x = target + dir * v * 1.15 * q; fr = q * v * 1.15 / (h * .45) * 12; if ((x - to) * dir > 0) continue; }
        const l = W.lane(x), m = S.sprite(name).meta; if (!m) continue;
        const y = a.side ? l.y : l.y - (a.h - .97) * 9 - (W.scene === 'forest' ? C.h * .085 : 0); // in the forest, on this side of the lake
        S.draw(name, fr, x, y, h / 2.58, { flip: dir < 0, depth: a.side || W.scene !== 'forest' ? l.depth - .004 : l.depth - .12, light: W.light });
        glow(S, x, y + .1, h * .9, [.01, .015, .04], .28, { add: 0, depth: a.side || W.scene !== 'forest' ? l.depth : l.depth - .12, rot: PI / 2, sq: .12 });
      }
    } };
  },

  aurora(api) { return { frame(t, S, env) { const w = api.env(t, 5, 6); env.aurora = lerp(env.aurora, 1.5, w); env.snow *= 1 - .8 * w; env.fog *= 1 - .7 * w; env.ambK *= 1 - .25 * w; env.strings *= 1 - .35 * w; } }; },

  snowfight(api) {
    const W = api.world, R = api.rng, balls = [];
    let t0 = 2;
    while (t0 < api.dur - 4) { balls.push({ t: t0, from: R.chance(.5) ? 'L' : 'R', T: R.range(1.3, 1.7), hit: R.chance(.45), hx: R.range(.15, .85), hy: R.range(.25, .8), top: R.range(.55, .95), seed: R.int(1, 1e6) }); t0 += R.range(.5, 1.3) * (t0 > 11 ? .55 : 1); }
    const splat = (S, x, y, u, k, seed) => {
      const r = makeRng(seed), f = 1 - ramp(u, 3.2, 5.5); if (f <= 0) return;
      for (let i = 0; i < 26; i++) { const a = r.next() * TAU, d = k * r.next() ** .7 * 1.25, z = k * r.range(.25, .85) * (1 - .45 * d / k / 1.25), dr = u * u * .05 * r.range(0, 1) * k; S.dot(x + Math.cos(a) * d * Math.min(1, u * 14), y + Math.sin(a) * d * Math.min(1, u * 14) - dr, z, .62, .70, .84, f * .95, { shape: 3, add: 0 }); }
      for (let i = 0; i < 12; i++) { const a = r.next() * TAU, v = r.range(4, 14) * k * .4; S.dot(x + Math.cos(a) * v * u, y + Math.sin(a) * v * u - 12 * u * u, k * .2, .8, .86, .96, clamp(1 - u * 1.2), { shape: 3, add: 0 }); }
    };
    return { frame(t, S) {
      const elf = (e) => { const r = W.rects[e], inn = e === 'L' ? .60 : .40; return [lerp(r.x0, r.x1, inn), r.y0 + .3, r.h * .60]; };
      const w = api.env(t, 1, 1);
      for (const e of ['L', 'R']) {
        const [x, y, h] = elf(e), next = balls.find((b) => b.from === e && t < b.t + .35 && t > b.t - .5), duck = balls.find((b) => b.from !== e && !b.hit && t > b.t + b.T - .3 && t < b.t + b.T + .5);
        const m = S.sprite('elf_wave').meta; if (!m) continue;
        S.draw('elf_wave', next ? 4 + (t - next.t + .5) * 9 : t * 3, x, y - h * (1.3 * (1 - w) + (duck ? .32 : 0)), h / m.h, { flip: e === 'R', light: W.light.map((v) => v * 1.15) });
      }
      for (const b of balls) {
        const u = t - b.t; if (u < 0) continue;
        const [ax, ay, ah] = elf(b.from), [bx, by, bh] = elf(b.from === 'L' ? 'R' : 'L'), C = W.rects.C;
        const y0 = ay + ah * .8, y1 = b.hit ? lerp(C.y0, C.y1, b.hy) : by + bh * .62, xe = b.hit ? lerp(C.x0, C.x1, b.hx) : bx, T = b.hit ? b.T * .7 : b.T;
        if (u < T) {
          const q = u / T, pk = lerp(C.y0, C.y1, b.top), x = lerp(ax, xe, q), y = b.hit ? lerp(y0, y1, q) + Math.sin(q * PI) * 7 : (1 - q) ** 2 * y0 + 2 * q * (1 - q) * (2 * pk - (y0 + y1) / 2) + q * q * y1;
          const k = (b.hit ? 1 + q * q * 1.6 : 1) * 1.5;
          S.dot(x, y, k, .72, .80, .94, 1, { shape: 3, add: 0 }); S.dot(x - k * .13, y + k * .14, k * .55, .95, .97, 1, .7, { shape: 0, add: 0 });
        } else splat(S, xe, y1, u - T, b.hit ? 3.1 : 1.8, b.seed);
      }
    } };
  },

  blizzard(api) {
    const W = api.world, R = api.rng, eyesX = R.range(.3, .7);
    return { frame(t, S, env) {
      const w = pulse(t, 0, 4, 16, 21), out = ramp(t, 7.2, 7.4) * (1 - ramp(t, 16, 16.2));
      env.snow = lerp(env.snow, 1.6, w); env.wind = lerp(env.wind, 1.5, w); env.fog = lerp(env.fog, 1.25, w); env.ambK *= 1 - .35 * w;
      const fl = t > 5.6 && t < 7.3 ? (noise1(t * 13, api.seed) > -.1 ? 1 : .15) : 1;
      const k = fl * (1 - out); env.strings *= k; env.l1K *= k; env.l2K *= k;
      if (t > 9 && t < 15.5) { const C = W.rects.C, b = Math.abs(((t - 9) % 2.7) - 2.4) < .1 ? 0 : 1, a = pulse(t, 9, 10, 14.6, 15.4) * b, x = lerp(C.x0, C.x1, eyesX) + Math.sin(t * .5) * 2, y = C.y0 + C.h * .32; for (const s of [-1, 1]) { glow(S, x + s * .85, y, 2.8, [.4, .8, 1], a * .5); glow(S, x + s * .85, y, .75, [.85, .97, 1], a); } }
      // power comes back in a ripple along the street
      if (t > 16) { env.chaseAmt = Math.max(env.chaseAmt, 1 - ramp(t, 17, 20)); env.chase = t * 9; }
    } };
  },

  fireworks(api) {
    const W = api.world, R = api.rng, list = [], C = W.rects.C;
    for (let t = 1.2; t < api.dur - 3; t += R.range(.35, 1.1) * (t > api.dur - 9 ? .4 : 1)) { const e = R.chance(.62) ? 'C' : R.pick(['L', 'R']), r = W.rects[e]; list.push([t, lerp(r.x0, r.x1, R.range(.12, .88)), e === 'C' ? lerp(r.y0, r.y1, R.range(.66, .92)) : lerp(r.y0, r.y1, R.range(.7, .95)), (e === 'C' ? C.h * .22 : r.h * .3) * R.range(.7, 1.15), R.int(1, 1e7)]); }
    return { frame(t, S, env) { env.ambK *= .8; env.snow *= .5; for (const [a, x, y, r, s] of list) if (t > a - 1 && t < a + 2.7) firework(S, env, s, t - a, x, y, r); } };
  },

  penguins: parade('penguin_walk', { n: 11, gap: 7, h: 6.4, speed: 8, stride: .5, fps: 13 }),
  nutmarch: parade('nut_march', { n: 9, gap: 8.5, h: 8, speed: 8, stride: .5, fps: 11 }),

  giftdrop(api) {
    const W = api.world, R = api.rng, list = [], { L, C } = W.rects;
    for (let i = 0; i < 20; i++) { const e = i % 5 < 3 ? 'C' : i % 5 === 3 ? 'L' : 'R', r = W.rects[e]; list.push({ e, x: lerp(r.x0, r.x1, R.range(.08, .92)), t: R.range(1.5, api.dur - 9), v: R.range(3.4, 5), ph: R.next() * 9, k: R.range(.8, 1.25) }); }
    const f = (t) => { const x = -80 + t * 15; return [x, C.y1 - C.h * .13 + Math.sin(t) * .7]; };
    return { frame(t, S, env) {
      if (t < 13) team(S, W, t, f, .95, { depth: .93, light: W.light });
      for (const g of list) {
        const u = t - g.t; if (u < 0) continue;
        const r = W.rects[g.e], top = r.y1 + 5, gy = W.lane(g.x).y, h = (g.e === 'C' ? 5 : 5.6) * g.k, y = Math.max(gy, top - u * g.v * (g.e === 'C' ? 1.35 : 1)), down = y <= gy + .001;
        const sw = down ? 0 : Math.sin(t * 1.4 + g.ph);
        S.draw('parachute', 0, g.x + sw * 1.3, y, h / 1.95, { rot: sw * .16, light: W.light.map((q) => q * 1.1), depth: W.lane(g.x).depth - .01, alpha: api.env(t, .1, 1.5) });
        if (down) { const q = u - (top - gy) / (g.v * (g.e === 'C' ? 1.35 : 1)); for (let i = 0; i < 6; i++) sparkle(S, g.x + Math.cos(i * 1.05) * q * 3, gy + 1 + Math.sin(i * 1.05) * q * 2.4, .9, GOLD, clamp(1 - q)); }
      }
    } };
  },

  ufo(api) {
    const W = api.world, C = W.rects.C, cx = lerp(C.x0, C.x1, api.rng.range(.35, .65)), dir = api.rng.sign();
    return { frame(t, S, env) {
      const hy = C.y0 + C.h * .72, s = C.h * .085, gy = W.lane(cx).y;
      let x, y;
      if (t < 5) { const q = smooth(t / 5); x = lerp((dir > 0 ? W.bounds.x0 : W.bounds.x1) - dir * 8, cx, q); y = lerp(W.arch(x), hy, q); } else if (t < 15) { x = cx + Math.sin(t * .9) * .8; y = hy + Math.sin(t * 1.6) * .5; } else { const q = (t - 15) / 1.6; x = cx + dir * q * q * 60; y = hy + q * q * 18; }
      const b = pulse(t, 5.6, 6.4, 13.4, 14.2), lift = smooth((t - 7.5) / 5.5);
      if (b > 0) { for (let i = 0; i < 16; i++) { const q = i / 15; S.dot(x, lerp(y + s * .4, gy + .4, q), (1 + q * 2.6) * s * 1.1, .35, 1, .55, .10 * b, { shape: 0, depth: -1 }); } glow(S, cx, gy + .3, s * 5, [.4, 1, .6], .28 * b, { rot: PI / 2, sq: .25 }); }
      if (t < 13.4) { const f = t > 7.5 ? 1 : 0; S.draw('snowman', t * 8, lerp(cx, x, lift), lerp(gy, y + s * .1, lift), (C.h * .17 / 2.68) * (1 - lift * .72), { rot: f * lift * 5 * dir, light: W.light, depth: W.lane(cx).depth, alpha: smooth(t / 1.5) * (1 - ramp(t, 12.8, 13.3)) }); }
      S.draw('ufo', t * 5, x, y, s, { light: [.75, .85, 1], rot: t < 5 ? .1 * dir : t > 15 ? -.35 * dir : Math.sin(t * 2) * .05 });
      glow(S, x, y + s * .5, s * 5, [.3, 1, .5], .2);
    } };
  },

  // A cameo from October.
  eyes(api) {
    const W = api.world, R = api.rng, list = [];
    for (const e of ['L', 'C', 'R']) { const r = W.rects[e], n = e === 'C' ? 11 : 6; for (let i = 0; i < n; i++) for (let k = 0; k < 20; k++) { const x = lerp(r.x0, r.x1, R.range(.07, .93)), y = lerp(r.y0, r.y1, R.range(.12, .85)), s = r.h * R.range(.022, .05); if (list.every((q) => Math.hypot(q.x - x, q.y - y) > (q.s + s) * 3)) { list.push({ x, y, s, t: R.range(2, 5), b: R.range(1.5, 4) }); break; } } }
    return { frame(t, S, env) {
      const w = pulse(t, .4, 2, api.dur - 2, api.dur - .3); env.dimAll(1 - .86 * w); env.strings *= 1 - .9 * w;
      const { x0, x1 } = W.bounds, gx = lerp(x0, x1, .5 + .5 * Math.sin(t * .55)), end = api.dur - 2.4;
      for (const q of list) {
        const u = t - q.t; if (u < 0 || t > end + .2) continue;
        const blink = Math.abs((u % q.b) - q.b * .8) < .07 || Math.abs(t - 9 - (q.x - x0) / (x1 - x0)) < .09;
        const open = blink ? .04 : Math.min(smooth(u / .25), 1 - smooth((t - end) / .15));
        const dx = (gx - q.x) / 30, stare = ramp(t, 10, 10.2);
        eyePair(S, q.x, q.y, q.s, [clamp(dx, -1, 1) * (1 - stare), lerp(clamp(-q.y / 30, -.6, .6), -.15, stare)], open);
      }
    } };
  },

  lightshow(api) {
    const W = api.world, R = api.rng;
    return { frame(t, S, env) {
      const w = api.env(t, 1.2, 2), beat = t * 2.1, b = beat % 1, k = Math.floor(beat), hit = Math.exp(-b * 4);
      env.ambK *= 1 - .6 * w; env.l1K *= 1 - .55 * w; env.l2K *= 1 - .5 * w; env.strings *= 1 + 1.1 * w; env.sparkle *= 1 - w;
      if (t < 8 || t > 20) { env.chaseAmt = w; env.chase = t * (t > 20 ? 11 : 6); } else if (t < 14) for (let i = 0; i < 4; i++) env.on[i] *= lerp(1, (k % 4 === i ? 1.9 : .05) * (.35 + .65 * hit), w); else { const all = k % 2 ? 1.5 * hit + .1 : .1 + 1.5 * hit; for (let i = 0; i < 4; i++) env.on[i] *= lerp(1, (i % 2 === k % 2 ? all : .08), w); }
      const { x0, x1, y0, y1 } = W.bounds, r = makeRng(k * 97 + api.seed % 1000);
      for (let i = 0; i < 34; i++) sparkle(S, r.range(x0, x1), r.range(y0, y1), r.range(1, 3.2), env.colors[r.int(0, 3)], hit * w * .8);
    } };
  },

  message(api) { return words(api, api.params.words || ['HO', 'HO', 'HO']); },
  countdown(api) { const n = daysToChristmas(api.at); return words(api, n === 0 ? ['IT’S', 'CHRISTMAS', 'DAY!'] : ['ONLY', String(n), n === 1 ? 'SLEEP!' : 'SLEEPS!']); },

  gingerdash(api) {
    const W = api.world, dir = api.rng.sign();
    return { frame(t, S) {
      const { x0, x1 } = W.bounds, span = x1 - x0 + 34, T = api.dur / 2 - .6;
      const run = (u, d, gang) => { const v = span / T; gang.forEach(([name, gap, h, fps], i) => { const q = u * v - gap - 4, x = d > 0 ? x0 + q : x1 - q; if (x > x0 - 9 && x < x1 + 9) walker(S, W, name, x, h, t * fps + i * 2, { flip: d < 0, dy: name === 'ginger_run' ? 0 : .02 }); }); };
      run(t, dir, [['ginger_run', 0, 6, 17], ['elf_run', 15, 7.5, 17]]);
      if (t > api.dur / 2) run(t - api.dur / 2, -dir, [['ginger_run', 0, 6, 19], ['elf_run', 13, 7.5, 18], ['elf_run', 19, 7, 18], ['penguin_walk', 26, 5.5, 20]]);
    } };
  },

  snowmen(api) {
    const W = api.world, order = api.rng.pick([['L', 'C', 'R'], ['R', 'C', 'L']]);
    return { frame(t, S) {
      order.forEach((e, i) => {
        const r = W.rects[e], h = r.h * .8, a = 1 + i * 1.1, up = pulse(t, a, a + .7, api.dur - 2.6 + i * .5, api.dur - 1.9 + i * .5), hop = Math.abs(Math.sin((t - a) * 3)) * .05 * ramp(t, 7 + i * .3, 7.3 + i * .3) * (1 - ramp(t, 10, 10.4));
        if (up > 0) S.draw('snowman', t * 9, (r.x0 + r.x1) / 2, r.y0 - h * 1.05 * (1 - up) - h * .04 + h * hop, h / 2.68, { rot: Math.sin(t * 2.4 + i) * .05, light: W.light.map((q) => q * 1.15) });
      });
    } };
  },

  elephant(api) {
    const W = api.world, dir = api.rng.sign();
    return { frame(t, S) {
      const { x0, x1 } = W.bounds, h = 12.5, v = (x1 - x0 + 44) / api.dur, q = t * v - 14, x = dir > 0 ? x0 + q : x1 - q;
      walker(S, W, 'elephant_walk', x, h, t * 11, { flip: dir < 0, midScale: 1.1 });
      for (let i = 0; i < 26; i++) { const r = makeRng(i + Math.floor(t * 3 + i / 26) * 50), u = (t * 3 + i / 26) % 1; sparkle(S, x + r.range(-8, 8), W.lane(x).y + r.range(0, h * 1.1), r.range(.6, 1.6), GOLD, Math.sin(u * PI) * .7); }
    } };
  },

  cookies(api) {
    const W = api.world;
    return { frame(t, S, env) {
      const w = api.env(t, 3, 3); env.dimAll(1 - .25 * w); env.strings *= 1 - .4 * w;
      const { L, C, R } = W.rects, goal = lerp(R.x0, R.x1, .42), start = W.bounds.x0 - 8, T = 17, q = clamp(t / T);
      const h = (x) => (W.lane(x).mid ? C.h * .56 : L.h * 1.2); // a grown man: by the tree and the cat he is seen from the knees up, behind the presents and the basket
      const at = (x, name, fr, o) => { const m = S.sprite(name).meta, l = W.lane(x); if (m) S.draw(name, fr, x, l.mid ? l.y : L.y0 - L.h * .26, h(x) / m.h, { light: W.light.map((v) => v * 1.1), depth: l.mid ? l.depth : .39, ...o }); };
      if (t < T) { const x = lerp(start, goal, q); at(x, 'santa_tiptoe', t * 11, {}); } else if (t < 24) {
        at(goal, 'santa_wave', t * 6, {});
        const r = makeRng(Math.floor(t * 12)); if (t < 21) for (let i = 0; i < 9; i++) { const u = (t * 1.3 + i / 9) % 1; S.dot(goal + Math.sin(i * 7) * 1.6 + (i % 3 - 1) * u, R.y0 + R.h * (.52 - u * .5), .22, .28, .13, .04, 1 - u, { shape: 3, add: 0 }); }
        for (let i = 0; i < 14; i++) sparkle(S, goal + r.range(-6, 6), R.y0 + r.range(0, R.h), r.range(.5, 1.6), GOLD, .6);
      } else at(lerp(goal, W.bounds.x1 + 9, (t - 24) / 5), 'santa_tiptoe', t * 13, {});
    } };
  },

  magicfire(api) {
    const cs = [[.1, 1, .3], [.15, .45, 1], [.75, .2, 1], [.1, .95, .85], [1, .2, .5]], o = api.rng.int(0, 4);
    return { frame(t, S, env) {
      const w = api.env(t, 1, 2.5), p = t / 4.2, i = Math.floor(p), m = smooth((p % 1) * 3), a = cs[(i + o) % 5], b = cs[(i + o + 1) % 5];
      env.fireTint = a.map((v, k) => lerp(v, b[k], m)); env.fireTintA = w; env.firePower *= 1 + .35 * w; env.strings *= 1 - .45 * w; env.ambK *= 1 - .4 * w; env.emberRate += 2 * w;
    } };
  },

  toytrain(api) {
    const W = api.world, dir = api.rng.sign();
    return { frame(t, S) {
      const { x0, x1 } = W.bounds, s = 2.5, v = (x1 - x0 + 62) / (api.dur - 1), X = (q) => (dir > 0 ? x0 - 8 + q * v : x1 + 8 - q * v);
      const P = (x) => { const l = W.lane(x); return { y: l.y, depth: l.depth, k: l.mid ? 1.15 : 1 }; };
      train(S, W, X(t), s, t, dir, P);
      smoke(S, (q) => X(q) + dir * 1.2 * s, (q) => P(X(q)).y + 2.45 * s, t, s * .55, { n: 13 });
    } };
  },

  mantelelves(api) {
    const W = api.world, R = api.rng;
    return { frame(t, S) {
      const y = 9.75, L = W.light, m = S.sprite('elf_run').meta; if (!m) return;
      const s = 5.2 / m.h;
      const run = (a, T, x0, x1, name, ph) => { const u = (t - a) / T; if (u > 0 && u < 1) S.draw(name, t * 16 + ph, lerp(x0, x1, u), y, name === 'ginger_run' ? s * .95 : s, { flip: x1 < x0, light: L, depth: .57 }); };
      run(.5, 3.4, -30, 30, 'elf_run', 0); run(1.3, 3.4, -30, 30, 'elf_run', 4);
      run(5.4, 3, 30, -30, 'ginger_run', 0); run(6.2, 3, 30, -30, 'elf_run', 2); run(6.9, 3, 30, -30, 'elf_run', 5);
      const pop = pulse(t, 10.6, 11, 15.4, 15.9); if (pop > 0) for (const [x, ph] of [[-6.5, 0], [6.5, 3]]) S.draw('elf_wave', t * 9 + ph, x, y - 5.4 * (1 - pop), s * 1.1, { flip: x > 0, light: L, depth: .57 });
      for (const [e, a] of [['L', 11.2], ['R', 11.8]]) { const r = W.rects[e], q = pulse(t, a, a + .4, 15.6, 16.1), h = r.h * .62; if (q > 0) S.draw('elf_wave', t * 9, lerp(r.x0, r.x1, .5), r.y0 - h * (1.05 - q), h / 1.45, { flip: e === 'R', light: L }); }
    } };
  },

  storytime(api) { return { frame(t, S, env) { const w = api.env(t, 4, 5); env.strings *= 1 - .96 * w; env.l2K *= 1 - .55 * w; env.ambK *= 1 - .8 * w; env.firePower *= 1 + .12 * w; env.emberRate += .8 * w; } }; },

  // ---------------------------------------------------------------- quirks
  shootingstar(api) {
    const W = api.world, C = W.rects.C, R = api.rng, dir = R.sign(), x = lerp(C.x0, C.x1, R.range(.2, .8)), y = C.y1 + 1;
    return { frame(t, S) { for (let i = 0; i < 46; i++) { const u = t - i * .012; if (u < 0 || u > 1.5) continue; const f = (1 - i / 46) * (1 - u / 1.5); glow(S, x + dir * (u - .5) * 46, y - u * 11, .55 * (1 - i / 60), [.85, .93, 1], f, { depth: .97 }); } if (t < 1.5) sparkle(S, x + dir * (t - .5) * 46, y - t * 11, 4 * (1 - t / 1.5), WHITE, 1, { depth: .97 }); } };
  },
  gust(api) { return { frame(t, S, env) {
    const w = api.env(t, 1.5, 2.5), { x0, x1, y0, y1 } = api.world.bounds, r = makeRng(api.seed); env.wind += 1.1 * w; env.snow += .5 * w; env.fog += .35 * w;
    for (let i = 0; i < 90; i++) { const v = r.range(26, 60), y = r.range(y0, lerp(y0, y1, .6)), x = x0 - 20 + ((r.next() * (x1 - x0 + 40) + t * v) % (x1 - x0 + 40)); glow(S, x, y + Math.sin(t * 3 + i) * .8, r.range(1.5, 7), [.5, .58, .75], .05 * w, { add: 0, rot: PI / 2, sq: .3 }); }
  } }; },
  farsleigh(api) {
    const W = api.world, C = W.rects.C, dir = api.rng.sign();
    return { frame(t, S) { const at = (q) => { const x = (-38 + q * 7.4) * dir; return [x, C.y1 - C.h * .2 + Math.sin(q * .7) * 1.3]; }; team(S, W, t, at, .30, { depth: .93, light: W.light.map((v) => v * .8), trail: .35, rows: 4 }); } };
  },
  whowindow(api) {
    const W = api.world, R = api.rng, ks = Array.from({ length: 7 }, () => R.next()), who = R.pick(['santa_wave', 'elf_wave', 'penguin_walk', 'snowman', 'elephant_trumpet']);
    return { frame(t, S) {
      const w = api.env(t, .5, .5), at = (e) => { const r = W.rects[e]; return (W.meta?.windows || []).filter((q) => q[4] > .9 && q[0] > r.x0 + 1 && q[0] < r.x1 - 1 && q[1] > r.y0 + 1 && q[1] < r.y1 - 1).sort((a, b) => b[4] * b[5] - a[4] * a[5]).filter((q, i, l) => q[4] * q[5] > l[0][4] * l[0][5] * .8); };
      const near = { L: at('L'), C: at('C'), R: at('R') };
      ks.forEach((k, i) => { const ws = near['LRCLRCC'[i]], q = ws[Math.floor(k * ws.length)]; if (!q) return; const m = S.sprite(who).meta; if (m) S.draw(who, t * 5 + i * 2, q[0], q[1] - q[5] * .5 - q[5] * .25 * (1 - w), q[5] * .95 / m.h, { mix: [.05, .015, .004, .86], alpha: w, depth: q[3] - .008 }); });
    } };
  },
  icepenguin(api) {
    const W = api.world, dir = api.rng.sign();
    return { frame(t, S) { const { x0, x1 } = W.bounds, q = -8 + t * (x1 - x0 + 20) / (api.dur - .4), x = dir > 0 ? x0 + q : x1 - q, l = walker(S, W, 'penguin_slide', x, 3.6, 0, { flip: dir < 0, rot: Math.sin(t * 9) * .05 }); if (l) for (let i = 0; i < 16; i++) { const r = makeRng(i + Math.floor(t * 20) * 17); glow(S, x - dir * r.range(1, 8), l.y + r.range(0, 1.6), r.range(.5, 1.5), [.7, .78, .92], .35, { add: 0, depth: l.depth }); } } };
  },
  elfpeek(api) {
    const W = api.world, R = api.rng, e = api.params.eye || R.pick(['L', 'C', 'R']), side = R.sign(), k = R.range(.0, .25);
    return { frame(t, S) { const r = W.rects[e], h = r.h * .62, o = pulse(t, .2, .7, 3.6, 4) * (1 - .55 * pulse(t, 1.7, 1.85, 2.15, 2.35)), m = S.sprite('elf_wave').meta; if (m) S.draw('elf_wave', t * 8, (side < 0 ? r.x0 : r.x1) + side * h * (.42 - o * .60), lerp(r.y0, r.y1, k), h / m.h, { flip: side > 0, rot: side * .34 * o, light: W.light.map((v) => v * 1.2) }); } };
  },
  twinkle(api) {
    const W = api.world, dir = api.rng.sign();
    return { frame(t, S, env) { const { x0, x1, y0, y1 } = W.bounds, r = makeRng(api.seed), front = (dir > 0 ? x0 : x1) + dir * t * (x1 - x0) / 3.4; for (let i = 0; i < 240; i++) { const x = r.range(x0, x1), y = r.range(y0, y1), sz = r.range(.8, 3), d = (front - x) * dir; if (d > 0 && d < 26) sparkle(S, x, y, sz, r.chance(.5) ? GOLD : [.8, .9, 1], Math.sin(d / 26 * PI) * .9); } } };
  },
  shortout(api) { const i = api.rng.int(0, 3); return { frame(t, S, env) { const w = api.env(t, .2, .3); env.on[i] *= 1 - w * (noise1(t * 17, api.seed) > .1 ? .95 : noise1(t * 40, 3) > 0 ? .5 : 0); } }; },
  embers(api) { return { frame(t, S, env) {
    env.emberRate += 5 * Math.exp(-t); env.l1K *= 1 + .9 * Math.exp(-t * 5); env.fireGust = Math.exp(-t * 2); const f = api.world.meta?.fire; if (!f) return; const r = makeRng(api.seed);
    for (let i = 0; i < 70; i++) { const a = r.range(.5, PI - .5), v = r.range(6, 22), u = t - r.range(0, .3); if (u < 0 || u > 1.6) continue; glow(S, f[0] + r.range(-4, 4) + Math.cos(a) * v * u, f[1] + 4 + Math.sin(a) * v * u - 9 * u * u, .32, [1, .55, .15], (1 - u / 1.6) * 1.4); }
  } }; },
  catnap(api) {
    return { overlay(g, t, P) { const c = api.world.meta?.cat; if (!c) return; g.textAlign = 'center'; for (let i = 0; i < 5; i++) { const u = (t - i * 1.1) / 3; if (u < 0 || u > 1) continue; const [x, y] = P.px(c[0] + 2 + u * 4 + Math.sin(u * 7) * .6, c[1] + 2 + u * 7); g.globalAlpha = Math.sin(u * PI) * .85; g.fillStyle = '#fff3d8'; g.font = `700 ${P.ppi * (1.8 + u * 2.6)}px Xmas`; g.fillText('z', x, y); } g.globalAlpha = 1; } };
  },
  mousedash(api) { const W = api.world, dir = api.rng.sign(); return { frame(t, S) { const { x0, x1 } = W.bounds, q = -5 + t * (x1 - x0 + 14) / api.dur, x = dir > 0 ? x0 + q : x1 - q; walker(S, W, 'ginger_run', x, 4, t * 22, { flip: dir < 0 }); } }; },
  candlepuff(api) { return { frame(t, S, env) { const w = api.env(t, .3, 1.5); env.l2K *= 1 - w * (.55 + .4 * noise1(t * 9, 4)); env.fireGust = Math.max(env.fireGust, w * .7); } }; },
};
