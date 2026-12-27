// Kalte Öllampe auf einem Ständer, im Magazin zweimal: gedrehter Fuß, offener Käfig mit Blechdach, darin Tank, Brenner und Docht. Das
// Glas fehlt längst. Am Docht hängt ein Zettel. Der Docht ist ein eigener Knoten. Ursprung: Mitte der Standfläche, Schauseite +Z.
import type { BufferGeometry } from "three";
import { cast, nuts } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { sheet } from "../kit/ink.ts";
import { handwritten } from "../kit/signs.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { AssetDef, Kit } from "../kit/types.ts";

/** Höhen in Metern: Teller unter dem Tank, Austritt des Dochts, Dachrand */
export const LAMP = { plate: 1.575, wick: 1.728, roof: 1.865, half: 0.088 } as const;
export type LampSpec = { id: string; hotspot: string; wick: string; /** Zeilen auf dem Zettel */ note: readonly string[]; /** Größe des Zettels */ paper: V2; /** Schieflage von Zettel und Dach in Grad */ tilt: number; dent: number };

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
/** Zettel am Faden: ein Loch oben, die Ecken rollen sich */
function note(kit: Kit, { note: lines, paper: [w, h], tilt, id }: LampSpec): { paper: BufferGeometry[]; ink: BufferGeometry[] } {
  const card = sheet(w, h, 0.0008, 16, 10), size = 0.0185, step = 0.036, curl = (x: number, y: number) => 0.012 * (2 * Math.abs(x) / w) ** 3 * (0.4 + (0.5 - y / h) * 0.9) + 0.002 * Math.sin(x * 40 + y * 25);
  const write = lines.map((text, i) => handwritten(kit, { text, at: [0, (lines.length - 1) * step * 0.5 - i * step - size * 0.62], size }, 0.001, 0.0013));
  const hang = (g: BufferGeometry): BufferGeometry => { const bent = kit.deform(g, (p) => { p.z += curl(p.x, p.y); }); return own(kit.place(kit.place(bent, { at: [0, -h / 2 - 0.008, 0] }), { at: [0, LAMP.wick - 0.012, 0.128], rotate: [-4, 0, tilt] })); };
  const thread = kit.tube([[0, LAMP.wick + 0.012, 0], [0.002, LAMP.wick + 0.016, 0.012], [0.004, LAMP.wick + 0.004, 0.09], [0, LAMP.wick - 0.024, 0.1295], [0, LAMP.wick - 0.03, 0.1285]], 0.0011, { radial: 5 });
  const knot = kit.place(kit.lathe([[0, -0.003], [0.0105, -0.002], [0.0105, 0.002], [0, 0.003]], { segments: 10, bevel: 0 }), { at: [0, LAMP.wick + 0.012, 0] });
  kit.paint(card, { tone: 0.1, dirt: 0.05 }); kit.paint(card, { tone: -0.2, dirt: 0.25, where: ([x, y]) => Math.max(0, Math.max(Math.abs(x) / w, Math.abs(y) / h) * 2 - 0.86) * 3 * kit.noise(x * 60, y * 60, id.length) });
  return { paper: [hang(card), own(kit.paint(thread, { tone: 0.2 })), own(kit.paint(knot, { tone: 0.1 }))], ink: write.map(hang) };
}

export function lampOf(spec: LampSpec): AssetDef {
  return defineAsset({
    id: spec.id,
    budget: { triangles: 12000, size: [0.27, 1.95, 0.27], tolerance: 0.05 },
    build(kit) {
      kit.ambient({ distance: 0.08, detail: 0, ground: true, wall: false });
      const { paper, ink } = note(kit, spec), wick = kit.paint(kit.tube([[0, LAMP.wick - 0.012, 0], [0, LAMP.wick + 0.016, 0], [0.003, LAMP.wick + 0.026, 0]], 0.0062, { radial: 8 }), { tone: -0.9, dirt: 0.6 });
      const iron = kit.mesh(kit.merge([...stand(kit), ...cage(kit, spec.dent)]), "gusseisen"), brass = kit.mesh(kit.merge(burner(kit)), "messing"), light = [kit.mesh(kit.merge(paper), "papier"), kit.mesh(kit.merge(ink), "tafel")];
      for (const mesh of light) mesh.userData.castShadow = false;
      return kit.group(iron, brass, ...light, kit.pivot(spec.wick, [0, 0, 0], kit.mesh(own(wick), "stoff", { castShadow: false })), kit.hotspot(spec.hotspot, kit.place(kit.bevelBox(0.3, 0.42, 0.3, { bevel: 0, rim: 0 }), { at: [0, 1.75, 0] })));
    },
  });
}
