// Control panel: everything here goes through the same HTTP API you can
// call from scripts, Home Assistant, a Stream Deck, etc.

import { ASPECTS, normalizeLayout, rectOf, gapsOf, placeByGaps } from '/shared/layout.js';

const $ = (s) => document.querySelector(s);
const tokenInput = $('#token');
tokenInput.value = localStorage.getItem('eyeballs-token') || '';
tokenInput.addEventListener('change', () => localStorage.setItem('eyeballs-token', tokenInput.value));

let catalog = null;
let state = null;

function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = err ? 'show err' : 'show';
  clearTimeout(toast.h);
  toast.h = setTimeout(() => { t.className = ''; }, 1800);
}

async function post(url, body = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (tokenInput.value) headers.Authorization = `Bearer ${tokenInput.value}`;
  try {
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast(j.error || `Error ${r.status}`, true); return null; }
    refresh();
    return j;
  } catch (err) {
    toast('Server unreachable', true);
    return null;
  }
}

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const k of kids) e.append(k);
  return e;
}

function fxButton(item, kind) {
  const cb = el('input', { type: 'checkbox', title: 'Include in auto rotation' });
  cb.addEventListener('click', (e) => e.stopPropagation());
  cb.addEventListener('change', () => {
    const disabled = new Set(state.config.disabled);
    if (cb.checked) disabled.delete(item.id); else disabled.add(item.id);
    post('/api/config', { disabled: [...disabled] });
  });
  const b = el('button', { class: 'fxbtn', 'data-id': item.id, title: `${item.title} (${item.dur}s)`, onclick: async () => {
    const r = await post(`/api/trigger/${item.id}`);
    if (r) toast(`${item.emoji} ${item.title}`);
  } }, el('span', { class: 'e' }, item.emoji), el('span', {}, item.title), cb);
  b._cb = cb;
  return b;
}

// The page is built from the catalogue of whichever theme is on.
async function build() {
  catalog = await (await fetch('/api/catalog', { cache: 'no-store' })).json();
  const xmas = catalog.theme === 'christmas', theme = catalog.themes.find((x) => x.id === catalog.theme);
  document.body.className = catalog.theme;
  $('#title').textContent = `${theme.emoji} ${theme.title}`;
  $('#msgTitle').textContent = xmas ? 'Message in lights' : 'Writing on the wall';
  $('#msgBtn').textContent = xmas ? '💡 Light it up' : '🩸 Write';
  $('#themes').replaceChildren(...catalog.themes.map((x) => el('button', { class: x.id === catalog.theme ? 'on' : '', 'aria-pressed': String(x.id === catalog.theme), onclick: () => post('/api/theme', { theme: x.id }).then((r) => r && toast(`${x.emoji} ${x.title}`)) }, `${x.emoji} ${x.title}`)));
  $('#specials').replaceChildren(...catalog.specials.map((s) => fxButton(s, 'special')));
  $('#quirks').replaceChildren(...catalog.quirks.map((s) => fxButton(s, 'quirk')));
  const c = (v) => `rgb(${v.map((x) => Math.round(x * 255)).join(',')})`;
  if (xmas) {
    const auto = (key, title, items) => [el('button', { [`data-${key}`]: 'auto', onclick: () => post('/api/config', { [key]: 'auto' }) }, '🔁 Rotate'), ...items];
    $('#scenes').replaceChildren(...auto('scene', 'Rotate', catalog.scenes.map((s) => el('button', { 'data-scene': s.id, class: 'scene', style: `background-image:url(/art/thumb-${s.id}.webp)`, onclick: () => post('/api/config', { scene: s.id }).then((r) => r && toast(`${s.emoji} ${s.title}`)) }, el('span', {}, s.title)))));
    $('#lights').replaceChildren(...auto('lights', 'Rotate', Object.entries(catalog.lights).map(([id, l]) => {
      const sw = el('span', { class: 'swatch' }); sw.style.background = `conic-gradient(${l.colors.map((x, i) => `${c(x)} ${i * 25}% ${i * 25 + 25}%`).join(',')})`;
      return el('button', { 'data-lights': id, onclick: () => post('/api/config', { lights: id }) }, sw, l.title);
    })));
    $('#skies').replaceChildren(...Object.entries(catalog.skies).map(([id, s]) => el('button', { 'data-sky': id, onclick: () => post('/api/weather', { weather: id }) }, s.title)));
  } else {
    $('#moods').replaceChildren(...Object.keys(catalog.moods).map((m) => el('button', { onclick: () => post('/api/mood', { mood: m, hold: 20 }).then((r) => r && toast(`Mood: ${m} (20 s)`)) }, m)));
    $('#modes').replaceChildren(...catalog.modes.map((m) => el('button', { 'data-mode': m.id, onclick: () => post('/api/mode', { mode: m.id }) }, m.title)));
    $('#palettes').replaceChildren(...Object.entries(catalog.palettes).map(([id, p]) => {
      const sw = el('span', { class: 'swatch' }); sw.style.background = `radial-gradient(${c(p.irisA)}, ${c(p.irisB)})`;
      return el('button', { onclick: () => post('/api/palette', { palette: id }) }, sw, p.title);
    }), el('button', { onclick: () => post('/api/palette', {}) }, '🎲 Surprise'));
  }
}

async function init() {
  await build();
  await refresh();
  setInterval(refresh, 1500);
}

function fmtAgo(t) {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`;
}
function fmtIn(s) { return s <= 0 ? 'any moment' : s < 90 ? `${s}s` : `${Math.round(s / 60)} min`; }

async function refresh() {
  try {
    state = await (await fetch('/api/state', { cache: 'no-store' })).json();
  } catch {
    $('#screens').innerHTML = '<p>⚠️ Server unreachable</p>';
    return;
  }
  if (state.theme !== catalog.theme) await build();
  renderElephant();
  renderLayout();
  const scr = $('#screens');
  scr.innerHTML = '';
  for (const pos of ['L', 'C', 'R']) {
    const cs = state.clients.filter((c) => c.pos === pos && !c.preview);
    const st = cs[0]?.status || {};
    scr.append(el('div', { class: `scr ${cs.length ? 'up' : 'down'}` },
      el('b', {}, pos),
      el('small', {}, cs.length ? `${cs.length > 1 ? cs.length + ' screens · ' : ''}${st.fps ? st.fps + ' fps' : 'connected'}` : 'not connected'),
      el('small', {}, cs.length ? `keep-awake: ${st.wake || '?'}` : ''),
    ));
  }
  const active = state.active.filter((a) => a.kind === 'special')[0];
  const rows = [
    ['Now', active ? `${(catalog.specials.find((s) => s.id === active.id) || {}).emoji || ''} ${active.id} (${active.endsIn}s left)` : state.asleep ? '😴 asleep' : 'ambient'],
    ...(state.theme === 'christmas'
      ? [['Scene', `${(catalog.scenes.find((s) => s.id === state.scene) || {}).title || state.scene}${state.config.scene === 'auto' ? ` (next in ${fmtIn(state.nextSceneIn)})` : ' (pinned)'}`],
        ['Weather', (catalog.skies[state.sky] || {}).title || state.sky],
        ['Lights', (catalog.lights[state.lights] || {}).title || state.lights]]
      : [['Gaze mode', `${state.mode} (${state.modeEndsIn}s)`],
        ['Palette', [...new Set(Object.values(state.palette || {}).map((p) => (typeof p === 'string' ? p : 'custom')))].join(' / ')]]),
    ['Next special', state.config.auto ? fmtIn(state.nextSpecialIn) : 'auto off'],
    ['Next quirk', state.config.auto ? fmtIn(state.nextQuirkIn) : 'auto off'],
    ['Uptime', `${Math.floor(state.uptime / 3600)}h ${Math.floor((state.uptime % 3600) / 60)}m`],
  ];
  const dl = $('#statusList');
  dl.innerHTML = '';
  for (const [k, v] of rows) dl.append(el('dt', {}, k), el('dd', {}, v));

  const disabled = new Set(state.config.disabled);
  for (const b of document.querySelectorAll('.fxbtn')) {
    const id = b.dataset.id;
    b._cb.checked = !disabled.has(id);
    b.classList.toggle('off', disabled.has(id));
    b.classList.toggle('playing', state.active.some((a) => a.id === id));
  }
  for (const b of document.querySelectorAll('[data-mode]')) b.classList.toggle('on', b.dataset.mode === state.mode);
  // Pinned choices are outlined; while rotating, the current one is just marked.
  for (const key of ['scene', 'lights']) for (const b of document.querySelectorAll(`[data-${key}]`)) { b.classList.toggle('on', b.dataset[key] === state.config[key]); b.classList.toggle('playing', b.dataset[key] === state[key]); }
  for (const b of document.querySelectorAll('[data-sky]')) b.classList.toggle('on', b.dataset.sky === state.sky);
  $('#sleepBtn').textContent = state.asleep ? '⏰ Wake up' : '😴 Sleep';

  const f = $('#cfgForm');
  if (!f.contains(document.activeElement)) {
    f.auto.checked = state.config.auto;
    f.specialMean.value = state.config.specialMean;
    f.quirkMean.value = state.config.quirkMean;
    f.chapterMinutes.value = state.config.chapterMinutes;
    f.sceneMinutes.value = state.config.sceneMinutes;
  }

  const h = $('#history');
  h.innerHTML = '';
  for (const e of state.history.slice(0, 24)) {
    const it = (catalog.specials.find((s) => s.id === e.id) || catalog.quirks.find((s) => s.id === e.id));
    h.append(el('li', {}, el('b', {}, `${it ? it.emoji + ' ' + it.title : e.id}`), ` · ${e.kind}${e.manual ? ' (manual)' : ''} · ${fmtAgo(e.t)}`));
  }
}

// generic POST buttons
for (const b of document.querySelectorAll('[data-post]')) {
  b.addEventListener('click', () => {
    if (b.dataset.confirm && !confirm(b.dataset.confirm)) return;
    post(b.dataset.post).then((r) => r && toast(b.textContent.trim()));
  });
}
$('#sleepBtn').addEventListener('click', () => post(state?.asleep ? '/api/wake' : '/api/sleep'));

$('#msgForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const words = [f.L.value, f.C.value, f.R.value].map((w) => w.trim());
  post('/api/trigger/message', words.some(Boolean) ? { words } : {}).then((r) => r && toast('Message sent'));
});

$('#cfgForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  post('/api/config', {
    auto: f.auto.checked, specialMean: Number(f.specialMean.value), quirkMean: Number(f.quirkMean.value), chapterMinutes: Number(f.chapterMinutes.value), sceneMinutes: Number(f.sceneMinutes.value),
  }).then((r) => r && toast('Saved'));
});

// gaze pad: top-down view of the room, monitors along the top edge
const pad = $('#pad'), dot = $('#dot');
let lastLook = 0;
function lookFromEvent(e, force) {
  const r = pad.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
  dot.style.display = 'block';
  dot.style.left = `${px * 100}%`;
  dot.style.top = `${py * 100}%`;
  const now = performance.now();
  if (!force && now - lastLook < 120) return;
  lastLook = now;
  const x = (px - 0.5) * 22, z = Math.max(0.6, py * 14);
  post('/api/look', { x, y: Number($('#lookY').value), z, hold: Number($('#lookHold').value) || 6, ease: force ? 'dart' : 'track' });
}
let dragging = false;
pad.addEventListener('pointerdown', (e) => { dragging = true; pad.setPointerCapture(e.pointerId); lookFromEvent(e, true); });
pad.addEventListener('pointermove', (e) => { if (dragging) lookFromEvent(e, false); });
pad.addEventListener('pointerup', () => { dragging = false; });

$('#previewBtn').addEventListener('click', () => {
  const p = $('#preview');
  if (p.firstChild) { p.innerHTML = ''; $('#previewBtn').textContent = 'Show'; return; }
  p.append(el('iframe', { src: '/wall', title: 'preview' }));
  $('#previewBtn').textContent = 'Hide';
});

// -------------------------------------------------------- White Elephant
const names = $('#weNames');
let namesDirty = false;
names.addEventListener('input', () => { namesDirty = true; $('#weSave').classList.add('hot'); });
const saveNames = async () => {
  const r = await post('/api/elephant/names', { names: names.value.split('\n') });
  if (r) { namesDirty = false; $('#weSave').classList.remove('hot'); }
  return r;
};
$('#weSave').addEventListener('click', () => saveNames().then((r) => r && toast(`${r.elephant.people.length} names saved`)));
$('#weTitle').addEventListener('change', (e) => post('/api/elephant/title', { title: e.target.value }));
$('#weMode').addEventListener('click', async () => {
  if (namesDirty && !(await saveNames())) return;
  post(`/api/elephant/${state.elephant.active ? 'exit' : 'enter'}`);
});
$('#weDraw').addEventListener('click', async () => {
  if (namesDirty && !(await saveNames())) return;
  const r = await post('/api/elephant/draw');
  if (r) toast('🥁 Drawing…');
});
$('#weReset').addEventListener('click', () => { if (confirm('Put every name back in the box?')) post('/api/elephant/reset'); });

function renderElephant() {
  const e = state.elephant, gone = e.people.filter((p) => p.order).sort((a, b) => b.order - a.order);
  $('#elephant').classList.toggle('live', e.active);
  $('#weState').textContent = e.active ? 'on the screens now' : 'off';
  $('#weMode').textContent = e.active ? '✕ Leave White Elephant mode' : '▶ Enter White Elephant mode';
  $('#weDraw').disabled = e.drawing || !(e.left || namesDirty);
  if (!namesDirty && document.activeElement !== names) names.value = e.people.map((p) => p.name).join('\n');
  if (document.activeElement !== $('#weTitle')) $('#weTitle').value = e.title;
  // No spoilers here either: the name appears when the box opens.
  const hidden = e.drawing ? e.draw.id : null, last = gone.find((p) => p.id !== hidden);
  $('#weNow').textContent = e.drawing ? '🥁 Drawing…' : !e.people.length ? 'Add some names to get started.' : e.left === 0 ? `That was everyone. Last up: ${last?.name}` : last ? `Now: ${last.name} (#${last.order}) · ${e.left} left in the box` : `${e.left} names in the box`;
  $('#weGone').replaceChildren(...gone.filter((p) => p.id !== hidden).map((p) => el('li', { value: p.order }, p.name, ' ', el('button', { class: 'tiny', title: `Put ${p.name} back in the box`, onclick: () => post('/api/elephant/putback', { id: p.id }) }, 'put back'))));
  $('#weButton').textContent = `${location.origin}/button`;
  $('#weButton').href = `/button${tokenInput.value ? `?token=${encodeURIComponent(tokenInput.value)}` : ''}`;
  $('#weHook').textContent = `${location.origin}/hook/draw${tokenInput.value ? '?token=<your token>' : ''}`;
}

// ---------------------------------------------------------------- layout
let wall = null, wallDirty = 0, drag = null, sendTimer = 0;
const unitSel = $('#unit'), SIDE = { L: 'Left', C: 'Centre', R: 'Right' };
unitSel.value = localStorage.getItem('screens-unit') || 'in';
unitSel.addEventListener('change', () => { localStorage.setItem('screens-unit', unitSel.value); drawWall(); });
const U = () => (unitSel.value === 'cm' ? 2.54 : 1), show = (v) => String(Math.round(v * U() * 10) / 10);

function pushWall() {
  wallDirty = performance.now();
  drawWall();
  clearTimeout(sendTimer);
  sendTimer = setTimeout(() => post('/api/layout', { layout: wall }), 250);
}
function mirrorFrom(side) {
  if (!$('#mirror').checked || side === 'C') return;
  const o = side === 'L' ? 'R' : 'L', s = wall.screens[side];
  wall.screens[o] = { ...s, x: 2 * wall.screens.C.x - s.x };
}
function renderLayout() {
  $('#alignBtn').classList.toggle('on', state.align);
  if (drag || performance.now() - wallDirty < 1500 || $('#screensForm').contains(document.activeElement)) return;
  wall = normalizeLayout(state.layout);
  drawWall();
}
function field(label, value, set, attrs = {}) {
  const i = el('input', { type: 'number', step: '0.1', value, ...attrs });
  i.addEventListener('change', () => { if (i.value !== '' && Number.isFinite(Number(i.value))) { set(Number(i.value) / U()); pushWall(); } });
  return el('label', {}, label, i);
}
function drawWall() {
  if (!wall) return;
  $('#sideZoom').value = wall.sideZoom; $('#sideZoomOut').textContent = `${wall.sideZoom.toFixed(2).replace(/0$/, '')}×`;
  const map = $('#wallmap'), rs = Object.fromEntries(['L', 'C', 'R'].map((e) => [e, rectOf(wall.screens[e])])), v = Object.values(rs);
  if (!drag) {
    const x0 = Math.min(...v.map((r) => r.x0)), x1 = Math.max(...v.map((r) => r.x1)), y0 = Math.min(...v.map((r) => r.y0)), y1 = Math.max(...v.map((r) => r.y1)), m = (x1 - x0) * .06;
    map.view = { x0: x0 - m, w: x1 - x0 + 2 * m, y1: y1 + m, h: y1 - y0 + 2 * m };
    map.style.aspectRatio = `${map.view.w} / ${map.view.h}`;
  }
  const { x0, w, y1, h } = map.view;
  for (const e of ['L', 'C', 'R']) {
    let d = map.querySelector(`[data-s=${e}]`);
    if (!d) { d = el('div', { 'data-s': e, class: 'mon' }); d.addEventListener('pointerdown', (ev) => startDrag(ev, e, d)); map.append(d); }
    const r = rs[e], s = wall.screens[e];
    Object.assign(d.style, { left: `${(r.x0 - x0) / w * 100}%`, top: `${(y1 - r.y1) / h * 100}%`, width: `${r.w / w * 100}%`, height: `${r.h / h * 100}%` });
    d.replaceChildren(el('b', {}, e), el('small', {}, `${show(s.diag)} ${unitSel.value}`));
  }
  const form = $('#screensForm');
  if (form.contains(document.activeElement) && document.activeElement.matches('input, select') && !drag) document.activeElement.blur();
  form.replaceChildren(...['L', 'C', 'R'].map((e) => {
    const s = wall.screens[e], u = unitSel.value, sel = el('select', {}, ...Object.keys(ASPECTS).map((a) => el('option', { value: a }, a)));
    sel.value = s.aspect;
    // Resizing keeps the measured gaps, not the centre points.
    const resize = (fn) => { const keep = { L: gapsOf(wall, 'L'), R: gapsOf(wall, 'R') }; fn(); mirrorFrom(e); placeByGaps(wall, 'L', keep.L); placeByGaps(wall, 'R', keep.R); };
    sel.addEventListener('change', () => { resize(() => { s.aspect = sel.value; }); pushWall(); });
    const kids = [el('h3', {}, SIDE[e]), field(`Diagonal (${u})`, show(s.diag), (v2) => resize(() => { s.diag = Math.max(4, v2); }), { min: 4 }), el('label', {}, 'Shape', sel)];
    if (e !== 'C') {
      const g = gapsOf(wall, e);
      kids.push(field(`Sideways gap to the centre screen (${u})`, show(g.gap), (v2) => { placeByGaps(wall, e, { ...g, gap: v2 }); mirrorFrom(e); }), field(`Its top is this far below the centre screen’s bottom (${u})`, show(g.drop), (v2) => { placeByGaps(wall, e, { ...g, drop: v2 }); mirrorFrom(e); }));
    } else kids.push(el('p', { class: 'hint' }, 'Everything is measured from this one.'));
    return el('div', { class: 'sf' }, ...kids);
  }));
}
function startDrag(ev, e, d) {
  ev.preventDefault();
  d.setPointerCapture(ev.pointerId);
  const s = wall.screens, from = { x: ev.clientX, y: ev.clientY, s: structuredClone(s) };
  drag = e;
  const map = $('#wallmap');
  const move = (m) => {
    const k = map.view.w / map.clientWidth, dx = (m.clientX - from.x) * k, dy = -(m.clientY - from.y) * k;
    // The centre is the origin, so moving it moves the others the other way.
    if (e === 'C') for (const o of ['L', 'R']) { s[o].x = from.s[o].x - dx; s[o].y = from.s[o].y - dy; } else { s[e].x = from.s[e].x + dx; s[e].y = from.s[e].y + dy; mirrorFrom(e); }
    pushWall();
  };
  const up = () => { d.removeEventListener('pointermove', move); drag = null; drawWall(); };
  d.addEventListener('pointermove', move);
  d.addEventListener('pointerup', up, { once: true });
  d.addEventListener('pointercancel', up, { once: true });
}
$('#sideZoom').addEventListener('input', (e) => { if (!wall) return; wall.sideZoom = Number(e.target.value); pushWall(); });
$('#alignBtn').addEventListener('click', () => post('/api/align', { on: !state.align }));
$('#layoutReset').addEventListener('click', () => post('/api/layout', { reset: true }).then((r) => { if (r) { wall = normalizeLayout(r.layout); drawWall(); toast('Back to defaults'); } }));

init();
