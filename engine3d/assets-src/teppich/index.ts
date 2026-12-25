// Teppich zwischen den Betten: der Akademie so alt wie der Boden darunter. In der Mitte ist er hell gelaufen, eine Ecke steht
// hoch. Drei Rauten mit Zeichen der Alchemisten, sonst nur Borten. Ursprung: Mitte der Unterseite, lang in X.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const LONG = 2.44, WIDE = 1.08, HIGH = 0.007;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
/** Streifen um `at`, halb so breit wie `half`, Rand einen Zentimeter weich: So fein ist das Netz */
const band = (d: number, at: number, half: number) => clamp((half + 0.005 - Math.abs(d - at)) / 0.01);
/** Abstand zur nächsten Linie eines Rasters der Weite `step` */
const grid = (x: number, step: number) => Math.abs((((x / step + 0.5) % 1) + 1) % 1 - 0.5) * step;
const toEdge = (x: number, z: number) => Math.min(LONG / 2 - Math.abs(x), WIDE / 2 - Math.abs(z));

function rise(kit: Kit, x: number, z: number): number {
  const corner = Math.max(0, 1 - Math.hypot(LONG / 2 - x, WIDE / 2 - z) / 0.2), crumple = Math.exp(-(((x * 0.94 + z * 0.35 + 0.72) / 0.035) ** 2)) * clamp((z + 0.35) * 3);
  return HIGH * clamp(toEdge(x, z) / 0.008) + 0.0025 * kit.noise(x * 3, z * 3, 2) + 0.03 * corner ** 2 + 0.007 * crumple;
}

/** Raute mit Kreis, Punkt und vier Strichen, `mx` vom Mittelpunkt aus */
function medallion(mx: number, z: number, d: number): number {
  const r = Math.hypot(mx, z), rays = Math.max(band(mx, 0, 0.004), band(z, 0, 0.004)) * band(r, 0.115, 0.028);
  return Math.max(band(d, 0.25, 0.008), band(d, 0.205, 0.006), band(r, 0.075, 0.007), clamp((0.02 - r) / 0.01), rays);
}

/** Anteil des hellen und des dunklen Garns an einem Ort */
function pattern(x: number, z: number): { light: number; dark: number } {
  const edge = toEdge(x, z), along = LONG / 2 - Math.abs(x) < WIDE / 2 - Math.abs(z) ? z : x, mx = x - Math.max(-1, Math.min(1, Math.round(x / 0.68))) * 0.68, d = Math.abs(mx) * 0.72 + Math.abs(z);
  if (edge < 0.185) return { light: Math.max(band(edge, 0.05, 0.007), band(edge, 0.17, 0.007), band(edge, 0.092 + grid(along, 0.075) * 0.8, 0.008)), dark: edge < 0.165 ? 1 : 0 };
  // Zwischen den Rauten kleine Kreuze im Raster
  const small = d > 0.29 ? clamp((0.017 - grid(x, 0.09) - grid(z, 0.09)) / 0.008) : 0;
  return { light: Math.max(medallion(mx, z, d), small * 0.8), dark: d < 0.2 ? 1 : 0 };
}

function pile(kit: Kit): BufferGeometry {
  const g = cloth(128, 290, (v, u): V3 => { const x = (u - 0.5) * LONG, z = (v - 0.5) * WIDE; return [x + 0.004 * Math.sin(z * 9), rise(kit, x, z), z + 0.006 * Math.sin(x * 4)]; }, 0);
  kit.paint(g, { tone: 0.1, wear: 0.12 });
  kit.paint(g, { tone: -0.7, where: ([x, , z]) => pattern(x, z).dark });
  kit.paint(g, { tone: 0.9, wear: 0.55, where: ([x, , z]) => pattern(x, z).light });
  // Gelaufen wird von der Tür zwischen den Betten hindurch, davor bleibt man stehen
  kit.paint(g, { wear: 0.55, where: ([x, , z]) => clamp(1.15 - Math.hypot((x + 0.1) / 1.05, (z + 0.12) / 0.36)) * (0.35 + 0.9 * kit.noise(x * 7, z * 9, 4)) });
  return kit.paint(g, { dirt: 0.45, where: ([x, , z]) => clamp(kit.noise(x * 3.4, z * 4, 8) * 2.2 - 1.1) });
}

/** Fransen an den Schmalseiten, einige fehlen */
function fringe(kit: Kit): BufferGeometry[] {
  const random = kit.rng("fransen");
  return [-1, 1].flatMap((s) => Array.from({ length: 78 }, (_, i) => {
    const z = (i / 77 - 0.5) * (WIDE - 0.02), long = 0.045 + random() * 0.02, side = (random() - 0.5) * 0.026, y = rise(kit, (s * LONG) / 2, z), gone = random() < 0.08;
    return gone ? [] : [kit.tube([[s * (LONG / 2 - 0.006), y + 0.003, z], [s * (LONG / 2 + long * 0.5), y * 0.6 + 0.0035, z + side * 0.3], [s * (LONG / 2 + long), Math.max(0.0025, y * 0.4), z + side]], 0.0028, { radial: 5, taper: (t) => 1 - 0.45 * t })];
  }).flat());
}

export default defineAsset({
  id: "teppich",
  budget: { triangles: 95000, size: [2.57, 0.04, 1.09], tolerance: 0.05 },
  build(kit) {
    kit.ambient(false);
    const wool = pile(kit), ends = kit.paint(kit.merge(fringe(kit)), { tone: 0.1 });
    for (const g of [wool, ends]) g.userData.painted = true;
    return kit.group(kit.mesh(wool, "samt", { castShadow: false }), kit.mesh(ends, "papier", { castShadow: false }));
  },
});
