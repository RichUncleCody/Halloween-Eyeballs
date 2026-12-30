// Everything the Christmas show can do: the counterpart of catalog.js.
// `scenes` lists where an event makes sense ("out" = village and forest).

export const SCENES = [
  { id: 'village', title: 'Snowy Village',   emoji: '🏘️', weight: 1.4, outdoors: true },
  { id: 'room',    title: 'Yule Log',        emoji: '🪵', weight: 1.2, outdoors: false },
  { id: 'forest',  title: 'Reindeer Forest', emoji: '🌲', weight: 0.9, outdoors: true },
  { id: 'market',  title: 'Christmas Market', emoji: '🎠', weight: 1.2, outdoors: true },
];
export const SCENE_MAP = Object.fromEntries(SCENES.map((s) => [s.id, s]));

export const XMAS_SPECIALS = [
  { id: 'santa',      title: 'Santa Flies By',         emoji: '🎅', dur: 30, weight: 2.2, scenes: 'out' },
  { id: 'moonride',   title: 'Ride Past the Moon',     emoji: '🌕', dur: 18, weight: 1.2, scenes: 'out' },
  { id: 'express',    title: 'North Pole Express',     emoji: '🚂', dur: 32, weight: 1.5, scenes: 'out' },
  { id: 'herd',       title: 'Reindeer Visit',         emoji: '🦌', dur: 28, weight: 1.4, scenes: 'out' },
  { id: 'aurora',     title: 'Northern Lights',        emoji: '🌌', dur: 34, weight: 1.0, scenes: 'out' },
  { id: 'snowfight',  title: 'Snowball Fight',         emoji: '❄️', dur: 22, weight: 1.3, scenes: 'out' },
  { id: 'blizzard',   title: 'Blizzard & Blackout',    emoji: '🌨️', dur: 24, weight: 0.8, scenes: 'out' },
  { id: 'fireworks',  title: 'Fireworks',              emoji: '🎆', dur: 24, weight: 0.8, scenes: 'out' },
  { id: 'penguins',   title: 'Penguin Parade',         emoji: '🐧', dur: 24, weight: 1.1, scenes: 'any' },
  { id: 'giftdrop',   title: 'Special Delivery',       emoji: '🎁', dur: 20, weight: 1.2, scenes: 'out' },
  { id: 'ufo',        title: 'Unidentified Flying Santa', emoji: '🛸', dur: 20, weight: 0.6, scenes: 'out' },
  { id: 'eyes',       title: 'The Halloween Eyes',     emoji: '👁️', dur: 16, weight: 0.6, scenes: 'any' },
  { id: 'lightshow',  title: 'Light Show',             emoji: '🎄', dur: 26, weight: 1.4, scenes: 'any' },
  { id: 'message',    title: 'Message in Lights',      emoji: '💡', dur: 13, weight: 1.0, scenes: 'any' },
  { id: 'countdown',  title: 'Sleeps Till Christmas',  emoji: '📅', dur: 13, weight: 0.7, scenes: 'any' },
  { id: 'gingerdash', title: 'Catch the Gingerbread Man', emoji: '🍪', dur: 18, weight: 1.2, scenes: 'any' },
  { id: 'snowmen',    title: 'Snowman Hello',          emoji: '⛄', dur: 15, weight: 1.0, scenes: 'out' },
  { id: 'nutmarch',   title: 'March of the Nutcrackers', emoji: '💂', dur: 22, weight: 1.0, scenes: 'any' },
  { id: 'elephant',   title: 'A White Elephant',       emoji: '🐘', dur: 20, weight: 0.6, scenes: 'any' },
  { id: 'cookies',    title: 'Santa Takes the Cookies', emoji: '🥛', dur: 30, weight: 2.0, scenes: 'room' },
  { id: 'magicfire',  title: 'Magic Fire',             emoji: '🔥', dur: 22, weight: 1.1, scenes: 'room' },
  { id: 'toytrain',   title: 'Toy Train',              emoji: '🚃', dur: 26, weight: 1.4, scenes: 'room' },
  { id: 'mantelelves', title: 'Elves on the Mantel',   emoji: '🧝', dur: 18, weight: 1.3, scenes: 'room' },
  { id: 'storytime',  title: 'Lights Down Low',        emoji: '🕯️', dur: 30, weight: 0.8, scenes: 'room' },
];

export const XMAS_QUIRKS = [
  { id: 'shootingstar', title: 'Shooting Star',    emoji: '🌠', dur: 3,   weight: 1.3, scenes: 'out' },
  { id: 'gust',         title: 'Gust of Snow',     emoji: '💨', dur: 7,   weight: 1.1, scenes: 'out' },
  { id: 'farsleigh',    title: 'Was That…?',       emoji: '🔴', dur: 11,  weight: 1.0, scenes: 'out' },
  { id: 'whowindow',    title: 'Someone at the Window', emoji: '🪟', dur: 8, weight: 1.0, scenes: 'village' },
  { id: 'icepenguin',   title: 'Penguin Slide',    emoji: '🐧', dur: 5,   weight: 0.9, scenes: 'out' },
  { id: 'elfpeek',      title: 'Elf Peek',         emoji: '🧝', dur: 5,   weight: 1.2, scenes: 'any' },
  { id: 'twinkle',      title: 'Twinkle Wave',     emoji: '✨', dur: 5,   weight: 1.2, scenes: 'any' },
  { id: 'shortout',     title: 'Loose Bulb',       emoji: '🔌', dur: 5,   weight: 0.7, scenes: 'any' },
  { id: 'embers',       title: 'Log Pops',         emoji: '🎇', dur: 4,   weight: 1.4, scenes: 'room' },
  { id: 'catnap',       title: 'Cat Dreams',       emoji: '🐈', dur: 8,   weight: 1.1, scenes: 'room' },
  { id: 'mousedash',    title: 'Cookie Runner',    emoji: '🍪', dur: 6,   weight: 0.9, scenes: 'room' },
  { id: 'candlepuff',   title: 'Candles Gutter',   emoji: '🕯️', dur: 5,   weight: 0.8, scenes: 'room' },
];

// One word per screen, left / centre / right.
export const XMAS_MESSAGES = [
  { words: ['HO', 'HO', 'HO'], weight: 3 },
  { words: ['MERRY', 'CHRISTMAS', 'EVERYONE'], weight: 3 },
  { words: ['LET', 'IT', 'SNOW'], weight: 2 },
  { words: ['PEACE', 'JOY', 'COOKIES'], weight: 2 },
  { words: ['FA LA LA', 'LA LA', 'LA LA LA'], weight: 1 },
  { words: ['NAUGHTY', 'OR', 'NICE?'], weight: 2 },
  { words: ['HE', 'SEES', 'YOU'], weight: 1 },
  { words: ['MORE', 'EGGNOG', 'PLEASE'], weight: 1 },
  { words: ['HAPPY', 'HOLIDAYS', 'Y’ALL'], weight: 1 },
];

// Colours for the four strings of lights in every scene.
export const LIGHTS = {
  classic:   { title: 'Classic',     colors: [[1, .07, .04], [.04, .85, .12], [.08, .25, 1], [1, .62, .14]] },
  warm:      { title: 'Warm White',  colors: [[1, .66, .30], [1, .72, .38], [1, .60, .24], [1, .68, .32]] },
  candycane: { title: 'Candy Cane',  colors: [[1, .04, .05], [1, .86, .78], [1, .05, .06], [1, .82, .72]] },
  icicle:    { title: 'Icicle',      colors: [[.30, .55, 1], [.72, .88, 1], [.12, .28, 1], [.85, .93, 1]] },
  evergreen: { title: 'Evergreen',   colors: [[1, .62, .15], [.05, .85, .15], [.10, .75, .2], [1, .7, .22]] },
  sugarplum: { title: 'Sugarplum',   colors: [[1, .12, .45], [.55, .15, 1], [.2, .3, 1], [1, .5, .6]] },
};

// Ambient weather the director drifts between.
export const SKIES = {
  flurries: { title: 'Flurries',  weight: 3, snow: .45, wind: .25, aurora: 0,   fog: .25 },
  clear:    { title: 'Clear',     weight: 2, snow: .06, wind: .1,  aurora: .12, fog: .1 },
  snowfall: { title: 'Snowfall',  weight: 2.5, snow: .85, wind: .35, aurora: 0, fog: .45 },
  aurora:   { title: 'Aurora',    weight: 1.2, snow: .12, wind: .15, aurora: .7, fog: .15 },
};

export const allowedIn = (def, scene) => def.scenes === 'any' || def.scenes === scene || (def.scenes === 'out' && !!SCENE_MAP[scene]?.outdoors);

export const XMAS_SPECIAL_MAP = Object.fromEntries(XMAS_SPECIALS.map((s) => [s.id, s]));
export const XMAS_QUIRK_MAP = Object.fromEntries(XMAS_QUIRKS.map((q) => [q.id, q]));

// Seconds from the start of a White Elephant draw until the name is out.
export const DRAW_REVEAL = 11;
export const DRAW_SECONDS = 16;
