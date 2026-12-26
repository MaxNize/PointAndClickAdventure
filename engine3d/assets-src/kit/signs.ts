// Türschilder: Großbuchstaben als Körper oder Zeilen in Handschrift, dazu Platten und Leimspuren. Schauseite +Z, Rücken bei z = 0.
// Kein Teil von `kit`, wird direkt eingebunden.
import type { BufferGeometry } from "three";
import { block } from "./doorway.ts";
import { stroke } from "./scrawl.ts";
import { script } from "./script.ts";
import type { V2, V3 } from "./solid.ts";
import type { Kit } from "./types.ts";

export type Line = { text: string; /** Mitte der Zeile, y ist ihr Fuß */ at: V2; /** Höhe der Großbuchstaben oder, bei Handschrift, des kleinen x */ size: number };

/** Aufgesetzte Großbuchstaben. `z` ist die Vorderseite der Platte. */
export const capitals = (kit: Kit, { text, at, size }: Line, z: number): BufferGeometry =>
  kit.place(kit.text7(text, { height: size, depth: 0.0035, align: "center", weight: 0.15, bevel: 0.0007 }), { at: [at[0], at[1], z] });

/** Eine Zeile mit der Feder, als flache Striche */
export function handwritten(kit: Kit, { text, at, size }: Line, z: number, wide = size * 0.1): BufferGeometry {
  const { strokes } = script(text, at, { size, align: "center", random: kit.rng(`schild-${text}`) });
  // Punkte sind Striche, die kürzer sind als breit: Aus ihnen wird ein Klecks
  const dot = (s: readonly V2[]): BufferGeometry | undefined => {
    const [xs, ys] = [s.map((p) => p[0]), s.map((p) => p[1])], w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    return Math.hypot(w, h) > size * 0.2 ? undefined : kit.place(kit.lathe([[0, 0], [wide * 1.35, 0], [wide * 1.1, wide], [0, wide]], { segments: 7, bevel: 0 }), { at: [Math.min(...xs) + w / 2, Math.min(...ys) + h / 2, 0], rotate: [90, 0, 0] });
  };
  return kit.place(kit.merge(strokes.map((s) => dot(s) ?? stroke(kit, s, wide))), { at: [0, 0, z], scale: [1, 1, 0.4] });
}

/** Platte mit Schraubenköpfen in den Ecken, Mitte im Ursprung */
export function plate(kit: Kit, w: number, h: number, thick = 0.006, corner = 0.014): { board: BufferGeometry; screws: BufferGeometry } {
  const outline = kit.rect(w, h, corner, 3), x = w / 2 - corner * 0.9, y = h / 2 - corner * 0.9;
  return {
    board: kit.refine(kit.extrude(outline, { depth: thick, bevel: 0.0015, segments: 1, rim: 0 }), 0.06),
    screws: kit.rivets([[-x, -y, thick], [x, -y, thick], [x, y, thick], [-x, y, thick]], { radius: 0.0045, segments: 8 }),
  };
}

/** Leim, der an einer Fuge herausgequollen und als Tropfen heruntergelaufen ist. Auf `papier` gemalt sieht er aus wie Knochenleim. */
export function glue(kit: Kit, seed: string, from: V2, to: V2, z: number, runs = 4): BufferGeometry[] {
  const random = kit.rng(seed), length = Math.hypot(to[0] - from[0], to[1] - from[1]), steps = Math.max(2, Math.round(length / 0.03)), at = (t: number): V2 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  const bead = Array.from({ length: steps + 1 }, (_, i): V3 => { const [x, y] = at(i / steps); return [x + (random() - 0.5) * 0.004, y + (random() - 0.5) * 0.004, z]; });
  const drop = (): BufferGeometry[] => {
    const [x, y] = at(0.08 + 0.84 * random()), low = 0.015 + random() * 0.045, r = 0.0032 + random() * 0.0016;
    return [kit.tube([[x, y, z], [x + 0.001, y - low, z]], r * 0.6, { radial: 6 }), kit.place(kit.lathe([[0, -r * 1.5], [r, -r * 0.6], [r * 0.9, r * 0.5], [0, r * 1.7]], { segments: 7, bevel: 0 }), { at: [x + 0.001, y - low, z] })];
  };
  return [kit.tube(bead, 0.0032, { radial: 6 }), ...Array.from({ length: runs }, drop).flat()].map((g) => kit.paint(g, { tone: 0.2 + random() * 0.4 }));
}

/** Klebestreifen, schief und mit gerissenen Enden */
export function tape(kit: Kit, at: V3, w: number, turn: number, seed: string): BufferGeometry {
  const strip = kit.refine(block(w, 0.026, 0.0012, 0.0003), 0.012), random = kit.rng(seed), shift = random() * 9;
  kit.deform(strip, (p) => { if (Math.abs(p.x) > w / 2 - 0.004) p.x += 0.006 * (kit.noise(p.y * 210, shift, 1) - 0.5) * 2; p.z += p.z > 0 ? 0.0012 * kit.noise(p.x * 60, p.y * 60, shift) : 0; });
  return kit.paint(kit.paint(kit.place(strip, { at, rotate: [0, 0, turn] }), { tone: 0.5 }), { dirt: 0.5, where: ([x, y]) => kit.noise(x * 40, y * 40, shift) });
}
