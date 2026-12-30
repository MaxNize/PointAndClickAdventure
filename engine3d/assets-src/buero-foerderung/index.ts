// Was in Kapitel 3 auf dem Pult im Büro liegt: ein Splitter genau in der Mitte eines glatt gestrichenen Tuchs, daneben drei Briefe mit frischem
// Siegel, auf Kante gelegt und ohne Anschrift. Ursprung: Mitte der Pultplatte, der Fuß der Briefe zeigt zum Betrachter.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { crust } from "../splitter/kruste.ts";
import { FACETS } from "../splitter/index.ts";
import { polish } from "../splitter/schliff.ts";

const CLOTH = { x: 0.5, z: 0.1, wide: 0.34, deep: 0.3 } as const, LETTERS = [-0.55, -0.42, -0.29] as const, SMALL = 0.44;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Zweimal gefaltet gewesen: Die Brüche stehen als feines Kreuz, der Rand liegt nicht ganz an */
const linen = (kit: Kit): BufferGeometry => cloth(22, 20, (u, v) => {
  const x = (0.5 - u) * CLOTH.wide, z = (v - 0.5) * CLOTH.deep, edge = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2, ridge = (d: number) => Math.exp(-Math.abs(d) / 0.006);
  return [CLOTH.x + x, 0.0045 + 0.0035 * Math.max(ridge(x), ridge(z)) * Math.min(1, (1 - edge) / 0.15) + 0.007 * Math.max(0, edge - 0.8) * kit.noise(x * 22, z * 22, 3) * 4 + 0.0015 * kit.noise(x * 30, z * 30, 1), CLOTH.z + z];
}, 0.003);

/** Gefalteter Brief von hinten: Block, drei Laschen und darauf das Siegel */
function letter(kit: Kit, x: number, i: number): { page: BufferGeometry[]; wax: BufferGeometry } {
  const [w, d, h] = [0.112, 0.156, 0.006], put = (g: BufferGeometry, y: number) => kit.place(kit.place(g, { rotate: [-90, 0, 0] }), { at: [x, y, 0.14] });
  const flap = (shape: V2[], level: number, tone: number) => kit.paint(kit.paint(kit.refine(put(kit.extrude(shape, { depth: 0.0008, bevel: 0, rim: 0 }), h + level * 0.0009), 0.03), { tone }), { tone: tone - 0.8, dirt: 0.5, where: ([a, , b]) => (Math.abs(Math.abs(a - x) - w / 2) < 0.003 || Math.abs(Math.abs(b - 0.14) - d / 2) < 0.003 ? 0.7 : 0) });
  const block = kit.paint(kit.place(kit.bevelBox(w, h, d, { bevel: 0.0012, segments: 1, rim: 0 }), { at: [x, h / 2, 0.14] }), { tone: 0.25, dirt: 0.2 }), a = w / 2 - 0.001, b = d / 2 - 0.001;
  const wax = kit.place(kit.deform(kit.lathe([[0, 0], [0.017, 0], [0.0185, 0.002], [0.0165, 0.0052], [0.0135, 0.0056], [0.0125, 0.0042], [0.0085, 0.0042], [0.0075, 0.0054], [0, 0.0054]], { segments: 30, bevel: 0, crease: 60 }), (p) => { const t = Math.atan2(p.z, p.x), k = 1 + 0.08 * Math.sin(t * 2 + i) + 0.05 * Math.sin(t * 5 + i * 2); p.x *= k; p.z *= k; }), { at: [x, h + 0.0022, 0.137] });
  return { page: [block, flap([[-a, -b], [a, -b], [0.012, -0.012], [-0.012, -0.012]], 0, 0.45), flap([[a, b], [-a, b], [-0.012, -0.004], [0.012, -0.004]], 1, 0.75)], wax };
}

export default defineAsset({
  id: "buero-foerderung",
  budget: { triangles: 9000, size: [1.28, 0.06, 0.31], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.02, detail: 0.03, ground: true, wall: false });
    const noise = (p: { x: number; y: number; z: number }) => kit.noise(p.x * 130, p.y * 130, p.z * 130);
    const lying = (g: BufferGeometry) => kit.place(kit.place(g, { scale: SMALL, rotate: [8, 0, 90] }), { at: [CLOTH.x, 0.021, CLOTH.z], rotate: [0, 0, 0] });
    const gem = kit.mesh(own(lying(kit.paint(polish(FACETS, { bevel: 0.0014, step: 0.012, noise }), { dirt: 0 }))), "glas-splitter"), letters = LETTERS.map((x, i) => letter(kit, x, i));
    gem.userData.glow = 1;
    return kit.group(
      kit.part("buero-foerderung", kit.pivot("foerderung-tuch", [0, 0, 0], kit.mesh(own(linen(kit)), "stoff")), kit.pivot("foerderung-splitter", [0, 0, 0], gem, kit.mesh(own(lying(kit.paint(crust(kit, 7), { tone: -0.5 }))), "gusseisen"))),
      kit.part("buero-siegel", kit.pivot("siegel-briefe", [0, 0, 0], kit.mesh(own(kit.merge(...letters.flatMap(({ page }) => page))), "papier")), kit.pivot("siegel-wachs", [0, 0, 0], kit.mesh(own(kit.paintWear(kit.paint(kit.merge(...letters.map(({ wax }) => wax)), { tone: -0.7 }), { amount: 0.3, radius: 0.003 })), "leder"))),
      kit.hotspot("hotspot-foerderung", kit.place(kit.bevelBox(0.18, 0.14, 0.16, { bevel: 0 }), { at: [CLOTH.x, 0.06, CLOTH.z] })),
    );
  },
});
