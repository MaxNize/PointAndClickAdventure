// Das große Fenster hinter der Bühne im Festsaal: Spitzbogen mit tiefer Laibung, Gewände aus Werkstein, drei Bahnen, deren Pfosten sich oben zu
// Spitzbogen kreuzen, dazwischen Bleiglas. Die mittlere Bahn bleibt frei von Pfosten: Dort liegt die Achse des Saals.
// Keine Scheibe: In ihr spiegelte sich das Himmelslicht als heller Fleck genau vor dem Stein.
// Ursprung an der Wand auf dem Boden, unter der Mitte des Fensters. Draußen ist −Z.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/index.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import { opening, WINDOW } from "../festsaal-huelle/measures.ts";
import { rim } from "../zimmer-huelle/plaster.ts";

const { half: A, sill: LOW, spring: SPRING, top: TOP, r: R, sash: Z, deep: DEEP } = WINDOW, LIGHT = (2 * A) / 3;
const wall = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, uv: "wall", painted: true } });
/** Höhe des Bogens über x */
const roofAt = (x: number) => SPRING + Math.sqrt(Math.max(0, R ** 2 - (Math.abs(x) + R - A) ** 2));

function reveal(kit: Kit): BufferGeometry {
  const g = kit.refine(rim(opening(), [0.002, -0.14, Z, -DEEP]), 0.2);
  return wall(kit.paint(g, { tone: -0.35, dirt: 0.25, where: ([, , z]) => Math.min(1, -z * 1.6) }));
}
/** Gewände aus Werksteinen, jeder anders lang, und die Fensterbank */
function jamb(kit: Kit): BufferGeometry[] {
  const random = kit.rng("gewaende-festsaal"), out: BufferGeometry[] = [], inner = opening(0.003), outer = opening(0.2), stone = (line: V2[], proud: number) => wall(kit.paint(kit.extrude(line, { depth: 0.04 + proud, bevel: 0.012, segments: 1, rim: 0 }), { tone: -0.25 + random() * 0.6, wear: 0.2 }));
  for (const s of [-1, 1]) for (let i = 0, n = 6, h = (SPRING - LOW) / n; i < n; i++) { const a = s * (A + 0.003), b = s * (A + (i % 2 ? 0.27 : 0.17) + random() * 0.02), y = LOW + i * h, line: V2[] = [[a, y + 0.004], [b, y + 0.004], [b, y + h - 0.004], [a, y + h - 0.004]]; out.push(stone(s > 0 ? line : line.reverse(), random() * 0.02)); }
  for (let i = 2; i + 2 < inner.length; i += 2) out.push(stone([inner[i]!, outer[i]!, outer[i + 1]!, outer[i + 2]!, inner[i + 2]!, inner[i + 1]!], random() * 0.02));
  const bench = kit.paint(kit.refine(kit.bevelBox(2 * A + 0.62, 0.1, 0.62, { bevel: 0.018 }), 0.25), { wear: 0.6, where: ([x]) => Math.max(0, 1 - Math.abs(x) / 0.9) });
  return [...out, wall(kit.place(bench, { at: [0, LOW - 0.05, -0.02] })), wall(kit.place(kit.bevelBox(2 * A + 0.4, 0.12, 0.14, { bevel: 0.03, segments: 1, rim: 0 }), { at: [0, LOW - 0.16, 0.06] }))];
}
/** Pfosten und ihre sich kreuzenden Bogen. Jeder Bogen hat den Halbmesser des Fensters, deshalb treffen sie den Rand im selben Winkel. */
function tracery(kit: Kit): BufferGeometry[] {
  const bar = (line: V2[], w: number, d: number) => kit.tube(line.map(([x, y]): V3 => [x, y, Z]), w, { profile: [[-w, -d], [w, -d], [w * 1.0, d * 0.4], [w * 0.45, d], [-w * 0.45, d], [-w, d * 0.4]], normal: [0, 0, 1], bend: 0 }), out: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    out.push(bar([[(s * LIGHT) / 2, LOW], [(s * LIGHT) / 2, SPRING]], 0.032, 0.055));
    // Vom Pfosten nach beiden Seiten, bis der Bogen den Rand erreicht
    for (const [from, side] of [[(s * LIGHT) / 2, s], [(s * LIGHT) / 2, -s], [-s * A, s]] as const) {
      const line: V2[] = [];
      for (let t = 0; t < 1.5; t += 0.09) { const p: V2 = [from + side * R * (1 - Math.cos(t)), SPRING + R * Math.sin(t)]; line.push(p); if (p[1] > roofAt(p[0]) - 0.02 && t > 0.05) break; }
      if (line.length > 2 && !(from === -s * A)) out.push(bar(line, 0.027, 0.05));
    }
  }
  out.push(kit.tube(opening(-0.03).map(([x, y]): V3 => [x, y, Z]), 0.04, { radial: 6, closed: true, bend: 0 }));
  return out.map((g) => wall(kit.paint(g, { tone: -0.2 })));
}
/** Bleiruten, mindestens 24 mm breit: Dünner zerfallen sie in der Standardkamera in Punkte. Die mittlere Scheibenbahn läuft durch. */
function leads(kit: Kit): BufferGeometry[] {
  const strip = (w: number, h: number, x: number, y: number, d = 0.012) => kit.place(kit.bevelBox(w, h, d, { bevel: 0, rim: 0 }), { at: [x, y, Z] }), out: BufferGeometry[] = [];
  for (const x of [-1.05, -0.75, -0.15, 0.15, 0.75, 1.05]) { const top = roofAt(x) - 0.02; out.push(strip(0.024, top - LOW, x, (top + LOW) / 2)); }
  for (let i = 1, y = LOW + 0.31; y < TOP - 0.25; i++, y += 0.31) { const half = y < SPRING ? A : Math.sqrt(Math.max(0, R ** 2 - (y - SPRING) ** 2)) - R + A, iron = i % 3 === 0; out.push(strip(2 * half - 0.02, iron ? 0.034 : 0.024, 0, y, iron ? 0.03 : 0.012)); }
  return out.map((g) => kit.paint(g, { tone: -0.3, dirt: 0.2 }));
}

export default defineAsset({
  id: "festsaal-fenster",
  budget: { triangles: 20000, size: [3.32, 4.75, 0.9], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.06, detail: 0.15, ground: false, wall: false });
    return kit.group(
      kit.mesh(reveal(kit), "putz"), kit.pivot("gewaende", [0, 0, 0], kit.mesh(wall(kit.merge(jamb(kit))), "putz")),
      kit.mesh(wall(kit.merge(tracery(kit))), "putz"), kit.mesh(kit.merge(leads(kit)), "gusseisen"),
      kit.hotspot("hotspot-fenster", kit.place(kit.bevelBox(3.3, 0.34, 0.2, { bevel: 0 }), { at: [0, LOW - 0.12, 0.16] })),
    );
  },
});
