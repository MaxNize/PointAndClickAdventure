// Himmel über dem Platz, gemalt: am Tag hell und silbern, in Kapitel 2 schwefelgelb, nachts tiefblau mit Sternen. Er steht als Rund hinter der Mauer und dicht hinter
// jedem offenen Bogen der Flügel. Dort läge sonst der Stein im Durchblick, und man sähe nicht, dass draußen Tag ist.
import { STOREYS } from "../aussicht-korridor/arenaPlan.ts";
import { mix, Painting, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import { defineAsset, type V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { type Bay, clamp, inBay, LEFT, MID, RIGHT, smooth } from "../platz-huelle/plan.ts";
import { opening, shows } from "../platz-ring/opening.ts";
import { type Day, days } from "../platz-ring/versions.ts";

type Hour = Day | "nacht";
type Stop = readonly [height: number, tone: Tone];
/** Unten am hellsten: So liest man die Bögen als Tag, und oben bleibt der Stein die größte Masse. */
// Nur das fast reine Weiß unten überstrahlt in der Bildkette (Schwelle 0,95) und läuft um die Laibungen.
const TAG: readonly Stop[] = [[-4, rgb(0xfdfeff)], [1.5, rgb(0xfafcff)], [5.5, rgb(0xd9e3f0)], [10, rgb(0xb4c4dc)], [18, rgb(0x8ea3c4)], [46, rgb(0x5f789f)]];
const SULPHUR: readonly Stop[] = [[-4, rgb(0xfffbea)], [1.5, rgb(0xfff4d2)], [5.5, rgb(0xf8dd9e)], [10, rgb(0xe6bd7c)], [18, rgb(0xb8966a)], [46, rgb(0x7a706c)]];
const NIGHT: readonly Stop[] = [[-4, rgb(0x33457c)], [6, rgb(0x283766)], [14, rgb(0x1b264f)], [24, rgb(0x121a3a)], [46, rgb(0x0a0f26)]];
const STOPS: Record<Hour, readonly Stop[]> = { tag: TAG, schwefel: SULPHUR, nacht: NIGHT };
/** Wolken am Tag: Bauch und oberer Rand */
const CLOUD: Record<Day, readonly [Tone, Tone]> = { tag: [rgb(0xaebdd2), rgb(0xfdfeff)], schwefel: [rgb(0xc4a268), rgb(0xfff9e2)] };
function ramp(stops: readonly Stop[], y: number): Tone {
  const k = Math.max(1, stops.findIndex(([h]) => h > y)), [a, from] = stops[k - 1]!, [b, to] = stops[k]!;
  return mix(from, to, clamp((y - a) / (b - a)));
}
/** Lange Wolkenbänke, am Tag heller, nachts dunkler als der Grund */
const sky = (kit: Kit, hour: Hour) => ([x, y, z]: V3): Tone => {
  const base = ramp(STOPS[hour], y), a = Math.atan2(x - MID, 14 - z) * 9, thick = (h: number) => clamp((kit.noise(a * 1.4, h * 0.42, 3) * 0.6 + kit.noise(a * 4.2, h * 1.3, 8) * 0.28 + kit.noise(a * 9, h * 2.6, 13) * 0.12 - 0.47) * 5), bank = thick(y);
  if (hour === "nacht") return mix(base, rgb(0x4a5c94), 0.28 * bank);
  // Bauch der Wolke grau, ihr oberer Rand hell: Wo darüber keine Wolke mehr ist, trifft das Licht sie.
  const crest = clamp(bank - thick(y + 0.55) + 0.25), [belly, edge] = CLOUD[hour];
  return mix(base, mix(belly, edge, crest), 0.8 * bank * smooth(-1, 4, y));
};
function sheet(p: Painting, at: (s: number, y: number) => V3, [s0, s1]: readonly [number, number], [y0, y1]: readonly [number, number], step: number, paint: (v: V3) => Tone): void {
  const nx = Math.ceil((s1 - s0) / step), ny = Math.ceil((y1 - y0) / step), s = (i: number) => s0 + ((s1 - s0) * i) / nx, y = (j: number) => y0 + ((y1 - y0) * j) / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) p.poly([at(s(i), y(j)), at(s(i + 1), y(j)), at(s(i + 1), y(j + 1)), at(s(i), y(j + 1))], paint);
}
/** Rund hinter der Mauer. Seitlich endet es, wo der Stein beginnt. */
const RIM: readonly (readonly [number, number])[] = [[-44, -36], [-42, -16], ...Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 + (i / 20) * Math.PI; return [Math.sin(a) * 40, 4 + Math.cos(a) * 40] as const; }), [42, -16], [44, -36]];

function heaven(kit: Kit, hour: Hour): Painting {
  const p = new Painting(), paint = sky(kit, hour), day = hour !== "nacht";
  RIM.slice(1).forEach(([x1, z1], i) => { const [x0, z0] = RIM[i]!; sheet(p, (t, y) => [MID + x1 + (x0 - x1) * t, y, z1 + (z0 - z1) * t], [0, 1], [-6, 45], 1.7, paint); });
  const behind = (b: Bay) => STOREYS.forEach((st, k) => {
    if (!shows(b, k)) return;
    const o = opening(b, k), low = k ? st.low : -4.6, high = Math.min(st.high - 0.4, o.spring + o.half * (o.point + 0.3)), out = -(k ? 2 : 2.4);
    sheet(p, (u, y) => inBay(b, u, y, out), [-o.half - 0.5, o.half + 0.5], [low, high], day ? 0.36 : 0.8, paint);
  });
  [...LEFT, ...RIGHT].forEach(behind);
  if (!day) stars(kit, p);
  return p;
}
/** Kleine Sterne im Rund und in den oberen Bögen. Kein Mond: Er steht hinter der Kamera. */
function stars(kit: Kit, p: Painting): void {
  const roll = kit.rng("sterne");
  const star = (at: V3, u: readonly [number, number], r: number, bright: number) => p.poly([[-r, 0], [0, -r], [r, 0], [0, r]].map(([a, b]): V3 => [at[0] + u[0] * a!, at[1] + b!, at[2] + u[1] * a!]), mix(rgb(0x5a6ca8), rgb(0xdfe8ff), bright));
  for (let i = 0; i < 260; i++) { const a = (roll() - 0.5) * Math.PI * 1.05, y = 9 + 34 * roll() ** 1.4; star([MID + Math.sin(a) * 39.2, y, 4 + Math.cos(a) * 39.2], [-Math.cos(a), Math.sin(a)], 0.045 + 0.07 * roll() ** 3, roll()); }
  for (const b of [...LEFT, ...RIGHT]) for (const k of [0, 1, 2]) if (shows(b, k)) { const o = opening(b, k); for (let i = 0; i < 7; i++) star(inBay(b, (roll() * 2 - 1) * o.half, o.spring + (roll() - 0.6) * 4, k ? -1.96 : -2.36), b.u, 0.018 + 0.03 * roll() ** 2, roll()); }
}

export default defineAsset({
  id: "platz-himmel",
  budget: { triangles: 60000, size: [88, 51, 80], tolerance: 4 },
  build(kit) {
    kit.ambient(false);
    const air = (hour: Hour) => kit.mesh(heaven(kit, hour).done(), "bild", { castShadow: false });
    return kit.group(days(kit, "himmel-tag", (day) => [air(day)]), kit.part("himmel-nacht", air("nacht")));
  },
});
