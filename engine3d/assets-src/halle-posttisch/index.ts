// Posttisch der Halle: ein Tisch mit zwei Schubladen, darauf zwölf Fächer, darin und darunter die Post von Wochen. Ein Brief lehnt für sich, den Rest
// füllt Werbung für Kessel. Aus der Standardkamera sieht man die Schmalseite zur Treppe hin, deshalb hängt auch dort Papier.
// Gebaut mit Blick nach +Z und gedreht: Schauseite −X, Rückseite an der rechten Wand. Ursprung wie in base.json, 0,55 m vor der Wand.
import type { BufferGeometry } from "three";
import { heads, own } from "../kit/doorway.ts";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";
import { salusLetter } from "./letter.ts";
import { bundle, envelope, flyer, flyers, overEdge, parcel, sack } from "./mail.ts";

/** Halbe Länge der Platte, Vorder- und Rückkante, Höhe der Platte und oberste Kante der Fächer */
const TOP = { half: 0.79, front: 0.14, back: -0.455, y: 0.78 } as const, RACK = { half: 0.75, front: -0.17, high: 1.1, columns: 6, wall: 0.018 } as const;
const TURNED = { rotate: [0, -90, 0] } as const;
/** Altes helles Holz, an allen Kanten abgegriffen: Die Kanten sind das, was man im Dunkeln liest */
const wood = (kit: Kit, size: V3, at: V3, tone: number, bevel = 0.005, step = 0.7): BufferGeometry => own(walnut(kit, kit.place(kit.refine(kit.board(...size, { bevel, segments: 1, rim: 0 }), step), { at }), tone, { wear: 0.8, dirt: 0.4, spread: 0.14, seed: `post/${at.join("/")}` }));

function table(kit: Kit): Goods {
  const { half, front, back, y } = TOP, deep = front - back, mid = (front + back) / 2, thick = 0.036, under = y - thick, holz: BufferGeometry[] = [], add = (size: V3, at: V3, tone: number, bevel?: number, step?: number) => holz.push(wood(kit, size, at, tone, bevel, step));
  add([2 * half, thick, deep * 0.52], [0, y - thick / 2, front - deep * 0.26], 0.32, 0.007, 0.16); add([2 * half, thick, deep * 0.475], [0, y - thick / 2, back + deep * 0.2375], 0.2, 0.004);
  for (const s of [-1, 1]) {
    for (const z of [front - 0.05, back + 0.045]) { add([0.062, under, 0.062], [s * (half - 0.065), under / 2, z], 0.1, 0.007); add([0.074, 0.05, 0.074], [s * (half - 0.065), 0.025, z], -0.05, 0.01); }
    add([0.022, 0.12, deep - 0.15], [s * (half - 0.058), under - 0.06, mid], 0.12); add([0.03, 0.05, deep - 0.15], [s * (half - 0.065), 0.2, mid], 0.05);
  }
  add([2 * half - 0.19, 0.12, 0.02], [0, under - 0.06, front - 0.052], 0);
  for (const s of [-1, 1]) add([0.6, 0.092, 0.018], [s * 0.34, under - 0.062, front - 0.037], 0.28, 0.006);
  add([2 * half - 0.1, 0.022, deep - 0.1], [0, 0.236, mid], 0.05, 0.004);
  const knobs = [-0.34, 0.34].map((x) => kit.place(kit.lathe([[0, 0], [0.017, 0], [0.016, 0.003], [0.008, 0.008], [0.009, 0.014], [0.017, 0.022], [0.015, 0.029], [0, 0.031]], { segments: 18, bevel: 0, crease: 50 }), { at: [x, under - 0.062, front - 0.029], rotate: [90, 0, 0] }));
  return { holz, "eisen-matt": knobs.map((g) => own(kit.paint(g, { tone: 0.2, wear: 0.4, dirt: 0.2 }))), schnitt: [kit.place(kit.bevelBox(0.62, 0.108, 0.002, { bevel: 0 }), { at: [-0.34, under - 0.062, front - 0.0415] }), kit.place(kit.bevelBox(0.62, 0.108, 0.002, { bevel: 0 }), { at: [0.34, under - 0.062, front - 0.0415] })] };
}
/** Fächer: Kasten, Böden und Trennwände, in jedem Fach stehen Briefe schräg nach hinten. Eins ist leer, eins quillt über. */
function rack(kit: Kit): Goods {
  const { half, front, high, columns, wall } = RACK, { back, y } = TOP, deep = front - back, mid = (front + back) / 2, open = high - 0.024 - y, cell = (2 * half - wall) / columns, random = kit.rng("post-faecher"), level = y + open / 2, papier: BufferGeometry[] = [], stein: BufferGeometry[] = [];
  const holz = [wood(kit, [2 * half + 0.03, 0.024, deep + 0.02], [0, high - 0.012, mid + 0.01], 0.3, 0.006), wood(kit, [2 * half - wall, 0.012, deep - 0.01], [0, level, mid], 0.2, 0.003), wood(kit, [2 * half - wall, 0.022, 0.012], [0, y + 0.011, front - 0.007], 0.25, 0.003),
    ...Array.from({ length: columns + 1 }, (_, i) => { const end = i % columns === 0; return wood(kit, [end ? wall : 0.011, open, deep - (end ? 0 : 0.008)], [-half + wall / 2 + i * cell, y + open / 2, mid], end ? 0.22 : 0.3, 0.003); })];
  const counts = [4, 2, 5, 3, 0, 6, 3, 7, 1, 4, 2, 5];
  counts.forEach((count, i) => {
    const x = -half + wall / 2 + cell * ((i % columns) + 0.5), foot = i < columns ? y : level + 0.006, room = open / 2 - 0.012;
    for (let k = 0; k < count; k++) {
      const h = Math.min(room * 0.98, 0.085 + random() * 0.045), w = Math.min(cell - 0.03, 0.14 + random() * 0.07), lean = -(10 + random() * 16), bright = random() < 0.65;
      (bright ? stein : papier).push(own(kit.place(envelope(kit, w, h, 0.004 + random() * 0.004, 0.25 + random() * 0.55, bright), { at: [x + (random() - 0.5) * (cell - 0.02 - w), foot + 0.002, front - 0.055 - (count - 1 - k) * 0.016], rotate: [lean, 0, (random() - 0.5) * 7] })));
    }
  });
  const dark = own(walnut(kit, kit.place(kit.bevelBox(2 * half - wall, open, 0.008, { bevel: 0 }), { at: [0, y + open / 2, back + 0.006] }), -0.7));
  return { holz, "holz-dunkel": [dark], papier, stein };
}
/** Was auf dem Tisch liegt, außer dem einen Brief */
function littered(kit: Kit): Goods {
  const { y, front, half } = TOP, at = (goods: Goods, p: V3, rotate: V3 = [0, 0, 0]) => put(kit, goods, { at: p, rotate });
  const stamp: Goods = { holz: [own(walnut(kit, kit.lathe([[0, 0.022], [0.012, 0.022], [0.009, 0.04], [0.014, 0.062], [0.017, 0.076], [0.011, 0.09], [0, 0.093]], { segments: 18, bevel: 0, crease: 60 }), 0.35)), own(walnut(kit, kit.place(kit.board(0.052, 0.02, 0.034, { bevel: 0.003, rim: 0 }), { at: [0, 0.013, 0] }), 0.1))], schnitt: [kit.place(kit.bevelBox(0.048, 0.004, 0.03, { bevel: 0 }), { at: [0, 0.002, 0] })] };
  const pad: Goods = { "eisen-matt": [cast(kit.place(kit.bevelBox(0.1, 0.012, 0.07, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0, 0.006, 0] }), { wear: 0.5 })], schnitt: [kit.place(kit.bevelBox(0.086, 0.005, 0.056, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 0.0135, 0] })] };
  return stack(
    at(parcel(kit, [0.33, 0.13, 0.22], 3), [-0.55, y, -0.03], [0, 5, 0]), at(parcel(kit, [0.21, 0.085, 0.16], 8, 0.25), [-0.53, y + 0.137, -0.035], [0, -11, 0]),
    at(bundle(kit, 6, "stuetze"), [-0.06, y, -0.135], [0, 4, 0]), at(flyer(kit, overEdge(0.07), 0.7), [0.24, y + 0.001, front], [0, 0, 0]), at(flyers(kit, 9), [0.35, y, -0.02], [0, 14, 0]),
    at(bundle(kit, 5, "links"), [0.64, y, -0.12], [0, -72, 0]), at(pad, [0.6, y, 0.085], [0, 6, 0]), at(stamp, [0.7, y, 0.075], [0, 25, 0]),
    // Zettel an der Schmalseite der Fächer: Ihn sieht man aus der Ferne
    at(flyer(kit, undefined, 0.85), [RACK.half + 0.0015, RACK.high - 0.165, (RACK.front + TOP.back) / 2 + 0.012], [0, 90, 0]), { gusseisen: [own(kit.place(heads(kit, [[-0.09, 0], [0.09, 0]], 0, 0.006), { at: [RACK.half + 0.002, RACK.high - 0.032, (RACK.front + TOP.back) / 2 + 0.012], rotate: [0, 90, 0] }))] },
    // Unter dem Tisch
    at(parcel(kit, [0.36, 0.2, 0.26], 5, -0.1), [-0.5, 0.247, -0.13], [0, -6, 0]), at(parcel(kit, [0.24, 0.15, 0.2], 11, 0.2), [-0.14, 0.247, -0.12], [0, 9, 0]), at(parcel(kit, [0.17, 0.07, 0.14], 14, 0.35), [-0.47, 0.452, -0.12], [0, 14, 0]), at(sack(kit, 0.2, 0.43), [half - 0.36, 0.247, -0.15], [0, -35, 0]),
  );
}

export default defineAsset({
  id: "halle-posttisch",
  budget: { triangles: 26000, size: [0.62, 1.1, 1.62], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.14, growth: 0.04, detail: 0.06, wall: false, ground: true });
    const letter = kit.pivot("halle-brief", [-0.035, TOP.y + 0.003, -0.03], ...salusLetter(kit));
    letter.rotation.set((-27 * Math.PI) / 180, (-72 * Math.PI) / 180, 0, "YXZ");
    return kit.group(
      ...laid(kit, put(kit, stack(table(kit), rack(kit), littered(kit)), TURNED)), kit.part("halle-brief-salus", letter),
      kit.hotspot("hotspot-posttisch", kit.place(kit.bevelBox(0.61, 1.1, 1.6, { bevel: 0 }), { at: [0.158, 0.55, 0] })),
    );
  },
});
