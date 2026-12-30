// White Elephant gift exchange: keeps the guest list and draws who goes next.

import crypto from 'node:crypto';
import { DRAW_REVEAL, DRAW_SECONDS } from '../shared/christmas.js';

const MAX_NAMES = 200;
const clean = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);

export class Elephant {
  // state: { active, title, people: [{ id, name, order }], draw }
  constructor({ state = {}, onChange = () => {}, now = () => Date.now(), randomInt = (n) => crypto.randomInt(n) } = {}) {
    this.now = now;
    this.randomInt = randomInt;
    this.onChange = onChange;
    this.active = !!state.active;
    this.title = clean(state.title) || 'White Elephant';
    this.people = [];
    this.draw = state.draw && typeof state.draw.name === 'string' ? state.draw : null;
    for (const p of Array.isArray(state.people) ? state.people : []) {
      const name = clean(p?.name);
      if (name) this.people.push({ id: String(p.id || crypto.randomUUID()), name, order: Number.isInteger(p.order) ? p.order : null });
    }
  }

  toJSON() { return { active: this.active, title: this.title, people: this.people, draw: this.draw }; }
  waiting() { return this.people.filter((p) => p.order === null); }
  gone() { return this.people.filter((p) => p.order !== null).sort((a, b) => a.order - b.order); }
  drawing() { return !!this.draw && this.now() < this.draw.at + DRAW_REVEAL * 1000; }
  busy() { return !!this.draw && this.now() < this.draw.at + DRAW_SECONDS * 1000; }
  changed() { this.onChange(this); }

  // Replace the list from the control panel's text box, keeping the turns of
  // anyone who is still on it. Two people may share a name.
  setNames(names) {
    const list = (Array.isArray(names) ? names : String(names ?? '').split(/[\n,;]+/)).map(clean).filter(Boolean).slice(0, MAX_NAMES);
    const old = [...this.people];
    this.people = list.map((name) => {
      const i = old.findIndex((p) => p.name === name);
      return i >= 0 ? old.splice(i, 1)[0] : { id: crypto.randomUUID(), name, order: null };
    });
    this.renumber();
    this.changed();
  }

  renumber() { this.gone().forEach((p, i) => { p.order = i + 1; }); }

  setActive(on) { this.active = !!on; this.changed(); }
  setTitle(t) { this.title = clean(t) || 'White Elephant'; this.changed(); }
  reset() { for (const p of this.people) p.order = null; this.draw = null; this.changed(); }

  // Put somebody back in the box (they were in the kitchen).
  putBack(id) {
    const p = id ? this.people.find((x) => x.id === id) : this.gone().at(-1);
    if (!p || p.order === null) return null;
    p.order = null;
    if (this.draw?.id === p.id) this.draw = null;
    this.renumber();
    this.changed();
    return p;
  }

  next(leadMs) {
    const pool = this.waiting();
    if (!pool.length) return null;
    const p = pool[this.randomInt(pool.length)];
    p.order = this.gone().length + 1;
    this.active = true;
    this.draw = { key: crypto.randomUUID(), id: p.id, name: p.name, order: p.order, at: Math.round(this.now() + leadMs), seed: this.randomInt(2 ** 31), pool: pool.map((x) => x.name) };
    this.changed();
    return this.draw;
  }

  view() {
    return { active: this.active, title: this.title, people: this.people, draw: this.draw, drawing: this.drawing(), busy: this.busy(), left: this.waiting().length };
  }
}
