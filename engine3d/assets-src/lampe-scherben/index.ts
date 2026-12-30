// Reginas zerbrochene Lampe am Boden (Kapitel 2): Fuß, Tank und Brenner liegen auf der Seite, im Brenner steckt noch der gezackte Rest des
// Zylinders, daneben der eingedrückte Schirm und überall Glas. Teile aus tischlampe/form.ts. Ursprung: Mitte des Haufens auf dem Boden.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { finish, type Placement, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { arms, foot, neck, SHADE, shade, tank, wire } from "../tischlampe/form.ts";

/** Liegende Lampe: um die eigene Achse gedreht, damit das Rändelrad oben liegt, dann auf Fußkante und Tank gekippt */
const FALLEN: readonly Placement[] = [{ rotate: [0, -110, 0] }, { rotate: [0, 0, -100] }, { at: [-0.145, 0.0645, 0.045], rotate: [0, 17, 0] }];
const fallen = (kit: Kit, g: BufferGeometry): BufferGeometry => FALLEN.reduce((now, step) => kit.place(now, step), g);
/** Legt eine Form auf den Boden, ihre Mitte über den Punkt */
const settled = (kit: Kit, g: BufferGeometry, [x, z]: V2): BufferGeometry => {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  return kit.place(g, { at: [x - (min.x + max.x) / 2, 0.0005 - min.y, z - (min.z + max.z) / 2] });
};

/** Rest des Zylinders im Brenner: Wand mit gezacktem Rand */
function stub(kit: Kit): BufferGeometry {
  const n = 54, points: number[] = [], index: number[] = [], random = kit.rng("zacken"), tips = Array.from({ length: 9 }, () => 0.012 + 0.036 * random());
  const top = (i: number) => { const t = (i / n) * tips.length, k = Math.floor(t), f = t - k; return 0.142 + tips[k % tips.length]! * (f < 0.72 ? f / 0.72 : (1 - f) / 0.28) + 0.004; };
  for (const [shrink, high] of [[0, 0], [0, 0.5], [0, 1], [0.0014, 1], [0.0014, 0.5], [0.0014, 0]] as const) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, y = 0.138 + (top(i) - 0.138) * high, r = 0.0208 + 0.0095 * Math.sin(Math.min(1, (y - 0.138) / 0.034) * 1.57) - shrink;
    points.push(Math.sin(a) * r, y, Math.cos(a) * r);
  }
  for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); index.push(a, b, b + n, a, b + n, a + n); }
  return finish({ points, index }, { crease: 35 });
}
/** Scherbe mit scharfen Ecken. Große tragen noch die Rundung des Zylinders. */
function shard(kit: Kit, size: number, random: () => number): BufferGeometry {
  const corners = 3 + Math.floor(random() * 3), start = random() * 6, round = 0.024;
  const outline = Array.from({ length: corners }, (_, i): V2 => { const a = start + ((i + 0.5 * random()) / corners) * Math.PI * 2, r = size * (0.45 + 0.55 * random()); return [Math.cos(a) * r, Math.sin(a) * r * 0.7]; });
  const flat = kit.extrude(outline, { depth: 0.0014, bevel: 0 });
  return size < 0.014 ? flat : kit.deform(kit.refine(flat, 0.006), (p) => { const a = p.x / round, r = round - p.z; p.x = Math.sin(a) * r; p.z = round - Math.cos(a) * r; }, { crease: 25 });
}
/** Glas: große Stücke vor dem Brenner, kleine fliegen weiter. Einige stehen an, die meisten liegen. */
function glass(kit: Kit): BufferGeometry[] {
  const random = kit.rng("scherben");
  return Array.from({ length: 52 }, (_, i) => {
    const big = i < 11, size = big ? 0.02 + 0.014 * random() : 0.003 + 0.009 * random() ** 2, a = -1.3 + 2.5 * random(), far = big ? 0.03 + 0.13 * random() : 0.02 + 0.2 * random() ** 0.8, tip = big ? 26 * random() : 12 * random();
    const lying = kit.place(kit.place(shard(kit, size, random), { rotate: [-90 + (i % 3 === 0 ? tip : -tip), 0, 0] }), { rotate: [0, random() * 360, 0] });
    return settled(kit, lying, [Math.min(0.19, 0.0 + Math.cos(a) * far), Math.max(-0.16, Math.min(0.17, 0.035 + Math.sin(a) * far * 0.95))]);
  });
}
/** Schirm auf der Seite, vom Aufprall eingedrückt */
function crushed(kit: Kit, g: BufferGeometry): BufferGeometry {
  const lying = kit.place(kit.place(g, { at: [0, -(SHADE.low + SHADE.high) / 2, 0] }), { rotate: [0, 0, 74] });
  return kit.place(kit.deform(lying, (p) => { const high = p.y + 0.1; p.y = 0.62 * high - 0.028 * Math.exp(-(((p.x - 0.01) / 0.035) ** 2)) * Math.max(0, high / 0.2) + 0.006 * (kit.noise(p.x * 30, p.y * 30, p.z * 30) - 0.5); p.z *= 1.12; }, { crease: 12 }), { rotate: [0, 38, 0] });
}

export default defineAsset({
  id: "lampe-scherben",
  budget: { triangles: 16000, size: [0.38, 0.14, 0.34], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.02, ground: true, wall: false });
    const light = { castShadow: false }, at: V2 = [0.085, -0.075], own = (g: BufferGeometry) => { g.userData.painted = true; return g; };
    const paper = settled(kit, crushed(kit, kit.merge(shade(false), shade(true))), at), rims = settled(kit, crushed(kit, kit.merge(wire(kit, 0), wire(kit, 1))), at);
    const brass = own(kit.paintWear(fallen(kit, tank(kit)), { amount: 0.6, dirt: 0.55 })), loose = settled(kit, kit.place(arms(kit)[1]!, { rotate: [82, 30, 0] }), [0.02, 0.135]);
    const parchment = own(kit.paint(kit.paint(paper, { tone: 0.75, dirt: 0.1 }), { tone: -0.5, dirt: 0.7, where: ([x, y, z]) => 0.6 * Math.max(0, kit.noise(x * 26, y * 26, z * 26) - 0.45) * 2 }));
    const box: V3 = [0.4, 0.15, 0.35];
    return kit.group(
      kit.part("lampe-scherben",
        kit.mesh(fallen(kit, foot(kit)), "gusseisen"), kit.mesh(brass, "messing"), kit.mesh(kit.merge(...neck(kit).map((g) => fallen(kit, g)), rims, loose), "messing"),
        kit.pivot("schirm-bruch", [0, 0, 0], kit.mesh(parchment, "papier")), kit.mesh(kit.merge(fallen(kit, stub(kit)), ...glass(kit)), "glas", light)),
      kit.hotspot("hotspot-lampe-scherben", kit.place(kit.bevelBox(...box, { bevel: 0 }), { at: [0, 0.025, 0] })),
    );
  },
});
