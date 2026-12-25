// Falten, Zug und Nähte für Vitas Kleidung: verschiebt die Punkte der Vorlage entlang ihrer Normalen und rechnet die Normalen
// passend nach. Netz, Gewichte, UV und Farbe bleiben, deshalb gelten Skelett und Bewegungen unverändert.
// Für die nächste Figur: `carve`, `split`, `ridge` und `pulls` gelten für jeden Stoff. Eigen sind die Reliefs `sleeve`, `bodice`, `corset`
// und `cap` und die Zuordnung in `sculpted`.
import { Vector3 } from "three";
import { LEGS, legShape, reshape, shaft } from "./legs.ts";
import { noise3, rng } from "../kit/figur/random.ts";
import { flow } from "./train.ts";
import type { Source, SourceName, SourcePart } from "./source.ts";
import { carve, split } from "../kit/figur/relief.ts";
import { fold, ridge, smooth, wrap, type Relief } from "../kit/figur/shape.ts";

/** Falte, die an einem Zugpunkt beginnt: Winkel um den Arm, Länge als Anteil, Höhe in m, Neigung */
type Pull = { turn: number; long: number; high: number; lean: number; wide: number };
const pulls = (seed: number, count: number, long: readonly [number, number], high: readonly [number, number]): Pull[] => {
  const next = rng(seed), between = ([a, b]: readonly [number, number]) => a + (b - a) * next();
  return Array.from({ length: count }, (_, i) => ({ turn: ((i + between([-0.3, 0.3])) / count) * 2 * Math.PI, long: between(long), high: between(high), lean: between([-0.7, 0.7]), wide: between([0.0032, 0.0062]) }));
};

/** Puffärmel: Falten entspringen an der Schulternaht unter dem Träger und am Bündchen, dazwischen bleibt der Stoff ruhig.
 *  Unterarm: Stauchfalten in der Ellbeuge und am Handgelenk, nur auf der gebeugten Seite. */
function sleeve(source: Source): Relief {
  const at = (name: string) => source.bones.find((b) => b.name === name)!.getWorldPosition(new Vector3());
  const arms = (["l", "r"] as const).map((s, i) => {
    const a = at(`upperarm_${s}`), e = at(`forearm_${s}`), h = at(`hand_${s}`), axis = e.clone().sub(a).normalize(), side = new Vector3(0, 0, 1).cross(axis).normalize();
    return { a, e, h, axis, side, upper: a.distanceTo(e), lower: e.distanceTo(h), top: pulls(11 + i, 9, [0.22, 0.62], [0.0022, 0.0046]), cuff: pulls(31 + i, 11, [0.18, 0.6], [0.0026, 0.0056]), long: pulls(51 + i, 3, [1, 1], [0.0034, 0.005]) };
  });
  return (p) => {
    if (Math.abs(p.x) < 0.085) return 0;
    const { a, e, h, axis, side, upper, lower, top, cuff, long } = arms[p.x < 0 ? 0 : 1]!, off = p.clone().sub(a), s = off.dot(axis) / upper, around = off.addScaledVector(axis, -off.dot(axis)), turn = Math.atan2(around.dot(side), around.z), r = around.length(), open = smooth(0.085, 0.1, Math.abs(p.x));
    if (s < 1.02) {
      const line = (f: Pull, u: number) => f.high * ridge(wrap(turn - f.turn - f.lean * u) * r, f.wide * (1 + 1.5 * u)) * smooth(f.long, f.long * 0.15, u);
      const hang = long.reduce((sum, f) => sum + f.high * ridge(wrap(turn - f.turn - f.lean * 1.6 * s) * r, f.wide * 1.7) * smooth(0.05, 0.4, s) * smooth(1, 0.7, s), 0);
      return open * smooth(1.01, 0.96, s) * (top.reduce((sum, f) => sum + line(f, Math.max(0, s + 0.02)), 0) + cuff.reduce((sum, f) => sum + line(f, Math.max(0, 0.95 - s)), 0) + hang);
    }
    const down = h.clone().sub(e).normalize(), from = p.clone().sub(e), u = from.dot(down) / lower, inner = smooth(-0.5, 0.7, Math.cos(turn + 0.4)), bow = 0.05 * Math.cos(turn * 2 + 1);
    const rings = [[0.07, 0.0024], [0.16, 0.0030], [0.27, 0.0021], [0.42, 0.0012], [0.7, 0.0014], [0.8, 0.0022], [0.88, 0.0018]] as const;
    return smooth(1.02, 1.06, s) * smooth(0.99, 0.93, u) * (0.25 + 0.75 * inner) * rings.reduce((sum, [where, high], i) => sum + high * ridge((u - where - bow * (i % 2 ? 1 : -1)) * lower, 0.0042), 0);
  };
}

const TOP = 1.168;
/** Zugfalten über dem Korsett: Abstand von der Mitte, Höhe, Neigung, Länge */
const TUGS = [[0.03, 0.0022, 0.35, 0.05], [0.041, 0.0030, 0.1, 0.075], [0.052, 0.0022, -0.25, 0.045], [0.062, 0.0032, 0.5, 0.08], [0.072, 0.0024, 0.25, 0.05]] as const;
/** Bluse am Rumpf: Zugfalten, die aus dem Korsett kommen. Das Jabot bleibt, wie es ist. */
const bodice: Relief = (p) => {
  if (p.y < TOP || Math.abs(p.x) > 0.11) return 0;
  const jabot = smooth(0.024, 0.034, Math.abs(p.x)) + (p.z < 0.02 ? 1 : 0);
  return Math.min(1, jabot) * smooth(0.11, 0.09, Math.abs(p.x)) * smooth(TOP, TOP + 0.006, p.y) * TUGS.reduce((sum, [x, high, lean, long]) => sum + high * ridge(Math.abs(p.x) - x - lean * (p.y - TOP), 0.0034) * smooth(long, 0, p.y - TOP), 0);
};

/** Bahnen des Korsetts: Winkel der Nähte um die Körpermitte */
export const SEAMS = [0.42, 0.95, 1.5, 2.1].flatMap((a) => [a, -a]);
const corset: Relief = (p) => {
  const turn = Math.atan2(p.x, p.z), near = SEAMS.reduce((d, a) => Math.min(d, Math.abs(turn - a)), 9) * 0.068, waist = Math.exp(-(((p.y - 1.075) / 0.03) ** 2)), lace = Math.exp(-Math.abs(Math.abs(turn) - 0.42) / 0.3);
  const seam = -0.0011 * Math.exp(-((near / 0.0011) ** 2)) + 0.0009 * Math.exp(-(((near - 0.0034) / 0.0022) ** 2));
  return seam + 0.0012 * (0.35 + 0.65 * Math.max(waist, lace)) * noise3(turn * 3.2, p.y * 105 + turn * 5, 2) + 0.0006 * noise3(p.x * 60, p.y * 60, p.z * 60);
};
/** Weicher Kopf der Mütze: flache Dellen und Zug zu den Nähten hin */
const cap: Relief = (p) => {
  const turn = Math.atan2(p.x, p.z), out = Math.hypot(p.x, p.z), panel = Math.abs(((turn / (Math.PI / 4) + 0.5) % 1 + 1) % 1 - 0.5) * 2;
  return smooth(0.03, 0.08, out) * (0.0021 * noise3(p.x * 21, p.y * 26, p.z * 21) + 0.0014 * noise3(p.x * 48, p.y * 48, p.z * 48) + 0.0012 * fold(turn * 16 + noise3(p.x * 30, p.y * 30, p.z * 30) * 2) * smooth(0.25, 0.9, panel) * smooth(0.09, 0.14, out));
};

/** Gewichte zwischen zwei Punkten: die vier stärksten Gelenke beider */
/** In vier geteilte Teile */
export const SPLIT: ReadonlySet<SourceName> = new Set(["bluse", "stiefel", "schleppe"]);

export function sculpted(source: Source): Map<SourceName, SourcePart> {
  const parts = new Map(source.parts), arm = sleeve(source), change = (name: SourceName, relief: Relief) => parts.set(name, carve(SPLIT.has(name) ? split(parts.get(name)!) : parts.get(name)!, relief));
  change("bluse", (p) => 1.25 * arm(p) + 1.2 * bodice(p)); change("korsett", corset); change("muetze", cap); change("stiefel", shaft); change("schleppe", flow);
  const leg = legShape(source); for (const name of LEGS) parts.set(name, reshape(parts.get(name)!, leg));
  return parts;
}
