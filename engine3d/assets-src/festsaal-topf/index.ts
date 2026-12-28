// Suppentopf auf der rechten Tafel: rußiges Eisen auf einem Brett, darin Rübensuppe, in der die Kelle von allein steht.
// Ursprung: Mitte des Topfs auf der Tischplatte.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";

const own = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true } });
const R = 0.165, H = 0.225, FOOT = 0.022, SOUP = FOOT + 0.178;

function pot(kit: Kit): BufferGeometry {
  const belly = kit.place(kit.lathe([[0, 0], [R * 0.66, 0.002], [R * 0.9, 0.035], [R, 0.09], [R * 0.97, 0.15], [R * 0.86, 0.195], [R * 0.88, 0.208], [R * 0.99, H - 0.003], [R * 0.98, H], [R * 0.93, H], [R * 0.82, 0.2], [R * 0.9, 0.15], [R * 0.9, 0.1]], { segments: 32, bevel: 0 }), { at: [0, FOOT, 0] });
  const ears = [-1, 1].flatMap((s) => [kit.tube([[s * R * 0.9, FOOT + 0.178, -0.045], [s * (R + 0.035), FOOT + 0.185, -0.04], [s * (R + 0.042), FOOT + 0.187, 0], [s * (R + 0.035), FOOT + 0.185, 0.04], [s * R * 0.9, FOOT + 0.178, 0.045]], 0.0085, { radial: 7, bend: 0.02 })]);
  const band = kit.place(kit.lathe([[R * 0.995, 0], [R + 0.006, 0.003], [R + 0.006, 0.01], [R * 0.995, 0.013]], { segments: 32, bevel: 0 }), { at: [0, FOOT + 0.088, 0] });
  return cast(kit.merge(belly, band, ...ears), { wear: 0.7 });
}
export default defineAsset({
  id: "festsaal-topf",
  budget: { triangles: 6000, size: [0.43, 0.48, 0.37], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.06, wall: false });
    // Dicke Suppe: Um die Kelle bleibt eine Delle, am Rand klebt der Stand von vorhin
    const soup = kit.place(kit.deform(kit.lathe([[0, 0], [0.03, 0], [0.06, 0], [0.09, 0], [0.12, 0.002], [R * 0.9, 0.006]], { segments: 28, bevel: 0 }), (p) => { p.y += 0.007 * kit.noise(p.x * 26, p.z * 26, 3) - 0.009 * Math.exp(-(((p.x - 0.04) / 0.03) ** 2) - (p.z / 0.03) ** 2); }), { at: [0, SOUP, 0] });
    const stem: V3[] = [[0.04, SOUP - 0.02, 0], [0.055, SOUP + 0.12, -0.005], [0.075, SOUP + 0.235, -0.01], [0.092, SOUP + 0.262, -0.01], [0.108, SOUP + 0.25, -0.01]], ladle = kit.paintWear(kit.paint(kit.tube(stem, 0.0095, { radial: 8, bend: 0.03 }), { tone: 0.35 }), { amount: 0.6, radius: 0.01 });
    const board = kit.paintWear(kit.paint(kit.uv(kit.place(kit.lathe([[0, 0], [0.176, 0], [0.182, 0.006], [0.18, 0.02], [0.174, FOOT], [0, FOOT]], { segments: 26, bevel: 0 }), { at: [0, 0, 0] }), "grain", { along: "x" }), { tone: 0.1 }), { amount: 0.7, dirt: 0.4, radius: 0.01 });
    return kit.group(
      kit.mesh(pot(kit), "gusseisen"), kit.mesh(own(kit.paint(soup, { tone: 0.1, dirt: 0.2 })), "papier", { castShadow: false }), kit.mesh(own(kit.merge(ladle, board)), "holz"),
      kit.hotspot("hotspot-suppe", kit.place(kit.bevelBox(0.36, 0.28, 0.36, { bevel: 0 }), { at: [0, 0.14, 0] })),
    );
  },
});
