// Runs the Christmas show: scenes, weather, light colours, big events and
// little ones. Shares its scheduling machinery with the Halloween Director.

import { Director } from './director.js';
import { EYES, LEAD_MS } from '../shared/catalog.js';
import {
  SCENES, SCENE_MAP, XMAS_SPECIALS, XMAS_SPECIAL_MAP, XMAS_QUIRKS, XMAS_QUIRK_MAP,
  XMAS_MESSAGES, LIGHTS, SKIES, allowedIn,
} from '../shared/christmas.js';

const SCENE_FADE = 5000;

export class ChristmasDirector extends Director {
  constructor(opts = {}) {
    super(opts);
    this.catalog = { specials: XMAS_SPECIALS, specialMap: XMAS_SPECIAL_MAP, quirks: XMAS_QUIRKS, quirkMap: XMAS_QUIRK_MAP, messages: XMAS_MESSAGES };
    const want = this.config.scene;
    this.scene = SCENE_MAP[want] ? want : 'village';
    this.sky = 'flurries';
    this.lights = LIGHTS[this.config.lights] ? this.config.lights : 'classic';
    this.paused = opts.paused || (() => false);
    this.nextSceneAt = this.nextSkyAt = this.nextLightsAt = 0;
  }

  start() {
    if (this.started) return;
    this.started = true;
    const now = this.now();
    this.startedAt = now;
    this.nextSpecialAt = now + this.rand(35, 60) * 1000;
    this.nextQuirkAt = now + this.rand(12, 25) * 1000;
    this.nextSkyAt = now + this.rand(120, 240) * 1000;
    this.nextLightsAt = now + this.config.chapterMinutes * 60000;
    this.scheduleScene();
    this.tickHandle = setInterval(() => {
      try { this.tick(); } catch (err) { console.error('[christmas]', err); }
    }, 1000);
  }

  scheduleScene() { this.nextSceneAt = this.now() + this.config.sceneMinutes * 60000 * this.rand(0.8, 1.2); }

  tick() {
    const now = this.now();
    this.fx = this.fx.filter((f) => f.at + f.dur * 1000 > now);
    if (this.asleep || this.paused() || !this.config.auto) return;
    if (now < this.busyUntil) return;
    if (now >= this.nextSpecialAt) {
      const def = this.pickSpecial();
      if (def) this.runSpecial(def.id); else this.nextSpecialAt = now + 60000;
    } else if (now >= this.nextSceneAt && !SCENE_MAP[this.config.scene]) {
      this.setScene();
    } else if (now >= this.nextQuirkAt && now >= this.busyUntil + 3000 && now < this.nextSpecialAt - 8000) {
      const q = this.pickQuirk();
      if (q) this.runQuirk(q.id);
      this.nextQuirkAt = now + Math.max(10000, this.erlang(this.config.quirkMean * 1000));
    } else if (now >= this.nextSkyAt) {
      this.setSky();
    } else if (now >= this.nextLightsAt && !LIGHTS[this.config.lights]) {
      this.setLights();
    }
  }

  // ------------------------------------------------------------- scenery
  setScene(id) {
    if (!id) id = this.weighted(SCENES.filter((s) => s.id !== this.scene), (s) => s.weight).id;
    if (!SCENE_MAP[id]) throw new Error(`unknown scene: ${id}`);
    const at = this.now() + LEAD_MS;
    this.scheduleScene();
    if (id === this.scene) return { at, scene: id };
    this.endFx(at);
    this.scene = id;
    this.emit({ type: 'scene', at, scene: id, dur: SCENE_FADE, dir: this.chance(0.5) ? 1 : -1 });
    this.busyUntil = at + SCENE_FADE;
    this.log('scene', id);
    return { at, scene: id };
  }

  setSky(id) {
    if (!id) id = this.weighted(Object.keys(SKIES).filter((s) => s !== this.sky), (s) => SKIES[s].weight);
    if (!SKIES[id]) throw new Error(`unknown weather: ${id}`);
    this.sky = id;
    this.nextSkyAt = this.now() + this.rand(180, 420) * 1000;
    this.log('weather', id);
    return this.emit({ type: 'sky', sky: id, dur: 12000 });
  }

  setLights(id) {
    if (!id) id = this.pick(Object.keys(LIGHTS).filter((s) => s !== this.lights));
    if (!LIGHTS[id]) throw new Error(`unknown lights: ${id}`);
    this.lights = id;
    this.nextLightsAt = this.now() + this.config.chapterMinutes * 60000 * this.rand(0.7, 1.3);
    this.log('lights', id);
    return this.emit({ type: 'lights', lights: id, dur: 2500 });
  }

  // -------------------------------------------------------------- events
  isEnabled(id) {
    const def = XMAS_SPECIAL_MAP[id] || XMAS_QUIRK_MAP[id];
    return super.isEnabled(id) && allowedIn(def, this.scene);
  }

  // Asked for by hand in the wrong place? Go there first, then play it.
  ensureScene(def) {
    if (allowedIn(def, this.scene)) return 0;
    this.setScene(def.scenes === 'out' ? this.pick(SCENES.filter((s) => s.outdoors).map((s) => s.id)) : def.scenes);
    return SCENE_FADE - 600;
  }

  runSpecial(id, params = {}, opts = {}) {
    const def = XMAS_SPECIAL_MAP[id];
    if (!def) throw new Error(`unknown special: ${id}`);
    return super.runSpecial(id, params, { ...opts, delay: this.ensureScene(def) });
  }

  runQuirk(id, params = {}, opts = {}) {
    const def = XMAS_QUIRK_MAP[id];
    if (!def) throw new Error(`unknown quirk: ${id}`);
    return super.runQuirk(id, params, { ...opts, delay: this.ensureScene(def) });
  }

  sleep() {
    if (this.asleep) return;
    const at = this.now() + LEAD_MS;
    this.endFx(at);
    this.asleep = true;
    this.emit({ type: 'sleep', at, asleep: true, dur: 3000 });
    this.log('sleep', 'sleep');
  }

  wake() {
    if (!this.asleep) return;
    this.asleep = false;
    this.emit({ type: 'sleep', asleep: false, dur: 2500 });
    this.nextSpecialAt = Math.max(this.nextSpecialAt, this.now() + 30000);
    this.log('sleep', 'wake');
  }

  setConfig(patch = {}) {
    const before = this.config;
    const c = super.setConfig(patch);
    if (c.sceneMinutes !== before.sceneMinutes) this.scheduleScene();
    if (SCENE_MAP[c.scene] && c.scene !== this.scene) this.setScene(c.scene);
    if (LIGHTS[c.lights] && c.lights !== this.lights) this.setLights(c.lights);
    return c;
  }

  snapshot() {
    const now = this.now();
    return { asleep: this.asleep, scene: this.scene, sky: this.sky, lights: this.lights, fx: this.fx.filter((f) => f.at + f.dur * 1000 > now) };
  }

  status() {
    const s = super.status(), now = this.now();
    delete s.palette; delete s.mode; delete s.modeEndsIn; delete s.nextPaletteIn;
    return { ...s, scene: this.scene, sky: this.sky, lights: this.lights, nextSceneIn: SCENE_MAP[this.config.scene] ? null : Math.round((this.nextSceneAt - now) / 1000) };
  }
}
export { EYES };
