// Wäscheschrank an der linken Wand, die Türen zeigen in den Raum (+X). Eine steht offen, dahinter liegt das Leinen in Stapeln.
// Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { moulding, panel, plank, walnut } from "../kit/joinery.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";
import { folded, laid, pile } from "../krankenfluegel-nachttische/crockery.ts";

// Gebaut mit der Schauseite nach +Z, am Ende um 90 Grad gedreht: B läuft dann entlang der Wand
const B = 1.06, T = 0.54, H = 2.08, FOOT = 0.12, FRONT = T / 2, OPEN = 38;
const SHELVES = [0.14, 0.52, 0.9, 1.26, 1.6] as const;

const wooden = (kit: Kit, g: BufferGeometry, tone: number): BufferGeometry => walnut(kit, g, tone, { seed: "waescheschrank", wear: 0.55 });
function carcass(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], add = (size: V3, at: V3, tone: number) => out.push(wooden(kit, kit.place(kit.board(...size, { bevel: 0.004, rim: 0 }), { at }), tone));
  for (const s of [-1, 1]) { add([0.024, H - 0.08, T - 0.03], [s * (B / 2 - 0.02), H / 2, -0.012], 0.2); add([0.06, H - 0.08, 0.03], [s * (B / 2 - 0.036), H / 2, FRONT - 0.02], 0.4); }
  add([B - 0.05, H - 0.1, 0.012], [0, H / 2, -FRONT + 0.012], -0.4);
  add([B - 0.02, 0.024, T - 0.02], [0, H - 0.04, 0], 0.1);
  for (const y of SHELVES) add([B - 0.06, 0.02, T - 0.07], [0, y - 0.01, -0.012], 0.1);
  const run = (y: number, profile: readonly V2[], seed: string) => out.push(...moulding(kit, { w: B - 0.012, d: T - 0.012 }, profile.map(([o, h]): V2 => [-o, h]), { seed }).map((g) => wooden(kit, kit.place(g, { at: [0, y, 0] }), 0.4)));
  run(0, [[0.008, 0], [0.008, 0.085], [0, 0.11]], "fuss");
  run(H - 0.13, [[0, 0], [0.008, 0.01], [0.008, 0.045], [0.026, 0.085], [0.036, 0.11], [0.036, 0.13], [0, 0.13]], "gesims");
  return out;
}
/** Tür mit zwei Füllungen, um ihre äußere Kante gedreht. Der Rücken ist geschlossen, sonst hält die Verdeckung die Füllung für vergraben. */
function door(kit: Kit, s: -1 | 1, deg: number): Goods {
  const w = (B - 0.13) / 2, h = H - FOOT - 0.16, cut = h * 0.42, rail = 0.062, wood: BufferGeometry[] = [], hang = (g: BufferGeometry) => kit.place(kit.place(g, { at: [-s * w / 2, 0, 0] }), { at: [s * (B / 2 - 0.066), FOOT + 0.01 + h / 2, FRONT - 0.012], rotate: [0, s * deg, 0] });
  const add = (g: BufferGeometry, at: V3, tone: number) => wood.push(hang(wooden(kit, kit.place(g, { at }), tone)));
  add(kit.board(w - 0.012, h - 0.012, 0.01, { bevel: 0, rim: 0 }), [0, 0, -0.012], -0.1);
  for (const side of [-1, 1]) add(plank(kit, rail, h, 0.02, `${s}/${side}`), [side * (w - rail) / 2, 0, 0], 0.45);
  for (const [i, y] of [-h / 2 + rail / 2, -h / 2 + cut, h / 2 - rail / 2].entries()) add(plank(kit, w - rail * 2, rail, 0.02, `${s}/q${i}`), [0, y, -0.0005], 0.45);
  for (const [i, [lo, hi]] of [[-h / 2 + rail, -h / 2 + cut - rail / 2], [-h / 2 + cut + rail / 2, h / 2 - rail]].entries()) {
    const { frame, field } = panel(kit, w - rail * 2, hi! - lo!, { deep: 0.009, grain: "y", step: 0.3, seed: `${s}-${i}` });
    for (const [k, g] of [frame, field].entries()) add(g, [0, (lo! + hi!) / 2, 0.009], k ? 0.25 : 0.55);
  }
  const iron = [kit.place(kit.lathe([[0, 0], [0.007, 0], [0.006, 0.012], [0.016, 0.02], [0.014, 0.03], [0, 0.034]], { segments: 12, bevel: 0 }), { at: [-s * (w / 2 - 0.03), 0.02, 0.009], rotate: [90, 0, 0] }), ...[-0.36, 0.36].map((t) => kit.place(kit.lathe([[0, 0], [0.008, 0], [0.008, 0.07], [0, 0.07]], { segments: 8, bevel: 0 }), { at: [s * (w / 2), h * t, 0.012] }))];
  return { holz: wood, "eisen-matt": iron.map(hang) };
}
/** Fünf Böden mit Stapeln, nur so weit, wie man durch die offene Tür sieht */
const linens = (kit: Kit): BufferGeometry[] => SHELVES.flatMap((y, i) => [0.3, 0.02].flatMap((x, k) => pile(kit, [5, 6, 4][(i + k) % 3]!, [0.25, 0.046, 0.34], i * 11 + k * 5 + 40, false).map((g) => kit.place(g, { at: [x, y, 0.02] }))));
/** Weidenkorb: Flechtwerk aus versetzten Wülsten, darin zusammengeworfenes Leinen */
function basket(kit: Kit, at: V3): Goods {
  const rows = 9, line: V2[] = [[0, 0], [0.13, 0], ...Array.from({ length: rows * 2 + 1 }, (_, i): V2 => [0.135 + i * 0.0026 + (i % 2 ? 0.006 : 0), 0.004 + i * 0.0105]), [0.17, 0.204], [0.165, 0.198], [0.13, 0.05], [0, 0.05]];
  const body = kit.deform(kit.lathe(line, { segments: 40, bevel: 0, crease: 30 }), (p) => { const a = Math.atan2(p.z, p.x), r = Math.hypot(p.x, p.z), wave = r > 0.13 ? 0.004 * Math.sin(a * 20 + Math.PI * Math.round(p.y / 0.021)) : 0; p.x += (p.x / (r || 1)) * wave; p.z += (p.z / (r || 1)) * wave; p.x *= 1.25; });
  const heap = kit.deform(kit.refine(kit.lathe([[0, 0], [0.15, 0], [0.14, 0.04], [0.08, 0.075], [0, 0.085]], { segments: 18, bevel: 0 }), 0.05), (p) => { p.y += (kit.noise(p.x * 14, p.z * 14, 5) - 0.4) * 0.05; p.x *= 1.22; });
  return { papier: [kit.place(kit.paint(body, { tone: -0.7, dirt: 0.3 }), { at })], stein: [kit.place(linen(kit, heap), { at: [at[0], at[1] + 0.15, at[2]] })] };
}

export default defineAsset({
  id: "krankenfluegel-waescheschrank",
  budget: { triangles: 26000, size: [0.9, 2.36, 1.14], tolerance: 0.14 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.03, wall: false, ground: true });
    const wool = [0, 1].map((i) => kit.place(kit.paint(folded(kit, 0.4 - i * 0.03, 0.075, 0.36, 60 + i), { tone: 0.7 - i * 0.3, dirt: 0, wear: 0.15 }), { at: [0.2, H + i * 0.07, 0], rotate: [0, i * 5, 0] }));
    const goods = stack({ holz: carcass(kit) }, door(kit, -1, 0), door(kit, 1, OPEN), { stein: linens(kit), stoff: wool }, basket(kit, [-0.24, H, 0.01]));
    return kit.group(...laid(kit, Object.fromEntries(Object.entries(goods).map(([name, list]) => [name, list!.map((g) => kit.place(g, { rotate: [0, 90, 0] }))])) as Goods));
  },
});
