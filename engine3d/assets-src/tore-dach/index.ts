// Dächer der Akademie hinter der Hofmauer: links ein langer Flügel mit Schornsteinen, davor ein runder Turm mit spitzem Dach. Gebaut ist nur,
// was über der Mauer steht (`BASE`). Weiter unten sähe man es durchs offene Tor, wo das Tal liegt.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit, type V3 } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";
import { clamp, ease } from "../tore-schnee/heights.ts";
import { smooth } from "../tore-schnee/drift.ts";

/** Unterkante: aus der Standardkamera liegt sie hinter dem Schnee der Mauerkrone, durchs offene Tor über dem Bildrand */
const BASE = 5.7;
/** Flügel: von bis in x, Traufe vorn und First (z, y) */
const WING = { x0: -9.5, x1: 1.35, eave: [-6.1, BASE], ridge: [-7.9, 7.22] } as const;
export const TOWER = { x: 2.1, z: -7.2, r: 0.78, eave: 6.36, tip: 7.92, over: 0.17 } as const;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
type At = (u: number, v: number) => V3;
const index = (nu: number, nv: number): number[] => Array.from({ length: nu * nv }, (_, j) => { const a = Math.floor(j / nu) * (nu + 1) + (j % nu), b = a + nu + 1; return [a, b, b + 1, a, b + 1, a + 1]; }).flat();
const points = (nu: number, nv: number, at: At): V3[] => Array.from({ length: (nu + 1) * (nv + 1) }, (_, j) => at((j % (nu + 1)) / nu, Math.floor(j / (nu + 1)) / nv));
const sheet = (nu: number, nv: number, at: At): BufferGeometry => { const p = points(nu, nv, at); return finish({ points: p.flat(), index: index(nu, nv), uv: index(nu, nv).flatMap((i) => [p[i]![0], p[i]![1]]) }); };
const SHADE = "#46547f", LIGHT = "#8290bb";
/**
 * Schnee auf einer Fläche: `thick` unter null heißt, er ist dort abgerutscht. Er ist gemalt (`bild`), denn die Messpunkte des gebackenen Lichts
 * enden an der Hofmauer, dahinter bliebe `wasser-schnee` schwarz.
 */
function snow(kit: Kit, nu: number, nv: number, at: (u: number, v: number, high: number) => V3, thick: (u: number, v: number) => number): BufferGeometry {
  const deep = (u: number, v: number) => Math.max(-0.03, thick(u, v)), all = points(nu, nv, (u, v) => at(u, v, deep(u, v)).map(Math.fround) as unknown as V3);
  const g = smooth(all, all.flatMap(() => [1, 1, 1, 1]), index(nu, nv)), n = g.getAttribute("normal"), byPlace = new Map(all.map((p, j) => [p.map((c) => c.toFixed(3)).join(), j]));
  // Hell ist, was zum Himmel zeigt, nach links und wo er dünn wird, liegt Schatten.
  const lit = (p: readonly number[]) => { const j = byPlace.get(p.map((c) => c.toFixed(3)).join()) ?? 0, t = deep((j % (nu + 1)) / nu, Math.floor(j / (nu + 1)) / nv); return clamp(0.1 + 0.75 * n.getY(j) ** 2 + 0.35 * n.getX(j) + 0.5 * (kit.noise(p[0]! * 1.7, p[1]! * 3, p[2]! * 1.7, 4) - 0.5)) * ease(-0.01, 0.07, t); };
  g.deleteAttribute("color");
  return own(kit.paintColor(kit.paintColor(g, SHADE), LIGHT, { where: lit }));
}

/** Dach des Flügels, oben am First beginnend: `u` nach rechts, `v` hinab zur Traufe */
const slope = (from: number, to: number) => (u: number, v: number, high = 0): V3 => { const { eave, ridge } = WING, [dz, dy] = [eave[0] - ridge[0], eave[1] - ridge[1]], l = Math.hypot(dz, dy); return [from + (to - from) * u, ridge[1] + dy * v + (high * dz) / l, ridge[0] + dz * v - (high * dy) / l]; };
function wing(kit: Kit): { dark: BufferGeometry[]; white: BufferGeometry[] } {
  const { x0, x1, ridge, eave } = WING, roll = kit.rng("schornstein"), dark: BufferGeometry[] = [], white: BufferGeometry[] = [];
  dark.push(sheet(40, 10, slope(x0, x1)));
  // Giebel nach rechts, sein Rand steht über das Dach hinaus.
  dark.push(kit.place(kit.extrude([[eave[0] - 0.05, eave[1]], [ridge[0], ridge[1] + 0.1], [2 * ridge[0] - eave[0], eave[1]]], { depth: 0.2, bevel: 0.01, rim: 0 }), { at: [x1 + 0.1, 0, 0], rotate: [0, -90, 0] }));
  for (const [x, w, y] of [[-2.35, 0.62, 7.78], [-0.35, 0.46, 7.6]] as const) {
    dark.push(kit.place(kit.bevelBox(w, y - 6.5, 0.5, { bevel: 0.012, rim: 0 }), { at: [x, (y + 6.5) / 2, ridge[0] + 0.25] }), kit.place(kit.bevelBox(w + 0.12, 0.09, 0.62, { bevel: 0.012, rim: 0 }), { at: [x, y, ridge[0] + 0.25] }));
    const seed = 9 * roll(); white.push(snow(kit, 14, 8, (u, v, h) => [x + (u - 0.5) * (w + 0.1), y + 0.045 + h, ridge[0] - 0.05 + 0.6 * v], (u, v) => 0.13 * (1 - Math.abs(2 * u - 1) ** 4) ** 0.5 * (1 - Math.abs(2 * v - 1) ** 4) ** 0.5 * (0.7 + 0.6 * kit.noise(u * 2 + seed, v * 2, 1, 3)) - 0.02));
  }
  const at = slope(x0, x1);
  white.push(snow(kit, 200, 34, (u, v, h) => { const p = at(u, Math.max(0, v - 0.06), h); return v < 0.06 ? [p[0], p[1] - 0.02 * (0.06 - v), p[2] - (0.06 - v) * 3] : p; }, (u, v) => {
    // Links ist er unten in Zungen abgerutscht, am First liegt eine Wechte.
    const x = x0 + (x1 - x0) * u, slid = ease(0.42, 0.66, kit.noise(x * 0.75, v * 1.1, 3, 6)) * ease(0.25, 0.7, v) * ease(0.4, -1.2, x);
    return 0.12 + 0.07 * (kit.noise(x * 1.1, v * 3, 5, 4) - 0.4) + 0.06 * Math.exp(-((v / 0.09) ** 2)) - 0.24 * slid;
  }));
  return { dark, white };
}

function tower(kit: Kit): { dark: BufferGeometry[]; white: BufferGeometry[]; lit: BufferGeometry[] } {
  const { x, z, r, eave, tip, over } = TOWER, turn = (radius: number, y: number, u: number): V3 => { const a = -Math.PI * 2 * u; return [x + radius * Math.cos(a), y, z + radius * Math.sin(a)]; };
  /** Kegel mit leicht geschwungenem Mantel, `v` von der Spitze zur Traufe */
  const cone = (u: number, v: number, high = 0): V3 => turn((r + over) * v ** 1.12 + high * 0.85, tip - (tip - eave) * v + high * 0.5, u);
  const dark = [sheet(40, 3, (u, v) => turn(r, eave + 0.02 - (eave + 0.02 - BASE) * v, u)), sheet(40, 12, cone), kit.place(kit.lathe([[r - 0.02, 0], [r + 0.08, 0], [r + 0.08, 0.1], [r - 0.02, 0.1]], { segments: 40, bevel: 0.01 }), { at: [x, eave - 0.12, z] }), kit.place(kit.lathe([[0, 0], [0.03, 0], [0.03, 0.3], [0.07, 0.34], [0, 0.46]], { segments: 10, bevel: 0 }), { at: [x, tip - 0.08, z] })];
  const thick = (u: number, v: number) => { const c = [Math.cos(2 * Math.PI * u), Math.sin(2 * Math.PI * u)] as const, low = kit.noise(c[0] * 1.6 + 4, c[1] * 1.6, 2, 5); return 0.075 + 0.05 * low - 0.2 * ease(0.62 + 0.5 * (low - 0.4), 0.86 + 0.5 * (low - 0.4), v) + 0.03 * kit.noise(c[0] * 4, v * 6, c[1] * 4, 3); };
  // Schmale Fenster zum Hof, eins ist hell: Dort wohnt jemand.
  const pane = (a: number) => kit.place(kit.bevelBox(0.15, 0.34, 0.05, { bevel: 0.005, rim: 0 }), { at: [x + (r - 0.012) * Math.sin(a), 6.05, z + (r - 0.012) * Math.cos(a)], rotate: [0, (a * 180) / Math.PI, 0] });
  return { dark: [...dark, pane(-0.62)], white: [snow(kit, 72, 30, (u, v, h) => cone(u, Math.max(0.004, v), h * clamp(v * 9)), thick)], lit: [pane(0.3)] };
}

export default defineAsset({
  id: "tore-dach",
  budget: { triangles: 40000, size: [12.5, 2.7, 3.6], tolerance: 0.5 },
  build(kit) {
    kit.ambient(false);
    const a = wing(kit), b = tower(kit), cover = kit.mesh(kit.merge(...a.white, ...b.white), "bild", { castShadow: false });
    return kit.group(kit.mesh(own(kit.merge(...[...a.dark, ...b.dark].map((g) => kit.paint(kit.refine(g, 0.6), { tone: -1, dirt: 0.5 })))), "putz", { castShadow: false }), kit.mesh(kit.merge(...b.lit), "leuchten-kupfer", { castShadow: false }), kit.part("dach-schnee", cover));
  },
});
