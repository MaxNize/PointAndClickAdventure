// Schlichte Hülle für einen neuen Raum: Boden, Decke und vier Wände mit Fase null, auf Wunsch mit Türöffnung in der Rückwand. Ohne
// irgendeine Hülle hat gebackenes Licht nichts, woran es abprallt (`bake.scene-empty`). `npm run neu -- raum` schreibt den Aufruf.
import { PlaneGeometry } from "three";
import { defineAsset, type AssetDef, type V3 } from "./index.ts";

/** Wandstärke, Tiefe unter dem Boden, Türöffnung (docs/vertrag/raum.md), in Metern */
const T = 0.2, SUNK = 0.08, DOOR = { half: 0.55, height: 2.35 };

/** `size`: Breite, Tiefe, Höhe in Metern. `door`: Mitte der Türöffnung in der Rückwand */
export function greyHull({ id, size: [W, D, H], door }: { id: string; size: [number, number, number]; door?: number }): AssetDef {
  return defineAsset({
    id, budget: { triangles: 200, size: [W + 2 * T, H + 2 * T, D + T] },
    build(kit) {
      /** Kasten von Ecke a zu Ecke b */
      const slab = (a: V3, b: V3) => kit.place(kit.bevelBox(b[0] - a[0], b[1] - a[1], b[2] - a[2], { bevel: 0, rim: 0 }), { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] });
      const [left, right] = door === undefined ? [W / 2, W / 2] : [door - DOOR.half, door + DOOR.half];
      const back = [slab([-T, -SUNK, -T], [left, H, 0]), slab([right, -SUNK, -T], [W + T, H, 0]), ...(door === undefined ? [] : [slab([left, DOOR.height, -T], [right, H, 0])])];
      const sides = [slab([-T, -SUNK, 0], [0, H, D]), slab([W, -SUNK, 0], [W + T, H, D]), slab([-T, H, -T], [W + T, H + T, D])];
      // Zeigt nur nach innen: Die Kamera steht davor und schaut hindurch.
      const front = kit.place(new PlaneGeometry(W + 2 * T, H + SUNK), { at: [W / 2, (H - SUNK) / 2, D], rotate: [0, 180, 0] });
      return kit.group(kit.mesh(kit.uv(kit.merge(...back, ...sides, front), "wall"), "putz"), kit.mesh(slab([-T, -T, -T], [W + T, 0, D]), "dielen"));
    },
  });
}
