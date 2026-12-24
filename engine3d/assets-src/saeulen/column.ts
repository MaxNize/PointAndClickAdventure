// Freie Säule: runde Basis, Schaft mit Schwellung und 18 Kanneluren, die oben und unten rund auslaufen, ionisches Kapitell
// mit zwei Schnecken. Steht im Ursprung, Schauseite +Z, Oberkante unter dem Gebälkarm der Hülle.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { COLUMN_TOP } from "../foyer-huelle/plan.ts";
import { grid, range } from "../foyer-huelle/surface.ts";

const FLUTES = 18, LOW = 0.31, HIGH = 4.72;
/** Radius des Schafts: unten 18 cm, bis ein Drittel fast gerade, dann verjüngt er sich. */
const shaftRadius = (y: number): number => { const t = Math.max(0, (y - LOW) / (HIGH - LOW)); return 0.18 - 0.03 * t ** 1.9; };

function shaft(kit: Kit): BufferGeometry {
  // Querschnitt einer Kannelure: Steg, dann Mulde aus vier Punkten
  const cut: V2[] = [[0, 0], [0.16, 0], [0.32, 0.72], [0.58, 1], [0.84, 0.72]];
  const heights: V2[] = [[LOW, 0], [0.37, 0], [0.395, 0.62], [0.44, 1], [1.7, 1], [3.3, 1], [4.6, 1], [4.635, 0.62], [4.655, 0], [HIGH, 0]];
  const turn = range(FLUTES * cut.length + 1).map((i): V2 => { const [a, d] = cut[i % cut.length]; return [((Math.floor(i / cut.length) + a) / FLUTES) * 2 * Math.PI, d]; });
  const g = grid(heights.map(([y, full]) => turn.map(([a, d]): V3 => { const r = shaftRadius(y) - d * full * 0.0125; return [r * Math.sin(a), y, r * Math.cos(a)]; })), { crease: 38 });
  // Stege hell bestoßen, Mulden dunkel. Unten, wo jeder vorbeistreift, mehr.
  return kit.paint(kit.paint(g, { tone: -0.02 }), { wear: 0.6, where: ([x, y, z]) => { const depth = (shaftRadius(y) - Math.hypot(x, z)) / 0.0125; return depth < 0.1 ? (y > 0.6 && y < 1.7 ? 1 : 0.62) * (0.45 + 0.55 * kit.noise(x * 5, y * 1.3, z * 5)) : 0; } });
}

/** Schnecke als Band, das sich nach innen dreht und dünner wird. `side` −1 dreht links herum. */
export function volute(kit: Kit, radius: number, side: 1 | -1, steps = 22, radial = 5): BufferGeometry {
  const turns = 2.15, path = range(steps + 1).map((i): V3 => { const t = i / steps, a = Math.PI / 2 - side * turns * 2 * Math.PI * t, r = radius * (1 - t) ** 0.85 + radius * 0.13; return [r * Math.cos(a), r * Math.sin(a), 0]; });
  return kit.tube(path, radius * 0.17, { radial, taper: (t: number) => 1 - 0.55 * t });
}

export function column(kit: Kit): BufferGeometry[] {
  const base = kit.lathe([[0, 0], [0.25, 0], [0.25, 0.085], [0.238, 0.095], [0.238, 0.1], [0.25, 0.125], [0.244, 0.155], [0.226, 0.17], [0.206, 0.18], [0.198, 0.205], [0.206, 0.225], [0.218, 0.235], [0.216, 0.262], [0.2, 0.278], [0.192, 0.282], [0.19, 0.3], [shaftRadius(LOW), 0.312]], { segments: 22, bevel: 0, crease: 38 });
  const neck = kit.lathe([[0.15, HIGH - 0.005], [0.166, HIGH + 0.004], [0.168, HIGH + 0.02], [0.152, HIGH + 0.03], [0.152, 4.83], [0.172, 4.85], [0.2, 4.9], [0.208, 4.95], [0.19, 4.99], [0, 5]], { segments: 22, bevel: 0, crease: 38 });
  const eye = 4.94, wide = 0.2, scroll = 0.098, half = 0.17;
  // Polster zwischen den Schnecken, in der Mitte geschnürt, dazu der Steg, der sie verbindet
  const pillow = kit.lathe([[0, -half], [scroll * 0.9, -half], [scroll * 0.86, -half * 0.8], [scroll * 0.6, -0.03], [scroll * 0.6, 0.03], [scroll * 0.86, half * 0.8], [scroll * 0.9, half], [0, half]], { segments: 14, bevel: 0, crease: 40 });
  const capital = [-1, 1].flatMap((s) => [
    kit.place(pillow, { at: [s * wide, eye, 0], rotate: [90, 0, 0] }),
    // Nur auf der Schauseite: Die Rückseite liegt unter dem Gebälkarm zur Wand
    kit.place(volute(kit, scroll, s as 1 | -1), { at: [s * wide, eye, half] }), kit.place(kit.lathe([[0, -0.012], [0.02, -0.012], [0.017, 0.012], [0, 0.018]], { segments: 10, bevel: 0 }), { at: [s * wide, eye, half], rotate: [90, 0, 0] }),
  ]);
  const bridge = kit.place(kit.bevelBox(0.42, 0.055, 0.37, { bevel: 0.01, segments: 1, rim: 0 }), { at: [0, 5.055, 0] }), abacus = kit.place(kit.bevelBox(0.5, 0.075, 0.5, { bevel: 0.016, segments: 2, rim: 0 }), { at: [0, COLUMN_TOP - 0.0385, 0] });
  const worked = [base, neck, ...capital, bridge, abacus].map((g) => kit.paint(kit.paintWear(g, { amount: 0.6, radius: 0.012 }), { tone: -0.12 }));
  return [shaft(kit), ...worked];
}
