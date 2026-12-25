// Türblatt des Zimmers: gestemmter Rahmen mit sechs Füllungen auf jeder Seite, eiserne Langbänder, Messingschild mit Ring.
import type { BufferGeometry } from "three";
import { knuckle, LEAF, near, own } from "../kit/doorway.ts";
import { panel } from "../kit/joinery.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { DOOR } from "../zimmer-huelle/measures.ts";

/** Unterkante des Blatts: So hoch steht der Spalt, durch den man das Licht des Korridors sieht */
export const GAP = 0.03;
const { half: X, front: FRONT, back: BACK } = LEAF, TOP = DOOR.height - 0.024, MID = (FRONT + BACK) / 2;
const STILE = 0.125, MULLION = 0.1, DEEP = 0.015, RAILS = [[GAP, 0.24], [0.94, 0.17], [1.72, 0.12], [TOP - 0.13, 0.13]] as const;
export const BANDS = [0.36, 1.98] as const;
const HANDLE: V2 = [0.455, 1.06];

/** Abgegriffen rund um den Ring, zerkratzt und dunkel, wo jahrelang Stiefel dagegen stießen */
function used(kit: Kit, g: BufferGeometry, tone: number): BufferGeometry {
  kit.paintWear(kit.paint(g, { tone }), { amount: 0.55, dirt: 0.5, radius: 0.014 });
  // Ausgeblichen: Die Tür liegt im dunkelsten Winkel, ohne helle Maserung verschwände sie abends
  kit.paint(g, { wear: 0.42, where: ([x, y, z]) => 0.45 + 0.75 * kit.noise(x * 6 + z * 20, y * 2.2, 11) });
  kit.paint(g, { tone: 1, wear: 0.65, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x - 0.44, (y - 1.12) * 0.7) / 0.2) * (0.5 + 0.7 * kit.noise(x * 30, y * 12, 4)) });
  kit.paint(g, { tone: -0.25, dirt: 0.5, where: ([x, y]) => near(y, GAP, 0.28) * (0.4 + 0.8 * kit.noise(x * 9, y * 14, 7)) });
  return own(g);
}

/** Rücken und Seiten einer Füllung, im Holz verborgen. Ohne sie ist das Blatt innen hohl und vorn offen: Ein Strahl vom Querholz
 * der Rückseite fände nur den Austritt, die Verdeckung hielte den Punkt für vergraben und malte ihn schwarz. */
function tray(w: number, h: number, deep: number): BufferGeometry {
  const points = [-deep - 0.002, 0].flatMap((z) => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).flatMap(([x, y]) => [(x * w) / 2, (y * h) / 2, z])), index = [0, 2, 1, 0, 3, 2];
  for (let i = 0; i < 4; i++) { const next = (i + 1) % 4; index.push(i, next, next + 4, i, next + 4, i + 4); }
  return finish({ points, index }, { crease: 20 });
}

/** Rahmenhölzer und Füllungen, vorn und hinten. Jedes Holz ist ein eigenes Stück mit eigener Faser. */
export function wood(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], random = kit.rng("blatt"), thick = FRONT - BACK, tone = () => 0.55 + (random() - 0.5) * 0.35;
  const bar = (w: number, h: number, x: number, y: number) => out.push(used(kit, kit.place(kit.refine(kit.board(w, h, thick, { bevel: 0.004, tone: 0 }), 0.12), { at: [x, y, MID] }), tone()));
  for (const s of [-1, 1]) bar(STILE, TOP - GAP, s * (X - STILE / 2), (TOP + GAP) / 2);
  for (const [y, h] of RAILS) bar(2 * (X - STILE) - 0.001, h, 0, y + h / 2);
  for (let i = 0; i < RAILS.length - 1; i++) {
    const low = RAILS[i][0] + RAILS[i][1], high = RAILS[i + 1][0], h = high - low, w = X - STILE - MULLION / 2;
    bar(MULLION, h - 0.001, 0, (low + high) / 2);
    for (const s of [-1, 1]) for (const face of [1, -1]) {
      const { frame, field } = panel(kit, w, h, { deep: DEEP, grain: "y", step: 0.13, seed: `tuer${i}${s}${face}` }), t = tone();
      for (const g of [frame, field, tray(w, h, DEEP)]) out.push(used(kit, kit.place(g, { at: [s * (MULLION / 2 + w / 2), (low + high) / 2, face > 0 ? FRONT - 0.003 : BACK + 0.003], rotate: [0, face > 0 ? 0 : 180, 0] }), t));
    }
  }
  return out;
}

/** Langband mit Lilienspitze, geschmiedet und darum nicht ganz eben. Dazu Nägel und das Gewerbe an der Angel. */
export function straps(kit: Kit): BufferGeometry[] {
  const tip: V2[] = [[0.02, -0.013], [0.06, -0.012], [0.075, -0.04], [0.11, -0.046], [0.104, -0.026], [0.135, -0.017], [0.18, 0]], upper = tip.slice(0, -1).reverse().map(([x, y]): V2 => [x, -y]);
  const shape: V2[] = [[-X, -0.031], [-0.3, -0.026], ...tip.map(([x, y]): V2 => [x + 0.02, y]), ...upper.map(([x, y]): V2 => [x + 0.02, y]), [-0.3, 0.026], [-X, 0.031]];
  return BANDS.flatMap((y, i) => {
    const flat = kit.refine(kit.extrude(shape, { depth: 0.007, bevel: 0.002, segments: 1, rim: 0 }), 0.05), hammered = kit.deform(flat, (p) => { p.y *= 1 + 0.12 * (kit.noise(p.x * 9, i, 2) - 0.5); p.z += p.z > 0.003 ? 0.0016 * (kit.noise(p.x * 34, p.y * 40, i) - 0.5) : 0; });
    const nails = [-0.47, -0.34, -0.2, -0.05, 0.1].map((x): V3 => [x, y + (Math.abs(x) > 0.1 ? 0.008 : 0) * (x < -0.3 ? 1 : -1), FRONT + 0.006]);
    return [kit.place(hammered, { at: [0, y, FRONT - 0.0005] }), kit.rivets(nails, { radius: 0.0085, segments: 9 }), kit.place(kit.bevelBox(0.03, 0.05, 0.016, { bevel: 0.002, segments: 1, rim: 0 }), { at: [-0.537, y, 0.028] }), knuckle(kit, 1, y, 0.12)];
  });
}

/** Schild mit Schlüsselloch, Knauf und beweglich wirkendem Ring auf beiden Seiten */
export function handles(kit: Kit): BufferGeometry[] {
  const [x, y] = HANDLE, outline: V2[] = [[-0.028, -0.1], [0, -0.128], [0.028, -0.1], [0.034, -0.03], [0.028, 0.045], [0.018, 0.062], [0, 0.085], [-0.018, 0.062], [-0.028, 0.045], [-0.034, -0.03]];
  const key: V2[] = [[-0.004, -0.098], [0.004, -0.098], [0.0025, -0.08], [0.0055, -0.074], [0.004, -0.067], [-0.004, -0.067], [-0.0055, -0.074], [-0.0025, -0.08]];
  return [1, -1].flatMap((face) => {
    const parts = [
      kit.extrude({ outline, holes: [[...key].reverse()] }, { depth: 0.004, bevel: 0.0012, segments: 2, rim: 0 }),
      kit.place(kit.lathe([[0, 0], [0.019, 0], [0.019, 0.004], [0.011, 0.008], [0.01, 0.018], [0.015, 0.024], [0.0145, 0.031], [0, 0.036]], { segments: 20 }), { at: [0, 0, 0.003], rotate: [90, 0, 0] }),
      kit.tube(kit.circle(0.041, 26).map(([a, b]): V3 => [a, b - 0.041, 0.02 + (b - 0.041) * 0.09]), 0.0052, { closed: true, radial: 9 }),
      kit.rivets([[0, 0.066, 0.004], [0, -0.113, 0.004]], { radius: 0.0042, segments: 9 }),
    ];
    return parts.map((g) => kit.place(g, { at: [x, y, face > 0 ? FRONT - 0.0005 : BACK + 0.0005], rotate: [0, face > 0 ? 0 : 180, 0] }));
  });
}

/** Hausordnung an der Innenseite: ein vergilbtes Blatt mit Zeilen, unten rechts hat es jemand abgerissen */
export function notice(kit: Kit): { sheet: BufferGeometry; ink: BufferGeometry; pins: BufferGeometry } {
  const at: V3 = [0.235, 1.5, FRONT + 0.0015], rotate: V3 = [0, 0, -1.4], w = 0.17, h = 0.24;
  const paper = kit.deform(kit.refine(kit.extrude([[-w / 2, -h / 2], [w * 0.2, -h / 2], [w * 0.27, -h * 0.43], [w * 0.4, -h * 0.4], [w / 2, -h * 0.29], [w / 2, h / 2], [-w / 2, h / 2]], { depth: 0.001, bevel: 0, rim: 0 }), 0.025), (p) => { p.z += 0.012 * Math.max(0, -p.y / h - 0.12) ** 1.5 * (0.6 + p.x / w); });
  const line = (i: number) => kit.place(kit.bevelBox(i ? w * (0.72 - (i % 4) * 0.08) : w * 0.45, i ? 0.003 : 0.009, 0.0008, { bevel: 0, rim: 0 }), { at: [i ? -w * (i % 4) * 0.04 : 0, h * 0.38 - i * 0.019, 0.0016] });
  const set = (g: BufferGeometry) => kit.place(g, { at, rotate });
  return { sheet: set(kit.paint(kit.paint(paper, { tone: 0.35 }), { dirt: 0.5, where: ([x, y]) => near(Math.abs(x), w / 2, 0.03) + near(Math.abs(y), h / 2, 0.03) })), ink: set(kit.merge(Array.from({ length: 9 }, (_, i) => line(i)))), pins: set(kit.rivets([[-w * 0.4, h * 0.45, 0.001], [w * 0.41, h * 0.455, 0.001]], { radius: 0.0045, segments: 10 })) };
}
