// Die Pilgerstadt am Abend, als Horizont hinter dem leeren Krater: vier Viertel aus einzelnen geschlossenen Häusern in beleuchtetem Material,
// davor ihre Bauten mit Türmen und Kuppel. Die Fensterlichter sind je Viertel ein eigenes Netz. Raumfest, Ursprung ist der Raumpunkt (0, 0).
import type { BufferGeometry } from "three";
import { defineAsset, type V2 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { FOOT, QUARTERS, skyline, TOWN } from "./plan.ts";
import { type House, houses } from "./town.ts";

/** Ein einfacher Umriss vor allen Häusern: Er folgt den Dächern grob, Türme ragen darüber hinaus. */
function click(kit: Kit): BufferGeometry {
  const n = 14, top = Array.from({ length: n + 1 }, (_, i): V2 => { const x = TOWN.to + ((TOWN.from - TOWN.to) * i) / n; return [x, skyline(x) + 0.9]; });
  return kit.place(kit.extrude([[TOWN.from, FOOT], [TOWN.to, FOOT], ...top], { depth: 0.2, bevel: 0, rim: 0 }), { at: [0, 0, TOWN.near + 0.1] });
}
/** Höchster Punkt eines Viertels */
function peak(own: readonly House[]): [number, number, number] {
  let top: [number, number, number] = [0, -Infinity, 0];
  for (const { body } of own) { const p = body.attributes.position!; for (let i = 0; i < p.count; i++) if (p.getY(i) > top[1]) top = [p.getX(i), p.getY(i), p.getZ(i)]; }
  return top;
}
function quarter(kit: Kit, all: readonly House[], index: number) {
  const own = all.filter((h) => h.quarter === index), panes = own.flatMap((h) => h.panes), [from, to] = QUARTERS[index]!, name = `viertel-${index + 1}`;
  return [
    kit.part(name, kit.mesh(kit.merge(...own.map((h) => h.body)), "putz", { castShadow: false }), kit.part(`lichter-${index + 1}`, kit.mesh(kit.merge(...panes), "leuchten-gold", { castShadow: false }))),
    kit.marker("anchor", name, [(from + to) / 2, 0.8, (TOWN.near + TOWN.far) / 2]),
    kit.marker("anchor", `spitze-${index + 1}`, peak(own)),
  ];
}
export default defineAsset({
  id: "platz-abend-stadt",
  budget: { triangles: 50000, size: [42, 8.4, 7.3], tolerance: 0.6 },
  build(kit) {
    kit.ambient(false);
    const all = houses(kit);
    return kit.group(kit.part("stadt-1", ...QUARTERS.flatMap((_, i) => quarter(kit, all, i)), kit.hotspot("hotspot-stadt", click(kit))));
  },
});
