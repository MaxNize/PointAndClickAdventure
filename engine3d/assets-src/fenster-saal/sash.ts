// Eisenrahmen mit dem Kreuz der Vorlage. Bleistege teilen die Felder: oben und unten je eine halbe Sonne, dazwischen Rechtecke.
// Im Gegenlicht werfen sie ihr Muster auf Boden und Tisch. Scheiben gibt es nicht: Vor dem hellen Himmel sah man von ihnen nur
// einen gekörnten Streifen, die Spiegelung der Himmelslampe.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { capsule, CROSS, halfAt, HIGH, LOW, PLANE, R, WINDOW } from "./measures.ts";

const at = (a: number, r: number, cy: number, up: number): V3 => [Math.cos(a) * r, cy + up * Math.sin(a) * r, PLANE];

/** Bleistege sind flach, 18 mm breit und 7 mm dick. An runden traf das Licht nur einen Streifen, schmaler als ein Bildpunkt, und er riss ab. */
const came = (kit: Kit, points: V3[], bend?: number): BufferGeometry => kit.tube(points, 0.009, { radial: 6, ...(bend && { bend }) }).translate(0, 0, -PLANE).scale(1, 1, 0.4).translate(0, 0, PLANE);

/** Zwei Bögen und sieben Strahlen um die Mitte eines Halbkreises, `up` −1 für unten */
function sun(kit: Kit, cy: number, up: number): BufferGeometry[] {
  const lead = (points: V3[]) => came(kit, points, 0.002);
  const arcs = [0.4, 0.78].map((r) => lead(Array.from({ length: 25 }, (_, i) => at((Math.PI * i) / 24, r, cy, up))));
  const rays = Array.from({ length: 13 }, (_, i) => i).filter((i) => i !== 6).map((i) => lead([at((Math.PI * i) / 12, i % 2 ? 0.4 : 0.14, cy, up), at((Math.PI * i) / 12, R - 0.05, cy, up)]));
  return [...arcs, ...rays, lead(Array.from({ length: 13 }, (_, i) => at((Math.PI * i) / 12, 0.14, cy, up)))];
}

export function sash(kit: Kit): { iron: BufferGeometry[]; brass: BufferGeometry[] } {
  const rail = (w: number, h: number, d: number, p: V3) => kit.place(kit.bevelBox(w, h, d, { bevel: 0.012, segments: 2, rim: 0 }), { at: p });
  const lead = (a: V2, b: V2) => came(kit, [[...a, PLANE], [...b, PLANE]]);
  const iron = [
    kit.place(kit.extrude({ outline: capsule(-0.044), holes: [capsule(-0.105).reverse()] }, { depth: 0.07, bevel: 0.01, segments: 2, rim: 0 }), { at: [0, 0, PLANE - 0.035] }),
    rail(0.066, WINDOW.height - 0.12, 0.08, [0, CROSS, PLANE]), rail(WINDOW.width - 0.12, 0.066, 0.08, [0, CROSS, PLANE + 0.002]),
    ...sun(kit, HIGH, 1), ...sun(kit, LOW, -1),
    ...[-0.78, -0.4, 0.4, 0.78].map((x) => lead([x, LOW], [x, HIGH])),
    // Windeisen, dünn, dahinter
    ...[0.72, 1.36, 1.89, 2.53].map((y) => kit.place(kit.tube([[-halfAt(y, 0.06), y, 0], [halfAt(y, 0.06), y, 0]], 0.006, { radial: 5 }), { at: [0, 0, PLANE - 0.02] })),
  ];
  const boss = kit.place(kit.lathe([[0, 0], [0.085, 0], [0.09, 0.012], [0.055, 0.02], [0.05, 0.034], [0.022, 0.046], [0, 0.05]], { segments: 28 }), { at: [0, CROSS, PLANE + 0.04], rotate: [90, 0, 0] });
  // Vier Marken an der Mittelsprosse: So lange die Sonne an ihnen vorbeisinkt, dauert die Prüfung
  const marks = [0.42, 0.66, 0.9, 1.14].map((y) => rail(0.15, 0.014, 0.012, [0, y, PLANE + 0.046]));
  return { iron: iron.map((g) => kit.paint(g, { tone: -0.3, dirt: 0.2 })), brass: [kit.paint(kit.merge(boss, ...marks), { wear: 0.5, dirt: 0.2 })] };
}
