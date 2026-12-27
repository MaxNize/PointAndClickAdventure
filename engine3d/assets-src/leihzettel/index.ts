// Der Leihzettel von Memoria (K1-R04): kleines Formular vom Block, oben gelocht und abgerissen, mit Kopfzeile, Handschrift und Stempel.
// Handschrift wörtlich aus item.json. Er steht aufrecht, die Handschrift nach +Z: So liest man ihn im Fach und unter
// „Ansehen“, und so hält ihn Memoria beim Lesen vor sich. Ursprung unten in der Mitte.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { finer } from "../kit/finer.ts";
import { ink } from "../kit/ink.ts";
import { script, through } from "../kit/script.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const WIDE = 0.12, HIGH = 0.16, HALF = WIDE / 2, THICK = 0.0007, FOLD = 0.017, FACE = THICK + 0.00012;

/** Handschrift in drei Zeilen */
export const HAND = ["G 409 / 3.", "Eselsohren werden", "gezählt."] as const;

/** Blatt mit Abrisskante oben, zwei Löchern und einem Eselsohr unten rechts */
function leaf(kit: Kit): BufferGeometry {
  const random = kit.rng("abriss"), torn = Array.from({ length: 41 }, (_, i): V2 => [HALF - (i / 40) * WIDE, HIGH - (i % 2 ? 0.0016 : 0) - random() * 0.0011 - (i > 33 ? (i - 33) * 0.0007 : 0)]);
  const outline: V2[] = [[-HALF, 0], [HALF - FOLD, 0], [HALF, FOLD], ...torn], holes = [-0.027, 0.027].map((x) => kit.circle(0.0036, 22).map(([a, b]): V2 => [a + x, b + HIGH - 0.0125]).reverse());
  return kit.refine(kit.extrude({ outline, holes }, { depth: THICK, bevel: 0, rim: 0 }), 0.011);
}
/** Das umgeknickte Eck liegt vorn auf und federt etwas hoch */
const dogEar = (kit: Kit) => kit.deform(kit.refine(kit.extrude([[HALF - FOLD, 0.0002], [HALF - 0.0002, FOLD], [HALF - FOLD + 0.0012, FOLD - 0.0012]], { depth: THICK * 0.8, bevel: 0, rim: 0 }), 0.004), (p) => { p.z += THICK + 0.0002 + 0.28 * Math.max(0, (FOLD - (p.x - HALF + FOLD) + p.y - FOLD) * 0.7); });

/** Federstriche: flaches Band mit Druck in der Mitte */
const pen = (kit: Kit, text: string, at: V2, size: number, wide: number, seed: string) => script(text, at, { size, hand: 0.09, slant: 0.2, random: kit.rng(seed) }).strokes.map((s) => kit.place(kit.tube(s.map(([x, y]): V3 => [x, y, 0]), wide, { radial: 4, bend: 0, taper: (t) => s.length < 3 ? 1.5 : 0.65 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08)) }), { at: [0, 0, FACE], scale: [1, 1, 0.2] }));

const rule = (kit: Kit, y: number, from: number, to: number, high = 0.0006) => ink(kit.place(kit.bevelBox(to - from, high, 0.0002, { bevel: 0 }), { at: [(from + to) / 2, y, FACE] }));
const printed = (kit: Kit) => [
  ink(kit.place(kit.text7("LEIHZETTEL", { height: 0.0105, depth: 0.0002, weight: 0.18 }), { at: [0, 0.1235, FACE] })),
  rule(kit, 0.1185, -0.048, 0.048, 0.0011), rule(kit, 0.1163, -0.048, 0.048, 0.0004), ...[0.077, 0.058, 0.0385].map((y) => rule(kit, y, -0.048, 0.048)),
];

/** Zeichen der Bibliothek: zwei Ringe um ein offenes Buch, Radius 15 mm */
function seal(kit: Kit): BufferGeometry {
  const ring = (r: number, wide: number) => ink(kit.extrude({ outline: kit.circle(r, 44), holes: [kit.circle(r - wide, 44).reverse()] }, { depth: 0.0002, bevel: 0, rim: 0 }));
  const page = (s: 1 | -1) => { const top = through([[0, 0.0032], [0.0036, 0.0052], [0.0085, 0.0042]]), low = through([[0.0085, -0.0042], [0.0036, -0.0032], [0, -0.0052]]), o = [...top, ...low].map(([x, y]): V2 => [s * (x + 0.0006), y]); return ink(kit.extrude(s > 0 ? [...o].reverse() : o, { depth: 0.0002, bevel: 0, rim: 0 })); };
  return kit.merge(ring(0.0152, 0.0015), ring(0.0126, 0.0006), page(1), page(-1));
}
/** Schief aufgestempelt */
const stamp = (kit: Kit) => kit.place(seal(kit), { at: [0.024, 0.0225, FACE], rotate: [0, 0, 14] });
/** Die Rückseite ist bedruckt: Sie sieht die Klasse, während Memoria liest */
const reverse = (kit: Kit) => [
  kit.place(seal(kit), { at: [0, 0.092, -0.00012], rotate: [0, 180, 0], scale: 1.75 }),
  kit.place(ink(kit.text7("LEIHZETTEL", { height: 0.0105, depth: 0.0002, weight: 0.18 })), { at: [0, 0.041, -0.00012], rotate: [0, 180, 0] }),
];

/** Er rollt sich noch vom Block: unten und an der abgerissenen Ecke nach vorn, quer leicht gewölbt */
const curl = (p: { x: number; y: number; z: number }): void => { p.z += 1.5 * p.x * p.x + 0.55 * Math.max(0, 0.05 - p.y) ** 1.6 + 22 * Math.max(0, p.y - 0.115) ** 2 * Math.max(0, -p.x) * 2.6; };

export default defineAsset({
  id: "leihzettel",
  budget: { triangles: 12000, size: [0.12, 0.16, 0.012], tolerance: 0.004 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const bent = (list: BufferGeometry[]) => kit.deform(kit.merge(list), curl), flat = { castShadow: false };
    const paper = kit.paint(bent([leaf(kit), dogEar(kit)]), { tone: 1 });
    const edges = kit.paint(paper, { tone: -0.2, dirt: 0.5, where: ([x, y]) => Math.max(0, 1 - Math.min(HALF - Math.abs(x), y, HIGH - y) / 0.007) * 0.6 });
    edges.userData.painted = true;
    const [code, rule1, rule2] = HAND, hand = [...pen(kit, code, [-0.047, 0.0835], 0.0106, 0.00085, "nummer"), ...pen(kit, rule1, [-0.046, 0.0612], 0.0052, 0.00044, "mahnung"), ...pen(kit, rule2, [-0.046, 0.0417], 0.0052, 0.00044, "mahnung-2")];
    // Eigener Knoten: Sonst dunkelt die Verdeckung das Papier unter der Schrift
    return kit.group(finer(kit, "blatt", 2.6, kit.mesh(edges, "papier")), kit.pivot("schrift", [0, 0, 0], kit.mesh(bent([...printed(kit), ...hand, ...reverse(kit)]), "tafel", flat), kit.mesh(bent([stamp(kit)]), "lack-rot", flat)));
  },
});
