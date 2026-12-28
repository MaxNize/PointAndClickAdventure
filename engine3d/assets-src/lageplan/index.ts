// Lageplan des Magazins auf Pergament: drei Gänge, je vier Regale mit Nummern, zwei durchgestrichene Lampen. Er liegt genauso herum wie
// der Raum: Rückwand oben, ungerade Regale links. Alle Regale und Gänge sind gleich gezeichnet. Ursprung: Wand, Boden, Mitte der Tafel.
import type { BufferGeometry } from "three";
import { drawn, loop, onto, own, parchment, ribbon, write } from "../bibliothek-huelle/pen.ts";
import { ink } from "../kit/ink.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const MID = 1.6, W = 0.8, H = 1.0;
/** Gänge von links nach rechts, Plätze der Regale von hinten nach vorn */
export const AISLES = [{ sign: "A", name: "Alchemie", x: -0.225 }, { sign: "H", name: "Heilkunde", x: 0 }, { sign: "G", name: "Geschichte", x: 0.225 }] as const;
export const SHELVES = [{ no: 3, x: -1, y: 0.2 }, { no: 4, x: 1, y: 0.2 }, { no: 1, x: -1, y: 0.02 }, { no: 2, x: 1, y: 0.02 }] as const;
const FLOOR = { x: 0.35, top: 0.32, foot: -0.33 } as const;

const frame = (kit: Kit, corners: readonly V2[], wide: number, seed: string): BufferGeometry[] => corners.map((p, i) => drawn(kit, p, corners[(i + 1) % corners.length]!, wide, `${seed}-${i}`));
const letters = (kit: Kit, text: string, at: V2, height: number, weight = 0.14): BufferGeometry => kit.place(ink(kit.text7(text, { height, depth: 0.001, weight, bevel: 0 })), { at: [at[0], at[1], -0.001] });

/** Ein Gang: vier Regale mit Büchern als Strichen und Nummern, darunter Buchstabe und Fach */
function aisle(kit: Kit, { sign, name, x: mid }: (typeof AISLES)[number]): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const { no, x: side, y } of SHELVES) {
    const x = mid + side * 0.062, w = 0.03, h = 0.072;
    out.push(...frame(kit, [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], 0.0045, `${sign}${no}`), letters(kit, String(no), [x, y - 0.018], 0.036));
    // Schraffur auf der Außenseite: Dort stehen die Bücher
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) out.push(ribbon([[x - w + 0.008, y + s * (0.036 + i * 0.011)], [x + w - 0.008, y + s * (0.036 + i * 0.011)]], 0.0022));
  }
  return [...out, letters(kit, sign, [mid, -0.165], 0.066, 0.16), ...write(kit, name, [mid, -0.2], { size: 0.016, align: "center", max: 0.2 })];
}
/** Lampe mit Strahlen, zweimal durchgestrichen */
function lamp(kit: Kit, x: number, y: number): BufferGeometry[] {
  const ray = (i: number) => { const a = (i * Math.PI) / 4; return ribbon([[x + Math.cos(a) * 0.022, y + Math.sin(a) * 0.022], [x + Math.cos(a) * 0.032, y + Math.sin(a) * 0.032]], 0.003); };
  return [loop(kit, [x, y], 0.015, 0.0034, `lampe-${x}`), ...Array.from({ length: 8 }, (_, i) => ray(i)), drawn(kit, [x - 0.036, y - 0.028], [x + 0.036, y + 0.03], 0.0055, `strich-${x}`), drawn(kit, [x - 0.034, y + 0.03], [x + 0.037, y - 0.027], 0.0055, `kreuz-${x}`)];
}
function drawing(kit: Kit): BufferGeometry[] {
  const { x, top, foot } = FLOOR, wall = (a: V2, b: V2, seed: string) => [drawn(kit, a, b, 0.007, seed), drawn(kit, [a[0] * 1.03, a[1] * 1.03], [b[0] * 1.03, b[1] * 1.03], 0.0028, `${seed}-2`)];
  // Links unten das Gitter: eine Lücke in der Wand mit fünf Stäben
  const gate: [number, number] = [foot + 0.05, foot + 0.12];
  return [
    ...write(kit, "Magazin", [0, 0.385], { size: 0.042, align: "center", wide: 0.13 }), drawn(kit, [-0.13, 0.362], [0.13, 0.364], 0.003, "unterstrich"),
    ...wall([-x, top], [x, top], "hinten"), ...wall([x, top], [x, foot], "rechts"), ...wall([x, foot], [-x, foot], "vorn"), ...wall([-x, foot], [-x, gate[0]], "links-1"), ...wall([-x, gate[1]], [-x, top], "links-2"),
    ...Array.from({ length: 5 }, (_, i) => ribbon([[-x - 0.01, gate[0] + 0.007 + i * 0.014], [-x + 0.006, gate[0] + 0.007 + i * 0.014]], 0.003)),
    ...AISLES.flatMap((a) => aisle(kit, a)), lamp(kit, -0.1125, -0.262), lamp(kit, 0.1125, -0.262),
  ].flat();
}
/** Rundstab mit Messingknäufen, oben hängt er an einer Schnur */
function rods(kit: Kit): { wood: BufferGeometry[]; brass: BufferGeometry[]; cord: BufferGeometry[] } {
  const wood: BufferGeometry[] = [], brass: BufferGeometry[] = [], long = 0.88;
  for (const y of [MID + H / 2 + 0.012, MID - H / 2 - 0.012]) {
    wood.push(kit.paint(kit.place(kit.lathe([[0, 0], [0.021, 0], [0.021, long], [0, long]], { segments: 14, bevel: 0.004, bevelSegments: 1 }), { at: [-long / 2, y, 0.034], rotate: [0, 0, -90] }), { tone: -0.1, wear: 0.2 }));
    for (const s of [-1, 1]) brass.push(kit.place(kit.lathe([[0, 0], [0.012, 0], [0.012, 0.008], [0.024, 0.02], [0.026, 0.032], [0.016, 0.046], [0, 0.05]], { segments: 14, bevel: 0 }), { at: [(s * long) / 2, y, 0.034], rotate: [0, 0, s * -90] }));
  }
  const y = MID + H / 2 + 0.03, nail = MID + H / 2 + 0.16;
  brass.push(kit.place(kit.lathe([[0, 0], [0.007, 0], [0.007, 0.04], [0.016, 0.044], [0.012, 0.054], [0, 0.056]], { segments: 12, bevel: 0 }), { at: [0, nail, 0], rotate: [90, 0, 0] }));
  return { wood, brass, cord: [kit.tube([[-0.33, y, 0.034], [-0.012, nail + 0.004, 0.034], [0.012, nail + 0.004, 0.034], [0.33, y, 0.034]], 0.004, { radial: 6, bend: 0.01 }), ...[-0.33, 0.33].map((x) => kit.place(kit.lathe([[0.0215, -0.012], [0.026, -0.008], [0.026, 0.008], [0.0215, 0.012]], { segments: 14, bevel: 0 }), { at: [x, y - 0.018, 0.034], rotate: [0, 0, 90] }))] };
}

export default defineAsset({
  id: "lageplan",
  budget: { triangles: 9000, size: [0.98, 1.24, 0.07], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.12, detail: 0, ground: false, wall: true });
    const { wood, brass, cord } = rods(kit), up = (g: BufferGeometry) => own(kit.place(g, { at: [0, MID, 0.03] }));
    return kit.group(
      kit.mesh(up(parchment(kit, W, H, 3, -0.6)), "papier"), kit.pivot("schrift", [0, 0, 0], kit.mesh(up(onto(kit, W, H, 3, drawing(kit))), "tafel", { castShadow: false })),
      kit.mesh(own(kit.merge(wood)), "holz-dunkel"), kit.mesh(own(kit.paint(kit.merge(brass), { tone: -0.3, dirt: 0.4 })), "messing"), kit.mesh(own(kit.paint(kit.merge(cord), { tone: 0.2 })), "stoff"),
      kit.hotspot("hotspot-lageplan", kit.place(kit.bevelBox(0.9, 1.12, 0.09, { bevel: 0, rim: 0 }), { at: [0, MID, 0.045] })),
    );
  },
});
