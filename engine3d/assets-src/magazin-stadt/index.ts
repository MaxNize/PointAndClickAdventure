// Stilprobe: Was auf den zwölf Regalen im Magazin liegt, als einfache Körper (skyline.ts). Vitas Stein wirft daraus eine Stadt an die
// Rückwand. Raumfest: Ursprung ist die Ecke des Raums.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit } from "../kit/index.ts";
import { cityOf, type Piece, SHELVES } from "./skyline.ts";

function shape(kit: Kit, p: Piece): BufferGeometry {
  if (p.kind === "box") return kit.place(kit.bevelBox(...p.size, { bevel: 0, rim: 0 }), { at: [...p.at], rotate: [0, 0, p.roll ?? 0] });
  if (p.kind === "ball") return kit.place(kit.lathe(Array.from({ length: 9 }, (_, i): [number, number] => [Math.sin((i * Math.PI) / 8) * p.r, -Math.cos((i * Math.PI) / 8) * p.r]), { segments: 16, bevel: 0 }), { at: [...p.at] });
  const top: [number, number][] = p.kind === "cone" ? [[0, p.h]] : [[p.r, p.h], [0, p.h]];
  return kit.place(kit.lathe([[0, 0], [p.r, 0], ...top], { segments: 14, bevel: 0 }), { at: [...p.at] });
}

export default defineAsset({
  id: "magazin-stadt",
  budget: { triangles: 12000, size: [11.9, 0.4, 2.8], tolerance: 0.4 },
  build: (kit) => kit.group(...SHELVES.map((shelf) => kit.mesh(kit.merge(...cityOf(shelf).map((p) => shape(kit, p))), "leder"))),
});
