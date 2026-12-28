// Salus' Koffer auf der linken Tafel: halb gepackt mit Hemden und einem Topf (`part:koffer-offen`), später zu und leer, der Topf steht daneben
// (`part:koffer-zu`). Ursprung: Mitte des Koffers auf der Tischplatte, das Schloss zeigt nach +Z.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";

const W = 0.6, D = 0.4, H = 0.15, LID = 0.055, WALL = 0.012;
const own = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true } });
const hide = (kit: Kit, g: BufferGeometry, tone: number) => own(kit.paint(kit.paintWear(kit.paint(g, { tone }), { amount: 0.9, dirt: 0.5, radius: 0.02 }), { wear: 0.45, where: ([x, y, z]) => Math.max(0, kit.noise(x * 22, y * 9, z * 22) - 0.62) * 2.4 }));
type Parts = { leather: BufferGeometry[]; brass: BufferGeometry[] };

/** Offener Kasten: Boden und vier Wände, die Ecken mit Leder verstärkt. Oberkante bei `h`. */
function tray(kit: Kit, h: number, tone: number): Parts {
  const side = (size: V3, at: V3) => hide(kit, kit.refine(kit.place(kit.bevelBox(...size, { bevel: 0.004, segments: 1, rim: 0 }), { at }), 0.1), tone), leather = [side([W, WALL, D], [0, WALL / 2, 0])];
  for (const s of [-1, 1]) leather.push(side([W, h, WALL], [0, h / 2, s * (D / 2 - WALL / 2)]), side([WALL, h, D - WALL], [s * (W / 2 - WALL / 2), h / 2, 0]));
  for (const x of [-1, 1]) for (const z of [-1, 1]) leather.push(hide(kit, kit.place(kit.bevelBox(0.055, h * 0.98, 0.055, { bevel: 0.012, segments: 1, rim: 0 }), { at: [x * (W / 2 - 0.0245), h * 0.49, z * (D / 2 - 0.0245)] }), tone - 0.35));
  const nails = [-1, 1].flatMap((x) => [0.25, 0.75].map((t): V3 => [x * (W / 2 - 0.03), h * t, D / 2 + 0.003]));
  return { leather, brass: [kit.rivets(nails, { radius: 0.0045, segments: 7 })] };
}
const straps = (kit: Kit, y: number, h: number) => [-0.17, 0.17].map((x) => hide(kit, kit.place(kit.bevelBox(0.032, h, 0.005, { bevel: 0.001, segments: 1, rim: 0 }), { at: [x, y, D / 2 + 0.004] }), -0.4));
const latch = (kit: Kit, y: number) => [kit.place(kit.bevelBox(0.05, 0.045, 0.006, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, y, D / 2 + 0.003] }), ...[-0.17, 0.17].map((x) => kit.tube([[x - 0.022, y - 0.014, D / 2 + 0.009], [x + 0.022, y - 0.014, D / 2 + 0.009], [x + 0.022, y + 0.014, D / 2 + 0.009], [x - 0.022, y + 0.014, D / 2 + 0.009]], 0.0026, { closed: true, radial: 5, bend: 0.004 }))];

/** Gefaltetes Hemd: weiche Lagen, die vordere Kante rund, obenauf der Kragen */
function shirt(kit: Kit, at: V3, turn: number, tone: number, seed: number): BufferGeometry[] {
  const fold = (w: number, h: number, d: number, y: number, t: number) => kit.paint(kit.deform(kit.place(kit.refine(kit.bevelBox(w, h, d, { bevel: h * 0.45, segments: 2, rim: 0 }), 0.065), { at: [0, y, 0] }), (p) => { p.y += 0.012 * (kit.noise(p.x * 11, p.z * 11, seed) - 0.5) + 0.004 * Math.sin(p.x * 60 + seed); p.x += 0.008 * (kit.noise(p.z * 14, y * 40, seed) - 0.5); }), { tone: t });
  const collar = kit.tube([[-0.045, 0.062, 0.03], [-0.03, 0.068, -0.03], [0.03, 0.068, -0.03], [0.045, 0.062, 0.03]], 0.009, { radial: 6, bend: 0.03 });
  return [fold(0.21, 0.026, 0.29, 0.013, tone - 0.2), fold(0.2, 0.026, 0.27, 0.038, tone), kit.paint(collar, { tone: tone + 0.15 })].map((g) => own(kit.place(g, { at, rotate: [0, turn, 0] })));
}
function pot(kit: Kit, at: V3, turn = 0): BufferGeometry {
  const body = kit.lathe([[0, 0], [0.066, 0.001], [0.076, 0.012], [0.078, 0.085], [0.084, 0.092], [0.08, 0.096], [0.073, 0.09], [0.071, 0.014], [0, 0.01]], { segments: 24, bevel: 0 }), grip = kit.tube([[0.077, 0.07, 0], [0.14, 0.078, 0], [0.2, 0.082, 0]], 0.007, { radial: 7, bend: 0.03 });
  return kit.place(cast(kit.merge(body, grip), { wear: 0.8 }), { at, rotate: [0, turn, 0] });
}

export default defineAsset({
  id: "festsaal-koffer",
  budget: { triangles: 30000, size: [0.86, 0.53, 0.55], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.06, wall: false });
    const base = tray(kit, H, 0.05), shut = tray(kit, H, 0.05), lid = tray(kit, LID, 0.12), hinge = (g: BufferGeometry) => kit.place(kit.place(g, { at: [0, 0, D / 2] }), { at: [0, H + 0.002, -D / 2 - 0.004], rotate: [-104, 0, 0] });
    const flip = (g: BufferGeometry) => kit.place(kit.place(g, { rotate: [180, 0, 0] }), { at: [0, H + LID + 0.002, 0] });
    // Offen steht der Deckel nach hinten, seine Innenseite zeigt zur Kamera
    const lining = kit.paint(kit.place(kit.bevelBox(W - 0.03, 0.004, D - 0.03, { bevel: 0 }), { at: [0, WALL + 0.003, 0] }), { tone: 0.25, dirt: 0.3 }), handle = kit.tube([[-0.07, 0, 0], [-0.06, 0.012, 0.022], [0.06, 0.012, 0.022], [0.07, 0, 0]], 0.008, { radial: 7, bend: 0.02 });
    const lidOpen = (g: BufferGeometry) => hinge(g), grip = hide(kit, kit.place(handle, { at: [0, H * 0.55, D / 2 + 0.003] }), -0.3);
    // Schuluniform, dunkel. Nur das Hemd dazwischen ist hell.
    const shirts = [...shirt(kit, [-0.17, 0.02, 0.01], 3, 0.6, 1), ...shirt(kit, [-0.18, 0.13, 0.015], 5, 0.9, 3), ...shirt(kit, [0.13, 0.02, 0], 92, 0.7, 4)], pale = shirt(kit, [-0.16, 0.075, 0], -6, -0.9, 2);
    const sleeve = own(kit.paint(kit.tube([[-0.24, 0.17, 0.08], [-0.235, 0.168, 0.19], [-0.23, 0.135, 0.222], [-0.225, 0.045, 0.226]], 0.026, { radial: 9, bend: 0.03, taper: (t) => 1 - 0.25 * t }), { tone: 0.8 }));
    return kit.group(
      kit.part("koffer-offen",
        kit.mesh(own(kit.merge(base.leather, lid.leather.map(lidOpen), straps(kit, H * 0.5, H * 0.95), grip)), "leder"), kit.mesh(kit.merge(base.brass, latch(kit, H - 0.03)), "messing", { castShadow: false }),
        kit.mesh(own(kit.merge(shirts, sleeve, lidOpen(lining))), "stoff"), kit.mesh(own(kit.merge(pale)), "papier"), kit.mesh(pot(kit, [0.17, 0.085, 0.03], -140), "gusseisen")),
      kit.part("koffer-zu",
        kit.mesh(own(kit.merge(shut.leather, tray(kit, LID, 0.12).leather.map(flip), straps(kit, (H + LID) / 2, H + LID - 0.01), grip.clone())), "leder"), kit.mesh(kit.merge(shut.brass, latch(kit, H)), "messing", { castShadow: false }),
        kit.mesh(pot(kit, [-0.47, 0, -0.03], 100), "gusseisen")),
      kit.hotspot("hotspot-koffer", kit.place(kit.bevelBox(0.62, 0.3, 0.44, { bevel: 0 }), { at: [0, 0.15, 0] })),
    );
  },
});
