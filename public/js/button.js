// The tablet's one big button: starts White Elephant mode, then draws names.
import { Clock } from './clock.js';
import { Awake } from './wakelock.js';
import { DRAW_REVEAL, DRAW_SECONDS } from '/shared/christmas.js';

const $ = (s) => document.getElementById(s);
const token = new URLSearchParams(location.search).get('token');
const clock = new Clock(), awake = new Awake();
let game = null, live = false, sending = false, starting = 0, note = '', noteUntil = 0, build = null, shown = '';

for (let i = 0; i < 24; i++) {
  const b = document.createElement('i'), a = i / 24 * Math.PI * 2;
  b.style.left = `${50 + 46.7 * Math.cos(a)}%`; b.style.top = `${50 + 46.7 * Math.sin(a)}%`;
  document.querySelector('.rim').append(b);
}

function text(el, s) { if (el.textContent !== s) el.textContent = s; }
function say(s, ms = 5000) { note = s; noteUntil = performance.now() + ms; render(); }

function render() {
  const d = game?.draw, t = d ? (clock.now() - d.at) / 1000 : 1e9, left = game?.left ?? 0;
  const view = !live || !game ? 'connecting' : !game.active ? 'off' : t < DRAW_REVEAL || sending ? 'drawing' : t < DRAW_SECONDS ? 'reveal'
    : !game.people.length ? 'empty' : !left ? 'done' : 'ready';
  document.body.dataset.view = view;
  // A moment's pause after starting, so a double tap doesn't also draw.
  $('draw').disabled = !(view === 'off' || view === 'ready') || performance.now() < starting;
  text($('label'), view === 'off' ? 'Start White Elephant' : 'Draw the next name');
  if (view !== 'drawing') $('draw').classList.remove('pressed');
  if (game) text($('title'), game.title);

  if (view === 'drawing') {
    const n = Math.ceil(DRAW_REVEAL - t), num = !sending && n <= 5;
    text($('count'), num ? String(n) : 'Drum roll…'); $('count').classList.toggle('words', !num);
  }
  if (view === 'reveal' && shown !== d.key) {
    shown = d.key;
    const el = $('name');
    text(el, d.name);
    // Biggest size that fits the space.
    let fs = Math.min(innerHeight * .34, innerWidth * .3);
    for (; fs > 20; fs *= .93) { el.style.setProperty('--fs', `${fs}px`); if (el.scrollWidth <= el.clientWidth + 1 && el.offsetHeight < innerHeight * .6 && !broken(el, fs)) break; }
  }
  const last = game?.people.filter((p) => p.order).sort((a, b) => b.order - a.order)[0];
  const lines = {
    connecting: 'Connecting…', off: game?.people.length ? `${left} ${left === 1 ? 'name' : 'names'} in the box` : 'Tap to start', empty: 'No names have been added yet',
    drawing: 'Watch the screens!', reveal: `You’re number ${d?.order}. Pick a present!`, done: `Everyone has had a turn! Last up: ${last?.name}`,
    ready: `${left} ${left === 1 ? 'name' : 'names'} left${last ? `  ·  Last up: ${last.name}` : ''}`,
  };
  const noted = performance.now() < noteUntil && view !== 'drawing';
  text($('line'), noted ? note : lines[view]); $('line').classList.toggle('bad', noted);
}
// True if a single word had to be split to fit.
const ruler = document.createElement('canvas').getContext('2d');
function broken(el, fs) { ruler.font = `400 ${fs}px Lilita`; return el.textContent.split(/\s+/).some((w) => ruler.measureText(w).width > el.clientWidth - fs * .72); }

function connect() {
  const es = new EventSource('/events?preview=1');
  es.onmessage = (m) => {
    const ev = JSON.parse(m.data);
    if (ev.type === 'hello') {
      if (build && build !== ev.build) return location.reload();
      build = ev.build; live = true; game = ev.state.elephant; clock.sync().catch(() => {});
    } else if (ev.type === 'elephant') { game = ev.elephant; if (game.busy) sending = false; }
    render();
  };
  es.onerror = () => { live = false; render(); if (es.readyState === 2) setTimeout(connect, 2000); };
}

async function press() {
  if (sending || $('draw').disabled) return;
  const start = !game.active;
  if (start) starting = performance.now() + 2500; else sending = true;
  noteUntil = 0;
  $('draw').classList.add('pressed'); navigator.vibrate?.(60);
  render();
  try {
    const r = await fetch(`/api/elephant/${start ? 'enter' : 'draw'}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: '{}' });
    const b = await r.json().catch(() => ({}));
    if (r.ok && start) { game = b.elephant; return render(); }
    if (r.ok) return void setTimeout(() => { sending = false; render(); }, 1500); // the event below is quicker
    sending = false; starting = 0;
    say(r.status === 401 ? 'This page needs the control token: /button?token=…' : `Couldn’t ${start ? 'start' : 'draw'}: ${b.error || r.status}`);
  } catch { sending = false; starting = 0; say('Couldn’t reach the server. Try again.'); }
  render();
}

$('draw').addEventListener('click', press);
document.addEventListener('pointerup', () => awake.enable());
document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake.enable(); clock.sync().catch(() => {}); } });
document.addEventListener('contextmenu', (e) => e.preventDefault());
const root = document.documentElement, canFull = root.requestFullscreen || root.webkitRequestFullscreen;
const isFull = () => document.fullscreenElement || document.webkitFullscreenElement || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
const fullBtn = () => { $('full').hidden = !canFull || !!isFull(); };
$('full').addEventListener('click', () => canFull.call(root)?.catch?.(() => {}));
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, fullBtn);

fullBtn(); awake.enable(); render(); connect();
document.fonts?.load('20px Lilita');
setInterval(render, 100); setInterval(() => clock.sync().catch(() => {}), 60000);
let prev = performance.now(); setInterval(() => { const n = performance.now(); clock.tick(n - prev); prev = n; }, 250);
