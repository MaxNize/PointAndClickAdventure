// Rahmen aus behauenen Steinen: Sockel, Gewände, Kämpfer, zehn Bogensteine, Schlussstein mit Kupferstern. Davor abgestuft
// die innere Leibung, an der die Flügel von außen anschlagen, unten die ausgetretene Schwelle.
import type { BufferGeometry } from "three";
import type { Kit, V2 } from "../kit/index.ts";
import { arc, archTop, LEAF, onArch, OPENING, OUTER, REBATE, SILL, SPRING } from "./plan.ts";

const INNER = { half: 1.262, crown: 2.882 }, BACK = -0.03, KEY = 0.085;

/** Ein Stein: Umriss von vorn, `front` = Vorderkante. Jeder ist ein wenig anders hell und steht anders weit vor. */
function block(kit: Kit, outline: V2[], front: number, seed: string, wear = 0.8): BufferGeometry {
  const random = kit.rng(`tor-${seed}`), z = front + (random() - 0.5) * 0.008;
  const g = kit.place(kit.extrude(outline, { depth: z - BACK, bevel: 0.014, segments: 1, rim: 0 }), { at: [0, 0, BACK] });
  kit.paint(g, { tone: -0.32 + (random() - 0.5) * 0.16 });
  // Nur die Fase ist bestoßen, unten stärker, dort stoßen Karren und Schuhe an
  kit.paint(g, { wear, where: ([x, y, zz], n) => (Math.max(...n.map(Math.abs)) < 0.95 && zz > BACK + 0.05 ? 0.5 + 0.8 * kit.noise(x * 7, y * 7, zz * 7, 4) + (y < 0.5 ? 0.3 : 0) : 0) });
  g.userData.painted = true;
  return g;
}

export function frame(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const s of [-1, 1] as const) {
    const box = (u0: number, u1: number, y0: number, y1: number): V2[] => [[s * u0, y0], [s * u1, y0], [s * u1, y1], [s * u0, y1]];
    const seams = [0.41, 0.98, 1.5, 2.035];
    out.push(block(kit, box(1.245, 1.47, -0.03, 0.4), 0.222, `sockel${s}`, 0.9));
    seams.slice(1).forEach((y, i) => out.push(block(kit, box(INNER.half + 0.003, OUTER.half - (i % 2 ? 0.012 : 0), seams[i] + 0.003, y - 0.003), 0.196, `gewaende${s}${i}`)));
    // Kämpfer: Platte auf Kehle, der Bogen steht darauf
    out.push(block(kit, box(1.25, 1.457, 2.038, 2.078), 0.212, `kehle${s}`), block(kit, box(1.24, 1.472, 2.081, SPRING + 0.012), 0.236, `platte${s}`, 0.95));
    for (let i = 0; i < 5; i++) {
      const at = (k: number) => KEY + ((1 - KEY) * k) / 5, a = at(i) + 0.0022, b = at(i + 1) - (i === 4 ? 0.012 : 0.0022);
      out.push(block(kit, [...arc(INNER, s * a, s * b, 3), ...arc(OUTER, s * b, s * a, 3)], 0.196 + (i % 2 ? 0.006 : 0), `bogen${s}${i}`));
    }
  }
  out.push(block(kit, [[-0.082, 2.735], [0.082, 2.735], [0.128, 3.088], [-0.128, 3.088]], 0.25, "schlussstein", 1));
  // Hinter dem Stern dunkel, sonst verliert er sich im hellen Stein
  const key = out[out.length - 1];
  kit.paint(key, { tone: -1, where: (_, n) => (n[2] > 0.95 ? 1 : 0) });
  return out;
}

/** Angelkloben: vier Zapfen in der Wand, um die sich die Flügel drehen. Zu sehen nur bei offenem Tor. */
export function hinges(kit: Kit): BufferGeometry[] {
  return ([-1, 1] as const).flatMap((s) => [0.556, 1.57].map((y) => kit.paint(kit.merge(
    kit.place(kit.lathe([[0, -0.1], [0.018, -0.1], [0.024, -0.092], [0.024, 0.092], [0.018, 0.1], [0, 0.1]], { segments: 10, bevel: 0 }), { at: [s * LEAF.half, y, LEAF.back] }),
    kit.place(kit.bevelBox(0.075, 0.07, 0.026, { bevel: 0.003, segments: 2, rim: 0 }), { at: [s * (LEAF.half + 0.035), y, LEAF.back] })), { wear: 0.4 })));
}

/** Innere Leibung: ein Zug von der Schwelle über den Bogen, gestuft, mit runder Kante. */
export function reveal(kit: Kit): BufferGeometry {
  const line = (grow: number, back: boolean): V2[] => { const a = { half: OPENING.half + grow, crown: OPENING.crown + grow }, l: V2[] = [[-a.half, 0], ...arc(a, -1, 1, 18), [a.half, 0]]; return back ? l.reverse() : l; };
  const g = kit.place(kit.extrude([...line(0, false), ...line(0.075, true)], { depth: 0.115 - REBATE, bevel: 0.022, segments: 1, rim: 0 }), { at: [0, 0, REBATE] });
  kit.paint(g, { tone: -0.5 });
  kit.paint(g, { wear: 0.75, where: ([x, y, z], n) => (z > 0.08 && Math.abs(n[2]) > 0.3 && Math.abs(n[2]) < 0.95 ? 0.3 + 0.7 * kit.noise(x * 6, y * 6, z * 6, 8) : 0) });
  g.userData.painted = true;
  return g;
}

/** Schwelle aus drei Platten, in der Mitte von hundert Jahren Besuchern ausgetreten. */
export function sill(kit: Kit): BufferGeometry[] {
  return ([[-1.465, -0.52], [-0.514, 0.45], [0.456, 1.465]] as const).map(([a, b], i) => {
    const raw = kit.refine(kit.bevelBox(b - a, 0.075, 0.82, { bevel: 0.012, segments: 2, rim: 0 }), 0.32);
    const g = kit.deform(kit.place(raw, { at: [(a + b) / 2, SILL - 0.0375, -0.11] }), (p) => { if (p.y > 0) p.y -= 0.011 * Math.exp(-((p.x / 0.55) ** 2)); });
    kit.paint(g, { tone: -0.36 + i * 0.05 });
    kit.paint(g, { wear: 0.6, where: ([x, , z], n) => (Math.max(...n.map(Math.abs)) < 0.95 && z > 0.2 ? 0.8 : n[1] > 0.9 ? 0.4 * Math.exp(-((x / 0.6) ** 2)) : 0) });
    g.userData.painted = true;
    return g;
  });
}

export const keyCenter = (): V2 => [0, (onArch(OUTER, 0)[1] + archTop(OPENING, 0)) / 2 - 0.012];
