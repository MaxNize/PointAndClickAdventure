// Lampen der Halle: eine Öllampe mit Blechspiegel an der Kellertür und zwei dreiarmige Leuchter an den Pfeilern, alles aus Eisen und Zinn.
// Tags hängen sie kalt da, die Flammen (`part:halle-flammen`) schaltet `moebel.json` nur am Abend.
// Ursprung: Raumecke. Jede Lampe ist um ihre Flamme gebaut, ihr Ort steht in measures.ts.
import type { BufferGeometry } from "three";
import { PILLAR } from "../halle-huelle/measures.ts";
import { heads, own } from "../kit/doorway.ts";
import { across } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";
import { DOOR_LAMP, SCONCES } from "./measures.ts";

/** Geschmiedet, an den Kanten blank: Vor der dunklen Wand liest man die Lampe nur an ihrem Umriss */
const forged = (kit: Kit, g: BufferGeometry): BufferGeometry => own(kit.paintWear(kit.paint(g, { tone: 0.2 }), { amount: 0.75, dirt: 0.25, radius: 0.008 }));
const tin = (kit: Kit, g: BufferGeometry, tone = 0): BufferGeometry => own(kit.paint(kit.paintWear(kit.paint(g, { tone }), { amount: 0.4, dirt: 0.4, radius: 0.006 }), { tone: -0.5, dirt: 0.5, where: ([x, y, z]) => Math.max(0, kit.noise(x * 26, y * 22, z * 26) - 0.52) * 2 }));
/** Flamme um ihre Mitte, `high` von Fuß bis Spitze */
const flame = (kit: Kit, high: number, flat = 1): BufferGeometry => kit.deform(kit.lathe([[0, -0.5], [0.09, -0.44], [0.155, -0.3], [0.15, -0.1], [0.085, 0.18], [0.025, 0.4], [0, 0.5]].map(([r, y]): V2 => [r! * high, y! * high]), { segments: 14, bevel: 0, crease: 80 }), (p) => { p.z *= flat; p.x += high * 0.025 * Math.sin((p.y / high) * 8); });
/** Bandeisen, das sich am Ende einrollt: Punkte in der Ebene [vor der Wand, Höhe] */
const curl = ([cx, cy]: V2, r: number, from: number, turns: number, steps = 11): V2[] => Array.from({ length: steps }, (_, i): V2 => { const t = i / (steps - 1), a = from + turns * 2 * Math.PI * t, q = r * (1 - 0.72 * t); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });

/** Öllampe, gebaut mit der Wand bei x = −0,45 und Blick nach +X */
function oilLamp(kit: Kit): { solid: Goods; tank: Goods; glass: BufferGeometry; flame: BufferGeometry } {
  const wall = -DOOR_LAMP[0], floor = -0.158;
  const plate = kit.place(kit.extrude([[0, -0.2], [0.036, -0.15], [0.03, -0.02], [0.044, 0.1], [0, 0.17], [-0.044, 0.1], [-0.03, -0.02], [-0.036, -0.15]], { depth: 0.012, bevel: 0.004, segments: 1, rim: 0 }), { at: [wall, -0.24, 0], rotate: [0, 90, 0] });
  const nails = kit.place(heads(kit, [[0, 0.11], [0, -0.14]], 0.012, 0.011), { at: [wall, -0.24, 0], rotate: [0, 90, 0] });
  const ring = kit.tube(Array.from({ length: 26 }, (_, i): V3 => { const a = (i / 26) * Math.PI * 2; return [Math.cos(a) * 0.083, floor + 0.004, Math.sin(a) * 0.083]; }), 0.0065, { closed: true, radial: 6, bend: 0 });
  const arm = kit.tube([[wall + 0.01, floor - 0.02, 0], [-0.2, floor - 0.012, 0], [-0.08, floor, 0]], 0.0095, { radial: 7, bend: 0.03, bendSegments: 2 });
  const scroll = kit.tube(([[wall + 0.01, -0.4], [wall + 0.13, -0.36], [-0.2, -0.25], ...curl([-0.165, -0.222], 0.036, -2.2, 1.15)] as V2[]).map(([x, y]): V3 => [x, y, 0]), 0.0075, { radial: 6, bend: 0.012, bendSegments: 1 });
  const strut = kit.tube([[-0.118, floor - 0.004, 0], [-0.122, -0.06, 0], [-0.117, 0.03, 0]], 0.0055, { radial: 6, bend: 0.02 });
  // Spiegel aus gerieftem Eisenblech, dahinter die Wand. Zinn leuchtete so nah an der Flamme als weißer Fleck.
  const mirror = kit.place(kit.deform(across([[0, -0.012], [0.05, -0.01], [0.1, 0.004], [0.132, 0.024], [0.138, 0.026], [0.138, 0.022], [0.1, -0.001], [0.05, -0.015], [0, -0.017]], { segments: 64 }), (p) => { const r = Math.hypot(p.y, p.z), a = Math.atan2(p.y, p.z); p.x += 0.0045 * Math.cos(a * 16) * Math.min(1, Math.max(0, (r - 0.045) / 0.05)); }), { at: [-0.098, 0.03, 0] });
  const tank = kit.lathe([[0, floor], [0.07, floor], [0.078, floor + 0.008], [0.08, floor + 0.04], [0.068, floor + 0.064], [0.034, floor + 0.077], [0, floor + 0.077]], { segments: 34, bevel: 0, crease: 36 }), cap = kit.place(kit.lathe([[0, 0], [0.013, 0], [0.013, 0.012], [0, 0.015]], { segments: 12, bevel: 0 }), { at: [0.046, floor + 0.069, 0.02], rotate: [-10, 0, -28] });
  const burner = [kit.lathe([[0, -0.082], [0.03, -0.082], [0.033, -0.072], [0.028, -0.064], [0.036, -0.054], [0.036, -0.046], [0.018, -0.036], [0.008, -0.031], [0, -0.031]], { segments: 26, bevel: 0, crease: 40 }), kit.tube([[0.02, -0.068, 0.02], [0.05, -0.068, 0.046]], 0.0028, { radial: 6 }), kit.place(kit.lathe([[0, 0], [0.013, 0], [0.0145, 0.003], [0.013, 0.006], [0, 0.006]], { segments: 14, bevel: 0 }), { at: [0.05, -0.068, 0.046], up: [0.74, 0, 0.67] })];
  const glass = kit.lathe([[0.031, -0.046], [0.035, -0.03], [0.047, 0.002], [0.049, 0.024], [0.04, 0.056], [0.029, 0.084], [0.0265, 0.2], [0.0295, 0.208], [0.027, 0.208], [0.0245, 0.2], [0.027, 0.084], [0.038, 0.056], [0.047, 0.024], [0.045, 0.002], [0.033, -0.03], [0.029, -0.046]], { segments: 26, bevel: 0 });
  return {
    solid: { gusseisen: [plate, nails, ring, arm, scroll, strut, mirror].map((g) => forged(kit, g)) },
    tank: { "eisen-matt": [tin(kit, tank, -0.05), tin(kit, cap, 0.2)], gusseisen: burner.map((g) => forged(kit, g)) },
    glass: own(kit.paint(glass, { dirt: 0.6, where: ([, y]) => Math.max(0, (y - 0.08) / 0.12) })), flame: flame(kit, 0.078, 0.6),
  };
}
/** Leuchter: ein Arm aus der Wand, quer darauf ein Bügel mit drei Tellern. Die mittlere Kerze steht höher. Wand bei z = `wall`, Blick nach +Z. */
function sconce(kit: Kit, seed: string): { goods: Goods; flames: BufferGeometry[]; warm: BufferGeometry[] } {
  const random = kit.rng(`halle-leuchter-${seed}`), wall = PILLAR.out - SCONCES[0]![2], iron: BufferGeometry[] = [], pans: BufferGeometry[] = [], wax: BufferGeometry[] = [], flames: BufferGeometry[] = [], warm: BufferGeometry[] = [];
  const arm = (line: readonly V2[], r: number, taper?: (t: number) => number) => kit.tube(kit.curve(line, 4).map(([z, y]): V3 => [0, y, z]), r, { radial: 7, bend: 0, taper });
  iron.push(kit.place(kit.extrude([[0, -0.27], [0.05, -0.2], [0.038, -0.06], [0.058, 0.07], [0.026, 0.11], [0, 0.18], [-0.026, 0.11], [-0.058, 0.07], [-0.038, -0.06], [-0.05, -0.2]], { depth: 0.014, bevel: 0.005, segments: 1, rim: 0 }), { at: [0, -0.24, wall - 0.004] }), kit.place(heads(kit, [[0, 0.1], [0, -0.21]], 0.014, 0.012), { at: [0, -0.24, wall - 0.004] }));
  iron.push(arm([[wall + 0.01, -0.2], [wall + 0.13, -0.13], [-0.18, -0.21], [-0.05, -0.2], [0, -0.1]], 0.011, (t) => 1.15 - 0.3 * t));
  iron.push(arm([[wall + 0.01, -0.42], [wall + 0.12, -0.41], [-0.24, -0.29], ...curl([-0.195, -0.262], 0.045, -2.4, 1.2)], 0.008), arm([[wall + 0.08, -0.155], [wall + 0.05, -0.1], ...curl([wall + 0.075, -0.075], 0.032, 2.8, -1, 9)], 0.006));
  for (const s of [-1, 1]) iron.push(kit.tube(kit.curve([[0, -0.15], [0.05, -0.188], [0.115, -0.185], [0.157, -0.158], [0.165, -0.115]], 4).map(([x, y]): V3 => [s * x, y, 0]), 0.0085, { radial: 7, bend: 0 }));
  for (const [x, foot, long] of [[-0.165, -0.115, 0.055 + random() * 0.02], [0, -0.1, 0.075 + random() * 0.02], [0.165, -0.115, 0.055 + random() * 0.02]] as const) {
    const top = foot + 0.012 + long;
    pans.push(kit.place(kit.lathe([[0, -0.012], [0.018, -0.011], [0.05, 0.004], [0.056, 0.014], [0.053, 0.014], [0.046, 0.007], [0.017, 0.002], [0.017, 0.024], [0.0135, 0.024], [0.0135, 0.004], [0, 0.004]], { segments: 22, bevel: 0, crease: 44 }), { at: [x, foot, 0] }));
    wax.push(kit.place(kit.lathe([[0, 0], [0.0125, 0], [0.0118, long], [0.008, long + 0.003], [0, long - 0.001]], { segments: 12, bevel: 0.001 }), { at: [x, foot + 0.01, 0] }), ...[0, 1].map((i) => kit.place(kit.tube([[0.0115, long * 0.98, 0], [0.0145, long * (0.62 - i * 0.2), 0.002], [0.0135, long * (0.36 - i * 0.2), 0]], 0.0034, { radial: 5, bend: 0.01, bendSegments: 1 }), { at: [x, foot + 0.01, 0], rotate: [0, random() * 180 + i * 180, 0] })));
    iron.push(kit.tube([[x, top - 0.003, 0], [x + 0.002, top + 0.011, 0]], 0.0014, { radial: 5 }));
    warm.push(kit.place(kit.lathe([[0.0127, long * 0.42], [0.0124, long * 0.97], [0.0085, long + 0.0038], [0, long + 0.0004]], { segments: 12, bevel: 0 }), { at: [x, foot + 0.01, 0] }));
    flames.push(kit.place(flame(kit, 0.062), { at: [x, top + 0.036, 0] }));
  }
  return { goods: { gusseisen: iron.map((g) => forged(kit, g)), "eisen-matt": pans.map((g) => tin(kit, g, 0.15)), papier: wax.map((g) => own(kit.paint(g, { tone: 0.95, dirt: 0.05 }))) }, flames, warm };
}

export default defineAsset({
  id: "halle-lampen",
  budget: { triangles: 17000, size: [11.97, 0.65, 1.64], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.1, growth: 0, wall: false, ground: false });
    const lamp = oilLamp(kit), arms = SCONCES.map((at, i) => ({ at, ...sconce(kit, String(i)) })), here = { at: DOOR_LAMP };
    // Tank und Brenner werfen keinen Schatten: Er läge groß auf der Schwelle, genau dort, wo die Runde etwas sehen soll
    const tank = kit.pivot("halle-lampe-tank", [0, 0, 0], ...laid(kit, put(kit, lamp.tank, here)));
    tank.traverse((o) => { o.castShadow = false; });
    const burning = kit.mesh(own(kit.merge(kit.place(lamp.flame, here), ...arms.flatMap(({ at, flames }) => flames.map((g) => kit.place(g, { at }))))), "leuchten-flamme", { castShadow: false });
    burning.userData.glow = 1.3;
    // Wachs lässt Licht durch: Das obere Stück der Kerzen schimmert, solange sie brennen
    const wax = kit.mesh(own(kit.merge(...arms.flatMap(({ at, warm }) => warm.map((g) => kit.place(g, { at }))))), "leuchten-orange", { castShadow: false });
    wax.userData.glow = 0.32;
    return kit.group(...laid(kit, stack(put(kit, lamp.solid, here), ...arms.map(({ at, goods }) => put(kit, goods, { at })), { glas: [kit.place(lamp.glass, here)] })), tank, kit.part("halle-flammen", burning, kit.pivot("halle-kerzenschein", [0, 0, 0], wax)));
  },
});
