// Zwei Hefte auf dem Grund des Beckens: eins zugeschlagen, eins aufgeschlagen darüber, durchweicht und voll Schlamm. Kein Wort ist lesbar.
// Eine Ecke Papier ragt höher als der Rest, sie kommt schon beim dritten Pegel heraus. Ursprung: auf dem Boden des Raums bei 4,2 / 1,95 m.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { noise } from "../kit/paint.ts";
import { scrawl } from "../kit/scrawl.ts";
import type { Kit } from "../kit/types.ts";
import type { V3 } from "../kit/solid.ts";
import { block, film } from "../kellerraum-becken/block.ts";
import { GROUND } from "../kellerraum-becken/levels.ts";
import { MUD, muddy } from "../kellerraum-becken/mud.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";

const W = 0.185, D = 0.128, THICK = 0.024;
/** Nach hinten gerückt: Über die Vorderwand sieht man sonst nur ihre hintere Hälfte */
const BACK = -0.09;
/** Oberseite des aufgeschlagenen Hefts: zum Falz hinunter, gewellt vom Wasser */
const page = (x: number, z: number): number => {
  const t = Math.min(1, Math.abs(x) / W), belly = THICK * (0.25 + 0.95 * Math.sin(Math.min(1, t * 1.7) * 1.57) - 0.42 * t * t), swell = (noise(x * 13, 0, z * 19, x > 0 ? 3 : 4) - 0.5) * 0.013 * t;
  return belly + swell + 0.011 * Math.max(0, t - 0.8) * (noise(z * 23, 0, 0, 5) - 0.2) * 5;
};
const soaked = (kit: Kit, g: BufferGeometry, tone: number, edge: (p: V3) => number) => {
  kit.paint(g, { tone, dirt: 0.25 });
  kit.paint(g, { dirt: 0.95, tone: tone - 0.5, where: (p) => Math.max(edge(p), noise(p[0] * 21, p[1] * 21, p[2] * 21, 8) * 1.5 - 0.75) });
  return own(g);
};
/** Aufgeschlagenes Heft, Falz entlang Z, Unterkante bei 0 */
function open(kit: Kit) {
  const leaves = block([-W, 0, -D], [W, 1, D], { cell: [0.0125, 0.5, 0.0145], r: 0.0008, skip: ["-y"], shape: ([x, y, z]) => [x * (1 - 0.03 * (1 - y)), 0.003 + y * page(x, z), z * (1 - 0.02 * (1 - y))] });
  const back = block([-W - 0.007, 0, -D - 0.006], [W + 0.007, 0.003, D + 0.006], { cell: [0.06, 0.01, 0.06], r: 0.001 });
  const lines = [-1, 1].flatMap((s) => Array.from({ length: 5 }, (_, i) => scrawl(kit, `zeile-${s}-${i}`, W * (i === 4 ? 0.3 : 0.66), 0.0052).map((g) => kit.place(g, { at: [s > 0 ? 0.03 : -W + 0.022, 0, -D + 0.04 + i * 0.041], rotate: [-90, 0, 0] })))).flat();
  // Tinte folgt der gewellten Seite, dünn und verlaufen
  const ink = kit.deform(kit.merge(lines), (p) => { p.y = 0.0042 + page(p.x, p.z) + p.y * 0.3; });
  const mud = muddy(film([-W, W], [-D, D], 0.0125, (x, z) => 0.003 + page(x, z), (x, z) => (noise(x * 11 + 3, 0, z * 11, 12) - 0.5) * 0.045 + 0.012 * Math.max(0, Math.abs(x) / W - 0.75) * 4), -0.6);
  return { paper: soaked(kit, leaves, 0.25, ([x, , z]) => Math.max(0, Math.abs(x) / W - 0.8) * 4 + Math.max(0, Math.abs(z) / D - 0.82) * 4 + 1.1 * Math.exp(-((x / 0.011) ** 2))), back, ink, mud };
}
/** Zugeschlagenes Heft, die Deckel klaffen, weil das Papier gequollen ist */
function shut(kit: Kit) {
  const w = 0.095, d = 0.13, gape = (x: number, z: number) => 0.034 + 0.012 * ((x + w) / (2 * w)) + (noise(x * 14, 1, z * 14, 6) - 0.5) * 0.007;
  const cover = (low: boolean) => block([-w, 0, -d], [w, 0.0028, d], { cell: [0.022, 0.01, 0.022], r: 0.001, shape: ([x, y, z]) => [x, (low ? 0 : gape(x, z)) + y, z] });
  const leaves = block([-w + 0.004, 0, -d + 0.004], [w - 0.003, 1, d - 0.004], { cell: [0.03, 0.14, 0.03], r: 0.0006, skip: ["-y", "+y"], shape: ([x, y, z]) => [x + (noise(y * 40, 0, z * 9, 7) - 0.5) * 0.005, 0.002 + y * gape(x, z), z + (noise(y * 40, x * 9, 0, 9) - 0.5) * 0.004] });
  const mud = muddy(film([-w, w], [-d, d], 0.0135, (x, z) => gape(x, z) + 0.0028, (x, z) => (noise(x * 13, 0, z * 13, 31) - 0.5) * 0.055), -0.6);
  return { covers: kit.merge(cover(true), cover(false), block([-w - 0.002, 0, -d], [-w + 0.002, 0.034, d], { cell: [0.01, 0.02, 0.05], r: 0.001 })), paper: soaked(kit, leaves, 0.05, () => 0.5), mud };
}

export default defineAsset({
  id: "kellerraum-hefte",
  budget: { triangles: 16000, size: [0.5, 0.27, 0.36], tolerance: 0.07 },
  build(kit) {
    kit.ambient({ distance: 0.07, growth: 0.03, ground: false, wall: false });
    const upper = open(kit), lower = shut(kit), on = (g: BufferGeometry) => kit.place(g, { at: [-0.055, GROUND + 0.046, BACK + 0.012], rotate: [-3, -14, 4] }), under = (g: BufferGeometry) => kit.place(g, { at: [0.12, GROUND + 0.004, BACK - 0.02], rotate: [0, 22, 0] });
    const hide = (g: BufferGeometry) => own(kit.paint(kit.paint(g, { tone: -0.1, wear: 0.15, dirt: 0.4 }), { tone: -0.6, dirt: 0.9, where: ([x, y, z]) => noise(x * 16, y * 16, z * 16, 14) * 1.4 - 0.5 }));
    // Loses Blatt, das an der hinteren Heftecke aufrecht steckt. Nur seine Spitze ist höher als die Hefte.
    const tip = block([0, 0, 0], [0.12, 0.2, 0.0012], { cell: [0.012, 0.014, 0.01], r: 0.0003, shape: ([x, y, z]) => [x, Math.min(y, 0.2 - Math.max(0, x - 0.02) * 1.35), z + 0.02 * Math.sin(x * 21) * (y / 0.2) - 0.09 * (y / 0.2) ** 2] });
    const corner = soaked(kit, kit.place(tip, { at: [0.02, GROUND + 0.03, BACK - 0.02], rotate: [0, -24, 4] }), 0.35, ([, y]) => 1 - Math.min(1, Math.max(0, (y - 0.12) / 0.11)));
    return kit.group(
      kit.pivot("papierecke", [0, 0, 0], kit.mesh(corner, "papier")),
      kit.part("hefte", kit.mesh(kit.merge(on(upper.paper), under(lower.paper)), "papier"), kit.mesh(kit.merge(hide(on(upper.back)), hide(under(lower.covers))), "leder"), kit.mesh(on(upper.ink), "tafel", { castShadow: false }), kit.mesh(kit.merge(on(upper.mud), under(lower.mud)), MUD),
        // Reicht über den Rand des Beckens: Der verdeckt die Hefte aus der nahen Ansicht, und sie wären nicht zu treffen.
        kit.hotspot("hotspot-hefte", kit.place(kit.bevelBox(0.52, 0.92, 0.38, { bevel: 0 }), { at: [0, GROUND + 0.46, BACK] }))),
    );
  },
});
