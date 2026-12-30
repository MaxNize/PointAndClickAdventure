// Handkarren an der rechten Wand des Ausgangs: zwei Speichenräder mit Eisenreifen, Kasten aus Brettern, darauf drei Säcke und ein Seil. Die
// Deichsel zeigt nach links in den Raum und ruht auf einer Stütze. Ein Klickkörper. Ursprung: am Boden unter der Mitte des Kastens.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { cord } from "../kit/trimmings.ts";
import type { Kit } from "../kit/types.ts";
import { plank } from "../kisten/crate.ts";

const RAD = Math.PI / 180, R = 0.33, AXLE: V3 = [0.06, R, 0], TRACK = 0.36, BED = { from: -0.46, to: 0.52, y: 0.47, deep: 0.56, side: 0.2 } as const;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const on = (r: number, deg: number): V2 => [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD)];

/** Rad um Z, Mitte im Ursprung: sechs Felgenstücke, acht Speichen, gedrechselte Nabe, Reifen mit Nägeln. Unten hängt der Lehm. */
function wheel(kit: Kit, seed: string): { wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const roll = kit.rng(seed), tyre = R - 0.012, rim = tyre - 0.052, wood: BufferGeometry[] = [], turned = (line: V2[], segments: number, bevel = 0.003) => kit.place(kit.lathe(line, { segments, bevel, bevelSegments: 1 }), { rotate: [90, 0, 0] });
  const mud = (g: BufferGeometry) => kit.paint(g, { tone: -0.6, dirt: 0.9, where: ([x, y]) => Math.max(0, (Math.hypot(x, y) / R - 0.72) * 2.4) * (y < 0 ? 0.5 + 0.5 * kit.noise(x * 20, y * 20, 3) : 0.25) });
  for (let i = 0; i < 6; i++) {
    const a = i * 60 + 2, arc = (r: number, back = false): V2[] => { const list = Array.from({ length: 9 }, (_, k) => on(r, a + (59 * k) / 8)); return back ? list.reverse() : list; };
    wood.push(own(mud(kit.paint(kit.uv(kit.place(kit.extrude([...arc(tyre), ...arc(rim, true)], { depth: 0.042, bevel: 0.006, segments: 1, rim: 0 }), { at: [0, 0, -0.021] }), "grain", { along: i % 3 === 1 ? "y" : "x", offset: [i, i * 0.7] }), { tone: -0.2 + 0.5 * roll(), wear: 0.45, dirt: 0.2 }))));
  }
  for (let i = 0; i < 8; i++) wood.push(own(kit.paint(kit.place(kit.board(rim - 0.03, 0.03, 0.024, { bevel: 0.007, segments: 1 }), { at: [...on((rim + 0.04) / 2, i * 45 + 14), 0], rotate: [0, 0, i * 45 + 14] }), { tone: 0.1 + 0.4 * roll(), wear: 0.4, dirt: 0.15 })));
  wood.push(own(kit.paint(turned([[0, -0.055], [0.036, -0.055], [0.05, -0.025], [0.054, 0], [0.05, 0.025], [0.036, 0.06], [0, 0.06]], 16), { tone: -0.1, wear: 0.4 })));
  const iron = [turned([[tyre, -0.023], [R, -0.023], [R, 0.023], [tyre, 0.023]], 48), turned([[0.03, 0.045], [0.041, 0.045], [0.041, 0.064], [0.03, 0.064]], 16, 0.002), turned([[0, 0.055], [0.02, 0.055], [0.02, 0.085], [0.012, 0.09], [0, 0.09]], 10, 0.002)].map((g) => own(mud(cast(g, { wear: 0.8, dirt: 0.25 }))));
  iron.push(kit.rivets(Array.from({ length: 12 }, (_, i): V3 => [...on(tyre - 0.024, i * 30 + 16), 0.021]), { radius: 0.0065, up: [0, 0, 1], segments: 6 }));
  return { wood, iron };
}

/** Zugebundener Sack, liegend oder stehend: unten breit gesackt, oben gerafft */
function sack(kit: Kit, at: V3, rotate: V3, scale: number, seed: number): { cloth: BufferGeometry; tie: BufferGeometry } {
  const cloth = kit.deform(kit.refine(kit.lathe([[0, 0], [0.13, 0.004], [0.17, 0.05], [0.178, 0.14], [0.158, 0.25], [0.1, 0.33], [0.042, 0.372], [0.034, 0.388], [0.058, 0.42], [0.066, 0.45], [0.02, 0.436], [0, 0.43]], { segments: 30, bevel: 0, crease: 70 }), 0.05), (p) => {
    const a = Math.atan2(p.z, p.x), up = Math.min(1, Math.max(0, (p.y - 0.17) / 0.17)), k = 1 + 0.07 * Math.sin(a * 11 + seed) * up + 0.03 * Math.sin(a * 23 + seed * 2) * up + 0.2 * (kit.noise(p.x * 7 + seed, p.y * 8, p.z * 7) - 0.5) * (p.y > 0.01 ? 1 : 0.3);
    p.x *= k * 1.04; p.z *= k * 0.86;
  });
  kit.paint(cloth, { tone: 0.05 + 0.25 * Math.sin(seed * 2), dirt: 0.15 });
  kit.paint(cloth, { dirt: 0.8, tone: -0.3, where: ([x, y, z]) => Math.max(0, 1 - y / 0.1) * 0.7 + Math.max(0, kit.noise(x * 11, y * 9, z * 11, seed) - 0.6) * 2 });
  const tie = kit.paint(cord(kit.circle(0.044, 14).map(([x, z]): V3 => [x, 0.385, z * 0.9]), { radius: 0.0075, closed: true }), { tone: -0.2 });
  return { cloth: own(kit.place(cloth, { at, rotate, scale })), tie: own(kit.place(tie, { at, rotate, scale })) };
}

/** Kasten, Deichsel und Stütze. `BED.y` ist die Unterseite des Bodens. */
function body(kit: Kit): { wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const { from, to, y, deep, side } = BED, long = to - from, mid = (from + to) / 2, roll = kit.rng("karren"), wood: BufferGeometry[] = [], iron: BufferGeometry[] = [];
  const beam = (size: V3, at: V3, rotate: V3 = [0, 0, 0], tone = 0) => wood.push(own(kit.paint(kit.place(kit.refine(kit.board(...size, { bevel: 0.007, segments: 1 }), 0.25), { at, rotate }), { tone: tone + 0.25 * (roll() - 0.5), wear: 0.4, dirt: 0.25 })));
  // Boden aus fünf Brettern quer zur Wand, darunter zwei Langhölzer, die links zur Deichsel werden
  for (let i = 0; i < 5; i++) beam([long / 5 - 0.006, 0.026, deep], [from + ((i + 0.5) * long) / 5, y + 0.055, 0], [0, 0, 0], -0.1);
  for (const z of [-0.2, 0.2]) { beam([long + 0.22, 0.05, 0.05], [mid - 0.11, y + 0.012, z], [0, 0, 0], -0.1); wood.push(own(kit.paint(kit.place(kit.lathe([[0, 0], [0.017, 0], [0.021, 0.03], [0.017, 0.1], [0, 0.104]], { segments: 10, bevel: 0, along: "y" }), { at: [from - 0.2, y + 0.012, z], rotate: [0, 0, 90] }), { tone: 0.3, wear: 0.7 }))); }
  beam([0.05, 0.05, 2 * TRACK - 0.06], [AXLE[0], R + 0.02, 0], [0, 0, 0], -0.4); beam([0.09, y - R - 0.03, 0.42], [AXLE[0], (y + R) / 2 + 0.015, 0], [0, 0, 0], -0.4);
  beam([0.04, y + 0.02, 0.04], [from + 0.06, (y + 0.02) / 2, 0.2], [0, 0, 5], -0.2); beam([0.04, y + 0.02, 0.04], [from + 0.06, (y + 0.02) / 2, -0.2], [0, 0, 5], -0.2); beam([0.03, 0.05, 0.4], [from + 0.05, 0.2, 0], [0, 0, 5], -0.2);
  // Seitenwände: je zwei Bretter und drei Rungen, vorn und hinten ein Brett
  for (const s of [-1, 1]) {
    for (const k of [0, 1]) wood.push(own(kit.place(plank(kit, long, side / 2 - 0.008, 0.018, 0.1, roll), { rotate: [0, s > 0 ? 0 : 180, 0], at: [mid, y + 0.072 + (k + 0.5) * (side / 2), s * (deep / 2 - 0.012)] })));
    for (const x of [from + 0.05, mid, to - 0.05]) { beam([0.036, side + 0.1, 0.024], [x, y + 0.09 + side / 2, s * (deep / 2 + 0.01)], [0, 0, 0], -0.15); iron.push(kit.rivets([0.13, 0.22].map((h): V3 => [x, y + h, s * (deep / 2 + 0.022)]), { radius: 0.007, up: [0, 0, s], segments: 6 })); }
  }
  for (const x of [from + 0.01, to - 0.01]) wood.push(own(kit.place(plank(kit, deep - 0.05, side * 0.8, 0.018, 0, roll), { rotate: [0, x < 0 ? -90 : 90, 0], at: [x, y + 0.07 + side * 0.4, 0] })));
  iron.push(...[from + 0.02, to - 0.02].flatMap((x) => [-1, 1].map((s) => cast(kit.place(kit.bevelBox(0.05, side, 0.006, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [x, y + 0.07 + side / 2, s * (deep / 2 - 0.001)] }), { wear: 0.6, dirt: 0.3 }))));
  return { wood, iron };
}

export default defineAsset({
  id: "rampe-karren",
  budget: { triangles: 28000, size: [1.27, 0.97, 0.86], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.24, wall: false });
    const box = body(kit), wheels = [-1, 1].map((s) => { const w = wheel(kit, `rad-${s}`), put = (g: BufferGeometry) => own(kit.place(g, { rotate: [0, s > 0 ? 0 : 180, s * 17], at: [AXLE[0], AXLE[1], s * TRACK] })); return { wood: w.wood.map(put), iron: w.iron.map(put) }; });
    const top = BED.y + 0.07, sacks = [sack(kit, [0.32, top, -0.06], [0, 20, -7], 1, 1), sack(kit, [-0.02, top, 0.02], [0, -40, 5], 0.88, 4), sack(kit, [-0.24, top + 0.13, -0.02], [6, 30, 74], 0.72, 7)];
    // Seil: zwei Schlingen über der vorderen Seitenwand
    const rope = [0, 1].map((i) => cord([[0.1 + i * 0.05, top + 0.12, 0.2], [0.12 + i * 0.05, top + 0.215, 0.27], [0.14 + i * 0.06, top + 0.1, 0.312], [0.2 + i * 0.05, top - 0.07 - i * 0.05, 0.318], [0.27 + i * 0.03, top + 0.09, 0.312], [0.29 + i * 0.03, top + 0.215, 0.27], [0.3 + i * 0.03, top + 0.12, 0.2]], { radius: 0.009 }));
    const click = (size: V3, at: V3) => kit.place(kit.bevelBox(...size, { bevel: 0 }), { at });
    return kit.group(
      kit.mesh(kit.merge([...box.wood, ...wheels.flatMap((w) => w.wood)]), "holz"), kit.mesh(kit.merge([...box.iron, ...wheels.flatMap((w) => w.iron)]), "nietenstahl"),
      kit.mesh(kit.merge(sacks.map((s) => s.cloth)), "papier"), kit.mesh(kit.merge([...sacks.map((s) => s.tie), ...rope]), "pappe"),
      kit.hotspot("hotspot-karren", kit.merge(click([1.3, 0.56, 0.74], [-0.06, 0.74, 0]), click([0.72, 0.66, 0.84], [AXLE[0], 0.33, 0]))),
    );
  },
});
