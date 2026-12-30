import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ChristmasDirector } from '../server/christmas.js';
import { EFFECTS } from '../public/js/xmas/effects.js';
import { SCENE_MAP, SKIES, XMAS_SPECIALS, XMAS_QUIRKS, allowedIn } from '../shared/christmas.js';

function sim(opts = {}) {
  let now = 1_700_000_000_000; const sent = [];
  const d = new ChristmasDirector({ send: (e) => sent.push(e), now: () => now, ...opts });
  d.start(); clearInterval(d.tickHandle);
  return { d, sent, run(s) { for (let i = 0; i < s; i++) { now += 1000; d.tick(); } } };
}

test('every Christmas event has a picture to go with it', () => {
  const ids = [...XMAS_SPECIALS, ...XMAS_QUIRKS].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(EFFECTS[id], id);
});

test('an evening visits every scene and only plays events that fit it', () => {
  const { d, sent, run } = sim();
  run(4 * 3600);
  const scenes = new Set(sent.filter((e) => e.type === 'scene').map((e) => e.scene));
  assert.deepEqual([...scenes].sort(), Object.keys(SCENE_MAP).sort());
  let scene = 'village';
  const all = [...XMAS_SPECIALS, ...XMAS_QUIRKS];
  let n = 0;
  for (const e of sent) {
    if (e.type === 'scene') scene = e.scene;
    const def = e.type === 'fx' && all.find((x) => x.id === e.id);
    if (def) { n++; assert.ok(allowedIn(def, scene), `${def.id} in ${scene}`); }
  }
  assert.ok(n > 60, `${n} events`);
  assert.ok(SKIES[d.status().sky]);
  assert.equal(d.status().palette, undefined);
});

test('asking for an indoor event outdoors goes indoors first', () => {
  const { d, sent } = sim();
  const def = XMAS_SPECIALS.find((x) => x.scenes === 'room');
  const ev = d.runSpecial(def.id);
  const sc = sent.find((e) => e.type === 'scene');
  assert.equal(sc.scene, 'room');
  assert.ok(sent.find((e) => e.type === 'fx' && e.id === def.id).at > sc.at, JSON.stringify(ev));
});

test('nothing happens by itself during White Elephant mode', () => {
  const { sent, run } = sim({ paused: () => true });
  run(3600);
  assert.equal(sent.length, 0);
});
