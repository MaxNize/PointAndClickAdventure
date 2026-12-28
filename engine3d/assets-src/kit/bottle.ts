// Kleine Gläser fürs Inventar: Glaswand mit Lippe, Inhalt und Korken. Ohne Klickkörper und Gelenk, die braucht nur die Flasche auf
// einem Tisch (klaerwasser/gefaess.ts). Einbinden: import { bottle } from "../kit/bottle.ts" (kein Teil von `kit`).
import type { BufferGeometry } from "three";
import type { V2 } from "./solid.ts";
import type { Kit } from "./types.ts";

export type Bottle = {
  /** Außenprofil [r, y] vom Boden bis unter die Lippe */ line: readonly V2[];
  /** Halsradius außen und Oberkante */ neck: number; top: number;
  /** Bis hierher reicht der Inhalt */ level: number;
  wall?: number; floor?: number; segments?: number;
};
export type Vessel = { glass: BufferGeometry; drink: BufferGeometry; /** Radius der Innenwand in dieser Höhe */ inner: (y: number) => number; /** Radius außen */ outer: (y: number) => number };

export function bottle(kit: Kit, { line, neck, top, level, wall = 0.0026, floor = 0.0055, segments = 56 }: Bottle): Vessel {
  const skin = kit.curve(line, 5), deep = Math.min(0.03, top * 0.2);
  const outer = (y: number): number => { const i = Math.max(1, skin.findIndex(([, at]) => at >= y)), [r0, y0] = skin[i - 1]!, [r1, y1] = skin[i]!; return r0 + ((r1 - r0) * (y - y0)) / Math.max(1e-6, y1 - y0); };
  const inner = (y: number): number => Math.max(0.001, outer(y) - wall);
  const lip: V2[] = [[neck + 0.0036, top - 0.006], [neck + 0.0052, top - 0.003], [neck + 0.0036, top], [neck - 0.0006, top - 0.0006], [neck - wall, top - 0.005], [neck - wall, top - deep]];
  const inside = skin.filter(([, y]) => y > floor && y < top - deep).map(([r, y]): V2 => [Math.max(0.001, r - wall), y]).reverse(), foot: V2[] = [[inside.at(-1)![0] * 0.96, floor], [0, floor]];
  const glass = kit.paint(kit.lathe([[0, 0], ...skin, ...lip, ...inside, ...foot], { segments, bevel: 0, crease: 55 }), { dirt: 0.1 });
  kit.paint(glass, { dirt: 0.5, where: ([x, y, z]) => 0.6 * Math.exp(-y / 0.006) + 0.5 * Math.max(0, kit.noise(x * 110, y * 130, z * 110) - 0.55) });
  glass.userData.painted = true;
  // Knapp innerhalb der Wand, der Rand steht am Glas etwas hoch
  const body = skin.filter(([, y]) => y > floor && y < level).map(([r, y]): V2 => [Math.max(0.001, r - wall - 0.0003), y]), rim = inner(level) - 0.0003;
  const drink = kit.lathe([[0, floor + 0.0002], [body[0]![0] * 0.96, floor + 0.0002], ...body, [rim, level + 0.0008], [rim - 0.0022, level - 0.0006], [0, level - 0.0008]], { segments, bevel: 0, crease: 45 });
  drink.userData.painted = true;
  return { glass, drink, inner, outer };
}

/** Korken mit Poren, `sunk` steckt im Hals */
export function cork(kit: Kit, { r, y, high, sunk, seed, tilt = 3 }: { r: number; y: number; high: number; sunk: number; seed: string; tilt?: number }): BufferGeometry {
  const raw = kit.refine(kit.lathe([[0, -sunk], [r * 0.9, -sunk], [r * 0.99, 0], [r * 1.12, high * 0.86], [r * 1.04, high], [0, high * 1.02]], { segments: 26, bevel: 0, crease: 40 }), 0.004);
  const random = kit.rng(seed), shift = random() * 40;
  const g = kit.paint(kit.deform(raw, (p) => { const pore = Math.max(0, kit.noise(p.x * 420 + shift, p.y * 420, p.z * 420) - 0.62) * 0.0022, long = Math.hypot(p.x, p.z) || 1; p.x -= (p.x / long) * pore; p.z -= (p.z / long) * pore; }), { tone: -0.35, dirt: 0.25 });
  kit.paint(g, { tone: -0.9, dirt: 0.7, where: ([x, py, z]) => Math.max(0, kit.noise(x * 420 + shift, py * 420, z * 420) - 0.5) * 2.4 });
  g.userData.painted = true;
  return kit.place(g, { at: [0, y, 0], rotate: [tilt, 0, tilt * 0.7] });
}
