// Tor des Ausgangs: zwei Flügel aus Bohlen auf Querriegeln und Strebe. Der schmale linke bleibt zu, der breite rechte schlägt nach draußen auf.
// Zwei Drehpunkte sitzen ineinander an derselben Achse: `spalt` lehnt ihn an, `weit` öffnet ihn ganz. Ursprung: linke Ecke des Raums, also
// dieselben Meter wie in der Hülle.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { GATE, ROOM } from "../rampe-huelle/plan.ts";
import { own } from "../rampe-huelle/walls.ts";

const THICK = 0.055, RAIL = 0.032, GAP = 0.008, LOW = 0.015, TOP = GATE.high - 0.01, ROWS = [0.42, 1.98] as const, BOLT = 1.18;
/** Achse des rechten Flügels, an seiner äußeren Kante, damit er frei nach draußen schwingt */
export const HINGE: V3 = [GATE.to - 0.01, 0, -ROOM.wall + 0.04];
/** Tiefen: Rückseite, Mitte und Vorderseite der Bohlen, Vorderseite der Riegel */
const BACK = HINGE[2], MID = BACK + THICK / 2, FACE = BACK + THICK, FRONT = FACE + RAIL;
type Leaf = { wood: BufferGeometry[]; iron: BufferGeometry[] };

/** Eisenband vom Anschlag zur Spitze: an der Angel breit, vorn in zwei Lappen geschmiedet. `s` zeigt, wohin es läuft. */
function strap(kit: Kit, x: number, y: number, long: number, s: 1 | -1): BufferGeometry[] {
  const half: V2[] = [[0, 0.046], [0.1, 0.044], [long * 0.6, 0.032], [long - 0.12, 0.026], [long - 0.07, 0.05], [long, 0.062], [long - 0.035, 0.03], [long - 0.05, 0]], shape = [...half, ...half.slice(0, -1).reverse().map(([u, v]): V2 => [u, -v])].map(([u, v]): V2 => [s * u, v]);
  const flat = kit.place(kit.extrude(s < 0 ? shape : shape.reverse(), { depth: 0.009, bevel: 0.0025, segments: 1, rim: 0 }), { at: [x, y, FRONT - 0.001] }), nails = [0.06, 0.24, 0.45, 0.66, 0.84].map((t): V3 => [x + s * long * t, y, FRONT + 0.007]);
  return [cast(flat, { wear: 0.75, dirt: 0.35 }), kit.rivets(nails, { radius: 0.0135, segments: 8 })];
}

/** Ein Flügel von `a` bis `b`. Außen nur Bohlen, innen Querriegel, Strebe und Bänder, die an der Seite `hinge` sitzen. */
function leaf(kit: Kit, a: number, b: number, hinge: 1 | -1, seed: string): Leaf {
  const roll = kit.rng(seed), n = Math.round((b - a) / 0.19), w = (b - a) / n, mid = (a + b) / 2, wood: BufferGeometry[] = [], iron: BufferGeometry[] = [];
  const paint = (g: BufferGeometry, tone: number) => own(kit.paint(kit.paint(kit.paint(g, { tone, wear: 0.35, dirt: 0.2 }), { tone: -0.7, dirt: 0.9, wear: 0, where: ([x, y]) => Math.max(0, 1 - y / (0.3 + 0.25 * kit.noise(x * 9, y, 2))) }), { wear: 0.9, tone: 0.4, where: ([x, y]) => (hinge > 0 ? Math.max(0, 1 - Math.hypot((x - a - 0.18) / 0.34, (y - BOLT) / 0.24)) * (0.4 + 0.8 * kit.noise(x * 20, y * 12, 5)) : 0) }));
  const board = (size: V3, at: V3, tone: number, rotate: V3 = [0, 0, 0]) => wood.push(paint(kit.refine(kit.place(kit.board(...size, { bevel: 0.007, segments: 1 }), { at, rotate }), 0.8), tone));
  for (let i = 0; i < n; i++) board([w - 0.006, TOP - LOW - 0.012 * roll(), THICK - 0.012 * roll()], [a + (i + 0.5) * w, (TOP + LOW) / 2, MID + 0.004 * roll()], -0.1 + 0.6 * roll());
  // Dahinter dicht, sonst stünde Licht in den Fugen
  wood.push(own(kit.paint(kit.place(kit.bevelBox(b - a - 0.01, TOP - LOW - 0.02, 0.01, { bevel: 0 }), { at: [mid, (TOP + LOW) / 2, BACK + 0.018] }), { tone: -1 })));
  for (const y of ROWS) { board([b - a - 0.03, 0.17, RAIL], [mid, y, FACE + RAIL / 2 - 0.003], 0.15); iron.push(...strap(kit, hinge > 0 ? b - 0.005 : a + 0.005, y, (b - a) * 0.86, hinge > 0 ? -1 : 1)); }
  // Strebe von unten an der Angel nach oben zum Schloss
  const run = b - a - 0.18, rise = ROWS[1] - ROWS[0] - 0.19; board([Math.hypot(run, rise) - 0.05, 0.14, RAIL - 0.006], [mid, (ROWS[0] + ROWS[1]) / 2, FACE + RAIL / 2 - 0.005], 0, [0, 0, (hinge > 0 ? -1 : 1) * Math.atan2(rise, run) * (180 / Math.PI)]);
  iron.push(kit.rivets(Array.from({ length: n }, (_, i) => ROWS.flatMap((y) => [-0.068, 0.068].map((d): V3 => [a + (i + 0.5) * w, y + d, FRONT - 0.004]))).flat(), { radius: 0.0085, segments: 6 }));
  return { wood, iron };
}

/** Schubriegel auf dem breiten Flügel mit zwei Führungen und Knauf, daneben ein Ring zum Ziehen */
function bolt(kit: Kit): BufferGeometry[] {
  const x0 = GATE.split + 0.035, z = FRONT + 0.026, bar = kit.place(kit.bevelBox(0.56, 0.058, 0.034, { bevel: 0.007, segments: 1, rim: 0 }), { at: [x0 + 0.28, BOLT, z] });
  const guide = (x: number) => [kit.place(kit.bevelBox(0.05, 0.13, 0.066, { bevel: 0.006, segments: 1, rim: 0 }), { at: [x, BOLT, FACE + 0.034] }), kit.rivets([-0.05, 0.05].map((d): V3 => [x, BOLT + d, FACE + 0.066]), { radius: 0.008, segments: 6 })];
  const pull = kit.place(kit.tube(kit.circle(0.068, 22).map(([x, y]): V3 => [x, y, 0]), 0.0095, { closed: true, radial: 7 }), { at: [x0 + 0.2, BOLT - 0.27, FACE + 0.018], rotate: [-8, 0, 0] }), eye = kit.place(kit.lathe([[0, 0], [0.034, 0], [0.03, 0.01], [0.014, 0.014], [0.012, 0.03], [0, 0.033]], { segments: 12, bevel: 0 }), { at: [x0 + 0.2, BOLT - 0.2, FACE], rotate: [90, 0, 0] });
  return [cast(bar, { wear: 0.9, dirt: 0.2 }), ...guide(x0 + 0.1), ...guide(x0 + 0.44), cast(kit.place(kit.bevelBox(0.028, 0.085, 0.028, { bevel: 0.008, segments: 1, rim: 0 }), { at: [x0 + 0.28, BOLT + 0.05, z + 0.012] }), { wear: 0.9 }), cast(pull, { wear: 0.8 }), cast(eye, { wear: 0.6 }), kit.place(kit.bevelBox(0.3, 0.2, 0.022, { bevel: 0.004, segments: 1, rim: 0 }), { at: [x0 + 0.27, BOLT, FACE + 0.008] })];
}

export default defineAsset({
  id: "rampe-tor",
  budget: { triangles: 22000, size: [2, 2.5, 0.2], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ growth: 0.1, distance: 0.18, detail: 0.3, ground: false, wall: false });
    const fixed = leaf(kit, GATE.from + 0.01, GATE.split - GAP / 2, -1, "fluegel-links"), wing = leaf(kit, GATE.split + GAP / 2, HINGE[0], 1, "fluegel-rechts");
    const local = (g: BufferGeometry) => own(kit.place(g, { at: [-HINGE[0], -HINGE[1], -HINGE[2]] }));
    // Schließblech am linken Flügel, dort greift der Riegel ein
    fixed.iron.push(cast(kit.place(kit.bevelBox(0.07, 0.15, 0.07, { bevel: 0.006, segments: 1, rim: 0 }), { at: [GATE.split - 0.045, BOLT, FACE + 0.03] }), { wear: 0.6, dirt: 0.3 }));
    return kit.group(
      kit.mesh(kit.merge(fixed.wood), "holz"), kit.mesh(kit.merge(fixed.iron), "nietenstahl"),
      kit.pivot("rampe-tor-spalt", HINGE, kit.pivot("rampe-tor-weit", [0, 0, 0], kit.mesh(kit.merge(wing.wood.map(local)), "holz"), kit.mesh(kit.merge([...wing.iron, ...bolt(kit)].map(local)), "nietenstahl"))),
      kit.hotspot("hotspot-tor", kit.place(kit.bevelBox(GATE.to - GATE.from, GATE.high, 0.16, { bevel: 0 }), { at: [(GATE.from + GATE.to) / 2, GATE.high / 2, -0.14] })),
    );
  },
});
