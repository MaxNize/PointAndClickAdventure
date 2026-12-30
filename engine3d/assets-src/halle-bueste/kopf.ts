// Der Gründer aus hellem Kalkstein: bärtiger alter Mann mit kurzen Locken, Umhang über einer Schulter, unten rund abgeschnitten, auf einem gedrehten Fuß.
// Der Kopf ist gegen die Brust gedreht, deshalb sieht man von weitem, wohin er schaut. Kein Name: Auf dem Schild steht nur „GRÜNDER“.
import type { BufferGeometry } from "three";
import type { SculptPart } from "../kit/sculpt.ts";
import type { V3 } from "../kit/solid.ts";
import { headParts, neck } from "../kit/statue.ts";
import type { Kit } from "../kit/types.ts";

/** Maßstab gegen einen lebensgroßen Kopf, Höhe des Kopfmittelpunkts über dem Fuß (vor dem Verkleinern), Drehung des Kopfes gegen die Brust in Grad */
export const BUST = { scale: 0.76, high: 0.352, turn: 24 } as const;
const both = <T>(f: (s: number) => T[]): T[] => [-1, 1].flatMap(f);

/** Kurze Locken in Reihen um den Schädel, jede eine Sichel nach vorn unten. Die Stirn bleibt frei. */
function curls({ sdf, rng }: Kit): SculptPart[] {
  const random = rng("gruender-locken"), on = (a: number, up: number, out: number): V3 => [Math.sin(a) * Math.cos(up) * (0.096 + out), 0.048 + Math.sin(up) * (0.104 + out), -0.024 + Math.cos(a) * Math.cos(up) * (0.11 + out)];
  const parts: SculptPart[] = [{ shape: sdf.egg([0, 0.048, -0.026], [0.099, 0.106, 0.112]), k: 0.01 }, { shape: sdf.egg([0, -0.045, -0.062], [0.062, 0.05, 0.045]), k: 0.03 }];
  for (let row = 0; row < 8; row++) {
    const up = 1.38 - row * 0.29, count = Math.max(4, Math.round(15 * Math.cos(up)));
    for (let i = 0; i < count; i++) {
      const a = ((i + (row % 2) / 2) / count) * 2 * Math.PI + (random() - 0.5) * 0.2, side = Math.sin(a) >= 0 ? -1 : 1, long = 0.3 + random() * 0.12, thick = 0.0125 + random() * 0.003;
      if (Math.cos(a) * Math.cos(up) > 0.42 && up < 0.66) continue; // Gesicht
      if (Math.abs(Math.sin(a)) > 0.55 && Math.cos(a) > -0.3 && up < 0.12) continue; // Ohren
      parts.push({ shape: sdf.limb([on(a, up + 0.1, 0.002), on(a + side * long * 0.55, up + 0.04, 0.009), on(a + side * long * 0.8, up - long * 0.55, 0.008), on(a + side * long * 0.3, up - long * 0.75, 0.003)], [thick * 0.7, thick, thick, thick * 0.55], 0.006), k: 0.0025 });
    }
  }
  return parts;
}

/** Voller Bart in Strähnen vom Ohr bis unter das Kinn, darüber der Schnurrbart */
function beard({ sdf, rng }: Kit): SculptPart[] {
  const random = rng("gruender-bart"), lock = (a: number, long: number, out: number, thick: number): SculptPart => {
    const x = Math.sin(a) * 1.1, z = Math.cos(a) * 1.08, sway = (random() - 0.5) * 0.014, top = -0.062 - 0.03 * z, from: V3 = [x * 0.07, top, 0.022 + z * 0.062 * out], mid: V3 = [x * 0.066 + sway, top - long * 0.5, 0.026 + z * 0.075 * out];
    return { shape: sdf.limb([from, mid, [x * 0.045 - sway, top - long, 0.026 + z * 0.066 * out]], [thick * 0.8, thick, thick * 0.45], 0.008), k: 0.0035 };
  };
  const outer = Array.from({ length: 13 }, (_, i) => { const a = -1.45 + (2.9 * i) / 12; return lock(a, 0.05 + 0.055 * Math.cos(a), 1, 0.0145); });
  const inner = Array.from({ length: 8 }, (_, i) => { const a = -0.75 + (1.5 * i) / 7; return lock(a, 0.066 + 0.02 * random(), 1.14, 0.0105); });
  return [
    { shape: sdf.egg([0, -0.108, 0.048], [0.058, 0.052, 0.046]), k: 0.012 }, ...outer, ...inner,
    ...both((s): SculptPart[] => [
      { shape: sdf.limb([[s * 0.09, 0.01, 0.022], [s * 0.086, -0.035, 0.026], [s * 0.074, -0.075, 0.04]], [0.01, 0.013, 0.014], 0.01), k: 0.006 },
      { shape: sdf.limb([[s * 0.004, -0.056, 0.118], [s * 0.024, -0.064, 0.113], [s * 0.044, -0.088, 0.094]], [0.0075, 0.0095, 0.005], 0.006), k: 0.003 },
    ]),
  ];
}

const ears = ({ sdf }: Kit): SculptPart[] => both((s) => [
  { shape: sdf.egg([s * 0.096, -0.004, -0.008], [0.014, 0.033, 0.021], [12, s * 24, 0]), k: 0.008 },
  { shape: sdf.egg([s * 0.11, 0.002, 0.001], [0.007, 0.017, 0.009], [12, s * 24, 0]), k: 0.004, cut: true },
]);

/** Brust und Umhang. Die Schultern sind senkrecht, die Unterkante im Bogen geschnitten. */
function chest(kit: Kit): SculptPart[] {
  const { sdf, sculpt } = kit, cloak = sdf.egg([0.012, -0.236, -0.016], [0.19, 0.098, 0.1]);
  // Der Umhang liegt über der linken Schulter und läuft schräg über die Brust. Die Falten folgen seinem Saum.
  const across = (x: number, y: number) => (x * 0.62 + (y + 0.2) * 0.78) / 0.043, folded = sculpt.drapery(cloak, (x, y, z) => across(x, y) + 0.7 * kit.noise(x * 7, y * 7, z * 7), () => 0.009);
  return [
    { shape: sdf.egg([0, -0.24, -0.018], [0.178, 0.09, 0.088]) }, { shape: sdf.egg([0, -0.2, -0.03], [0.135, 0.045, 0.06]), k: 0.03 },
    { shape: (x, y, z) => Math.max(folded(x, y, z), 0.03 - (x * 0.78 - (y + 0.2) * 0.62)), k: 0.003 },
    { shape: sdf.limb([[0.07, -0.13, -0.03], [0.045, -0.178, 0.07], [-0.034, -0.243, 0.083]], [0.012, 0.0125, 0.008], 0.01), k: 0.01 },
    ...both((s): SculptPart[] => [{ shape: sdf.block([s * 0.215, -0.24, 0], [0.12, 0.4, 0.5], 0.004), k: 0.006, cut: true }]),
    { shape: (x, y) => Math.max(y + 0.262 - (x * x) * 2.4, -1), k: 0.006, cut: true },
  ];
}

/** Büste samt Fuß, Standfläche bei y = 0, Brust nach +Z */
export function founder(kit: Kit): BufferGeometry[] {
  const { sculpt } = kit, { scale, high, turn } = BUST, head = sculpt.join([...headParts(kit, 0.6), ...ears(kit), ...curls(kit), ...beard(kit)]);
  const whole = sculpt.join([...chest(kit), neck(kit, [0, -0.2, -0.022], 0.056), { shape: sculpt.posed(head, [0, 0, 0], [2, turn, 0]), k: 0.012 }]);
  const stone = sculpt.mesh(whole, { min: [-0.17, -0.31, -0.16], max: [0.17, 0.185, 0.16], cell: 0.0062, triangles: 8300, weight: (_x, y, z) => (y > -0.17 && z > 0 ? 3 : 1) });
  const foot = kit.lathe([[0, 0], [0.098, 0], [0.1, 0.004], [0.1, 0.018], [0.094, 0.024], [0.07, 0.031], [0.054, 0.046], [0.05, 0.062], [0.056, 0.072], [0.066, 0.076], [0.066, 0.088], [0.05, 0.1], [0, 0.104]], { segments: 26, bevel: 0, crease: 40 });
  return [kit.place(stone, { at: [0, high * scale, 0], scale }), kit.place(foot, { scale })];
}
