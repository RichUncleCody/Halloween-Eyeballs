// The real-world wall: how big each screen is and where it hangs.
// All lengths are inches. x runs right, y runs up, and (0, 0) is the middle
// of the centre screen. Used by the server, the screens and the control panel.

export const ASPECTS = {
  '16:9': 16 / 9, '16:10': 16 / 10, '21:9': 64 / 27, '32:9': 32 / 9, '4:3': 4 / 3, '9:16': 9 / 16,
};

// Estimated from the photo of the wall: a big TV up high and two matching
// monitors on the desks below it, left and right.
export const DEFAULT_LAYOUT = {
  sideZoom: 1.5, // how much more of the scene the side screens take in
  screens: {
    L: { diag: 32, aspect: '16:9', x: -56, y: -25 },
    C: { diag: 65, aspect: '16:9', x: 0, y: 0 },
    R: { diag: 32, aspect: '16:9', x: 56, y: -25 },
  },
};

const clampNum = (v, a, b, d) => {
  const n = Number(v);
  return v === null || v === '' || v === undefined || !Number.isFinite(n) ? d : Math.max(a, Math.min(b, n));
};

export function normalizeLayout(l) {
  const out = { sideZoom: clampNum(l?.sideZoom, 1, 2, DEFAULT_LAYOUT.sideZoom), screens: {} };
  for (const e of ['L', 'C', 'R']) {
    const d = DEFAULT_LAYOUT.screens[e];
    const s = l?.screens?.[e] || {};
    out.screens[e] = {
      diag: clampNum(s.diag, 4, 400, d.diag),
      aspect: Object.hasOwn(ASPECTS, s.aspect) ? s.aspect : d.aspect,
      x: clampNum(s.x, -1000, 1000, d.x),
      y: clampNum(s.y, -1000, 1000, d.y),
    };
  }
  // The centre screen is the origin.
  const { x, y } = out.screens.C;
  for (const e of ['L', 'C', 'R']) { out.screens[e].x -= x; out.screens[e].y -= y; }
  return out;
}

export function sizeOf(s) {
  const a = ASPECTS[s.aspect] || 16 / 9;
  const h = s.diag / Math.hypot(a, 1);
  return { w: h * a, h };
}

export function rectOf(s) {
  const { w, h } = sizeOf(s);
  return { x0: s.x - w / 2, x1: s.x + w / 2, y0: s.y - h / 2, y1: s.y + h / 2, w, h };
}

// Tape-measure view: the gap from the TV's edge to the side screen's nearest
// edge, and how far the side screen's top edge is below the TV's bottom edge.
export function gapsOf(layout, side) {
  const c = rectOf(layout.screens.C), s = rectOf(layout.screens[side]);
  return { gap: side === 'L' ? c.x0 - s.x1 : s.x0 - c.x1, drop: c.y0 - s.y1 };
}
export function placeByGaps(layout, side, { gap, drop }) {
  const c = rectOf(layout.screens.C), s = layout.screens[side], z = sizeOf(s);
  s.x = side === 'L' ? c.x0 - gap - z.w / 2 : c.x1 + gap + z.w / 2;
  s.y = c.y0 - drop - z.h / 2;
  return layout;
}

// The artwork is a panorama in "scene inches", painted for the default wall.
// This finds the scale and shift that make it cover any other arrangement.
export const PANO = { x0: -76, x1: 76, y0: -37, y1: 19 };
export function sceneMap(layout) {
  const rs = ['L', 'C', 'R'].map((e) => rectOf(layout.screens[e]));
  const ext = Math.max(...rs.map((r) => Math.max(Math.abs(r.x0), Math.abs(r.x1))));
  const top = Math.max(...rs.map((r) => r.y1)), bot = Math.min(...rs.map((r) => r.y0));
  const k = Math.max(ext / 72, (top - bot) / 52);
  const half = (top - bot) / k / 2;
  const cy = Math.max(PANO.y0 + half, Math.min(PANO.y1 - half, -8.6));
  const oy = cy - (top + bot) / 2 / k;
  return { k, oy, toScene: (x, y) => [x / k, y / k + oy], bounds: { x0: Math.min(...rs.map((r) => r.x0)) / k, x1: Math.max(...rs.map((r) => r.x1)) / k, y0: bot / k + oy, y1: top / k + oy } };
}

export function sceneRect(layout, pos) {
  const m = sceneMap(layout), r = rectOf(layout.screens[pos]);
  const [x0, y0] = m.toScene(r.x0, r.y0), [x1, y1] = m.toScene(r.x1, r.y1);
  // The side screens hang by the foreground, where houses and presents are
  // large. Stepping back shows whole ones, with more of what is behind them.
  const cx = (x0 + x1) / 2, asp = (x1 - x0) / (y1 - y0);
  let w = x1 - x0, h = y1 - y0;
  if (pos !== 'C') { h = Math.min(h * (layout.sideZoom ?? 1), PANO.y1 - PANO.y0, (PANO.x1 - PANO.x0) / asp); w = h * asp; }
  const X = Math.max(PANO.x0, Math.min(PANO.x1 - w, cx - w / 2)), Y = Math.max(PANO.y0, Math.min(PANO.y1 - h, y0 - (h - (y1 - y0)) * .15));
  return pos === 'C' ? { x0, y0, x1, y1, w, h } : { x0: X, y0: Y, x1: X + w, y1: Y + h, w, h };
}
