// The White Elephant stage. Between draws the elephant waits by a big present
// while the side screens list who has gone and who is still in the box. A draw
// is one show over all three screens: name tags fly out of the side screens
// and into the box, it rattles, and the lid blows off with the next name.

import { DRAW_REVEAL } from '/shared/christmas.js';
import { clamp, lerp, smooth, ramp, pulse, TAU, makeRng, noise1, glow, sparkle, GOLD } from './kit.js';
import { confetti, firework } from './effects.js';

const LID_UP = .35, LID_DOWN = 4.55; // the box is open in between, for the name tags
const REEL0 = 5.0;           // names start flicking past
const LOCK = DRAW_REVEAL - 1.1; // the reel has stopped on the winner
const TAGS = ['#c8202b', '#13743a', '#1d4fa8', '#b8791a', '#7a2a8c'];

function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function fitFont(g, text, maxW, size, family, weight = 400) {
  g.font = `${weight} ${size}px ${family}`;
  const w = g.measureText(text).width;
  if (w > maxW) g.font = `${weight} ${size * maxW / w}px ${family}`;
  return Math.min(size, size * maxW / Math.max(1, w));
}

// Long names wrap onto two lines rather than shrinking to nothing.
export function nameLines(name) {
  if (name.length <= 13 || !name.includes(' ')) return [name];
  const ws = name.split(' ');
  let best = [name], score = name.length;
  for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '), s = Math.max(a.length, b.length); if (s < score) { score = s; best = [a, b]; } }
  return best;
}

export class ElephantStage {
  constructor(world) { this.world = world; this.state = null; }
  get active() { return !!this.state?.active; }
  set(state) { this.state = state; }

  time(now) { const d = this.state?.draw; return d ? (now - d.at) / 1000 : null; }

  // Everyone's place while a draw is running: the drawn person must not
  // appear on the "gone" list before the box opens.
  lists(now) {
    const s = this.state, d = s.draw, hide = d && this.time(now) < DRAW_REVEAL ? d.id : null;
    return { gone: s.people.filter((p) => p.order !== null && p.id !== hide).sort((a, b) => b.order - a.order), wait: s.people.filter((p) => p.order === null || p.id === hide) };
  }

  layout() {
    const C = this.world.rects.C, floor = C.y0 + C.h * .06;
    return { C, floor, box: { x: (C.x0 + C.x1) / 2 + C.w * .02, h: C.h * .34 }, ele: { x: C.x0 + C.w * .21, h: C.h * .60 } };
  }

  frame(S, env, now) {
    const W = this.world, { C, floor, box, ele } = this.layout(), tt = this.time(now), t = tt === null || tt < 0 ? 1e6 : tt, d = this.state.draw, clock = env.t;
    const fresh = t < 1e5, reveal = fresh && t >= DRAW_REVEAL, u = t - DRAW_REVEAL, run = fresh && t < DRAW_REVEAL;
    const w = run ? ramp(t, 0, 1.2) : fresh ? 1 - ramp(u, 0, .5) : 0;
    // light: cosy when idle, a hunting spotlight while drawing, party after
    env.dimAll(lerp(.62, .22, w)); env.strings *= lerp(1, 1.5, w); env.chaseAmt = Math.max(w, reveal ? 1 - ramp(u, 9, 13) : 0); env.chase = clock * lerp(5, 13, w);
    if (run) { const q = ramp(t, 3.4, 4.4), a = t * 1.9; env.spot = [lerp(lerp(W.bounds.x0, W.bounds.x1, .5 + .42 * Math.sin(a)), box.x, q), lerp(lerp(C.y0, C.y1, .45 + .3 * Math.cos(a * 1.3)), floor + box.h * .8, q), C.h * lerp(.5, .72, q)]; env.spotA = .62 * w; }
    if (reveal && u < 1.2) env.flash = env.flash.map((v) => v + 2.2 * Math.exp(-u * 4));
    env.fireTint = GOLD; env.firePower = 1 + .4 * w;

    const L = W.light.map((v) => clamp(v * 1.5 + .25, 0, 1.25)), box3 = [.95, .86, .80];
    // the elephant
    const trumpet = run ? pulse(t, .5, .95, 2.3, 2.8) : reveal ? pulse(u, .05, .35, 3.2, 3.8) + pulse(u, 5, 5.3, 6.6, 7) : pulse(clock % 37, 20, 20.5, 22, 22.5);
    const m = S.sprite('elephant_trumpet').meta, m2 = S.sprite('elephant_walk').meta;
    if (m && m2) {
      const s = ele.h / 2.75, bounce = reveal && u < 6 ? Math.abs(Math.sin(u * 5)) * .05 * ele.h : run && t > REEL0 ? Math.abs(Math.sin(t * 9)) * .012 * ele.h : 0;
      glow(S, ele.x, floor + .2, ele.h * 1.25, [0, 0, 0], .55, { add: 0, rot: Math.PI / 2, sq: .14 });
      if (trumpet > .02) S.draw('elephant_trumpet', clamp(trumpet * 7.4, 0, 7), ele.x, floor + bounce, s, { light: L }); else S.draw('elephant_walk', (run ? Math.sin(clock * 6) * .9 : Math.sin(clock * 1.3) * .8) + 12, ele.x, floor + bounce, s, { light: L });
      if (trumpet > .8) { const nx = ele.x + s * 1.55, ny = floor + bounce + s * 2.75; for (let i = 0; i < 16; i++) { const r = makeRng(i * 7 + Math.floor(clock * 3 + i / 16) * 101), q = (clock * 3 + i / 16) % 1; sparkle(S, nx + q * r.range(1, 9), ny + q * r.range(-1, 6), r.range(.8, 2), r.chance(.5) ? GOLD : [1, .3, .3], 1 - q); } }
    }
    // the box
    const bs = box.h / .92, shake = run ? ramp(t, LID_DOWN + .3, 10.8) : 0, sx = Math.sin(t * 41) * shake * .28, rot = Math.sin(t * 23) * shake * .045, hop = run && t > REEL0 ? Math.abs(Math.sin(t * lerp(5, 9, shake))) * shake * box.h * .09 : 0;
    glow(S, box.x, floor + .2, box.h * 1.9, [0, 0, 0], .6, { add: 0, rot: Math.PI / 2, sq: .16 });
    const open = reveal, by = floor + hop + bs * .12;
    if (open) { const k = clamp(1.25 - u * .02, .85, 1.25) * (1 - ramp(u, 30, 60) * .4); for (let i = 0; i < 9; i++) { const a = (i - 4) * .17 + Math.sin(clock * .4 + i) * .05, len = C.h * 1.5; S.dot(box.x + Math.sin(a) * len * .5, by + box.h * .8 + Math.cos(a) * len * .5, len, 1, .72, .28, .11 * k * (.7 + .3 * Math.sin(clock * 2 + i * 2)), { shape: 0, rot: -a, sq: .10 }); } glow(S, box.x, by + box.h * .95, box.h * 2.4, [1, .75, .32], .55 * k); }
    S.draw('giftbox', 0, box.x + sx, by, bs, { rot, light: box3 });
    const lift = run ? ramp(t, LID_UP, LID_UP + .6) * (1 - ramp(t, LID_DOWN, LID_DOWN + .32) ** 2) : 0;
    if (lift > .01) {
      // Lid held up and off to the back, light spilling out of the box.
      glow(S, box.x, by + box.h * .98, box.h * 1.7, [1, .75, .32], .5 * lift);
      S.draw('giftlid', 0, box.x + lift * box.h * .98, by + bs * .84 + lift * box.h * (.40 + .03 * Math.sin(t * 5)), bs, { rot: -lift * .62, light: box3 });
    } else if (!open) {
      const thud = run ? pulse(t, LID_DOWN + .3, LID_DOWN + .34, LID_DOWN + .4, LID_DOWN + .9) : 0;
      if (thud > .02) for (let i = 0; i < 26; i++) { const r = makeRng(i * 5 + 3), a = (i / 26) * Math.PI, q = 1 - thud; sparkle(S, box.x + Math.cos(a) * box.h * (.6 + q * .8), by + box.h * .9 + Math.sin(a) * box.h * (.1 + q * .5), r.range(1, 2.6), GOLD, thud); }
      const pop = run ? shake * Math.max(0, noise1(t * 11, 5)) * box.h * .13 : 0;
      if (pop > .05 || shake > .1) glow(S, box.x + sx, by + box.h * .97, box.h * 1.5, [1, .75, .3], shake * .6, { rot: Math.PI / 2, sq: .28 });
      S.draw('giftlid', 0, box.x + sx, by + bs * .84 + pop, bs, { rot: rot * 1.8, light: box3 });
    } else if (u < 3) S.draw('giftlid', 0, box.x + u * C.w * .23, by + bs * .84 + u * C.h * 1.7 - u * u * C.h * .95, bs, { rot: -u * 5, light: box3 });

    if (run) {
      // sparkle vortex pulled into the box
      for (let i = 0; i < 110; i++) { const r = makeRng(i * 71 + d.seed % 999), q = (t * r.range(.35, .7) + r.next()) % 1, a = r.next() * TAU + q * 7, R = (1 - q) * C.h * .85; sparkle(S, box.x + Math.cos(a) * R * 1.3, by + box.h * .95 + Math.abs(Math.sin(a)) * R * .7, r.range(.6, 1.9), r.chance(.6) ? GOLD : env.colors[i % 4], Math.sin(q * Math.PI) * ramp(t, 4.8, 6) * .9); }
    } else if (reveal) {
      const rects = W.rects;
      confetti(S, d.seed, u, box.x, by + box.h, 330, C.h * 2.1, C.y0 - 1);
      for (const [e, dl] of [['L', .45], ['R', .6]]) { const r = rects[e]; confetti(S, d.seed + dl * 100, u - dl, (r.x0 + r.x1) / 2, r.y0 - 1, 130, r.h * 2.6, r.y0 - 1); }
      const r = makeRng(d.seed + 5);
      for (let i = 0; i < 15; i++) { const e = r.pick(['L', 'R', 'C', 'C']), q = rects[e]; firework(S, env, d.seed + i, u - .5 - i * .55, lerp(q.x0, q.x1, r.range(.12, .88)), lerp(q.y0, q.y1, r.range(.6, .95)), q.h * r.range(.16, .24)); }
      if (u > 5) for (let i = 0; i < 40; i++) { const k = makeRng(i * 3 + 11), fall = (clock * k.range(.05, .1) + k.next()) % 1, c = env.colors[i % 4]; S.dot(lerp(C.x0, C.x1, k.next()) + Math.sin(clock + i) * 1.2, lerp(C.y1 + 1, C.y0 - 1, fall), .5, c[0] * .8, c[1] * .8, c[2] * .8, ramp(u, 5, 8) * .9, { shape: 2, add: 0, rot: clock * 2 + i, sq: .3 + .7 * Math.abs(Math.cos(clock * 3 + i)) }); }
    }
  }

  overlay(g, P, now, env) {
    const W = this.world, s = this.state, tt = this.time(now), d = s.draw, reveal = d && tt >= DRAW_REVEAL, run = d && tt >= 0 && tt < DRAW_REVEAL;
    const { C, floor, box } = this.layout(), t = run ? tt : 0, u = reveal ? tt - DRAW_REVEAL : 0;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (W.pos === 'C') {
      const X = P.W / 2, u1 = P.H / 100;
      if (reveal) this.banner(g, P, X, P.H * .255, d, u, env);
      else if (run && t > REEL0) this.reel(g, P, X, P.H * .215, d, t);
      else if (run) { const a = ramp(t, .3, .9) * (1 - ramp(t, REEL0 - .5, REEL0)); this.title(g, X, P.H * .13, 'Who’s next?', u1 * 15, a, now); } else {
        const left = this.lists(now).wait.length;
        this.title(g, X, P.H * .22, s.title, u1 * 15, 1, now, P.W * .9);
        const sub = !s.people.length ? 'Add names in the control panel' : left === 0 ? 'Everyone has had a turn!' : `${left} ${left === 1 ? 'name' : 'names'} in the box`;
        g.fillStyle = '#ffe9c4'; fitFont(g, sub, P.W * .8, u1 * 5, 'Lilita'); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = u1 * 2; g.fillText(sub, X, P.H * .355); g.shadowBlur = 0;
      }
    } else this.side(g, P, W.pos, now, { run, reveal, t, u, d });
    if (run) this.tags(g, P, d, t, box, floor);
  }

  title(g, x, y, text, size, a, now, maxW = 1e9) {
    if (a <= 0) return;
    g.save(); g.globalAlpha = a; const z = fitFont(g, text, maxW, size, 'Xmas', 700);
    g.shadowColor = 'rgba(255,150,40,.55)'; g.shadowBlur = z * .35; g.lineWidth = z * .13; g.strokeStyle = '#7c0f16'; g.strokeText(text, x, y); g.shadowBlur = 0;
    const gr = g.createLinearGradient(0, y - z / 2, 0, y + z / 2); gr.addColorStop(0, '#fff6d8'); gr.addColorStop(.55, '#ffd36a'); gr.addColorStop(1, '#f09a2e'); g.fillStyle = gr; g.fillText(text, x, y); g.restore();
  }

  // Fast, then slower and slower, until it stops on whoever was drawn. That
  // name then stays put until the lid flies off and the banner takes over.
  reel(g, P, x, y, d, t) {
    const q = clamp((t - REEL0) / (LOCK - REEL0)), pos = 58 * (1 - (1 - q) ** 2.4), i = Math.floor(pos + 1e-9), f = Math.max(0, pos - i), lock = ramp(t, LOCK, LOCK + .2);
    const r = makeRng(d.seed), order = [...d.pool].sort(() => r.next() - .5), n = order.length, h = P.H * .145, a = ramp(t, REEL0, REEL0 + .3);
    { const end = 58 % n, w = order.indexOf(d.name); [order[end], order[w]] = [order[w], order[end]]; }
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(1 + .04 * q, 1 + .04 * q);
    const w = P.W * .62;
    rr(g, -w / 2, -h * 1.15, w, h * 2.3, h * .22); g.fillStyle = 'rgba(28,5,8,.86)'; g.fill(); g.lineWidth = h * .07; g.strokeStyle = '#f0b545'; g.stroke(); g.clip();
    for (let k = -2; k <= 2; k++) {
      const name = order[((i + k) % n + n) % n], yy = (k - smooth(clamp(f * 1.6 - .3)) + 0) * h * 1.02, e = 1 - Math.min(1, Math.abs(yy) / (h * 1.25)), mid = Math.abs(yy) < h * .5;
      g.globalAlpha = a * (.15 + .85 * e) * (mid ? 1 : 1 - lock); g.fillStyle = mid ? (lock > .5 ? '#ffd35a' : '#fff4d6') : '#c99b62'; fitFont(g, name, w * .74, h * .78, 'Lilita'); g.save(); g.translate(0, yy); const z = mid ? 1 + lock * (.16 + .05 * Math.sin((t - LOCK) * 14)) : 1; g.scale(z, (.55 + .45 * e) * z); g.fillText(name, 0, 0); g.restore();
    }
    g.restore();
    // marquee bulbs round the window
    g.save(); g.globalAlpha = a; const nb = 44; for (let k = 0; k < nb; k++) { const [bx, by] = edgePoint(k / nb, w * 1.03 * (1 + .04 * q), h * 2.42 * (1 + .04 * q)), on = (k + Math.floor(t * 12)) % 3 === 0; g.fillStyle = on ? '#fff3c4' : '#7a4a14'; g.shadowColor = '#ffb640'; g.shadowBlur = on ? h * .2 : 0; g.beginPath(); g.arc(x + bx, y + by, h * .055, 0, TAU); g.fill(); } g.restore();
  }

  banner(g, P, x, y, d, u, env) {
    const lines = nameLines(d.name), pop = 1 - .32 * Math.exp(-u * 6) * Math.cos(u * 15) + .012 * Math.sin(u * 2), k = Math.max(0, pop);
    y += lines.length > 1 ? P.H * .03 : 0;
    const w = P.W * .84, h = P.H * (lines.length > 1 ? .33 : .27), rise = 0;
    g.save(); g.translate(x, y + rise); g.scale(k, k); g.rotate(-.022 * Math.exp(-u) + .004 * Math.sin(u * 1.3));
    g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = h * .15; g.shadowOffsetY = h * .04;
    const bg = g.createLinearGradient(0, -h / 2, 0, h / 2); bg.addColorStop(0, '#c4161f'); bg.addColorStop(1, '#7d0a12'); rr(g, -w / 2, -h / 2, w, h, h * .13); g.fillStyle = bg; g.fill();
    g.shadowBlur = 0; g.shadowOffsetY = 0; g.lineWidth = h * .055; g.strokeStyle = '#f3bd4e'; g.stroke(); g.lineWidth = h * .012; g.strokeStyle = '#fff0c0'; rr(g, -w / 2 + h * .06, -h / 2 + h * .06, w - h * .12, h - h * .12, h * .08); g.stroke();
    const n = 54; for (let i = 0; i < n; i++) { const [bx, by] = edgePoint(i / n, w, h), on = (i + Math.floor(u * (u < 8 ? 9 : 2.5))) % 3 !== 0; g.fillStyle = on ? '#fff6cf' : '#8a5716'; g.shadowColor = '#ffc24d'; g.shadowBlur = on ? h * .09 : 0; g.beginPath(); g.arc(bx, by, h * .024, 0, TAU); g.fill(); }
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = h * .04;
    const hh = h * .80 / lines.length; let size = hh * .98; for (const l of lines) size = Math.min(size, fitFont(g, l, w * .86, hh * .98, 'Lilita'));
    g.font = `400 ${size}px Lilita`; lines.forEach((l, i) => { const yy = (i - (lines.length - 1) / 2) * size * 1.02 + size * .03; g.lineWidth = size * .09; g.strokeStyle = '#4e0409'; g.strokeText(l, 0, yy); const gr = g.createLinearGradient(0, yy - size / 2, 0, yy + size / 2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#ffd98a'); g.fillStyle = gr; g.fillText(l, 0, yy); });
    g.restore();
    const a = ramp(u, .8, 1.4); if (a > 0) this.title(g, x, Math.max(P.H * .055, y - h * .5 - P.H * .055), `Pick a present!  ·  #${d.order}`, P.H * .068, a, 0, P.W * .8);
  }

  side(g, P, pos, now, { run, reveal, t, u, d }) {
    const H = P.H, X = P.W / 2, { gone, wait } = this.lists(now);
    // the moment itself, repeated large on both sides
    const big = reveal ? 1 - ramp(u, 8, 9) : 0;
    if (reveal && big > 0) {
      g.save(); g.globalAlpha = big * ramp(u, .25, .5); const k = 1 + .5 * Math.exp(-u * 5) * Math.cos(u * 14) + .02 * Math.sin(u * 5); g.translate(X, H * .5); g.scale(k, k);
      if (pos === 'L') { this.title(g, 0, -H * .22, 'Up next', H * .17, 1); this.title(g, 0, H * .12, `#${d.order}`, H * .46, 1); } else { const ls = nameLines(d.name); let z = H * .34; for (const l of ls) z = Math.min(z, fitFont(g, l, P.W * .86, H * .34, 'Xmas', 700)); ls.forEach((l, i) => this.title(g, 0, (i - (ls.length - 1) / 2) * z * 1.05, l, z, 1)); }
      g.restore();
    }
    // counting down on both sides while the names spin
    const left = DRAW_REVEAL - t, num = Math.ceil(left);
    if (run && num >= 1 && num <= 5) {
      const f = num - left, k = 1 + .7 * Math.exp(-f * 9);
      g.save(); g.translate(X, H * .5); g.scale(k, k); this.title(g, 0, 0, String(num), H * .78, ramp(f, 0, .08) * (1 - ramp(f, .72, 1) * .75)); g.restore();
    } else if (run && t > 4.4) this.title(g, X, H * .5, 'Drum roll…', H * .24, ramp(t, 4.4, 4.8) * (1 - ramp(t, 5.6, 6)), 1, P.W * .8);
    const a = (run ? 1 - ramp(t, .4, 1.1) : 1) * (1 - big);
    if (a <= 0 || !this.state.people.length) return;
    const list = pos === 'L' ? wait.map((p) => p.name) : gone.map((p) => `${p.order}. ${p.name}`);
    g.save(); g.globalAlpha = a;
    const w = P.W * .84, h = H * .84; rr(g, X - w / 2, H * .08, w, h, H * .05); g.fillStyle = 'rgba(16,6,10,.72)'; g.fill(); g.lineWidth = H * .008; g.strokeStyle = 'rgba(243,189,78,.85)'; g.stroke();
    this.title(g, X, H * .185, pos === 'L' ? 'Still in the box' : 'Already picked', H * .115, a);
    const cols = list.length > 20 ? 3 : list.length > 6 ? 2 : 1, max = cols * (cols === 3 ? 12 : cols === 2 ? 10 : 6), show = list.length > max ? [...list.slice(0, max - 1), `+ ${list.length - max + 1} more`] : list, rows = Math.max(cols === 1 ? 5 : 4, Math.ceil(show.length / cols)), rh = Math.min(H * .115, H * .61 / rows);
    if (!show.length) { g.fillStyle = '#e8cfa6'; fitFont(g, 'x', w, H * .07, 'Lilita'); g.fillText(pos === 'L' ? 'Nobody left!' : 'Nobody yet', X, H * .55); }
    show.forEach((n, i) => { const c = Math.floor(i / rows), cw = w * .92 / Math.ceil(show.length / rows), x = X - w * .46 + cw * (c + .5), y = H * .30 + rh * (i % rows + .5); g.fillStyle = pos === 'R' && i === 0 ? '#ffd76e' : '#fff3df'; fitFont(g, n, cw * .9, rh * .74, 'Lilita'); g.fillText(n, x, y); });
    g.restore();
  }

  // Name tags leave the side screens and dive into the box.
  tags(g, P, d, t, box, floor) {
    if (t < .8 || t > LID_DOWN + .1) return;
    const R = this.world.rects, r = makeRng(d.seed + 77), n = Math.min(26, Math.max(12, d.pool.length)), topY = floor + box.h * .80, own = W0(this.world);
    for (let i = 0; i < n; i++) {
      const name = d.pool[i % d.pool.length], q = R[i % 2 ? 'R' : 'L'], x0 = lerp(q.x0, q.x1, r.range(.12, .88)), y0 = lerp(q.y0, q.y1, r.range(.15, .85)), t0 = .8 + r.range(0, 1.6), T = r.range(1.5, 2.0), ph = r.next() * TAU, col = TAGS[r.int(0, 4)], up = r.range(.75, 1.15);
      const v = (t - t0) / T, app = ramp(t, .8, 1.2); if (v >= 1) continue;
      const k = v <= 0 ? 0 : v * v * (3 - 2 * v), cy = R.C.y0 + R.C.h * up, bx = box.x + (x0 < box.x ? -1 : 1) * 8;
      const x = (1 - k) ** 3 * x0 + 3 * (1 - k) ** 2 * k * lerp(x0, bx, .35) + 3 * (1 - k) * k * k * bx + k ** 3 * box.x, y = (1 - k) ** 3 * y0 + 3 * (1 - k) ** 2 * k * (y0 + 10) + 3 * (1 - k) * k * k * cy + k ** 3 * topY;
      const [px, py] = P.px(x, y + Math.sin(t * 3 + ph) * .25), z = P.ppi * 2.1 * own * (1 - .6 * k);
      if (px < -P.W * .4 || px > P.W * 1.4 || py < -P.H * .4 || py > P.H * 1.4) continue;
      g.save(); g.globalAlpha = app;
      // Inside the box the front walls hide it.
      if (k > .75) { const [bx0, by0] = P.px(box.x - box.h * .735, floor + box.h * 1.139), [bx1] = P.px(box.x + box.h * .735, 0), [bm, bmy] = P.px(box.x - box.h * .185, floor + box.h), [, by1] = P.px(0, floor + box.h * 1.067); g.beginPath(); g.moveTo(-9, -P.H); g.lineTo(P.W + 9, -P.H); g.lineTo(P.W + 9, by1); g.lineTo(bx1, by1); g.lineTo(bm, bmy); g.lineTo(bx0, by0); g.lineTo(-9, by0); g.closePath(); g.clip(); }
      g.translate(px, py); g.rotate(Math.sin(t * 5 + ph) * .16 + k * 5 * (i % 2 ? 1 : -1)); g.font = `400 ${z}px Lilita`; const w = Math.min(z * 9, g.measureText(name).width) + z * 1.3;
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = z * .3; rr(g, -w / 2, -z * .8, w, z * 1.6, z * .3); g.fillStyle = col; g.fill(); g.shadowBlur = 0; g.lineWidth = z * .09; g.strokeStyle = '#ffe2a0'; g.stroke(); g.fillStyle = '#fff'; g.fillText(name, 0, z * .04, z * 9); g.restore();
    }
  }
}

// Tags keep one physical size although the side screens see more of the scene.
const W0 = (w) => (w.pos === 'C' ? 1 : w.sideZoom || 1);

function edgePoint(f, w, h) {
  let s = f * 2 * (w + h);
  if (s < w) return [-w / 2 + s, -h / 2]; s -= w;
  if (s < h) return [w / 2, -h / 2 + s]; s -= h;
  if (s < w) return [w / 2 - s, h / 2]; s -= w;
  return [-w / 2, h / 2 - s];
}
