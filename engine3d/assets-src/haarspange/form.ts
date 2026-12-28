// Vitas Haarspange (K1-R08), einmal geformt: offenes Oval aus gedrehtem Silberdraht, darin ein Zweig, quer hindurch die Nadel.
// Eine Seite ist aufgebogen, die Nadel hat einen Knick. Kräftiger als in echt, damit sie auf dem Bett als Glanzpunkt zu sehen ist.
// Liegend: Mitte der Unterseite im Ursprung, die Schauseite nach oben.
import type { BufferGeometry, Object3D } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const SIZE = [0.13, 0.04, 0.08] as const;
const A = 0.056, B = 0.029;
/** Wölbung über dem Haar, rechts verbogen: Dort steht sie hoch und ist verdreht */
const bent = (x: number, z: number): number => 0.017 * (1 - (x / A) ** 2) + 0.013 * Math.max(0, x / A - 0.25) ** 1.5 + 0.16 * z * Math.max(0, x / A - 0.1);
const on = (x: number, z: number, up = 0): V3 => [x, 0.004 + bent(x, z) + up, z];

const oval = (kit: Kit): BufferGeometry[] => {
  const ring = (k: number, up: number) => Array.from({ length: 40 }, (_, i): V3 => { const a = (i / 40) * 2 * Math.PI; return on(Math.cos(a) * A * k, Math.sin(a) * B * k, up); });
  return [kit.cord(ring(1, 0), { radius: 0.0036, closed: true, lay: 7, steps: 5 }), kit.tube(ring(0.86, -0.0006), 0.0013, { closed: true, radial: 7 })];
};
/** Zweig mit sieben Blättern, jedes gewölbt mit Mittelrippe */
function sprig(kit: Kit): BufferGeometry[] {
  const leaf = (at: number, side: number, long: number): BufferGeometry => {
    const outline: V2[] = [...Array.from({ length: 9 }, (_, i): V2 => [(i / 8) * long, -(Math.sin((i / 8) * Math.PI) ** 0.8) * long * 0.24]), ...Array.from({ length: 7 }, (_, i): V2 => [(1 - (i + 1) / 8) * long, Math.sin(((i + 1) / 8) * Math.PI) ** 0.8 * long * 0.24])];
    const flat = kit.place(kit.refine(kit.extrude(outline, { depth: 0.0016, bevel: 0.0005, segments: 1, rim: 0 }), 0.006), { rotate: [-90, 0, 0] }), turn = side * 0.86, c = Math.cos(turn), s = Math.sin(turn);
    return kit.deform(flat, (p) => { const ridge = 0.0026 * (1 - Math.abs(p.z) / (long * 0.26)), x = at + p.x * c - p.z * s, z = p.x * s + p.z * c; p.set(x, p.y + 0.0042 + bent(x, z) + ridge, z); });
  };
  const stem = kit.tube([-0.048, -0.024, 0, 0.022, 0.04].map((x): V3 => on(x, 0.0012 * Math.sin(x * 90), 0.0016)), 0.0017, { radial: 7, taper: (t) => 1.25 - 0.6 * t });
  return [stem, leaf(0.034, 0, 0.019), ...[-0.03, -0.007, 0.015].flatMap((x, i) => [leaf(x, 1, 0.0245 - i * 0.002), leaf(x + 0.005, -1, 0.0245 - i * 0.002)])];
}
/** Nadel: links die Kugel, rechts die Spitze. Sie geht über den Rand und unter dem Zweig durch, der Knick sitzt rechts der Mitte. */
function pin(kit: Kit): BufferGeometry[] {
  const line: V3[] = [[-0.061, 0.0155, 0.0305], [-0.03, 0.0115, 0.0165], [0.012, 0.009, -0.002], [0.026, 0.0115, -0.0125], [0.0615, 0.029, -0.0335]];
  const ball = kit.lathe(Array.from({ length: 11 }, (_, i): V2 => { const a = (i / 10) * Math.PI; return [Math.sin(a) * 0.0058, -Math.cos(a) * 0.0058]; }), { segments: 16, bevel: 0 });
  return [kit.tube(line, 0.0023, { radial: 8, bend: 0.004, taper: (t) => (t < 0.85 ? 1 : 1 - (t - 0.85) * 4.5) }), kit.place(ball, { at: line[0]! })];
}

/** Zwei Töne Silber: Draht und Nadel blank, der Zweig in den Kehlen angelaufen */
export function haarspange(kit: Kit): Object3D {
  const silver = (parts: BufferGeometry[], tone: number, dirt: number) => { const g = kit.paint(kit.merge(...parts), { tone, dirt, wear: 0.8 }); g.userData.painted = true; return kit.mesh(g, "stahl-blank"); };
  return kit.group(silver([...oval(kit), ...pin(kit)], 0.7, 0.05), silver(sprig(kit), 0.9, 0.1));
}
