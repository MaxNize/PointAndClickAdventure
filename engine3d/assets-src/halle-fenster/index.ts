// Das große Bogenfenster der Halle: drei Lichter zwischen Steinpfosten, Milchglas in Bleiruten, tiefe Laibung.
// Milchglas statt gemalter Aussicht: Die Scheiben sind heller Kalk auf `stein`, gebackene Lampen davor machen sie hell. So färbt jede
// Farbwelt sie von selbst. Sie werfen keinen Schatten, die Sonne scheint hindurch, Pfosten und Ruten zeichnen sich ab.
// Ursprung: Fenstermitte am Boden, z = 0 ist die Wand, draußen ist −Z.
import type { BufferGeometry } from "three";
import { arch, WINDOW } from "../halle-huelle/measures.ts";
import { surround } from "../halle-huelle/stonework.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { rim } from "../zimmer-huelle/plaster.ts";

const { half: R, sill: SILL, spring: SPRING, depth: DEPTH, pane: PLANE } = WINDOW, POST = 0.42, THICK = 0.1, RUNG = 0.29;
/** Höhe der Öffnung an der Stelle x */
const reach = (x: number, r = R): number => SPRING + Math.sqrt(Math.max(0, r * r - x * x));

/** Laibung im Ton der Wand, nach draußen heller vom Licht gebleicht */
const reveal = (kit: Kit): BufferGeometry => Object.assign(kit.paint(kit.refine(rim(arch(R, SPRING), [0.002, -0.12, PLANE, -DEPTH]), 0.16), { tone: 0.95, dirt: 0.1 }), { userData: { painted: true, uv: "wall" } });
/** Scheiben, jede ein eigener Ton, an den Ruten Schmutz. Ein Raster aus Rauten wäre zu fein, Rechtecke bleiben ruhig. */
function panes(kit: Kit): BufferGeometry[] {
  const random = kit.rng("halle-scheiben"), out: BufferGeometry[] = [], columns = 12, w = (2 * R) / columns, rows = Math.ceil((SPRING + R) / RUNG);
  for (let i = 0; i < columns; i++) for (let k = 0; k < rows; k++) {
    const x0 = -R + i * w, x1 = x0 + w, y0 = k * RUNG, steps = [0, 0.5, 1].map((t): V2 => { const x = x0 + (x1 - x0) * t; return [x, Math.min(y0 + RUNG, reach(x) + 0.02)]; });
    if (Math.max(...steps.map(([, y]) => y)) - y0 < 0.03) continue;
    const g = kit.refine(kit.extrude([[x0, y0], [x1, y0], ...[...steps].reverse().map(([x, y]): V2 => [x, Math.max(y, y0 + 0.004)])], { depth: 0.006, bevel: 0, rim: 0 }), 0.17), tone = 0.55 + random() * 0.45;
    kit.paint(g, { tone, dirt: 1 });
    kit.paint(g, { tone: 0.1, dirt: 0.85, where: ([x, y]) => Math.max(0, 1 - Math.min(x - x0, x1 - x, y - y0, y0 + RUNG - y) / 0.03) * 0.6 + Math.max(0, 0.4 - y / 0.5) });
    out.push(kit.place(g, { at: [0, 0, PLANE - 0.02], rotate: [(random() - 0.5) * 0.5, 0, 0] }));
  }
  return out;
}
/** Ruten und Querstangen aus Eisen */
function leads(kit: Kit): BufferGeometry[] {
  const bar = (a: V2, b: V2, r: number) => kit.paint(kit.tube([[...a, PLANE], [...b, PLANE]] as V3[], r, { radial: 4 }), { tone: -0.4 }), out: BufferGeometry[] = [], columns = 12, w = (2 * R) / columns;
  for (let i = 1; i < columns; i++) { const x = -R + i * w; if (Math.abs(Math.abs(x) - POST) > 0.05) out.push(bar([x, 0], [x, reach(x)], 0.006)); }
  for (let y = RUNG, k = 1; y < SPRING + R - 0.05; y += RUNG, k++) { const x = y <= SPRING ? R : Math.sqrt(Math.max(0, R * R - (y - SPRING) ** 2)); out.push(bar([-x, y], [x, y], k % 2 ? 0.006 : 0.011)); }
  return out;
}
/** Zwei Steinpfosten, die sich über dem Kämpfer zu drei Spitzbögen verzweigen, und ein Rahmen in der Laibung */
function tracery(kit: Kit): BufferGeometry[] {
  const at = PLANE + 0.01, random = kit.rng("halle-masswerk"), lime = (g: BufferGeometry) => kit.paint(g, { tone: random() * 0.3, dirt: 0.85, wear: 0.25 });
  const frame = lime(kit.place(kit.extrude({ outline: arch(R, SPRING, 0.004), holes: [arch(R - 0.07, SPRING, 0, 0.07).reverse()] }, { depth: 0.13, bevel: 0.014, segments: 1, rim: 0 }), { at: [0, 0, at - 0.065] }));
  const post = (x: number, y0: number, y1: number) => lime(kit.place(kit.bevelBox(THICK, y1 - y0, 0.15, { bevel: 0.025, segments: 1, rim: 0 }), { at: [x, (y0 + y1) / 2, at] }));
  // Bogenrippe als Streifen zwischen zwei Kreisbögen
  const curve = (cx: number, r: number, from: number, to: number): BufferGeometry => { const line = (radius: number) => Array.from({ length: 13 }, (_, i): V2 => { const a = from + ((to - from) * i) / 12; return [cx + Math.cos(a) * radius, SPRING + Math.sin(a) * radius]; }); return lime(kit.place(kit.extrude([...line(r + 0.03), ...line(r - 0.03).reverse()], { depth: 0.11, bevel: 0.012, segments: 1, rim: 0 }), { at: [0, 0, at - 0.055] })); };
  const lancet = (cx: number, h: number) => { const r = 2 * h, end = Math.PI / 3; return [curve(cx - h, r, 0, end), curve(cx + h, r, Math.PI, Math.PI - end)]; };
  const side = (R + POST) / 2, narrow = (R - POST) / 2;
  return [frame, ...[-1, 1].flatMap((s) => [...Array.from({ length: 2 }, (_, i) => post(s * POST, (SPRING / 2) * i + 0.002, (SPRING / 2) * (i + 1))), ...lancet(s * side, narrow)]), ...lancet(0, POST), post(0, SPRING + POST * Math.sqrt(3), SPRING + R - 0.04)];
}
/** Schräge Bank, das Wasser läuft in den Raum, dazu eine Tropfkante */
const bench = (kit: Kit): BufferGeometry[] => [kit.paint(kit.place(kit.refine(kit.bevelBox(2 * R + 0.5, 0.09, 0.46, { bevel: 0.014 }), 0.2), { at: [0, -0.05, 0.02], rotate: [4, 0, 0] }), { tone: 0.2, dirt: 0.75, wear: 0.3 })];

export default defineAsset({
  id: "halle-fenster",
  budget: { triangles: 14000, size: [3, 2.6, 0.75], tolerance: 0.35 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.06, detail: 0.1, ground: false, wall: false });
    const up = (g: BufferGeometry) => Object.assign(kit.place(g, { at: [0, SILL, 0] }), { userData: { ...g.userData } });
    return kit.group(
      kit.mesh(up(reveal(kit)), "putz"),
      kit.pivot("halle-scheiben", [0, 0, 0], kit.mesh(kit.merge(panes(kit).map(up)), "stein", { castShadow: false })),
      kit.pivot("halle-masswerk", [0, 0, 0], kit.mesh(kit.merge([...tracery(kit), ...bench(kit), ...surround(kit, "halle-fenster", { half: R, spring: SPRING, low: 0, proud: 0.05 })].map(up)), "stein"), kit.mesh(kit.merge(leads(kit).map(up)), "gusseisen")),
    );
  },
});
