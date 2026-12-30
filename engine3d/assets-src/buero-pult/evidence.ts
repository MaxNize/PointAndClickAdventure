// Was Vita auf den Tisch legt, vier Teile, jedes erst nach seinem Satz da. Es sind dieselben Dinge wie in ihrer Tasche (`krankenliste`,
// `zettel-fides`, `geschichtsbuch`), nur mit weniger Dreiecken. Das vierte ist eine Seite aus ihrem Heft.
import type { BufferGeometry, Object3D } from "three";
import { TITLE, YEAR } from "../geschichtsbuch/index.ts";
import { book } from "../kit/deskThings.ts";
import { finer } from "../kit/finer.ts";
import { ink } from "../kit/ink.ts";
import { paper, type PaperSpec, pen, ribbons } from "../kit/paper.ts";
import { capitals } from "../kit/signs.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BEDS } from "../krankenliste/index.ts";
import { HAND } from "../zettel-fides/index.ts";
import { own, TOP } from "./desk.ts";

/** Mitte der vier Plätze, alle auf einer Linie. In Kapitel 3 sind sie leer. */
export const PLACES = { liste: -0.55, zettel: -0.2, buch: 0.15, gebetstag: 0.52 } as const;
const LINE = 0.15;

/** Ein Blatt mit Schrift, flach auf dem Leder, der Fuß zum Betrachter. Hebt sich um das, was seine Falten nach unten stehen. */
function lying(kit: Kit, name: keyof typeof PLACES, spec: PaperSpec, text: (kit: Kit) => BufferGeometry[], scale = 1): Object3D {
  const { page, lay } = paper(kit, spec), put = (g: BufferGeometry) => own(kit.place(kit.place(g, { rotate: [-90, 0, 0], scale }), { at: [PLACES[name], TOP + 0.0016, LINE + (spec.high * scale) / 2] }));
  return kit.part(`pult-${name}`, finer(kit, `pult-${name}-blatt`, 2.2, kit.mesh(put(page), "papier")), kit.mesh(put(lay(text(kit))), "tafel", { castShadow: false }));
}
const list = (kit: Kit) => [pen(kit, ["Bett"], [-0.05, 0.148], { size: 0.0068, seed: "kopf", wide: 0.0007 }), ribbons([[[-0.052, 0.141], [0, 0.1425], [0.054, 0.1415]]] as V2[][], 0.0005), ...BEDS.flatMap(([bed, name], i) => {
  const y = 0.118 - i * 0.03;
  return [pen(kit, [bed], [-0.05, y], { size: 0.0096, seed: `bett-${bed}`, wide: 0.001 }), name ? pen(kit, [name], [-0.032, y], { size: 0.0068, seed: `name-${bed}`, wide: 0.0007, hand: 0.13, narrow: 0.78 }) : ribbons([[[-0.032, y + 0.004], [-0.016, y + 0.0046], [0.02, y + 0.005]]] as V2[][], 0.0008)];
})];
const note = (kit: Kit) => { const [first, ...rest] = HAND; return [pen(kit, [first], [-0.041, 0.054], { size: 0.0062, seed: "treffen", wide: 0.00062, hand: 0.16 }), pen(kit, rest, [-0.041, 0.031], { size: 0.0048, seed: "ort", wide: 0.0005, hand: 0.16, line: 0.0135 })]; };
/** Drei Reihen gebeugter Bögen, hinten stehen zwei Striche mit Kopf */
function prayer(kit: Kit): BufferGeometry[] {
  const bow = (x: number, y: number): V2[] => Array.from({ length: 7 }, (_, i): V2 => { const a = (i / 6) * Math.PI; return [x + Math.cos(a) * 0.0042, y + Math.sin(a) * 0.0058]; }), stand = (x: number, y: number): V2[][] => [[[x, y], [x + 0.0004, y + 0.0125]], Array.from({ length: 9 }, (_, i): V2 => [x + 0.0004 + Math.sin(i * 0.785) * 0.0028, y + 0.0155 - Math.cos(i * 0.785) * 0.0028])];
  const kneeling = [0, 1, 2].flatMap((row) => Array.from({ length: 8 }, (_, i) => bow(-0.043 + i * 0.0122 + (row % 2) * 0.004, 0.072 + row * 0.0135)));
  return [pen(kit, ["Gebetstag"], [-0.05, 0.146], { size: 0.0082, seed: "gebetstag", wide: 0.0008 }), ribbons([...kneeling, ...stand(0.012, 0.114), ...stand(0.03, 0.1145)], 0.00065), pen(kit, ["Alle knien.", "Zwei nicht."], [-0.048, 0.043], { size: 0.0068, seed: "zwei", wide: 0.0007, hand: 0.13, narrow: 0.85, line: 0.0205 })];
}
function volume(kit: Kit): Object3D {
  const { stoff: hide = [], papier: pages = [] } = book(kit, { w: 0.25, d: 0.186, t: 0.058, tone: -0.1, ribs: 4 }), turn = (g: BufferGeometry) => own(kit.place(g, { at: [PLACES.buch, TOP + 0.0004, LINE], rotate: [0, -90, 0] }));
  const lines = [...TITLE.map((text, i) => ({ text, at: [0, 0.062 - i * 0.026] as V2, size: i === 1 ? 0.0085 : 0.0135 })), { text: YEAR, at: [0, -0.082] as V2, size: 0.0115 }].map((l) => own(kit.place(kit.place(ink(capitals(kit, l, 0)), { rotate: [-90, 0, 0] }), { at: [PLACES.buch + 0.004, TOP + 0.0556, LINE] }))).map((g) => own(kit.paint(g, { tone: 0.6, dirt: 0.1 })));
  return kit.part("pult-buch", finer(kit, "pult-buch-einband", 3, kit.mesh(kit.merge(hide.map(turn)), "leder")), kit.mesh(kit.merge(pages.map(turn)), "papier"), kit.mesh(kit.merge(lines), "papier", { castShadow: false }));
}
export const evidence = (kit: Kit): Object3D[] => [
  lying(kit, "liste", { wide: 0.128, high: 0.176, seed: "liste", tone: 0.85, torn: { left: 0.007 }, folds: { y: [[0.086, 0.0035]] }, worn: 0.5, step: 0.0072, curl: (x, y) => 8 * Math.max(0, x - 0.02) ** 2 * Math.max(0, y - 0.1) * 4 }, list, 1.25),
  lying(kit, "zettel", { wide: 0.1, high: 0.078, seed: "fides", tone: 0.45, torn: { top: 0.004, right: 0.003 }, folds: { x: [[-0.026, 0.004], [0, -0.001], [0.026, 0.004]], y: [[0.039, 0.003]] }, worn: 0.95, step: 0.0054 }, note, 1.2),
  volume(kit),
  lying(kit, "gebetstag", { wide: 0.128, high: 0.176, seed: "gebetstag", tone: 0.8, torn: { left: 0.006 }, folds: { x: [[0.003, 0.003]] }, worn: 0.4, step: 0.0072, curl: (x, y) => 5 * Math.max(0, -x - 0.02) ** 2 * Math.max(0, y - 0.09) * 4 }, prayer, 1.25),
];
