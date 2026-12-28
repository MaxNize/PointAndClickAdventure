// Buchstaben aus geraden Strichen. `s` ist der Stil: Höhe `H`, Breiten `thick` und `thin`, Ausstellung `flare` und `spur`, Weichheit `soft`.
import { arm, bar, poly } from "./pen.mjs";

const stem = (s, x, width = s.thick, more = {}) => bar({ bottom: [x, 0], top: [x, s.H], width, foot: [s.flare, s.flare], head: [s.flare, s.flare], soft: s.soft, waist: s.waist, ...more });
/** Querstrich mit einem Sporn am freien Ende */
const beam = (s, from, to, y, tip) => arm({ left: [from, y], right: [to, y], width: s.thin, tip, soft: s.reach });
const T = (s) => s.thin / 2;

export const straight = {
  A(s) {
    const top = s.H + s.over, w = s.H * 0.47, apex = w + s.thick * 0.1, bar1 = s.H * 0.4, dip = s.H * 0.25, k = (y) => y / top;
    const left = apex * k(bar1), right = 2 * w - (2 * w - apex) * k(bar1), mid = (left + right) / 2, d = s.thin * 0.62;
    return [
      bar({ bottom: [0, 0], top: [apex - s.thin * 0.3, top], width: s.thin * 1.08, foot: [s.spur, s.spur], soft: s.soft }),
      bar({ bottom: [2 * w, 0], top: [apex, top], width: s.thick * 1.08, foot: [s.flare, s.flare], soft: s.soft }),
      s.broken ? poly([[left - 4, bar1 + d], [left - 4, bar1 - d * 0.9], [mid, dip - d * 1.2], [right + 8, bar1 - d * 0.9], [right + 8, bar1 + d], [mid, dip + d]])
        : arm({ left: [left, s.H * 0.31], right: [right, s.H * 0.31], width: s.thin }),
    ];
  },
  E(s) {
    const w = s.H * 0.5, up = s.spur * 1.7;
    return [stem(s, 0), beam(s, 0, w * 0.94, s.H - T(s), [up, 0]), beam(s, 0, w * 0.8, s.H * 0.52, [up * 0.7, up * 0.7]), beam(s, 0, w * 1.04, T(s), [0, up * 1.15])];
  },
  F(s) { return [stem(s, 0), beam(s, 0, s.H * 0.47, s.H - T(s), [s.spur * 1.7, 0]), beam(s, 0, s.H * 0.39, s.H * 0.49, [s.spur, s.spur])]; },
  H(s) { return [stem(s, 0), stem(s, s.H * 0.74), arm({ left: [0, s.H * 0.51], right: [s.H * 0.74, s.H * 0.51], width: s.thin })]; },
  I(s) { return [stem(s, 0)]; },
  K(s) {
    const x = s.H * 0.6;
    return [stem(s, 0), bar({ bottom: [s.thick * 0.2, s.H * 0.33], top: [x * 0.93, s.H], width: s.thin * 1.1, head: [s.spur, s.spur], soft: s.soft }),
      bar({ bottom: [x * 1.12, 0], top: [x * 0.3, s.H * 0.53], width: s.thick * 1.04, foot: [s.flare, s.flare], soft: s.soft })];
  },
  L(s) { return [stem(s, 0), beam(s, 0, s.H * 0.5, T(s), [0, s.spur * 2])]; },
  M(s) {
    const lean = s.H * 0.085, w = s.H * 1.02, mid = w * 0.5, top = s.H;
    return [
      bar({ bottom: [0, 0], top: [lean, top], width: s.thin * 1.12, foot: [s.spur, s.spur], soft: s.soft }),
      bar({ bottom: [mid - s.thick * 0.06, -s.over], top: [lean + s.thick * 0.2, top], width: s.thick * 1.06, head: [s.spur * 0.9, 0], soft: s.soft }),
      bar({ bottom: [mid + s.thick * 0.08, -s.over], top: [w - lean, top], width: s.thin * 1.05, soft: s.soft }),
      bar({ bottom: [w, 0], top: [w - lean, top], width: s.thick, foot: [s.flare, s.flare], head: [0, s.spur * 0.9], soft: s.soft }),
    ];
  },
  N(s) {
    const w = s.H * 0.78;
    return [stem(s, 0, s.thin * 1.1, { foot: [s.spur, s.spur], head: [0, 0] }), stem(s, w, s.thin * 1.1, { foot: [0, 0], head: [s.spur, s.spur] }),
      bar({ bottom: [w - s.thick * 0.02, -s.over], top: [s.thin * 0.35, s.H], width: s.thick * 1.12, head: [s.spur * 0.9, 0], soft: s.soft })];
  },
  T(s) {
    const w = s.H * 0.39, up = s.spur * 0.35, down = s.spur * 1.8;
    return [stem(s, 0, s.thick, { head: [0, 0] }), arm({ left: [-w, s.H - T(s)], right: [w, s.H - T(s)], width: s.thin, tail: [down, up], tip: [down, up], soft: s.reach })];
  },
  V(s) {
    const w = s.H * 0.45;
    return [bar({ bottom: [w, -s.over], top: [0, s.H], width: s.thick * 1.08, head: [s.flare, s.flare], soft: s.soft }), bar({ bottom: [w + s.thick * 0.18, -s.over], top: [2 * w, s.H], width: s.thin * 1.08, head: [s.spur, s.spur], soft: s.soft })];
  },
  W(s) {
    const w = s.H * 0.36, v = (x) => [bar({ bottom: [x + w, -s.over], top: [x, s.H], width: s.thick * 1.04, head: [s.flare, s.flare], soft: s.soft }), bar({ bottom: [x + w + s.thick * 0.18, -s.over], top: [x + 2 * w, s.H], width: s.thin * 1.05, head: [s.spur, s.spur], soft: s.soft })];
    return [...v(0), ...v(1.86 * w)];
  },
  Z(s) {
    const w = s.H * 0.62;
    return [beam(s, 0, w - s.thick * 0.3, s.H - T(s), [0, 0]), arm({ left: [0.02 * w, s.H - T(s)], right: [w * 0.5, s.H - T(s)], width: s.thin, tail: [s.spur * 1.6, 0], soft: s.reach }),
      bar({ bottom: [s.thick * 0.55, 0], top: [w - s.thick * 0.55, s.H], width: s.thick * 1.2 }), beam(s, 0, w * 1.03, T(s), [0, s.spur * 1.9])];
  },
};
