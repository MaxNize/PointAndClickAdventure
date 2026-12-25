// Das hohe Laborregal des Prüfungssaals als Möbel: Sockel, Schubfächer mit Schildern, drei Fachböden, gekehltes Gesims.
// Ursprung: Mitte der Standfläche, +Z in den Raum. Links und rechts gleich gebaut, nur Zwischenböden und Vorräte wechseln.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { moulding, onSide, panel, sides, walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, label, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

export const SIZE = { w: 1.8, d: 0.45, h: 3.95 } as const;
/** Oberkanten der Fachböden wie in der Vorlage, darunter die Schubfächer */
export const LEVELS = [1.28, 2.21, 3.14] as const;
/** Unterkante des Gesimses */
export const TOP = 3.7;
export const INNER = SIZE.w / 2 - 0.085, BACK = -SIZE.d / 2 + 0.03;
/** Dünner Zwischenboden: Höhe, von x bis x */
export type Between = readonly [y: number, from: number, to: number];

const FRONT_Z = SIZE.d / 2, POST = 0.085;
const profile: Record<"foot" | "counter" | "cornice", V2[]> = {
  foot: [[0.012, 0], [0.012, 0.09], [0.004, 0.105], [0, 0.125]],
  counter: [[0, 0], [0.012, 0.008], [0.03, 0.02], [0.034, 0.045], [0.028, 0.055], [0, 0.058]],
  cornice: [[0, 0], [0.008, 0.012], [0.008, 0.05], [0.016, 0.075], [0.034, 0.115], [0.036, 0.15], [0.026, 0.165], [0.026, 0.19], [0.038, 0.215], [0.034, 0.25], [0, 0.25]],
};
/** `moulding` zählt nach innen, die Profile hier nach außen */
const PLAN = { w: SIZE.w - 0.08, d: SIZE.d - 0.045 };
const ring = (kit: Kit, kind: keyof typeof profile, y: number) => moulding(kit, PLAN, profile[kind].map(([out, y]): V2 => [-out, y]), { seed: `regal-${kind}` }).map((g) => kit.place(g, { at: [0, y, 0] }));

/** Schubfach mit Füllung, Messingrahmen für das Schild und Knauf. `open` zieht es heraus. */
function drawer(kit: Kit, w: number, h: number, at: V3, seed: string, open = 0): Goods {
  const { frame, field } = panel(kit, w - 0.014, h - 0.014, { deep: 0.007, grain: "x", step: 0.12, seed }), z = at[2] + open;
  const knob = kit.lathe([[0, 0], [0.007, 0], [0.006, 0.012], [0.014, 0.02], [0.013, 0.028], [0, 0.032]], { segments: 14 });
  const plate = kit.extrude({ outline: kit.rect(0.1, 0.05, 0.004, 2), holes: [kit.rect(0.086, 0.034, 0.002, 1).reverse()] }, { depth: 0.004, bevel: 0.0012, segments: 1, rim: 0 });
  const box = open ? [kit.place(kit.board(w - 0.03, h - 0.04, 0.28, { bevel: 0, rim: 0, tone: -0.6 }), { at: [at[0], at[1] - 0.008, z - 0.145] })] : [];
  const front = [frame, field].map((g) => walnut(kit, kit.place(g, { at: [at[0], at[1], z] }), 0.05, { seed }));
  return stack({ "holz-dunkel": [...front, ...box], messing: [cast(kit.place(knob, { at: [at[0], at[1] - h * 0.24, z + 0.008], rotate: [90, 0, 0] }), { wear: 0.6 }), kit.paint(kit.place(plate, { at: [at[0], at[1] + h * 0.12, z + 0.008] }), { dirt: 0.4, wear: 0.3 })] },
    put(kit, label(kit, { y: 0, w: 0.088, h: 0.036, rows: 2, tone: -0.1 }), { at: [at[0], at[1] + h * 0.12, z + 0.0095] }));
}

export function drawers(kit: Kit, pulled: number): Goods {
  const columns = 4, rows = 4, w = (INNER * 2) / columns, low = 0.15, h = (LEVELS[0] - 0.09 - low) / rows, out: Goods[] = [], wood: BufferGeometry[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) out.push(drawer(kit, w - 0.012, h - 0.012, [-INNER + w * (c + 0.5), low + h * (r + 0.5), FRONT_Z - 0.045], `lade${r}${c}`, r * columns + c === pulled ? 0.11 : 0));
  wood.push(kit.place(kit.board(INNER * 2, LEVELS[0] - 0.2, 0.02, { bevel: 0, tone: -0.7 }), { at: [0, 0.66, FRONT_Z - 0.066] }));
  return stack(...out, { "holz-dunkel": wood });
}

export function carcass(kit: Kit, between: readonly Between[]): Goods {
  const random = kit.rng("laborregal"), wood: BufferGeometry[] = [], brass: BufferGeometry[] = [], high = TOP + 0.02;
  const add = (size: V3, at: V3, tone = 0, bevel = 0.005) => wood.push(walnut(kit, kit.place(kit.board(...size, { bevel, rim: 0 }), { at }), tone + 0.2 + (random() - 0.5) * 0.2));
  for (const s of [-1, 1]) {
    add([0.035, high - 0.1, SIZE.d - 0.06], [s * (SIZE.w / 2 - 0.045), high / 2, -0.012], -0.15);
    // Vorderer Pfosten mit Füllung je Geschoss und einem Rundstab an der Innenkante
    add([POST, high - 0.1, 0.045], [s * (SIZE.w / 2 - 0.0425 - 0.02), high / 2, FRONT_Z - 0.045], 0.05, 0.008);
    wood.push(walnut(kit, kit.place(kit.lathe([[0, 1.3], [0.011, 1.3], [0.011, TOP], [0, TOP]], { segments: 10, bevel: 0 }), { at: [s * (INNER + 0.006), 0, FRONT_Z - 0.024] }), 0.1));
    for (const [y0, y1] of [[0.2, 1.16], [1.4, 2.08], [2.33, 3.02], [3.26, 3.62]]) wood.push(walnut(kit, kit.place(kit.bevelBox(0.034, y1 - y0, 0.012, { bevel: 0.005, segments: 2, rim: 0 }), { at: [s * (SIZE.w / 2 - 0.066), (y0 + y1) / 2, FRONT_Z - 0.021] }), 0.25));
  }
  // Rückwand aus schmalen Brettern, fast schwarz: Davor heben sich die Gläser ab
  for (let i = 0; i < 9; i++) wood.push(kit.paint(kit.place(kit.board(high - 0.1, (INNER * 2 + 0.05) / 9 - 0.003, 0.012, { bevel: 0.002, rim: 0 }), { at: [-INNER - 0.025 + ((INNER * 2 + 0.05) * (i + 0.5)) / 9, high / 2, BACK - 0.012 + random() * 0.002], rotate: [0, 0, 90] }), { tone: -0.3 + random() * 0.35 }));
  for (const [i, y] of LEVELS.entries()) {
    add([INNER * 2 + 0.03, 0.04, SIZE.d - 0.08], [0, y - 0.02, -0.01], 0.05, 0.008);
    add([INNER * 2, 0.05, 0.02], [0, y - 0.06, FRONT_Z - 0.05], -0.1);
    if (i) brass.push(kit.tube([[-INNER, y + 0.055, FRONT_Z - 0.04], [INNER, y + 0.055, FRONT_Z - 0.04]], 0.0045, { radial: 8 }));
  }
  for (const [y, a, b] of between) add([b - a, 0.022, 0.24], [(a + b) / 2, y - 0.011, BACK + 0.13], 0.1, 0.004);
  add([SIZE.w - 0.1, 0.03, SIZE.d - 0.07], [0, high - 0.015, -0.01], -0.3);
  wood.push(...[...ring(kit, "foot", 0), ...ring(kit, "counter", LEVELS[0] - 0.056), ...ring(kit, "cornice", TOP)].map((g) => walnut(kit, g, 0.35)));
  // Zahnschnitt unter dem Gesims
  const front = sides(PLAN)[0], teeth = 27;
  for (let i = 0; i < teeth; i++) wood.push(walnut(kit, onSide(kit, front, kit.bevelBox(0.03, 0.03, 0.02, { bevel: 0.002, segments: 1, rim: 0 }), front.length * ((i + 0.5) / teeth - 0.5), TOP - 0.018, 0.006), 0.15));
  return { "holz-dunkel": wood, messing: brass.map((g) => kit.paint(g, { dirt: 0.35, wear: 0.4 })) };
}

/** Leiter an einer Messingstange, wie in alten Bibliotheken. Fuß bei x, oben lehnt sie an. */
export function ladder(kit: Kit, x: number): Goods {
  const z0 = FRONT_Z + 0.3, z1 = FRONT_Z + 0.035, y1 = 3.2, w = 0.36, at = (t: number): V2 => [y1 * t, z0 + (z1 - z0) * t], lean = (Math.atan2(z0 - z1, y1) * 180) / Math.PI, wood: BufferGeometry[] = [];
  for (const s of [-1, 1]) wood.push(kit.place(kit.board(0.032, y1 + 0.1, 0.062, { bevel: 0.007, rim: 0, tone: 0.2 }), { at: [x + (s * w) / 2, y1 / 2 + 0.05, (z0 + z1) / 2], rotate: [-lean, 0, 0] }));
  for (let i = 0; i < 10; i++) { const [y, z] = at(0.08 + i * 0.094); wood.push(kit.paint(kit.place(kit.refine(kit.board(w, 0.022, 0.08, { bevel: 0.005, rim: 0, tone: 0.1 }), 0.1), { at: [x, y, z] }), { wear: 0.9, where: ([u]) => 1 - Math.abs(u - x) / 0.2 })); }
  const rail = kit.tube([[-SIZE.w / 2 + 0.06, y1 - 0.02, z1 + 0.01], [SIZE.w / 2 - 0.06, y1 - 0.02, z1 + 0.01]], 0.011, { radial: 10 });
  const holds = [-0.8, 0, 0.8].map((u) => kit.tube([[u, y1 - 0.02, FRONT_Z - 0.03], [u, y1 - 0.02, z1 + 0.01]], 0.007, { radial: 8 }));
  return { holz: wood, messing: [kit.paint(kit.merge(rail, ...holds), { wear: 0.5, dirt: 0.25 })] };
}
