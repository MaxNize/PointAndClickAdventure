// Das Wappen über dem Schreibtisch von Ordo Cera: ein Schild aus Eisen mit dunkler Emaille, das Motiv aus `kit/crest.ts` darauf in Silber.
// Kein Gold, dasselbe Zeichen steht auf Tellern. Ursprung: Mitte der Unterkante, Rücken an der Wand 7 cm dahinter.
import type { BufferGeometry } from "three";
import { crest } from "../kit/crest.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { smoothOutline } from "../nachttisch/kleinteile.ts";

const WALL = -0.07, HIGH = 0.9, FIELD = -0.004;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Rechte Hälfte des Schilds von der Spitze zur Schulter, oben gerade mit gebrochener Ecke */
const HALF: V2[] = [...smoothOutline([[0, 0], [0.13, 0.075], [0.27, 0.215], [0.36, 0.41], [0.385, 0.62], [0.385, 0.8]], 12), [0.385, 0.86], [0.345, HIGH]];
const shield = (by: number): V2[] => { const line = [...HALF, ...[...HALF].reverse().slice(0, -1).map(([x, y]): V2 => [-x, y])], k = 1 - by / 0.385, m = HIGH / 2 + 0.05; return line.map(([x, y]): V2 => [x * k, m + (y - m) * (1 - by / 0.45)]); };

/** Eisenrand mit Hohlkehle und Nieten, alle 11 cm eine */
function rim(kit: Kit): BufferGeometry[] {
  const band = (outer: number, inner: number, from: number, deep: number, bevel: number) => kit.place(kit.extrude({ outline: shield(outer), holes: [shield(inner)] }, { depth: deep, bevel, segments: 2, rim: 0 }), { at: [0, 0, from] });
  const line = shield(0.019), spots: V3[] = [];
  let since = 0.11;
  line.forEach(([x, y], i) => { const [a, b] = line[(i + line.length - 1) % line.length]!; since += Math.hypot(x - a, y - b); if (since >= 0.105) { spots.push([x, y, 0.0125]); since = 0; } });
  return [band(0, 0.038, -0.02, 0.032, 0.004), band(0.032, 0.05, -0.02, 0.024, 0.003), kit.rivets(spots, { radius: 0.0065, height: 0.004, segments: 8, up: [0, 0, 1] })];
}
/** Emaille, zur Mitte leicht gewölbt. Am Rand ist sie an zwei Stellen abgeplatzt. */
function enamel(kit: Kit): BufferGeometry {
  const plate = kit.deform(kit.refine(kit.place(kit.extrude(shield(0.045), { depth: 0.012, bevel: 0, rim: 0 }), { at: [0, 0, FIELD - 0.012] }), 0.1), (p) => { if (p.z > FIELD - 0.006) p.z += 0.008 * Math.max(0, 1 - Math.hypot(p.x / 0.36, (p.y - 0.52) / 0.5) ** 2); });
  return own(kit.paint(kit.paint(plate, { tone: -0.4, dirt: 0.05 }), { dirt: 0.7, tone: -1, where: ([x, y]) => 0.8 * Math.max(0, kit.noise(x * 9, y * 9, 4) - 0.6) * 2 }));
}

export default defineAsset({
  id: "buero-wappen",
  budget: { triangles: 7000, size: [0.78, 0.91, 0.1], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.06, growth: 0.03, detail: 0.03, ground: false, wall: false });
    const sign = crest(kit, { high: 0.56, deep: 0.018 }).map((g) => kit.place(g, { at: [0, 0.53, FIELD + 0.003] }));
    const board = kit.place(kit.extrude(shield(0.03), { depth: 0.045, bevel: 0.004, segments: 1, rim: 0 }), { at: [0, 0, WALL + 0.002] });
    return kit.group(
      kit.mesh(own(kit.merge(rim(kit).map((g) => kit.paintWear(kit.paint(g, { tone: 0.35 }), { amount: 0.8, dirt: 0.5, radius: 0.012 })))), "gusseisen"),
      kit.mesh(enamel(kit), "tafel"), kit.mesh(own(kit.paint(board, { tone: -0.4 })), "holz-dunkel"),
      kit.mesh(own(kit.merge(sign.map((g) => kit.paintWear(g, { amount: 0.5, dirt: 0.7, radius: 0.012 })))), "stahl-blank"),
      kit.hotspot("hotspot-wappen", kit.place(kit.bevelBox(0.8, 0.9, 0.06, { bevel: 0, rim: 0 }), { at: [0, 0.45, 0] })),
    );
  },
});
