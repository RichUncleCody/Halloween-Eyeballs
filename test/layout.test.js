import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LAYOUT, PANO, normalizeLayout, sizeOf, rectOf, gapsOf, placeByGaps, sceneMap, sceneRect } from '../shared/layout.js';

const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m || ''} ${a} vs ${b}`);

test('sizes come from the diagonal and the shape', () => {
  const { w, h } = sizeOf({ diag: 65, aspect: '16:9' });
  near(Math.hypot(w, h), 65); near(w / h, 16 / 9);
});

test('normalizeLayout survives junk and keeps the centre at the origin', () => {
  assert.deepEqual(normalizeLayout(null), normalizeLayout(DEFAULT_LAYOUT));
  const l = normalizeLayout({ screens: { C: { diag: 'x', aspect: 'constructor', x: 10, y: 5 }, L: { diag: 1e9, x: -50, y: NaN } } });
  assert.deepEqual([l.screens.C.x, l.screens.C.y], [0, 0]);
  assert.equal(l.screens.C.aspect, '16:9');
  assert.equal(l.screens.L.diag, 400);
  assert.equal(l.screens.L.x, -60);
});

test('tape-measure gaps round-trip', () => {
  const l = normalizeLayout(null);
  for (const side of ['L', 'R']) {
    placeByGaps(l, side, { gap: 7, drop: -3 });
    const g = gapsOf(l, side);
    near(g.gap, 7); near(g.drop, -3);
  }
  near(l.screens.L.x, -l.screens.R.x);
});

test('the artwork covers every screen, however they are hung', () => {
  const walls = [DEFAULT_LAYOUT,
    { screens: { L: { diag: 27, x: -30, y: 0 }, C: { diag: 27, x: 0, y: 0 }, R: { diag: 27, x: 30, y: 0 } } },
    { screens: { L: { diag: 24, x: -20, y: -60 }, C: { diag: 98, x: 0, y: 0 }, R: { diag: 24, x: 20, y: -60 } } },
    { screens: { L: { diag: 32, x: -56, y: 40 }, C: { diag: 65, x: 0, y: 0 }, R: { diag: 32, x: 90, y: 10 } } }];
  for (const w of walls) {
    const l = normalizeLayout(w), k = sceneMap(l).k;
    for (const e of ['L', 'C', 'R']) {
      const r = sceneRect(l, e);
      assert.ok(r.x0 >= PANO.x0 && r.x1 <= PANO.x1 && r.y0 >= PANO.y0 - 1e-6 && r.y1 <= PANO.y1 + 1e-6, `${e} ${JSON.stringify(r)}`);
      const life = rectOf(l.screens[e]).w / k;
      if (e === 'C') near(r.w, life); else assert.ok(r.w >= life - 1e-6 && r.w <= life * l.sideZoom + 1e-6, `${e} zoom`);
    }
  }
});

test('the side zoom has sane limits and 1 means life size', () => {
  assert.equal(normalizeLayout({}).sideZoom, DEFAULT_LAYOUT.sideZoom);
  assert.equal(normalizeLayout({ sideZoom: 99 }).sideZoom, 2);
  const l = normalizeLayout({ sideZoom: 1 });
  near(sceneRect(l, 'L').w * sceneMap(l).k, rectOf(l.screens.L).w);
});
