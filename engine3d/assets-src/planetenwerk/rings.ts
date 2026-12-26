// Ringe mit Teilung: sechs bewegliche mit geschwungenen Speichen, außen der feste Teilkreis an vier Bögen.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { PLATE, RINGS, SCALE, type Ring } from "./measures.ts";
import { brass, own, polar, spoke, ticks, turn } from "./parts.ts";

/** Querschnitt eines Reifs: zwei erhabene Ränder, dazwischen liegt vertieft die Skala */
const band = (r: number, half: number, thick: number, rim: number): V2[] => {
  const t = thick / 2, deep = t * 0.5;
  return [[r - half, -t], [r - half + rim, -t], [r - half + rim * 1.3, -deep], [r + half - rim * 1.3, -deep], [r + half - rim, -t], [r + half, -t], [r + half, t], [r - half, t]];
};
export type Dressed = { messing: BufferGeometry[]; dark: BufferGeometry[]; gold: BufferGeometry[] };

/** Beweglicher Ring: Reif, Nabe und drei Speichen. Eine läuft genau zur Kugel. */
export function hoop(kit: Kit, ring: Ring): Dressed {
  const { r, z, at } = ring, layer = RINGS.indexOf(ring), half = 0.013 + r * 0.005, put = (g: BufferGeometry) => kit.place(g, { at: [0, 0, z] }), sweep = (layer % 2 ? 1 : -1) * (16 - r * 5);
  return {
    messing: [
      brass(kit, put(turn(kit, band(r, half, 0.013, 0.005), Math.round(48 + r * 36))), { tone: -0.35, wear: 0.06, dirt: 0.6 }),
      brass(kit, put(turn(kit, [[0.018 + layer * 0.005, -0.005], [0.056, -0.005], [0.062, 0], [0.056, 0.005], [0.018 + layer * 0.005, 0.005]], 28)), { wear: 0.6 }),
      ...[0, 120, 240].map((a) => brass(kit, spoke(kit, 0.052, r - half + 0.004, at + a, z, sweep, 0.0085 + r * 0.0035), { tone: -0.35, wear: 0.1, dirt: 0.55 })),
    ],
    dark: ticks(kit, r, half - 0.0055, z - 0.0048, 60, 5),
    gold: Array.from({ length: 12 }, (_, i) => kit.place(kit.lathe([[0, 0], [0.0052, 0], [0.003, 0.0036], [0, 0.0045]], { segments: 8, bevel: 0 }), { at: polar(r, at + 15 + i * 30, z - 0.003), rotate: [-90, 0, 0] })),
  };
}

/** Bogen vom Räderwerk zum Teilkreis, über die oberen Kugeln hinweg */
function rib(kit: Kit, deg: number): BufferGeometry[] {
  const line: V2[] = [[PLATE.r - 0.03, PLATE.high], [0.56, 0.41], [0.82, 0.475], [1.08, 0.488], [1.3, 0.44], [1.45, 0.33], [1.5, 0.17], [SCALE.r + 0.012, 0.004]];
  const path = kit.curve(line, 4).map(([r, z]): V3 => polar(r, deg, z)), side = polar(1, deg + 90);
  const curl = kit.curve([[1.5, 0.17], [1.56, 0.115], [1.58, 0.05], [1.545, 0.022], [1.522, 0.052], [1.542, 0.076]], 3).map(([r, z]): V3 => polar(r, deg, z));
  const section: V2[] = [[-0.013, -0.005], [-0.006, -0.0085], [0.006, -0.0085], [0.013, -0.005], [0.013, 0.005], [0.006, 0.0085], [-0.006, 0.0085], [-0.013, 0.005]];
  return [
    brass(kit, kit.tube(path, 0, { profile: section.map(([x, y]): V2 => [y, x]), normal: side, taper: (s) => 0.85 + 0.45 * Math.sin(s * Math.PI) }), { wear: 0.15 }),
    brass(kit, kit.tube(curl, 0.0075, { radial: 8, taper: (s) => 1 - 0.45 * s }), { wear: 0.5 }),
    brass(kit, kit.place(turn(kit, [[0, -0.022], [0.012, -0.02], [0.017, -0.012], [0.017, 0.012], [0.012, 0.022], [0, 0.026]], 14), { at: polar(SCALE.r, deg, 0) }), { wear: 0.8 }),
  ];
}
/** Fester Teilkreis: 144 Striche, alle 30 Grad ein goldener Knopf */
export function scale(kit: Kit): Dressed {
  const { r, half, ribs } = SCALE;
  return {
    messing: [brass(kit, turn(kit, band(r, half, 0.026, 0.01), 128), { tone: -0.15, wear: 0.08, dirt: 0.45 }), ...ribs.flatMap((deg) => rib(kit, deg))],
    dark: ticks(kit, r, half - 0.013, -0.0082, 144, 4),
    gold: Array.from({ length: 12 }, (_, i) => own(kit.paint(kit.place(kit.lathe([[0, 0], [0.011, 0], [0.011, 0.004], [0.006, 0.009], [0, 0.011]], { segments: 12, bevel: 0 }), { at: polar(r, 5 + i * 30, -0.006), rotate: [-90, 0, 0] }), { wear: 0.2 }))),
  };
}
