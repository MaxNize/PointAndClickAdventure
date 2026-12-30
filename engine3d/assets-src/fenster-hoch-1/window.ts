// Ein hohes Fenster des Korridors, viermal gebaut und jedes Mal anders. Gemeinsam sind Umriss, Steinring, Bank und Mittelsprosse
// der Vorlage. Eigen sind das Zeichen im Kopf (eins der vier Elemente, in farbigem Glas), Risse, ein Flicken aus Blei, ein
// offener Flügel und was jemand auf der Bank vergessen hat.
import type { BufferGeometry } from "three";
import { type AssetDef, defineAsset } from "../kit/index.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { bench, reveal, ring } from "./frame.ts";
import { forgotten, type Thing } from "./forgotten.ts";
import { coloured, cracks, type Element, type Hour, type World } from "./panes.ts";
import { casement, sash } from "./sash.ts";

export type Variant = {
  element: Element; seed: string;
  /** Offener Flügel im unteren Drittel: Seite und Winkel in den Raum */
  wing?: { side: -1 | 1; angle: number };
  /** Mit Blei geflickte Scheiben: Spalte 0 bis 3, Zeile von unten. Selten, jede unterbricht den Verlauf des Himmels. */
  patched?: readonly (readonly [column: number, row: number])[];
  /** Mitten der Sprünge im Glas */
  cracks: readonly (readonly [x: number, y: number, size: number])[];
  things: readonly Thing[];
};

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

export function tallWindow(id: string, variant: Variant): AssetDef {
  return defineAsset({
    id,
    budget: { triangles: 26000, size: [1.51, 3.61, 0.85], tolerance: 0.12 },
    build(kit: Kit) {
      kit.ambient({ distance: 0.3, growth: 0.08, detail: 0.1, ground: false, wall: false });
      const metal: Goods = stack(sash(kit, variant), variant.wing ? casement(kit, variant.wing) : {}), far = { castShadow: false };
      const painted = (hour: Hour, world: World) => kit.palette(world, kit.mesh(own(kit.merge(...coloured(kit, variant.element, hour, world), ...cracks(kit, variant, hour, world))), "bild", far));
      const glass = (hour: Hour) => kit.part(`glas-${hour}-${variant.element}`, painted(hour, "nigredo"), painted(hour, "albedo"), painted(hour, "citrinitas"), painted(hour, "rubedo"));
      return kit.group(
        kit.mesh(own(reveal(kit)), "stein"),
        // Eigene Knoten: Ring und Bank verdecken so weder Laibung noch Wand zu schwarzen Flecken.
        kit.pivot("steinring", [0, 0, 0], kit.mesh(kit.merge(ring(kit, variant.seed)), "stein")),
        kit.pivot("bank", [0, 0, 0], kit.mesh(kit.merge(bench(kit, variant.seed)), "stein")),
        ...shelve(kit, metal),
        glass("tag"), glass("abend"),
        kit.pivot("vergessen", [0, 0, 0], ...shelve(kit, stack(...variant.things.map(({ at, turn = 0, ...thing }) => put(kit, forgotten(kit, thing), { at, rotate: [0, turn, 0] }))))),
      );
    },
  });
}
