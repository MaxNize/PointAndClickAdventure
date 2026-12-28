// Buchstaben mit Bögen. Stil wie in straight.mjs, dazu `round`: runde E, `dot`: Punkt im O, dem alten Zeichen für Gold.
import { arm, bar, brush, mix, oval, steps } from "./pen.mjs";

const rad = (deg) => (deg * Math.PI) / 180;
/** Breite eines Bogens: seitlich dick, oben und unten dünn, `axis` neigt die Achse (Grad) */
const swell = (s, deg, axis = 0, full = s.thick * 1.08) => { const c = Math.abs(Math.cos(rad(deg - axis))); return mix(s.thin, full, c ** 1.7); };
/** Bogen um (x, y) von Winkel `a` nach `b`. `flare`: Ausstellung der Enden [Anfang, Ende] */
function arc(s, { x, y, rx, ry, a, b, flare = [0, 0], axis = 0, full }) {
  const at = (t) => { const u = rad(mix(a, b, t)); return [x + rx * Math.cos(u), y + ry * Math.sin(u)]; };
  const width = (t) => swell(s, mix(a, b, t), axis, full) + flare[0] * Math.max(0, 1 - t / 0.2) ** 1.8 + flare[1] * Math.max(0, 1 - (1 - t) / 0.2) ** 1.8;
  return brush({ at, width, stops: steps(Math.max(6, Math.round(Math.abs(b - a) / 16))) });
}
const ring = (s, x, rx, axis = 12) => {
  const y = s.H / 2, ry = y + s.over, out = oval({ x, y, rx, ry });
  return [out, { ...oval({ x, y, rx: rx - s.thick * 1.02, ry: ry - s.thin * 0.94, tilt: axis * 0.55 }), hole: true }];
};
const stem = (s, x, width = s.thick, more = {}) => bar({ bottom: [x, 0], top: [x, s.H], width, foot: [s.flare, s.flare], head: [s.flare, s.flare], soft: s.soft, waist: s.waist, ...more });
/** Bauch rechts am Stamm zwischen `low` und `high` */
function bowl(s, low, high, reach) {
  const h = s.thin / 2, y = (low + high) / 2, ry = (high - low) / 2 - h, x = reach - ry * 0.98 - s.thick / 2, rx = ry * 0.98;
  return [arc(s, { x, y, rx, ry, a: 90, b: -90 }), arm({ left: [0, high - h], right: [x + 2, high - h], width: s.thin }), arm({ left: [0, low + h], right: [x + 2, low + h], width: s.thin })];
}

export const round = {
  /** Der untere Bauch ist größer und ragt weiter vor, sonst kippt der Buchstabe. */
  B(s) { const waist = s.H * 0.53; return [stem(s, 0, s.thick, { foot: [s.flare, 0], head: [s.flare, 0] }), ...bowl(s, waist - s.thin / 2, s.H, s.H * 0.5), ...bowl(s, 0, waist + s.thin / 2, s.H * 0.58)]; },
  C(s) { const r = s.H / 2; return [arc(s, { x: 0, y: r, rx: r - s.thick / 2, ry: r + s.over - s.thin / 2, a: 47, b: 316, flare: [s.spur * 1.9, s.spur * 0.8] })]; },
  D(s) { return [stem(s, 0, s.thick, { foot: [s.flare, 0], head: [s.flare, 0] }), ...bowl(s, 0, s.H, s.H * 0.76)]; },
  /** Rundes E der alten Handschriften */
  E(s) {
    const r = s.H / 2, rx = r * 0.94 - s.thick / 2;
    return [arc(s, { x: 0, y: r, rx, ry: r + s.over - s.thin / 2, a: 50, b: 318, flare: [s.spur * 1.7, s.spur * 0.8] }),
      arm({ left: [-rx, r + s.H * 0.015], right: [r * 0.6, r + s.H * 0.015], width: s.thin, tip: [s.spur * 0.95, s.spur * 0.95], soft: s.reach * 0.8 })];
  },
  G(s) {
    const r = s.H / 2, x = r * 0.72;
    return [arc(s, { x: 0, y: r, rx: r - s.thick / 2, ry: r + s.over - s.thin / 2, a: 47, b: 306, flare: [s.spur * 1.9, 0] }),
      bar({ bottom: [x, s.H * 0.07], top: [x, s.H * 0.44], width: s.thick, foot: [0, 0], head: [s.flare, s.flare], soft: s.soft })];
  },
  O(s) { return [...ring(s, 0, s.H * 0.51), ...(s.dot ? [oval({ x: 0, y: s.H / 2, rx: s.dot, ry: s.dot })] : [])]; },
  P(s) { return [stem(s, 0), ...bowl(s, s.H * 0.42, s.H, s.H * 0.55)]; },
  R(s) {
    const low = s.H * 0.45, x = s.H * 0.2;
    return [stem(s, 0), ...bowl(s, low, s.H, s.H * 0.55), bar({ bottom: [s.H * (s.leg ?? 0.7), 0], top: [x, low + s.thin * 0.6], width: s.thick * 1.08, foot: [s.flare * 0.5, s.flare * 1.5], soft: s.soft })];
  },
  S(s) {
    const H = s.H, r = H * 0.232, x = 0, up = H - r + s.over - s.thin / 2, low = r - s.over + s.thin / 2;
    const at = (t) => {
      if (t < 0.5) { const u = rad(mix(38, 270, t * 2)); return [x + r * 0.96 * Math.cos(u), mix(up, H * 0.755, 0) + (Math.sin(u) > 0 ? r : up - H * 0.515) * Math.sin(u)]; }
      const u = rad(mix(90, -142, t * 2 - 1)); return [x + r * 1.1 * Math.cos(u), low + (Math.sin(u) > 0 ? H * 0.515 - low : r) * Math.sin(u)];
    };
    const width = (t) => mix(s.thin * 1.05, s.thick * 1.14, Math.exp(-(((t - 0.5) / 0.2) ** 2))) + s.spur * 1.5 * (Math.max(0, 1 - t / 0.13) ** 1.7 + Math.max(0, 1 - (1 - t) / 0.13) ** 1.7);
    return [brush({ at, width, stops: steps(20) })];
  },
  U(s) {
    const w = s.H * 0.68, r = w / 2, ry = r * 0.92, y = ry - s.over + s.thin / 2, head = [s.flare, s.flare];
    const at = (t) => { const u = rad(mix(180, 360, t)); return [r + r * Math.cos(u), y + ry * Math.sin(u)]; };
    const width = (t) => mix(mix(s.thick, s.thin * 1.12, t), s.thin, Math.sin(t * Math.PI) ** 2);
    return [brush({ at, width, stops: steps(10) }), bar({ bottom: [0, y - 1], top: [0, s.H], width: s.thick, head, soft: s.soft }),
      bar({ bottom: [w, y - 1], top: [w, s.H], width: s.thin * 1.12, head: [s.spur, s.spur], soft: s.soft })];
  },
  B(s) { return [stem(s, 0, s.thick, { foot: [s.flare, 0], head: [s.flare, 0] }), ...bowl(s, s.H * 0.5, s.H, s.H * 0.5), ...bowl(s, 0, s.H * 0.5 + s.thin, s.H * 0.57)]; },
};
