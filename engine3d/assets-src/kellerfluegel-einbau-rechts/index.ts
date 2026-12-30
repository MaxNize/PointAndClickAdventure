// Vier Einbauten an der rechten Wand des Kellerflügels, je Kreuzung höchstens einer: Fallrohr mit Ventil, zwei Fässer, Brettergerüst,
// Kalkfahnen mit nasser Rinne. Raumfest, x 8,2 bis 9 und z 2,0 bis 3,3. Gegenstück zu `kellerfluegel-einbau-links`.
import type { BufferGeometry } from "three";
import { cask } from "../kellerfluegel-einbau-links/cask.ts";
import { beam, edged, grime, soaked } from "../kellerfluegel-einbau-links/timber.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { crust, CURB, curtain, puddle, sheen } from "./lime.ts";
import { downpipe } from "./pipes.ts";

/** Eins liegt auf zwei Hölzern und zeigt seinen Boden, dahinter steht ein kleineres */
function casks(kit: Kit): Goods {
  const random = kit.rng("keller-lager"), lying = put(kit, put(kit, cask(kit, { r: 0.3, h: 0.68, seed: "keller-fass-r1", staves: 20 }), { rotate: [90, 0, 0] }), { at: [8.6, 0.38, 2.6], rotate: [0, 4, 0] });
  const wedge = (x: number, z: number) => kit.place(edged(kit, kit.extrude([[0, 0], [0.15, 0], [0.15, 0.11]], { depth: 0.09, bevel: 0.005, segments: 1, rim: 0 }), -0.4), { at: [x, 0.09, z], rotate: [0, x > 8.6 ? 0 : 180, 0] });
  const props = [2.76, 3.12].flatMap((z) => [beam(kit, [8.26, 0.045, z], [8.95, 0.045, z], { w: 0.1, t: 0.09 }, random), wedge(8.75, z - 0.045), wedge(8.45, z + 0.045)]);
  return stack(lying, put(kit, cask(kit, { r: 0.255, h: 0.94, seed: "keller-fass-r2", tone: 0.25 }), { at: [8.5, 0, 2.27], rotate: [0, -30, 0] }), { "holz-dunkel": props });
}
/** Strick um eine Verbindung: drei Lagen, schräg gewickelt */
const lashing = (kit: Kit, [x, y, z]: V3, lean: number): BufferGeometry[] => [-1, 0, 1].map((k) => kit.paint(kit.place(kit.tube(Array.from({ length: 10 }, (_, i): V3 => { const a = (i / 10) * 2 * Math.PI; return [Math.cos(a) * 0.058, 0, Math.sin(a) * 0.05]; }), 0.0075, { closed: true, radial: 4 }), { at: [x, y + k * 0.015, z], rotate: [lean, 0, lean * 0.7 * k] }), { tone: -0.7, dirt: 0.4 }));
/** Zwei Böcke aus Stangen mit Kreuz, darauf Bohlen in zwei Höhen. Vorn ragen sie ungleich über, oben steht ein Mörtelkasten. */
function scaffold(kit: Kit): Goods {
  const random = kit.rng("keller-geruest"), wood: BufferGeometry[] = [], ropes: BufferGeometry[] = [], pole = (a: V3, b: V3, r = 0.031) => soaked(kit, kit.paint(kit.uv(kit.tube([a, b], r, { radial: 14, taper: (t) => 1.08 - t * 0.18 }), "grain", { along: Math.abs(b[2] - a[2]) > 0.5 ? "z" : "y" }), { tone: random() * 0.2, wear: 0.4 }));
  for (const z of [2.12, 3.14]) {
    wood.push(pole([8.29, 0, z], [8.33, 2.28 - random() * 0.1, z]), pole([8.93, 0, z], [8.91, 2.24, z]), pole([8.24, 0.1, z + 0.06], [8.96, 0.96, z + 0.06], 0.022), pole([8.95, 0.1, z - 0.06], [8.26, 0.96, z - 0.06], 0.022));
    for (const y of [0.97, 1.82]) { wood.push(beam(kit, [8.21, y, z + 0.055], [8.98, y + 0.01, z + 0.055], { w: 0.05, t: 0.07 }, random)); ropes.push(...lashing(kit, [8.305 + y * 0.012, y, z + 0.02], 14), ...lashing(kit, [8.915, y, z + 0.02], -12)); }
  }
  const boards = (y: number, xs: readonly number[]) => xs.forEach((x, i) => wood.push(beam(kit, [x, y, 2.0 + random() * 0.06], [x + (random() - 0.5) * 0.02, y + (i % 2) * 0.006, 3.22 + random() * 0.14], { w: 0.185, t: 0.034, tone: 0.2 }, random)));
  boards(1.026, [8.4, 8.6, 8.8]); boards(1.876, [8.46, 8.78]);
  wood.push(beam(kit, [8.36, 0.02, 3.27], [8.5, 1.72, 3.24], { w: 0.03, t: 0.16, tone: -0.05 }, random));
  const trough = [[-0.15, 0, 0.02, 0.34], [0.15, 0, 0.02, 0.34], [0, -0.16, 0.3, 0.02], [0, 0.16, 0.3, 0.02]].map(([x, z, w, d]) => kit.place(edged(kit, kit.board(w!, 0.15, d!, { bevel: 0.004, segments: 1, rim: 0 }), -0.1), { at: [8.62 + x!, 1.97, 2.9 + z!] }));
  const mortar = kit.paint(kit.place(kit.lathe([[0, 0], [0.142, 0], [0.12, 0.03], [0.05, 0.055], [0, 0.06]], { segments: 20, bevel: 0, crease: 60 }), { at: [8.62, 1.96, 2.9] }), { tone: 0.5 });
  return { "holz-dunkel": [...wood, ...trough], leder: ropes, putz: [mortar] };
}
/** Sinter wie ein Vorhang, darüber läuft Wasser in eine Rinne aus drei Bordsteinen */
function seepage(kit: Kit): Goods {
  const random = kit.rng("keller-rinne"), stones = [0, 1, 2].map((i) => soaked(kit, kit.place(edged(kit, kit.bevelBox(0.1, 0.11 + random() * 0.012, 0.425, { bevel: 0.014, segments: 2, rim: 0 }), -0.6 + random() * 0.2), { at: [CURB - 0.05 + random() * 0.008, 0.035, 2.23 + i * 0.435], rotate: [0, (random() - 0.5) * 2, 0] })));
  return { putz: [curtain(kit), crust(kit)], stein: stones, "glas-rauch": [sheen(kit), puddle(kit)] };
}

export default defineAsset({
  id: "kellerfluegel-einbau-rechts",
  budget: { triangles: 38000, size: [0.85, 2.56, 1.5], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.05, detail: 0.16, ground: true, wall: false });
    const foot = (spots: Parameters<typeof grime>[1], seed: number) => kit.mesh(grime(kit, spots, [8.14, 9.02], seed), "stein", { castShadow: false });
    return kit.group(
      kit.part("einbau-r1", ...shelve(kit, downpipe(kit)), foot([[8.7, 2.62, 0.24, 0.24], [8.88, 3.2, 0.12, 0.12]], 11)),
      kit.part("einbau-r2", ...shelve(kit, casks(kit)), foot([[8.5, 2.27, 0.35, 0.35], [8.6, 2.95, 0.42, 0.44]], 13)),
      kit.part("einbau-r3", ...shelve(kit, scaffold(kit)), foot([[8.3, 2.12, 0.14, 0.16], [8.92, 2.12, 0.14, 0.16], [8.3, 3.16, 0.16, 0.18], [8.92, 3.14, 0.14, 0.16]], 17)),
      kit.part("einbau-r4", ...shelve(kit, seepage(kit)), foot([[8.86, 2.66, 0.3, 0.78]], 19)),
    );
  },
});
