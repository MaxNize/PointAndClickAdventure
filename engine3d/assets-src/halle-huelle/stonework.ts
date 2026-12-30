// Werkstein der Halle: Wandpfeiler mit Gurtbögen, Gesims am Kämpfer, dunkler Sockel und der Bogen um die Nische.
import type { BufferGeometry } from "three";
import { block as chunk } from "../kit/doorway.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { archLine } from "../kit/vault.ts";
import { CROSSWISE, DADO, NICHE, PILLAR, ROOM, TUN } from "./measures.ts";

/** Quader mit gekappten Kanten vor der Wand z = 0, hinten offen. `lime` ist überkalkter Stein, sonst liegt er bloß. */
function stone(kit: Kit, random: () => number, size: readonly [number, number, number], at: readonly [number, number, number], lime: boolean): BufferGeometry {
  const g = kit.place(chunk(size[0], size[1], size[2] + 0.03, 0.01), { at: [at[0], at[1], at[2] - 0.03] });
  return kit.paint(g, lime ? { tone: random() * 0.45 - 0.1, dirt: 0.8 + random() * 0.2, wear: 0.2 } : { tone: -1 + random() * 0.22, dirt: 0.02 + random() * 0.05, wear: 0.12 });
}
/** Pfeiler der Rückwand: dunkler Fuß wie der Sockel, darüber gekalkte Quader und eine Deckplatte unter dem Bogen */
function pillar(kit: Kit, x: number, nr: number): BufferGeometry[] {
  const random = kit.rng(`halle-pfeiler-${nr}`), { w, out } = PILLAR, rows = 6, h = (TUN.spring - 0.12 - DADO) / rows;
  const block = (wide: number, high: number, deep: number, y: number, lime = true) => stone(kit, random, [wide, high, deep], [x, y, 0], lime);
  return [block(w + 0.14, 0.2, out + 0.09, 0.1, false), block(w + 0.05, DADO - 0.2, out + 0.04, 0.2 + (DADO - 0.2) / 2 - 0.002, false),
    ...Array.from({ length: rows }, (_, i) => block(w + (random() - 0.5) * 0.012, h - 0.006, out + (random() - 0.5) * 0.008, DADO + h * (i + 0.5))),
    block(w + 0.08, 0.05, out + 0.04, TUN.spring - 0.095), block(w + 0.16, 0.07, out + 0.08, TUN.spring - 0.035)];
}
/** Gurtbogen aus Keilsteinen, folgt der Tonne von der Rückwand bis nach vorn */
function rib(kit: Kit, x: number, nr: number): BufferGeometry[] {
  const random = kit.rng(`halle-gurt-${nr}`), high = 0.26, line = archLine(TUN, 41, -high / 2 + 0.05);
  return line.slice(1).map(([bx, by], i) => {
    const [ax, ay] = line[i]!, long = Math.hypot(bx - ax, by - ay), lying = kit.place(chunk(long - 0.004, PILLAR.w - 0.05 + (random() - 0.5) * 0.012, high, 0.009), { rotate: [90, 0, 0], at: [0, high / 2, 0] });
    const made = kit.place(lying, { at: [(ax + bx) / 2, (ay + by) / 2, x], rotate: [0, 0, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI] });
    return kit.place(kit.paint(made, { tone: random() * 0.4 - 0.2, dirt: 0.72 + random() * 0.2, wear: 0.15 }), CROSSWISE);
  });
}
/** Strecken einer Wand ohne die Öffnungen und Pfeiler `gaps` ([Mitte, halbe Breite]) */
export function runs(length: number, gaps: readonly V2[]): V2[] {
  const out: V2[] = [];
  let from = 0;
  for (const [at, half] of [...gaps].sort((a, b) => a[0] - b[0])) { if (at - half - from > 0.02) out.push([from, at - half]); from = at + half; }
  return from < length ? [...out, [from, length]] : out;
}
/** Sockel aus stehenden Platten mit Fuß- und Deckleiste, entlang einer Wand in XY mit Blick nach +Z */
export function dado(kit: Kit, along: readonly V2[], seed: string): BufferGeometry[] {
  const random = kit.rng(`halle-sockel-${seed}`), out: BufferGeometry[] = [];
  for (const [a, b] of along) {
    const count = Math.max(1, Math.round((b - a) / 0.8)), w = (b - a) / count, middle = (a + b) / 2;
    for (let i = 0; i < count; i++) {
      const g = kit.refine(stone(kit, random, [w - 0.005, DADO - 0.2, 0.045], [a + w * (i + 0.5), 0.12 + (DADO - 0.2) / 2, 0], false), 0.3);
      out.push(kit.paint(g, { tone: -1, dirt: 0.12, where: ([, y]) => Math.max(0, 1 - y / 0.45) * 0.8 }));
    }
    out.push(stone(kit, random, [b - a, 0.13, 0.07], [middle, 0.065, 0], false), kit.paint(kit.place(chunk(b - a, 0.07, 0.115, 0.016), { at: [middle, DADO - 0.035, -0.03] }), { tone: -0.7, dirt: 0.06, wear: 0.4 }));
  }
  return out;
}
/** Gesims am Kämpfer: Kehle unter einer Platte, aus einem Stück je Strecke */
export const cornice = (kit: Kit, along: readonly V2[]): BufferGeometry[] => along.map(([a, b]) => kit.paint(kit.place(kit.extrude([[0, 0], [0.03, 0], [0.045, 0.06], [0.1, 0.11], [0.12, 0.11], [0.12, 0.16], [0, 0.16]], { depth: b - a, bevel: 0.004, segments: 1, rim: 0 }), { at: [b, TUN.spring - 0.16, -0.01], rotate: [0, -90, 0] }), { tone: 0.1, dirt: 0.8, wear: 0.2 }));
/** Umriss eines Keilsteins zwischen zwei Radien und zwei Winkeln, Mitte des Bogens in der Höhe `spring` */
function wedge([near, far]: V2, spring: number, [from, to]: V2): V2[] {
  const on = (t: number, r: number): V2 => [Math.cos(t) * r, spring + Math.sin(t) * r], ts = [0, 0.33, 0.67, 1].map((k) => from + (to - from) * k);
  return [...ts.map((t) => on(t, far)), ...[...ts].reverse().map((t) => on(t, near))];
}
/** Gewände und Bogen um eine Öffnung, Ursprung Mitte unten, Steine wechselnd breit. Unter `low` sind sie bloß wie der Sockel. */
export function surround(kit: Kit, seed: string, { half, spring, low = DADO, proud = 0.07 }: { half: number; spring: number; low?: number; proud?: number }): BufferGeometry[] {
  const random = kit.rng(seed), out: BufferGeometry[] = [], rows = Math.max(2, Math.round(spring / 0.4)), h = spring / rows, count = 2 * Math.round(half * 4) + 3;
  const put = (outline: V2[], more: number, lime: boolean) => out.push(kit.paint(kit.place(kit.extrude(outline, { depth: 0.05 + proud + more, bevel: 0.01, segments: 1, rim: 0 }), { at: [0, 0, -0.05] }), lime ? { tone: random() * 0.5, dirt: 0.8 + random() * 0.2, wear: 0.2 } : { tone: -0.8 + random() * 0.25, dirt: 0.06, wear: 0.2 }));
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) {
    const b = half + (i % 2 ? 0.24 : 0.17) + random() * 0.015, [x0, x1] = s < 0 ? [-b, -half] : [half, b];
    put([[x0, i * h + 0.003], [x1, i * h + 0.003], [x1, (i + 1) * h - 0.003], [x0, (i + 1) * h - 0.003]], random() * 0.012, (i + 0.5) * h > low);
  }
  for (let i = 0; i < count; i++) {
    const key = i === (count - 1) / 2, far = half + (key ? 0.31 : 0.2 + random() * 0.02);
    put(wedge([half, far], spring, [(Math.PI * i) / count + 0.003, (Math.PI * (i + 1)) / count - 0.003]), key ? 0.05 : random() * 0.012, true);
  }
  return out;
}
export function frame(kit: Kit): BufferGeometry[] {
  const pillars = PILLAR.x.map((x): V2 => [x, PILLAR.w / 2]);
  return [...PILLAR.x.flatMap((x, i) => [...pillar(kit, x, i), ...rib(kit, x, i)]), ...cornice(kit, runs(ROOM.w, pillars)), ...dado(kit, runs(ROOM.w, [...pillars, [NICHE.x, NICHE.half + 0.17]]), "hinten"),
    ...surround(kit, "halle-nische", NICHE).map((g) => kit.place(g, { at: [NICHE.x, 0, 0] }))];
}
