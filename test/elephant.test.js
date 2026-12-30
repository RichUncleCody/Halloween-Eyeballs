import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Elephant } from '../server/elephant.js';
import { DRAW_REVEAL, DRAW_SECONDS } from '../shared/christmas.js';

test('draws everybody exactly once, in a numbered order', () => {
  const e = new Elephant();
  e.setNames('Ann\nBob, Cat;Dee\n\n  Eve  ');
  const drawn = [];
  for (let d; (d = e.next(0));) drawn.push([d.order, d.name]);
  assert.deepEqual(drawn.map((d) => d[0]), [1, 2, 3, 4, 5]);
  assert.deepEqual(drawn.map((d) => d[1]).sort(), ['Ann', 'Bob', 'Cat', 'Dee', 'Eve']);
  assert.equal(e.next(0), null);
});

test('two people may share a name', () => {
  const e = new Elephant();
  e.setNames(['Chris', 'Chris']);
  assert.notEqual(e.next(0).id, e.next(0).id);
  assert.equal(e.next(0), null);
});

test('editing the list keeps turns, putting back renumbers', () => {
  const e = new Elephant({ randomInt: () => 0 });
  e.setNames(['Ann', 'Bob', 'Cat']);
  e.next(0); e.next(0);
  e.setNames(['Bob', 'Zed', 'Ann']);
  assert.deepEqual(e.gone().map((p) => p.name), ['Ann', 'Bob']);
  e.putBack(e.gone()[0].id);
  assert.deepEqual(e.gone().map((p) => [p.name, p.order]), [['Bob', 1]]);
  e.reset();
  assert.equal(e.waiting().length, 3);
});

test('busy until the show is over, drawing until the box opens', () => {
  let now = 1000;
  const e = new Elephant({ now: () => now });
  e.setNames(['Ann']);
  const { at } = e.next(400);
  assert.ok(e.busy() && e.drawing());
  now = at + DRAW_REVEAL * 1000 + 1; assert.ok(!e.drawing() && e.busy());
  now = at + DRAW_SECONDS * 1000 + 1; assert.ok(!e.busy());
});

test('survives a restart', () => {
  const a = new Elephant();
  a.setNames(['Ann', 'Bob']); a.setTitle('Gift Swap'); a.next(0);
  const b = new Elephant({ state: JSON.parse(JSON.stringify(a)) });
  assert.deepEqual(b.view().people, a.view().people);
  assert.equal(b.active, true); assert.equal(b.title, 'Gift Swap');
  assert.equal(new Elephant({ state: { people: 'junk', draw: 4 } }).people.length, 0);
});
