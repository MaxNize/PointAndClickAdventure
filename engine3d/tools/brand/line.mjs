// Skizze „Linie“: Buchstaben aus einem gleich starken Strich, ohne Dick und Dünn. Nur die Buchstaben des Namens.
import { brush, oval, steps } from "./pen.mjs";

const rad = (deg) => (deg * Math.PI) / 180;
export function line(s, name) {
  const { H, thin: w } = s, r = H / 2, half = w / 2;
  const run = (...p) => p.slice(1).map((q, i) => brush({ at: (t) => [p[i][0] + (q[0] - p[i][0]) * t, p[i][1] + (q[1] - p[i][1]) * t], width: () => w, stops: [0, 1] }));
  const joint = (...p) => p.map(([x, y]) => oval({ x, y, rx: half, ry: half }));
  const arc = (x, y, rx, a, b, ry = rx) => brush({ at: (t) => { const u = rad(a + (b - a) * t); return [x + rx * Math.cos(u), y + ry * Math.sin(u)]; }, width: () => w, stops: steps(Math.ceil(Math.abs(b - a) / 20)) });
  const zig = (...p) => [...run(...p), ...joint(...p)];
  const draw = {
    M: () => zig([0, half], [0.16 * H, H], [0.5 * H, half], [0.84 * H, H], [H, half]),
    N: () => zig([0, half], [0, H], [0.74 * H, half], [0.74 * H, H]),
    E: () => [arc(r, r, r - half, 90, 270), ...run([r, H - half], [r * 1.5, H - half]), ...run([half, r], [r * 1.36, r]), ...run([r, half], [r * 1.5, half])],
    T: () => [...run([0, H - half], [0.72 * H, H - half]), ...run([0.36 * H, half], [0.36 * H, H])],
    O: () => [oval({ x: r, y: r, rx: r, ry: r }), { ...oval({ x: r, y: r, rx: r - w, ry: r - w }), hole: true }, oval({ x: r, y: r, rx: s.dot, ry: s.dot })],
    A: () => zig([0, half], [0.42 * H, H], [0.84 * H, half]),
    U: () => { const q = 0.36 * H; return [...run([half, H], [half, q]), arc(q, q, q - half, 180, 360), ...run([2 * q - half, q], [2 * q - half, H])]; },
    R: () => { const q = 0.25 * H; return [...run([half, 0], [half, H]), ...run([0, H - half], [q, H - half]), arc(q, H - q, q - half, 90, -90), ...run([0, H - 2 * q + half], [q, H - 2 * q + half]), ...zig([q * 0.8, H - 2 * q + half], [0.56 * H, half])]; },
    I: () => run([half, 0], [half, H]),
  }[name];
  return draw();
}
