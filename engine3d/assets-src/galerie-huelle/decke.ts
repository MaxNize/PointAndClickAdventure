// Decke: Kassetten aus dunklem Holz mit Goldfaden und Rosette, darin die Laterne über dem Siegelpodest.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { clamp, disc, leaf, long, own } from "./bau.ts";
import { ARCH, D, H, SKY, SUNK, X0, X1 } from "./masse.ts";
import { field, lines, sheet } from "./relief.ts";

type Cell = readonly [x0: number, x1: number, z0: number, z1: number];
const even = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const cells = (xs: readonly number[], zs: readonly number[]): Cell[] => zs.slice(1).flatMap((z1, j) => xs.slice(1).map((x1, i): Cell => [xs[i], x1, zs[j], z1]));
/** Am Rand liegt ein Fries unter dem Gesims, die Laterne füllt eine Kassette des hinteren Teils genau aus. */
const RIM = 0.16, L = X0 + RIM, R = X1 - RIM;
const REAR = cells([...even(L, SKY.x0, 3), ...even(SKY.x1, R, 2)], [SKY.z0, ...even(SKY.z1, ARCH.back - RIM, 4)]).filter(([x0, , z0]) => !(x0 === SKY.x0 && z0 === SKY.z0));
const FRONT = cells(even(L, R, 5), even(ARCH.front + RIM, D - RIM, 6));

/** Balken und Kehle in Holz, der Grund dahinter in verrußtem Putz: So hebt sich die Rosette ab. */
const BEAM: V2[] = [[0, 0], [0.075, 0], [0.085, -0.012], [0.105, -0.018], [0.11, -0.062], [0.13, -0.078], [0.16, -0.084], [0.165, -0.125]];
const GROUND: V2[] = [[0.165, -0.125], [0.19, -0.132], [0.2, -0.132]], THREAD: V2[] = [[0.125, -0.066], [0.133, -0.06], [0.142, -0.071]];

/** Acht Blätter um einen Knopf, hängt 6 cm aus der Kassette. */
const rosette = (kit: Kit, petals: number, size: number): BufferGeometry => kit.merge(...Array.from({ length: petals }, (_, i) => kit.place(leaf([[0, 0.2 * size], [0, 0.62 * size], [0, size]], [0.07 * size, 0.27 * size, 0], 0.024, 0.012), { rotate: [0, 0, (i * 360) / petals] })), disc([[0, 0.055], [0.022, 0.045], [0.036, 0.014]], 8));

export type Ceiling = { wood: BufferGeometry[]; plaster: BufferGeometry[]; gold: BufferGeometry[]; pane: BufferGeometry };

export function ceiling(kit: Kit): Ceiling {
  const out: Ceiling = { wood: [], plaster: [], gold: [], pane: finish({ points: [0, 0, 0, 1, 0, 0, 0, 1, 0], index: [0, 1, 2] }) };
  const hang = (g: BufferGeometry, x: number, z: number) => kit.place(g, { at: [x, H - 0.012, z], rotate: [90, 0, 0] }), random = kit.rng("kassetten"), big = rosette(kit, 8, 0.165), small = disc([[0, 0.055], [0.034, 0.04], [0.05, 0.016], [0.15, 0.03]], 12, 0.3);
  for (const [list, rose] of [[REAR, big], [FRONT, small]] as const) for (const [x0, x1, z0, z1] of list) {
    const put = (g: BufferGeometry) => hang(g, (x0 + x1) / 2, (z0 + z1) / 2), w = x1 - x0, d = z1 - z0, tone = (random() - 0.5) * 0.3;
    out.wood.push(put(own(kit.paint(field(w, d, BEAM, true), { tone, wear: 0.4, where: ([, , z]) => (z > -0.02 ? 1 : 0.3) }))));
    out.plaster.push(put(own(kit.paint(field(w, d, GROUND), { tone: -1, dirt: 0.45 }))));
    out.gold.push(put(own(kit.paint(field(w, d, THREAD, true), { dirt: 0.5 }))), kit.place(put(own(kit.paint(rose, { dirt: 0.35 }))), { at: [0, 0.132, 0] }));
  }
  // Fries am Rand, größtenteils hinter dem Gesims
  const strip = (x0: number, x1: number, z0: number, z1: number) => kit.place(sheet(lines([x0, x1], 1.2), [z0, z1]), { at: [0, H - 0.012, 0], rotate: [90, 0, 0] });
  const [a, b] = [X0 - SUNK, X1 + SUNK];
  for (const [z0, z1, inner0, inner1] of [[-SUNK, ARCH.back + 0.1, SKY.z0, ARCH.back - RIM], [ARCH.front - 0.1, D + SUNK, ARCH.front + RIM, D - RIM]]) out.wood.push(...[strip(a, b, z0, inner0), strip(a, b, inner1, z1), strip(a, L, inner0, inner1), strip(R, b, inner0, inner1)].map((g) => own(long(kit, g))));
  lantern(kit, out);
  return out;
}

/** Laterne: Kranz in der Deckenöffnung, vier Voluten in den Ecken, darüber stehende bleigefasste Scheiben und ein flaches Glasdach. */
function lantern(kit: Kit, out: Ceiling): void {
  const w = SKY.x1 - SKY.x0, d = SKY.z1 - SKY.z0, x = (SKY.x0 + SKY.x1) / 2, z = (SKY.z0 + SKY.z1) / 2, sill = 0.1, eaves = 0.36, top = SKY.top - H, at = (g: BufferGeometry, y = 0) => kit.place(g, { at: [x, H + y, z] });
  out.wood.push(at(kit.place(own(field(w, d, [[-0.004, 0.012], [0.0, 0.026], [0.03, 0.034], [0.05, 0.02], [0.056, -0.02], [0.05, -0.06], [0.03, -sill], [0.012, -sill]], true)), { rotate: [90, 0, 0] })));
  out.gold.push(at(kit.place(own(kit.paint(field(w, d, [[0.034, 0.036], [0.041, 0.041], [0.048, 0.026]], true), { dirt: 0.3 })), { rotate: [90, 0, 0] })));
  // Glas: vier stehende Seiten und ein Zeltdach, eine Fläche ohne Rückseite
  const half = [w / 2, d / 2], ring = (inset: number, y: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [a * (half[0] - inset), y, b * (half[1] - inset)]);
  const glass = finish({ points: [...ring(0.012, sill), ...ring(0.012, eaves), 0, top, 0], index: [0, 1, 2, 3].flatMap((i) => { const j = (i + 1) % 4; return [i, j, j + 4, i, j + 4, i + 4, i + 4, j + 4, 8]; }) }, { crease: 10 });
  const pane = at(kit.refine(glass, 0.4));
  out.pane = own(kit.paint(kit.uv(pane, "wall"), { tone: -0.6 }));
  kit.paint(out.pane, { tone: 0.3, where: ([, y]) => clamp((y - H - sill) / (top - sill)) });
  // Blei: senkrechte Sprossen je Seite, eine Querlinie, Grate und Traufe. Von unten sieht man nur ihre Innenseite.
  const bar = (p: readonly [number, number, number], q: readonly [number, number, number], r: number) => out.wood.push(at(own(kit.tube([p, q], r, { radial: 4 }))));
  for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const len = sx ? d : w, off = (sx ? half[0] : half[1]) - 0.02, spot = (t: number, y: number): [number, number, number] => (sx ? [sx * off, y, t] : [t, y, sz * off]);
    for (let i = 1; i < 6; i++) { const t = -len / 2 + (len * i) / 6; bar(spot(t, sill), spot(t, eaves), i === 3 ? 0.009 : 0.006); }
    bar(spot(-len / 2, (sill + eaves) / 2 + 0.03), spot(len / 2, (sill + eaves) / 2 + 0.03), 0.006);
    bar(spot(-len / 2, eaves), spot(len / 2, eaves), 0.016);
    for (const t of [-0.33, 0, 0.33]) bar(spot(t * len, eaves), sx ? [sx * off * 0.02, top - 0.02, 0] : [0, top - 0.02, sz * off * 0.02], 0.007);
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) bar([a * (half[0] - 0.02), sill, b * (half[1] - 0.02)], [a * (half[0] - 0.02), eaves, b * (half[1] - 0.02)], 0.016);
  // Voluten: Schnecke unten, schlanker Rücken nach oben, schräg in jeder Ecke
  const spiral = Array.from({ length: 9 }, (_, i): V2 => { const t = i / 8, r = 0.012 + 0.048 * t, q = -0.4 + t * Math.PI * 2.5; return [0.075 + Math.cos(q) * r, 0.075 + Math.sin(q) * r]; });
  const back: V2[] = [...spiral, [0.03, 0.2], [0.012, 0.3], [0.006, eaves + 0.01]], volute = kit.tube(back.map(([u, y]): [number, number, number] => [u, y, 0]), 0.013, { profile: [[-0.028, -0.01], [0.028, -0.01], [0.028, 0.01], [-0.028, 0.01]], normal: [0, 1, 0], taper: (t) => 1 - 0.35 * t });
  for (const [a, b, turn] of [[-1, -1, -45], [1, -1, -135], [1, 1, 135], [-1, 1, 45]]) out.wood.push(at(kit.place(volute, { at: [a * (half[0] - 0.045), -0.01, b * (half[1] - 0.045)], rotate: [0, turn, 0] })));
}
