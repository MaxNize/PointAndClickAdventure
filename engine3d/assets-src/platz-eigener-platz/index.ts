// „Mein Platz“ in der Menge: eine ausgetretene Stelle im Stein, darauf ein gefaltetes Wolltuch, in das sich zwei Knie gedrückt haben.
import { defineAsset, type V2 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { wornStone } from "../platz-leere-stelle/stone.ts";

const THICK = 0.0062, LAYERS = 3, HALF = 0.15, LONG = 0.44, KNEES: readonly V2[] = [[-0.1, -0.02], [0.09, 0.0]];
/** Zweimal gelegtes Tuch: Querschnitt als Schlange, dann weich gezogen wie Stoff */
function blanket(kit: Kit) {
  const line: V2[] = [], layer = THICK * 1.15;
  for (let k = 0; k < LAYERS; k++) {
    const s = k % 2 ? 1 : -1, y = THICK / 2 + k * layer, end = HALF - 0.007 * k;
    for (const t of [-1, -0.7, -0.35, 0, 0.35, 0.7, 1]) line.push([s * t * -end, y]);
    if (k < LAYERS - 1) for (const a of [-45, 0, 45]) line.push([s * (end + Math.cos((a * Math.PI) / 180) * layer * 0.5), y + layer / 2 + (Math.sin((a * Math.PI) / 180) * layer) / 2]);
  }
  const side = (d: number): V2[] => line.map(([x, y], i) => { const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!], u = b[0] - a[0], v = b[1] - a[1], l = Math.hypot(u, v) || 1; return [x - (v / l) * d, y + (u / l) * d]; });
  const roll = kit.place(kit.extrude([...side(-THICK * 0.46), ...side(THICK * 0.46).reverse()], { depth: LONG, bevel: 0, center: true }), { rotate: [0, 90, 0] });
  const high = LAYERS * layer, dent = (x: number, z: number) => Math.min(1, KNEES.reduce((sum, [u, w]) => sum + Math.exp(-(((x - u) / 0.06) ** 2) - ((z - w) / 0.08) ** 2), 0));
  const soft = kit.deform(kit.refine(roll, 0.044), (p) => {
    const up = p.y / high, { x, z } = p, crease = Math.sin(x * 34 + 9 * kit.noise(x * 5, z * 6, 4)) * (1 - dent(x, z));
    p.y = p.y * (1 - 0.5 * dent(x, z)) + up * (0.0035 * crease + 0.009 * (kit.noise(x * 8, z * 8, 5) - 0.4));
    // Die Lagen liegen nicht genau aufeinander, die Ecken sind weggezogen
    p.x = x * (1 - 0.06 * (z / HALF) ** 2) + 0.022 * (kit.noise(z * 9, up * 2.2, 6) - 0.5); p.z = z * (1 - 0.09 * (x / (LONG / 2)) ** 2) + 0.03 * (kit.noise(x * 7, up * 2.2, 7) - 0.5);
  });
  kit.paint(soft, { tone: 0.95, where: ([x, , z]) => 0.75 + 0.25 * kit.noise(x * 9, z * 9, 8) });
  kit.paint(soft, { tone: -0.6, where: ([x, , z]) => 0.85 * dent(x, z) });
  soft.userData.painted = true;
  return soft;
}

export default defineAsset({
  id: "platz-eigener-platz",
  budget: { triangles: 12000, size: [0.64, 0.05, 0.44], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.04, ground: false, detail: 0 });
    const stone = wornStone(kit, "mein-platz", { at: [0, -0.1], size: [0.34, 0.24], ground: { y: -0.0075, tone: -0.57, dirt: 0.09 } });
    return kit.group(
      kit.part("mein-platz", kit.mesh(stone, "putz", { castShadow: false }), kit.mesh(kit.place(blanket(kit), { at: [0, -0.005, -0.08], rotate: [0, 5, 0] }), "stoff")),
      kit.hotspot("hotspot-eigener-platz", kit.place(kit.bevelBox(0.64, 0.07, 0.54, { bevel: 0 }), { at: [0, 0.035, 0] })),
    );
  },
});
