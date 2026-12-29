// Öllampe auf einem Ständer, im Magazin zweimal: gedrehter Fuß, offener Käfig mit Blechdach, darin Tank, Brenner, Docht und eine klein
// gedrehte Flamme. Das Glas fehlt längst. Docht und Flamme sind eigene Knoten. Ursprung: Mitte der Standfläche, Schauseite +Z.
import type { BufferGeometry, Object3D } from "three";
import { cast, nuts } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { AssetDef, Kit } from "../kit/types.ts";

/** Höhen in Metern: Teller unter dem Tank, Austritt des Dochts, Dachrand */
export const LAMP = { plate: 1.575, wick: 1.728, roof: 1.865, half: 0.088 } as const;
export type LampSpec = { id: string; hotspot: string; wick: string; flame: string; /** So tief ist das Dach vorn eingedrückt */ dent: number };

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const dusty = (kit: Kit, g: BufferGeometry, much = 0.6): BufferGeometry => own(kit.paint(g, { dirt: much, tone: 0.25, where: ([x, , z], n) => Math.max(0, n[1]) * (0.5 + kit.noise(x * 40, z * 40, 2) * 0.7) }));

/** Säule mit Wülsten auf drei geschweiften Füßen */
function stand(kit: Kit): BufferGeometry[] {
  const line: V2[] = [[0, 0.13], [0.03, 0.13], [0.034, 0.142], [0.022, 0.16], [0.015, 0.2], [0.013, 0.74], [0.021, 0.755], [0.026, 0.775], [0.021, 0.795], [0.013, 0.81], [0.011, 1.42], [0.019, 1.435], [0.013, 1.455], [0.017, 1.5], [0.045, 1.545], [0.05, 1.56], [0, 1.56]];
  const leg = (deg: number): BufferGeometry[] => {
    const a = (deg * Math.PI) / 180, at = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
    return [kit.tube([at(0.012, 0.19), at(0.05, 0.17), at(0.085, 0.1), at(0.098, 0.04), at(0.122, 0.014)], 0.0095, { radial: 8, bend: 0.03, bendSegments: 3 }), kit.place(kit.lathe([[0, 0], [0.02, 0], [0.021, 0.006], [0.012, 0.018], [0, 0.019]], { segments: 12, bevel: 0 }), { at: at(0.12, 0) })];
  };
  return [kit.lathe(line, { segments: 18, bevel: 0, crease: 40 }), ...[0, 120, 240].flatMap(leg)].map((g) => dusty(kit, cast(g, { wear: 0.35 }), 0.5));
}
/** Vier Stäbe, Teller und Dach mit Knauf. `dent` drückt das Dach vorn ein. */
function cage(kit: Kit, dent: number): BufferGeometry[] {
  const { plate: low, roof, half } = LAMP, rods = [45, 135, 225, 315].map((d) => { const a = (d * Math.PI) / 180, r = half * 1.12; return kit.tube([[Math.sin(a) * r, low, Math.cos(a) * r], [Math.sin(a) * r, roof + 0.006, Math.cos(a) * r]], 0.0045, { radial: 6 }); });
  const tray = kit.lathe([[0, low - 0.016], [0.092, low - 0.016], [0.112, low], [0.112, low + 0.008], [0.106, low + 0.008], [0.1, low + 0.001], [0, low]], { segments: 26, bevel: 0, crease: 35 });
  const straight = kit.lathe([[0.112, roof - 0.004], [0.126, roof - 0.006], [0.127, roof], [0.07, roof + 0.034], [0.034, roof + 0.048], [0.034, roof + 0.062], [0.042, roof + 0.066], [0.02, roof + 0.078], [0, roof + 0.08], [0, roof + 0.05], [0.06, roof + 0.028], [0.112, roof - 0.004]], { segments: 26, bevel: 0, crease: 35 });
  const hood = kit.deform(straight, (p) => { const near = Math.max(0, 1 - Math.hypot(p.x - 0.07, p.z - 0.09) / 0.07); p.y -= near * dent; p.z -= near * dent * 0.8; });
  // Innen ist das Dach schwarz vom Ruß früherer Jahre
  const sooty = kit.paint(cast(hood, { wear: 0.5, axis: 1 }), { tone: -1, dirt: 1, where: ([x, y, z], n) => (n[1] < 0 && Math.hypot(x, z) < 0.11 && y > roof - 0.01 ? 1 : 0) });
  return [...rods.map((g) => cast(g, { wear: 0.4 })), dusty(kit, cast(tray, { wear: 0.5, axis: 1 })), dusty(kit, sooty, 0.75), cast(nuts([45, 135, 225, 315].map((d): V3 => { const a = (d * Math.PI) / 180; return [Math.sin(a) * half * 1.12, low - 0.016, Math.cos(a) * half * 1.12]; }), 0.007, [0, -1, 0]))];
}
/** Bauchiger Tank mit Einfüllkappe, Brenner mit Zahnkranz und Stellrad */
function burner(kit: Kit): BufferGeometry[] {
  const y = LAMP.plate, up = LAMP.wick;
  const tank = kit.lathe([[0, y], [0.05, y], [0.054, y + 0.006], [0.046, y + 0.014], [0.068, y + 0.034], [0.074, y + 0.054], [0.066, y + 0.078], [0.036, y + 0.096], [0.024, y + 0.1], [0, y + 0.1]], { segments: 26, bevel: 0, crease: 40 });
  const neck = kit.lathe([[0, y + 0.098], [0.027, y + 0.098], [0.028, y + 0.108], [0.022, y + 0.112], [0.022, y + 0.124], [0.031, y + 0.128], [0.031, y + 0.133], [0.013, y + 0.138], [0.01, up], [0, up]], { segments: 18, bevel: 0, crease: 35 });
  const crown = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 2 * Math.PI; return kit.place(kit.bevelBox(0.007, 0.015, 0.0016, { bevel: 0, rim: 0 }), { at: [Math.sin(a) * 0.03, y + 0.139, Math.cos(a) * 0.03], rotate: [8, (a * 180) / Math.PI, 0] }); });
  const wheel = [kit.tube([[0.02, y + 0.118, 0.006], [0.06, y + 0.118, 0.018]], 0.0022, { radial: 6 }), kit.place(kit.lathe([[0, -0.0025], [0.011, -0.0025], [0.011, 0.0025], [0, 0.0025]], { segments: 14, bevel: 0 }), { at: [0.061, y + 0.118, 0.0183], rotate: [0, -16, -90] })];
  const cap = kit.place(kit.lathe([[0, 0], [0.011, 0], [0.011, 0.007], [0.004, 0.01], [0, 0.01]], { segments: 12, bevel: 0 }), { at: [-0.047, y + 0.083, 0.02], rotate: [22, 0, 40] });
  return [tank, neck, ...crown, ...wheel, cap].map((g) => dusty(kit, kit.paint(g, { tone: -0.35, wear: 0.15, dirt: 0.3, where: (p) => 0.5 + kit.noise(p[0] * 25, p[1] * 25, p[2] * 25) * 0.6 }), 0.55));
}
/** Flamme in Ruhe, gut zwei Zentimeter hoch. Unten sitzt sie auf dem Docht. */
const flameOf = (kit: Kit): BufferGeometry => kit.place(kit.lathe([[0, -0.004], [0.0045, 0], [0.0068, 0.006], [0.0058, 0.013], [0.0026, 0.021], [0, 0.027]], { segments: 14 }), { at: [0.002, 0, 0] });

export function lampOf(spec: LampSpec): AssetDef {
  return defineAsset({
    id: spec.id,
    budget: { triangles: 12000, size: [0.27, 1.95, 0.27], tolerance: 0.05 },
    build(kit) {
      kit.ambient({ distance: 0.08, detail: 0, ground: true, wall: false });
      const wick = kit.paint(kit.tube([[0, LAMP.wick - 0.012, 0], [0, LAMP.wick + 0.016, 0], [0.003, LAMP.wick + 0.026, 0]], 0.0062, { radial: 8 }), { tone: -0.9, dirt: 0.6 });
      const iron = kit.mesh(kit.merge([...stand(kit), ...cage(kit, spec.dent)]), "gusseisen"), brass = kit.mesh(kit.merge(burner(kit)), "messing");
      return kit.group(iron, brass, kit.pivot(spec.wick, [0, 0, 0], kit.mesh(own(wick), "stoff", { castShadow: false })),
        kit.pivot(spec.flame, [0, LAMP.wick + 0.024, 0], glow(kit.mesh(flameOf(kit), "leuchten-flamme", { castShadow: false }), 0)), kit.hotspot(spec.hotspot, kit.place(kit.bevelBox(0.3, 0.42, 0.3, { bevel: 0, rim: 0 }), { at: [0, 1.75, 0] })));
    },
  });
}
