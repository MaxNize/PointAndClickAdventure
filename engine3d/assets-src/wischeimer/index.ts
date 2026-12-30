// Wischeimer des Hausmeisters. Am Tag steht er am Fenster, daneben Bürste und Seife. Am Abend
// ist alles weggeräumt bis auf die Bürste und den Lappen, zum Trocknen über sie gelegt. Ursprung: Mitte des Eimers am Boden.
// Den Mopp hat der Hausmeister in der Hand (`assets-src/domus-lignum-hausmeister/mopp.ts`). Der im Eimer ist ein eigenes Teil
// (`part:mopp`) und im Korridor immer aus (Signal `mopp-im-eimer` in `licht.json`).
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { type Lay, MOP, mopClamp, mopFringe } from "../kit/mop.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

/** Stiel von der Wasserfläche bis über die Fensterbank (raumlokal z 0,30 bei 0,93 m) */
export const POLE: readonly [V3, V3] = [[-0.03, 0.12, 0.05], [0.12, 1.5, -0.245]];

export function pail(kit: Kit): Goods {
  const profile: [number, number][] = [[0, 0.018], [0.1, 0.018], [0.103, 0], [0.108, 0], [0.108, 0.02], [0.122, 0.13], [0.126, 0.133], [0.126, 0.142], [0.124, 0.146], [0.142, 0.27], [0.148, 0.273], [0.148, 0.281], [0.142, 0.283], [0.138, 0.278], [0.118, 0.13], [0, 0.128]];
  const body = kit.deform(kit.refine(kit.lathe(profile, { segments: 44, bevel: 0 }), 0.05), (p) => { const dent = Math.exp(-(((p.x - 0.12) / 0.05) ** 2) - ((p.y - 0.09) / 0.045) ** 2 - ((p.z - 0.06) / 0.06) ** 2); p.x -= 0.012 * dent; p.z -= 0.006 * dent; });
  const ears = [-1, 1].map((s) => kit.place(kit.bevelBox(0.012, 0.05, 0.036, { bevel: 0.003, segments: 1, rim: 0 }), { at: [s * 0.146, 0.262, 0] }));
  // Der Bügel ist nach vorn gefallen und liegt auf dem Rand
  const bow = kit.tube(Array.from({ length: 17 }, (_, i): V3 => { const a = (Math.PI * i) / 16; return [Math.cos(a) * 0.153, 0.268 + Math.sin(a) * 0.012, Math.sin(a) * 0.158]; }), 0.0042, { radial: 7 }), grip = kit.place(kit.lathe([[0.005, -0.045], [0.012, -0.04], [0.0145, 0], [0.012, 0.04], [0.005, 0.045]], { segments: 14 }), { at: [0, 0.28, 0.158], rotate: [0, 0, 90] });
  const water = kit.place(kit.lathe([[0, -0.004], [0.128, -0.004], [0.128, 0], [0, 0]], { segments: 36, bevel: 0 }), { at: [0, 0.196, 0] });
  return { "eisen-matt": [body, ...ears].map((g) => kit.paint(kit.paint(g, { tone: -0.35, wear: 0.35 }), { tone: -0.8, dirt: 0.8, where: ([, y]) => Math.max(0, 1 - y / 0.1) * 0.8 })), gusseisen: [bow], holz: [kit.paint(grip, { wear: 0.7 })], "glas-rauch": [water] };
}

/** Lappen als Tuch in Falten, über den Rand gehängt oder liegend */
export function rag(kit: Kit, wide: number, points: readonly [y: number, z: number][], seed: number, { fold = 0.004, out = 0.016 } = {}): BufferGeometry {
  const sheet = kit.refine(kit.extrude([...points.map(([y, z]): [number, number] => [z, y]), ...[...points].reverse().map(([y, z]): [number, number] => [z + 0.003, y + 0.004])], { depth: wide, bevel: 0, rim: 0 }), 0.009);
  const g = kit.place(sheet, { at: [wide / 2, 0, 0], rotate: [0, -90, 0] });
  return kit.deform(g, (p) => { // Falten laufen quer zum Hang, am Saum werden sie weiter
    const f = Math.abs(kit.noise(p.x * 24 + seed, p.z * 5, seed) - 0.5) * 2, soft = kit.noise(p.x * 9, p.z * 11, seed + 3) - 0.5; p.y += fold * f + fold * 0.5 * soft; p.z += out * f; p.x += 0.05 * soft + 0.02 * Math.sin(p.z * 21 + seed); });
}

/** Fransen in der Lauge: von der Klemme über die Wasserfläche bis an die Wand des Eimers */
const soaking = (at: V3): Lay => (t, random) => {
  const r = 0.085 + random() * 0.03, x = at[0] + Math.cos(t) * 0.022, z = at[2] + Math.sin(t) * 0.022;
  return [[x, 0.235, z], [at[0] + Math.cos(t) * 0.05, 0.225 + random() * 0.012, at[2] + Math.sin(t) * 0.045], [Math.cos(t) * r, 0.2, Math.sin(t) * r], [Math.cos(t + 0.3) * r, 0.185, Math.sin(t + 0.3) * r]];
};

function mop(kit: Kit): Goods {
  const [a, b] = POLE, random = kit.rng("mopp-ton"), shaft = kit.paint(kit.tube([a, a.map((v, i) => (v + b[i]) / 2) as unknown as V3, b], MOP.radius, { radial: 12 }), { tone: 0.35, wear: 0.4 });
  // Blank, wo zwei Hände ihn halten
  const held = kit.paint(shaft, { tone: 0.6, wear: 0.9, where: ([, y]) => Math.max(0, 1 - Math.abs(y - 1.2) / 0.14, 1 - Math.abs(y - 0.85) / 0.12) });
  return { holz: [held], papier: mopFringe(kit, { lay: soaking(a) }).map((g) => kit.paint(g, { tone: 0.1 + random() * 0.5, dirt: 0.25 })), gusseisen: [kit.place(mopClamp(kit), { at: [a[0] + 0.012, 0.225, a[2] - 0.022], rotate: [-12, 0, -6] })] };
}

function brush(kit: Kit): Goods {
  const random = kit.rng("buerste"), body = kit.place(kit.extrude([[-0.09, 0.02], [-0.075, 0], [0.075, 0], [0.09, 0.02], [0.08, 0.036], [0, 0.042], [-0.08, 0.036]], { depth: 0.056, bevel: 0.006, segments: 2, rim: 0 }), { at: [0, 0.022, -0.028] });
  const hair = Array.from({ length: 40 }, (_, i) => kit.place(kit.bevelBox(0.011, 0.026, 0.008, { bevel: 0, rim: 0 }), { at: [-0.063 + (i % 10) * 0.014, 0.012, -0.019 + Math.floor(i / 10) * 0.0127], rotate: [(random() - 0.5) * 16, 0, (random() - 0.5) * 16] }));
  return { holz: [kit.paint(body, { tone: 0.5, wear: 0.7 })], papier: hair.map((g) => kit.paint(g, { tone: -0.2, dirt: 0.3 })) };
}
const soap = (kit: Kit): Goods => ({ papier: [kit.paint(kit.bevelBox(0.075, 0.03, 0.05, { bevel: 0.012, segments: 3 }), { tone: 0.8 })] });

export default defineAsset({
  id: "wischeimer",
  budget: { triangles: 40000, size: [0.55, 1.52, 0.46], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.05, detail: 0.1 });
    const cloth = kit.paint(rag(kit, 0.17, [[0.15, 0.155], [0.22, 0.156], [0.284, 0.146], [0.29, 0.14], [0.278, 0.131]], 2), { tone: -0.2, dirt: 0.45 });
    const day = stack(pail(kit), { papier: [kit.place(cloth, { rotate: [0, 62, 0] })] }, put(kit, brush(kit), { at: [0.3, 0, 0.12], rotate: [0, 34, 0] }), put(kit, soap(kit), { at: [0.25, 0.015, 0.0], rotate: [0, -20, 0] }));
    const flat = kit.paint(rag(kit, 0.2, [[0.004, -0.13], [0.012, -0.08], [0.066, -0.034], [0.07, 0.03], [0.012, 0.075], [0.004, 0.14]], 5, { fold: 0.034, out: 0.008 }), { tone: -0.35, dirt: 0.5 });
    return kit.group(kit.part("eimer-tag", ...shelve(kit, day), kit.part("mopp", ...shelve(kit, mop(kit)))), kit.part("eimer-abend", ...shelve(kit, put(kit, stack(brush(kit), { papier: [flat] }), { at: [0.05, 0, -0.03], rotate: [0, 18, 0] }))));
  },
});
