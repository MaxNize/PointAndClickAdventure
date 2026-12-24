// Vorderwand: Portal mit Halbrundfenster, bespannte Felder und zwei Wandarme. Aus dem Gemälde sieht man sie gerahmt.
// Die Standardkamera steht dahinter und sieht hindurch, weil alle Flächen nach innen zeigen. Deshalb ist hier alles flaches
// Relief: Keine Fläche kippt so weit, dass man sie von draußen sähe (Test in index.test.ts).
import type { BufferGeometry, Mesh } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { strip } from "../buehne-huelle/leiste.ts";
import { disc, facing, leaf, long, own, polished } from "./bau.ts";
import { FRONT_MARKS, softEntablature } from "./gebaelk.ts";
import { DADO, MIDDLE, RAIL, X0, X1 } from "./masse.ts";
import { against, sheet } from "./relief.ts";
import { damask } from "./wand.ts";

const HALF = (X1 - X0) / 2, DOOR = { half: 1.02, top: 2.5, frame: 0.24 }, LUNETTE = { r: 0.84, y: 2.86 };
/** Profil der Breite `w` und Höhe `h`, die Flanken höchstens 27° steil. */
const soft = (w: number, h: number, base = 0): V2[] => { const f = Math.min(w / 2, h / 0.5), top = Math.min(h, f * 0.5); return [[0, base], [f, base + top], ...(f < w / 2 ? [[w - f, base + top] as V2] : []), [w, base]]; };
const rect = (x: number, y: number, w: number, h: number): V2[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

export type FrontWall = { wood: BufferGeometry[]; stone: BufferGeometry[]; plaster: BufferGeometry[]; gold: BufferGeometry[]; cloth: BufferGeometry[]; wax: BufferGeometry[]; flame: BufferGeometry[]; window: BufferGeometry };

/** Wandarm: ovale Platte, zwei geschwungene Arme mit Kerzen. Vom Körper bleibt nur, was in den Saal zeigt. */
function sconce(kit: Kit): Pick<FrontWall, "gold" | "wax" | "flame"> {
  const trim = (g: BufferGeometry) => facing(g, [0, 0, 1], 38), arms = [-1, 0, 1].map((s) => { const lift = s ? 0 : 0.1; return { x: s * 0.24, y: 0.08 + lift, arm: trim(kit.tube([[s * 0.02, -0.12, 0.02], [s * 0.12, -0.16, 0.07], [s * 0.22, -0.08, 0.12], [s * 0.24, 0.05 + lift, 0.13]], 0.022, { radial: 10, bend: 0.06, bendSegments: 3 })) }; });
  const cup = kit.lathe([[0, -0.03], [0.02, -0.03], [0.03, -0.012], [0.062, 0], [0.066, 0.012], [0, 0.012]], { segments: 14, bevel: 0 }), candle = kit.lathe([[0, 0], [0.03, 0], [0.03, 0.17], [0, 0.175]], { segments: 12, bevel: 0 }), flame = kit.lathe([[0, 0], [0.022, 0.022], [0.024, 0.036], [0.012, 0.07], [0, 0.095]], { segments: 10, bevel: 0 });
  const at = (g: BufferGeometry, { x, y }: { x: number; y: number }, up: number) => trim(kit.place(g, { at: [x, y + up, 0.13] }));
  const plate = [kit.place(disc([[0, 0.034], [0.05, 0.03], [0.07, 0.018], [0.09, 0.024], [0.13, 0]], 20), { scale: [0.75, 1.7, 1] }), ...[-24, 0, 24].map((turn) => kit.place(leaf([[0, 0.12], [0, 0.22], [0, 0.32]], [0.01, 0.034, 0], 0.012), { rotate: [0, 0, turn] }))];
  return { gold: [...plate, ...arms.flatMap((a) => [a.arm, at(cup, a, 0)])].map((g) => own(kit.paint(g, { dirt: 0.25 }))), wax: arms.map((a) => own(kit.paint(at(candle, a, 0.01), { tone: 0.4 }))), flame: arms.map((a) => at(flame, a, 0.2)) };
}

export function frontWall(kit: Kit): FrontWall {
  const put = (g: BufferGeometry) => against(kit, "vorn", own(long(kit, g)), MIDDLE), grain = (g: BufferGeometry, along: "x" | "y" = "x") => kit.uv(g, "grain", { along });
  const wood: BufferGeometry[] = [], gold: BufferGeometry[] = [], stone: BufferGeometry[] = [], jamb = DOOR.half + DOOR.frame;
  // Lambris links und rechts des Portals
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-HALF, -jamb] : [jamb, HALF], n = 3, w = (b - a) / n;
    wood.push(grain(strip([[a, 0], [b, 0]], [[-0.03, 0.045], [0.12, 0.045], [0.18, 0.012]], { step: 0.8 })), grain(sheet(steps(a, b, 4), [0.12, DADO.high + 0.02], undefined)), grain(strip([[a, DADO.high], [b, DADO.high]], [[-0.03, 0.012], [0.01, 0.03], [0.04, 0.034], [0.07, 0.05], [0.095, 0.05], [0.16, 0.004]], { step: 0.5, crease: 25 })));
    for (let i = 0; i < n; i++) wood.push(grain(strip(rect(a + i * w + 0.06, 0.22, w - 0.12, 0.52), soft(0.09, 0.02, 0.004), { closed: true, crease: 25 })), grain(strip(rect(a + i * w + 0.17, 0.33, w - 0.34, 0.3), [[0, 0.004], [0.04, 0.02], [0.05, 0.02]], { closed: true, crease: 25 })));
  }
  // Portal: zwei Flügel mit je drei Füllungen, steinerne Gewände, Sturz auf zwei Konsolen
  wood.push(kit.place(grain(sheet([-DOOR.half, 0, DOOR.half], [-0.05, 1.2, DOOR.top]), "y"), { at: [0, 0, 0.004] }), grain(strip([[0, -0.05], [0, DOOR.top]], soft(0.07, 0.016, 0.004), { crease: 25 }), "y"));
  for (const s of [-1, 1]) for (const [y, h] of [[0.12, 0.62], [0.86, 0.2], [1.18, 1.2]]) {
    const x = s < 0 ? -DOOR.half + 0.1 : 0.14, w = DOOR.half - 0.24;
    wood.push(grain(strip(rect(x, y, w, h), soft(0.075, 0.018, 0.004), { closed: true, crease: 25 }), "y"));
    if (h > 0.3) { wood.push(grain(strip(rect(x + 0.12, y + 0.12, w - 0.24, h - 0.24), [[0, 0.004], [0.05, 0.028], [0.06, 0.028]], { closed: true, crease: 25 }), "y")); gold.push(strip(rect(x + 0.085, y + 0.085, w - 0.17, h - 0.17), soft(0.016, 0.005, 0.005), { closed: true })); }
  }
  gold.push(...[-1, 1].map((s) => kit.place(disc([[0, 0.034], [0.02, 0.032], [0.034, 0.016], [0.05, 0.02], [0.07, 0]], 14), { at: [s * 0.1 + 0.035, 1.12, 0.012] })));
  const frame: V2[] = [[0, 0.004], [0.03, 0.02], [0.09, 0.02], [0.12, 0.034], [0.19, 0.034], [DOOR.frame, 0.006]];
  stone.push(strip([[-DOOR.half, -0.05], [-DOOR.half, DOOR.top], [DOOR.half, DOOR.top], [DOOR.half, -0.05]], frame, { step: 0.8, crease: 25 }), strip([[-jamb - 0.06, 2.7], [jamb + 0.06, 2.7]], [[0, 0.004], [0.05, 0.03], [0.09, 0.034], [0.14, 0.058], [0.165, 0.058], [0.22, 0.004]], { step: 0.6, crease: 25 }));
  // Halbrundfenster: Scheibe, Sprossenfächer, zwei Bögen, Schlussstein
  const { r, y } = LUNETTE, arc = (q: number, n = 18): V2[] => Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI * (1 - i / n); return [Math.cos(t) * q, y + Math.sin(t) * q]; });
  const rim = arc(r), fan = finish({ points: [0, y, 0.006, ...rim.flatMap(([a, b]) => [a, b, 0.006])], index: rim.slice(1).flatMap((_, i) => [0, i + 2, i + 1]) });
  stone.push(strip(arc(r, 24), [[-0.01, 0.006], [0.03, 0.026], [0.05, 0.026], [0.07, 0.034], [0.085, 0.034]], { crease: 25 }), strip([[-r - 0.08, y - 0.03], [r + 0.08, y - 0.03]], soft(0.07, 0.03, 0.006), { crease: 25 }));
  for (let i = 1; i < 8; i++) { const t = (i * Math.PI) / 8, d: V2 = [Math.cos(t), Math.sin(t)], n: V2 = [d[1] * 0.017, -d[0] * 0.017]; wood.push(strip([[d[0] * 0.2 + n[0], y + d[1] * 0.2 + n[1]], [d[0] * r + n[0], y + d[1] * r + n[1]]], soft(0.034, 0.01, 0.007))); }
  wood.push(strip(arc(0.2, 10), soft(0.034, 0.012, 0.007)), strip(arc(0.52, 16), soft(0.03, 0.01, 0.007)));
  // Felder daneben, wie an den Seiten: Leiste, Goldfaden, Damast in größerem Rapport
  const [f0, f1] = [jamb + 0.14, HALF - 0.12], y0 = DADO.top + 0.07, y1 = RAIL - 0.06, cloth: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const x = s < 0 ? -f1 : f0, box = rect(x, y0, f1 - f0, y1 - y0);
    wood.push(grain(strip(box, soft(0.06, 0.014, 0.002), { closed: true, step: 1, crease: 25 }), "y")); gold.push(strip(rect(x + 0.045, y0 + 0.045, f1 - f0 - 0.09, y1 - y0 - 0.09), soft(0.018, 0.0045, 0.006), { closed: true }));
    cloth.push(...damask(kit, { side: "vorn", a: MIDDLE + x, b: MIDDLE + x + f1 - f0, y0, y1, cols: 2, rows: 2, skip: (at, h) => Math.abs(Math.abs(at - MIDDLE) - (f0 + f1) / 2) < 0.4 && Math.abs(h - 2.3) < 0.3 }));
  }
  const lamp = sconce(kit), spots = [-1, 1].map((s) => (g: BufferGeometry) => put(kit.place(g, { at: [(s * (f0 + f1)) / 2, 2.22, 0] })));
  return {
    wood: [...wood.map((g) => put(kit.paint(g, { wear: 0.35, where: (p) => 0.6 * kit.noise(p[0] * 3, p[1] * 3, 1) })))], stone: stone.map((g) => polished(kit, put(g), -0.45)),
    plaster: softEntablature(kit, "vorn", X0, X1, FRONT_MARKS), gold: [...gold.map((g) => put(kit.paint(g, { dirt: 0.5 }))), ...spots.flatMap((spot) => lamp.gold.map(spot))], cloth,
    wax: spots.flatMap((spot) => lamp.wax.map(spot)), flame: spots.flatMap((spot) => lamp.flame.map(spot)), window: put(kit.paint(kit.uv(fan, "wall"), { tone: 0.5, where: (p) => (p[1] - y) / r })),
  };
}

/** Abendhimmel hinter Glas: gedämpft, damit er dem Gemälde nicht den Rang abläuft. */
export function dusk(mesh: Mesh, glow: number, night: number): Mesh { Object.assign(mesh.userData, { glow, night }); return mesh; }
