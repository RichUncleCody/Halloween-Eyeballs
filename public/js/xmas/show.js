// The mood of the current moment: how bright each light group is, the
// weather, the moon, and the little things that are always going on.

import { LIGHTS, SKIES } from '/shared/christmas.js';
import { clamp, lerp, smooth, noise1, makeRng, TAU, glow, sparkle, GOLD } from './kit.js';

export class Show {
  constructor(world) {
    this.world = world;
    this.lights = { from: LIGHTS.classic.colors, to: LIGHTS.classic.colors, at: 0, dur: 1 };
    this.sky = { from: SKIES.flurries, to: SKIES.flurries, at: 0, dur: 1 };
  }
  colorsAt(now) { const L = this.lights, w = smooth((now - L.at) / L.dur); return L.to.map((c, i) => c.map((v, k) => lerp(L.from[i][k], v, w))); }
  skyAt(now) { const s = this.sky, w = smooth((now - s.at) / s.dur), o = {}; for (const k of ['snow', 'wind', 'aurora', 'fog']) o[k] = lerp(s.from[k], s.to[k], w); return o; }
  setLights(id, at, dur, now) { this.lights = { from: this.colorsAt(now), to: LIGHTS[id].colors, at, dur }; }
  setSky(id, at, dur, now) { this.sky = { from: this.skyAt(now), to: SKIES[id], at, dur }; }

  begin(now) {
    const t = (now % 3600000) / 1000, C = this.world.rects.C, sky = this.skyAt(now);
    const flick = .80 + .20 * noise1(t * 7, 1) + .13 * noise1(t * 17, 2);
    const env = {
      t, flick, colors: this.colorsAt(now), on: [1, 1, 1, 1], strings: 1, ambK: 1, l1K: 1, l2K: 1, ...sky,
      sparkle: .8, chase: 0, chaseAmt: 0, flash: [0, 0, 0],
      moon: [C.x0 + C.w * .20, C.y1 - C.h * .17], moonR: C.h * .062,
      firePower: 1, fireGust: 0, fireTint: [1, 1, 1], fireTintA: 0, emberRate: 1,
      exposure: 1.05, fade: 1, dim: 1, spot: [0, 0, 20], spotA: 0,
      dimAll(k) { this.ambK *= k; this.l1K *= k; this.l2K *= k; },
      spr: this.world.light,
    };
    return env;
  }

  // After the effects have had their say: final colours per scene.
  finish(env) {
    const mul = (c, k) => c.map((v) => v * k), { flick } = env, a = env.ambK, t = env.t;
    const f2 = .88 + .12 * noise1(t * 5, 9) + .06 * noise1(t * 13, 11);
    const fire = env.fireTintA ? [1.25, .56, .19].map((v, i) => lerp(v, env.fireTint[i] * .9, env.fireTintA)) : [1.25, .56, .19];
    const out = { amb: mul([.40, .44, .52], a), l1: mul([1.05, .50, .15], env.l1K), l2: mul([1.0, .60, .24], env.l2K) };
    env.lit = { village: out, forest: out, market: out, room: { amb: mul([.36, .28, .25], a), l1: mul(fire, env.l1K * flick * env.firePower), l2: mul([1.0, .56, .2], env.l2K * f2) } };
    const w = this.world;
    w.light = w.outdoors ? [.46 * a + .10, .50 * a + .09, .68 * a + .10].map((v, i) => v + env.flash[i] * .3) : [.80, .50, .30].map((v, i) => v * (.35 + .65 * env.l1K * flick) * (env.fireTintA ? lerp(1, .5 + env.fireTint[i], env.fireTintA * .7) : 1));
  }

  // Always-on details, drawn under the events.
  ambient(S, env, now) {
    const W = this.world, m = W.meta, t = env.t;
    if (!m) return;
    const inView = (x, y, r) => { const v = W.rect; return x > v.x0 - r && x < v.x1 + r && y > v.y0 - r && y < v.y1 + r; };
    const wind = env.wind;
    (m.chimneys || []).forEach((c, k) => {
      const s = c[2];
      if (!inView(c[0], c[1] + s * 3, s * 7)) return;
      for (let i = 0; i < 14; i++) {
        const per = .62, age = i * per + (t % per), id = Math.floor(t / per) - i, r = makeRng(id * 13 + k * 977);
        glow(S, c[0] + wind * age * s * .30 + Math.sin(age * .8 + r.next() * 6) * s * .10 * age, c[1] + age * s * .52, s * (.6 + age * .42), [.30, .32, .40], .20 * smooth(age / .7) * (1 - i / 14), { add: 0, depth: c[3] - .012 });
      }
    });
    (m.lamps || []).forEach((l) => { if (inView(l[0], l[1], l[2] * 5)) { glow(S, l[0], l[1], l[2] * 6.5, [1, .62, .26], .23 * env.l2K, { depth: l[3] - .02 }); glow(S, l[0], l[1], l[2] * .75, [1, .85, .6], env.l2K, { depth: l[3] - .012 }); } });
    (m.stars || []).forEach((l) => { const k = l[2] * (l[2] < 1.4 ? 2.6 : 1); if (inView(l[0], l[1], k * 5)) { const a = env.strings * env.on[3]; glow(S, l[0], l[1], k * 2.6, env.colors[3], .28 * a, { depth: l[3] - .02 }); sparkle(S, l[0], l[1], k * (3.2 + .5 * Math.sin(t * 2.1)), [1, .9, .65], .75 * a, { depth: l[3] - .02 }); } });
    (m.candles || []).forEach((c, i) => { if (inView(c[0], c[1], 4)) { const f = env.l2K * (.85 + .2 * noise1(t * 6 + i * 9, i)); glow(S, c[0], c[1] + .1, 4.6, [1, .5, .14], .20 * f, {}); S.dot(c[0] + noise1(t * 3, i) * .06, c[1] + .12, 1.25 * (.9 + .15 * noise1(t * 8, i + 3)), 1, .66, .24, f, { shape: 0, sq: .42 }); } });

    if (W.scene === 'village' && m.pond && inView(m.pond[0], m.pond[1], 14)) {
      const [px, py, s, d, rx, ry] = m.pond;
      const sk = [0, 1, 2].map((i) => { const a = t * (.42 + i * .07) * (i === 1 ? -1 : 1) + i * 2.2, q = .62 + .22 * Math.sin(t * .3 + i); return { i, x: px + Math.cos(a) * rx * s * q, z: Math.sin(a) * q, v: -Math.sin(a) * (i === 1 ? -1 : 1) }; }).sort((a, b) => b.z - a.z);
      for (const k of sk) { const mm = S.sprite(k.i === 2 ? 'elf_run' : 'penguin_walk').meta; if (mm) S.draw(k.i === 2 ? 'elf_run' : 'penguin_walk', k.i === 2 ? 3 + Math.sin(t * 2.2) * 1.4 : 2 + Math.sin(t * 2.6 + k.i) * 1.5, k.x, py + k.z * ry * s * .10 + .15, 2.35 / mm.h, { flip: k.v < 0, rot: -k.v * .10, light: W.light, depth: d - .012 - .01 * -k.z }); }
    }
    if (W.scene === 'forest') {
      const C = W.rects.C;
      [[.24, .82, 0, 1], [.36, .74, 4.1, -1], [.70, .88, 7.3, -1]].forEach(([k, z, ph, dir]) => {
        const x = lerp(C.x0, C.x1, k), l = W.lane(x), cy = ((t + ph * 3.1) % 17), look = cy > 12, mm = S.sprite('deer_graze').meta; if (!mm || this.quietDeer) return;
        const fr = look ? clamp(Math.min(cy - 12, 17 - cy) * 10, 0, 7) : clamp(Math.min(cy, 12 - cy) * 5, 0, 7), h = C.h * .15 * z, y = l.y + C.h * (.10 - (z - .74) * .62);
        glow(S, x, y + .05, h * 1.0, [.01, .015, .04], .3, { add: 0, rot: Math.PI / 2, sq: .12 });
        S.draw(look ? 'deer_look' : 'deer_graze', fr, x, y, h / 2.58, { flip: dir < 0, light: W.light, depth: l.depth - .02 });
      });
    }
    if (W.scene === 'room' && m.fire && inView(m.fire[0], m.fire[1] + 8, 16)) {
      const f = m.fire, n = Math.round(9 * env.emberRate), c = env.fireTintA > .3 ? env.fireTint : [1, .48, .1];
      for (let i = 0; i < n; i++) { const per = 1.9, u = ((t + i * per / n * 1.0) % per) / per, id = Math.floor((t + i * per / n) / per) * 57 + i, r = makeRng(id * 91 + 5); if (r.next() > .8) continue; glow(S, f[0] + r.range(-7, 7) + Math.sin(u * 6 + r.next() * 9) * 1.1, f[1] + 2 + u * r.range(8, 16), r.range(.14, .32), c, (1 - u) * 1.3, { depth: .60 }); }
      glow(S, f[0], f[1] + 5, 30, c.map((v, i) => (env.fireTintA > .3 ? v : [1, .42, .1][i])), .10 * env.flick * env.l1K);
    }
  }

  // The mantel clock keeps real time.
  overlay(g, P, now) {
    const c = this.world.scene === 'room' && this.world.meta?.clock;
    if (!c) return;
    const [x, y] = P.px(c[0], c[1]), r = c[4] * P.ppi, d = new Date(now);
    if (x < -r || y < -r || x > P.W + r || y > P.H + r) return;
    const hand = (a, len, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * len * r, y - Math.cos(a) * len * r); g.stroke(); };
    g.strokeStyle = '#140d08'; g.lineCap = 'round';
    hand((d.getHours() % 12 + d.getMinutes() / 60) / 12 * TAU, .5, r * .085); hand((d.getMinutes() + d.getSeconds() / 60) / 60 * TAU, .74, r * .055);
  }
}
