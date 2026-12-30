// One screen of the Christmas show. /L, /C or /R picks which one this is.

import { sceneRect, rectOf, normalizeLayout, DEFAULT_LAYOUT, PANO } from '/shared/layout.js';
import { XMAS_SPECIAL_MAP, XMAS_QUIRK_MAP, SCENE_MAP, LIGHTS, SKIES } from '/shared/christmas.js';
import { Clock } from '../clock.js';
import { Awake } from '../wakelock.js';
import { clamp, smooth, makeRng } from '../util.js';
import { Stage } from './stage.js';
import { World } from './kit.js';
import { Show } from './show.js';
import { EFFECTS } from './effects.js';
import { ElephantStage } from './elephant.js';

const qs = new URLSearchParams(location.search);
const pick = (s) => (['L', 'C', 'R'].includes(s) ? s : null);
const POS = pick((qs.get('pos') || '').toUpperCase()) || pick(location.pathname.replace(/\//g, '').toUpperCase()) || 'C';
const PREVIEW = qs.get('preview') === '1', OFFLINE = qs.get('offline') === '1';
const EMBEDDED = window !== window.top || qs.get('hud') === '0';
const QUALITY = clamp(Number(qs.get('q') ?? 1) || 1, .2, 2);

document.title = `🎄 ${POS} · Christmas`;
const $ = (id) => document.getElementById(id);
const fxc = $('fx'), g = fxc.getContext('2d'), hud = $('hud'), dbg = $('debug');
const clock = new Clock(), awake = new Awake(), world = new World(), show = new Show(world), elephant = new ElephantStage(world);
const state = { connected: false, clientId: null, build: null, layout: normalizeLayout(DEFAULT_LAYOUT), align: false, sleep: { from: 0, to: 0, at: 0, dur: 1 }, missing: '' };
// The scene on screen, and the one it is replacing.
const scn = { id: null, prev: null, at: 0, dur: 1, dir: 1 };
world.pos = POS;

let stage;
try { stage = new Stage($('gl')); } catch (err) { $('error').textContent = `😵 ${err.message}`; throw err; }
stage.maxPixels *= QUALITY * QUALITY;
if (PREVIEW) stage.maxPixels = 480 * 270 * 2;

const P = { W: 1, H: 1, ppi: 1, view: null, px: (x, y) => [(x - P.view[0]) * P.ppi, (P.view[3] - y) * P.ppi] };
let shown = 0;

function layout() {
  P.W = innerWidth; P.H = innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, PREVIEW ? 1 : 2);
  P.dpr = Math.min(dpr, Math.sqrt(3840 * 2160 / (P.W * P.H)));
  world.rects = { L: sceneRect(state.layout, 'L'), C: sceneRect(state.layout, 'C'), R: sceneRect(state.layout, 'R') };
  { const v = Object.values(world.rects); world.bounds = { x0: Math.min(...v.map((r) => r.x0)), x1: Math.max(...v.map((r) => r.x1)), y0: Math.min(...v.map((r) => r.y0)), y1: Math.max(...v.map((r) => r.y1)) }; }
  world.sideZoom = state.layout.sideZoom;
  const r = world.rect;
  // Keep inches true even if the window isn't exactly the screen's shape.
  P.ppi = Math.max(P.W / r.w, P.H / r.h);
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, w = P.W / P.ppi / 2, h = P.H / P.ppi / 2;
  P.view = [cx - w, cy - h, cx + w, cy + h];
  fxc.width = Math.round(P.W * P.dpr); fxc.height = Math.round(P.H * P.dpr);
  stage.resize(P.W, P.H, dpr);
  for (const id of Object.keys(stage.scenes)) load(id);
}

function load(id) {
  const r = world.rect;
  stage.loadScene(id, { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }, PANO).then(() => { state.missing = ''; }).catch((err) => {
    console.error(err); state.missing = `artwork "${id}" didn't load`; delete stage.scenes[id];
    setTimeout(() => { if (scn.id === id && !stage.scenes[id]) load(id); }, 4000);
  });
}

function setScene(id, at, dur, dir = 1) {
  if (!SCENE_MAP[id] || id === scn.id) return;
  Object.assign(scn, { prev: scn.id, id, at, dur, dir });
  if (!stage.scenes[id]) load(id);
}

let resizeTimer = 0;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 120); });
layout();
for (const f of ['700 100px Xmas', '100px Lilita']) document.fonts?.load(f).catch(() => {});

// --------------------------------------------------------------- effects
let fx = [];
function makeApi(ev) {
  const api = {
    id: ev.id, key: ev.key, seed: ev.seed >>> 0, params: ev.params || {}, dur: ev.dur, at: ev.at, cutAt: Infinity, world, rng: makeRng(ev.seed >>> 0),
    endMs: () => Math.min(ev.at + ev.dur * 1000, api.cutAt + 900),
    env(t, fin = 1, fout = 1) { return Math.min(smooth(t / fin), smooth((ev.dur - t) / fout)) * api.cut(t); },
    cut: (t) => (api.cutAt === Infinity ? 1 : smooth(1 - (t - (api.cutAt - ev.at) / 1000) / .9)),
  };
  return api;
}
function startFx(ev) {
  if (fx.some((f) => f.ev.key === ev.key)) return;
  const def = EFFECTS[ev.id];
  if (!def) { console.warn('unknown effect', ev.id); return; }
  const api = makeApi(ev);
  try { fx.push({ ev, api, inst: null, def }); } catch (err) { console.error(ev.id, err); }
}

// ---------------------------------------------------------------- events
function onEvent(ev) {
  const now = clock.now();
  switch (ev.type) {
    case 'hello': {
      state.clientId = ev.id;
      if (state.build && ev.build !== state.build) { location.reload(); return; }
      state.build = ev.build;
      const s = ev.state || {};
      if (s.theme && s.theme !== 'christmas' && !qs.get('theme')) { location.reload(); return; }
      if (s.layout) { state.layout = normalizeLayout(s.layout); layout(); }
      state.align = !!s.align;
      elephant.set(s.elephant);
      if (LIGHTS[s.lights]) show.setLights(s.lights, now, 1, now);
      if (SKIES[s.sky]) show.setSky(s.sky, now, 1, now);
      state.sleep = { from: +!!s.asleep, to: +!!s.asleep, at: now, dur: 1 };
      setScene(s.scene || 'village', now, 1);
      const keys = new Set((s.fx || []).map((f) => f.key));
      fx = fx.filter((f) => keys.has(f.ev.key));
      (s.fx || []).forEach(startFx);
      break;
    }
    case 'scene': setScene(ev.scene, ev.at, ev.dur, ev.dir); break;
    case 'sky': show.setSky(ev.sky, ev.at, ev.dur, now); break;
    case 'lights': show.setLights(ev.lights, ev.at, ev.dur, now); break;
    case 'fx': startFx(ev); break;
    case 'fxEnd': for (const f of fx) if (f.ev.key === ev.key) f.api.cutAt = Math.min(f.api.cutAt, ev.at); break;
    case 'sleep': { const s = state.sleep; state.sleep = { from: sleepAt(now), to: +!!ev.asleep, at: ev.at, dur: ev.dur }; break; }
    case 'layout': state.layout = normalizeLayout(ev.layout); layout(); break;
    case 'align': state.align = ev.on; break;
    case 'elephant': elephant.set(ev.elephant); break;
    case 'reload': setTimeout(() => location.reload(), Math.random() * 300); break;
  }
}
const sleepAt = (now) => { const s = state.sleep; return s.from + (s.to - s.from) * smooth((now - s.at) / s.dur); };

function connect() {
  const es = new EventSource(`/events?pos=${POS}${PREVIEW ? '&preview=1' : ''}`);
  es.onopen = () => { state.connected = true; clock.sync(); };
  es.onmessage = (m) => { try { onEvent(JSON.parse(m.data)); } catch (err) { console.error(err); } };
  es.onerror = () => { state.connected = false; if (es.readyState === EventSource.CLOSED) { es.close(); setTimeout(connect, 3000); } };
}
if (!OFFLINE) {
  clock.sync().finally(connect);
  setInterval(() => clock.sync(5), 60000);
  setInterval(() => {
    if (!state.clientId) return;
    fetch('/api/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: state.clientId, pos: POS, fps: Math.round(fps), wake: awake.label, size: `${P.W}x${P.H}`, render: `${stage.canvas.width}x${stage.canvas.height}`, rtt: Math.round(clock.rtt || 0) }) }).catch(() => {});
  }, 10000);
}

// ?offline=1&scene=village&fx=santa&t=6 freezes one moment, for testing.
if (OFFLINE) {
  const now = Number(qs.get('now')) || clock.now(), f = qs.get('fx');
  if (qs.has('t') || qs.has('now')) clock.frozenAt = now;
  setScene(qs.get('scene') || 'village', now - 1e5, 1);
  if (SKIES[qs.get('sky')]) show.setSky(qs.get('sky'), 0, 1, now);
  if (LIGHTS[qs.get('lights')]) show.setLights(qs.get('lights'), 0, 1, now);
  if (qs.get('align') === '1') state.align = true;
  const def = XMAS_SPECIAL_MAP[f] || XMAS_QUIRK_MAP[f], words = qs.get('words')?.split(',');
  if (def) startFx({ id: f, key: 'local', seed: Number(qs.get('seed') || 1234), dur: def.dur, params: words ? { words } : {}, at: now - Number(qs.get('t') || 0) * 1000 });
}
window.xmas = { stage, world, show, elephant, state, clock, onEvent, frames: () => shown };

// ----------------------------------------------------------------- frame
let last = performance.now(), fps = 60, slow = 0, fast = 0, lastDrop = -1e9;
function frame() {
  requestAnimationFrame(frame);
  const p = performance.now(), dtMs = Math.min(100, p - last); last = p;
  fps += (1000 / Math.max(1, dtMs) - fps) * .05;
  adapt(dtMs, p); clock.tick(dtMs);
  const now = clock.now(), dt = dtMs / 1000;
  if (!scn.id) return;

  const wipe = scn.prev ? clamp((now - scn.at) / scn.dur) : 1;
  if (scn.prev && wipe >= 1 && stage.scenes[scn.id]?.ready) { const old = scn.prev; scn.prev = null; setTimeout(() => { if (scn.id !== old && scn.prev !== old) stage.dropScene(old); }, 1000); }
  const vis = scn.prev && wipe < .5 ? scn.prev : scn.id;
  world.scene = vis; world.meta = stage.scenes[vis]?.ready ? stage.scenes[vis].meta : null;

  const env = show.begin(now), live = [];
  const busy = elephant.active;
  fx = fx.filter((f) => now < f.api.endMs());
  if (!busy) for (const f of fx) {
    const t = (now - f.ev.at) / 1000;
    if (t < 0) continue;
    f.inst ||= f.def(f.api);
    live.push([f, t]);
  }
  show.quietDeer = live.some(([f]) => f.ev.id === 'herd');
  if (scn.prev) { const q = Math.sin(clamp(wipe) * Math.PI); for (let i = 0; i < 90 * q; i++) { const r = makeRng(i + 4), b = world.bounds, x = scn.dir > 0 ? b.x0 + (b.x1 - b.x0) * wipe : b.x1 - (b.x1 - b.x0) * wipe; stage.dot(x + r.range(-9, 9), r.range(b.y0, b.y1), r.range(.5, 2.4), 1, .9, .7, q * Math.abs(Math.sin(now * .004 + i)), { shape: 1 }); } }
  for (const [f, t] of live) if (f.inst.frame) try { f.inst.frame(t, stage, env); } catch (err) { console.error('effect', f.ev.id, err); f.api.cutAt = 0; }
  if (busy) elephant.frame(stage, env, now);
  show.finish(env);
  // The everyday details go behind the events, but need the light the events leave.
  if (!busy) stage.behind(() => show.ambient(stage, env, now));
  env.fade = 1 - sleepAt(now);
  stage.render(env, { view: P.view, scene: scn.id, prev: scn.prev, wipe, dir: scn.dir, time: env.t, dt: clock.frozenAt ? .016 : dt });

  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, fxc.width, fxc.height); g.setTransform(P.dpr, 0, 0, P.dpr, 0, 0); g.globalAlpha = 1;
  if (env.fade > .5) {
    if (!scn.prev && !busy) show.overlay(g, P, now);
    for (const [f, t] of live) if (f.inst.overlay) try { g.save(); f.inst.overlay(g, t, P); g.restore(); } catch (err) { console.error('overlay', f.ev.id, err); }
    if (busy) { g.save(); elephant.overlay(g, P, now, env); g.restore(); }
  }
  if (state.align) drawAlign();
  if (dbg.style.display === 'block') dbg.textContent = [`screen ${POS}   ${Math.round(fps)} fps   render ${stage.canvas.width}x${stage.canvas.height} (x${stage.scale.toFixed(2)})`, `server ${state.connected ? 'connected' : OFFLINE ? 'offline mode' : 'DISCONNECTED'}   rtt ${Math.round(clock.rtt || 0)} ms`, `scene ${scn.id}   keep-awake: ${awake.label}   ${state.missing}`, `fx: ${live.map(([f, t]) => `${f.ev.id} ${t.toFixed(1)}s`).join('  ') || '-'}`].join('\n');
  shown++;
}

// Lines that only join up when the sizes and distances are right.
function drawAlign() {
  // In real inches, whatever part of the scene this screen shows.
  const r = rectOf(state.layout.screens[POS]), ppi = Math.max(P.W / r.w, P.H / r.h), px = (x, y) => [P.W / 2 + (x - (r.x0 + r.x1) / 2) * ppi, P.H / 2 - (y - (r.y0 + r.y1) / 2) * ppi], line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(...px(x0, y0)); g.lineTo(...px(x1, y1)); g.stroke(); };
  g.save(); g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(0, 0, P.W, P.H);
  const u = P.H / 1000; g.lineWidth = 2 * u;
  for (let i = -300; i <= 300; i += 5) { g.strokeStyle = i % 10 ? 'rgba(120,170,255,.25)' : 'rgba(120,170,255,.6)'; if (i >= r.x0 && i <= r.x1) line(i, r.y0, i, r.y1); if (i >= r.y0 && i <= r.y1) line(r.x0, i, r.x1, i); }
  const cs = state.layout.screens; g.lineWidth = 7 * u;
  g.strokeStyle = '#ff4d4d'; line(cs.L.x, cs.L.y, cs.C.x, cs.C.y); g.strokeStyle = '#4dff7a'; line(cs.C.x, cs.C.y, cs.R.x, cs.R.y); g.strokeStyle = '#ffd34d'; line(cs.L.x, cs.L.y, cs.R.x, cs.R.y);
  g.strokeStyle = '#fff'; for (const q of [20, 40, 60]) { const [x, y] = px(0, 0); g.beginPath(); g.arc(x, y, q * ppi, 0, 7); g.stroke(); }
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `400 ${70 * u}px Lilita`; g.fillText(`${POS}  ·  ${cs[POS].diag}″`, P.W / 2, P.H * .16); g.font = `400 ${34 * u}px Lilita`; g.fillText('Grid squares are 5 inches. Lines and circles should run straight from screen to screen.', P.W / 2, P.H * .9, P.W * .95);
  g.restore();
}

function adapt(dtMs, p) {
  if (dtMs > 24) { slow += dtMs; fast = 0; } else { fast += dtMs; slow = Math.max(0, slow - dtMs * .5); }
  if (slow > 2500 && stage.scale > .4) { stage.scale = Math.max(.4, stage.scale * .85); slow = 0; lastDrop = p; stage.resize(P.W, P.H, Math.min(devicePixelRatio || 1, 2)); } else if (fast > 20000 && stage.scale < 1 && p - lastDrop > 90000) { stage.scale = Math.min(1, stage.scale * 1.1); fast = 0; stage.resize(P.W, P.H, Math.min(devicePixelRatio || 1, 2)); }
}
requestAnimationFrame(frame);

// ------------------------------------------------------------- on-screen help
let hudTimer = 0;
function showHud() {
  if (PREVIEW || EMBEDDED) return;
  hud.textContent = `${POS} · ${state.connected ? '● live' : OFFLINE ? 'offline' : '○ connecting…'} · keep-awake: ${awake.label} · click = fullscreen · D = debug`;
  hud.classList.add('show'); document.body.classList.remove('idle'); clearTimeout(hudTimer);
  hudTimer = setTimeout(() => { hud.classList.remove('show'); document.body.classList.add('idle'); }, 6000);
}
const full = () => document.documentElement.requestFullscreen?.().catch(() => {});
addEventListener('mousemove', showHud);
addEventListener('click', () => { awake.enable(); if (!PREVIEW && !document.fullscreenElement) full(); });
addEventListener('keydown', (e) => {
  if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else full(); } else if (e.key === 'd' || e.key === 'D') dbg.style.display = dbg.style.display === 'block' ? 'none' : 'block';
  awake.enable();
});
if (!PREVIEW) { awake.enable(); setTimeout(showHud, 800); }
