// Zweiter Sockel in der Nische der Halle (Kapitel 3), neben der Gedenkstatue: gleicher Stein, gleiches Schild, gleiches Gold, aber niedriger.
// Unter der Sockelplatte bleibt vorn ein schmaler Spalt. Alles hängt an `part:halle-sockel`. Ursprung: Mitte der Standfläche.
import type { Object3D } from "three";
import room from "../../kapitel3/content/rooms/halle/room.json" with { type: "json" };
import { defineAsset } from "../kit/index.ts";
import { plinth } from "../kit/statue.ts";
import type { Kit } from "../kit/types.ts";
import { statue } from "./figur.ts";
import { frontOf, pocket } from "./tasche.ts";

/** Der Sockel daneben ist 0,7 m breit: Mit 0,69 berühren sich die Fußplatten nicht */
export const PLINTH = { w: 0.69, h: 0.5, d: 0.69 } as const;
/** Spalt vorn in der Mitte: Breite, Höhe, Tiefe */
export const GAP = { w: 0.36, h: 0.017, d: 0.3 } as const;
/** Dunkler Streifen auf dem Boden des Spalts: Das gebackene Licht kennt den Sockel nicht und ließe den Boden darin hell */
export const FLOOR = 0.004;

/** Zeilen des Schilds: Satz für Satz, was der Klick auf den Sockel vorliest */
export const LABEL = String(room.hotspots["hotspot-sockel"].verbs.use[0]!.else![0]!.text).replace(/[„“]/g, "").split(".").map((s) => s.trim().toUpperCase()).filter(Boolean);

export function base(kit: Kit): Object3D[] {
  const { w, h, d } = PLINTH, side = (w - GAP.w) / 2 - 0.004, deep = d - 0.008;
  const strip = kit.place(kit.bevelBox(GAP.w, FLOOR, GAP.d, { bevel: 0 }), { at: [0, FLOOR / 2, d / 2 - 0.007 - GAP.d / 2] });
  // Lager aus Stein links, rechts und hinten, dazwischen ist der Spalt offen
  const bed = kit.merge(...[-1, 1].map((s) => kit.place(kit.bevelBox(side, GAP.h + 0.002, deep, { bevel: 0 }), { at: [s * (w / 2 - 0.004 - side / 2), GAP.h / 2 + 0.001, 0] })), kit.place(kit.bevelBox(GAP.w, GAP.h + 0.002, deep - GAP.d, { bevel: 0 }), { at: [0, GAP.h / 2 + 0.001, -GAP.d / 2] }));
  return [
    ...plinth(kit, { size: [w, h - GAP.h, d], label: LABEL, letter: 0.03, plate: "stahl-blank", lime: 0.85 }).map((o) => { o.position.y += GAP.h; return o; }),
    kit.mesh(kit.paint(bed, { tone: -0.35, dirt: 1 }), "stein"), kit.mesh(kit.paint(strip, { tone: -1, dirt: 1 }), "gusseisen"),
  ];
}

export default defineAsset({
  id: "halle-sockel",
  budget: { triangles: 45000, size: [0.69, 2.05, 0.69], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.22, dirt: 0.12, ground: true, wall: false });
    const cast = statue(kit), { gold, thread } = pocket(kit, frontOf([cast.get("tuch")!, cast.get("hell")!])), up = PLINTH.h - 0.002, body = kit.merge(...cast.values(), gold, thread);
    body.userData.painted = true;
    return kit.group(
      kit.part("halle-sockel", ...base(kit), kit.mesh(kit.place(body, { at: [0, up, 0] }), "gold")),
      kit.hotspot("hotspot-sockel", kit.place(kit.bevelBox(0.7, 2.1, 0.7, { bevel: 0 }), { at: [0, 1.05, 0] })),
    );
  },
});
