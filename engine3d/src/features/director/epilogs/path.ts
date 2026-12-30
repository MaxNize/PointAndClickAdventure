// Umrisse der Schattenbilder (FA-E-79): eine Punktliste mit weicher Linie oder ein Pfad wie im `d` einer SVG. Reine Rechnung ohne Grafik,
// auch für die Werkzeuge in tools/schatten.
export type Point = readonly [x: number, y: number];
export type Outline = string | readonly Point[];
/** Zeichen im Pfad, mehr nimmt ein Schattenbild nicht an. */
export const LONGEST = 6000;

const NUMBER = "-?\\d+(?:\\.\\d+)?", PAIR = `${NUMBER} ${NUMBER}`, PATH = new RegExp(`^(?:M${PAIR}(?:L${PAIR}|C${PAIR} ${PAIR} ${PAIR})+Z)+$`);
/** So weit darf ein Umriss reichen, in Teilen der Figurenhöhe, und so viel darf die Kurve durch Runden danebenliegen */
const SIDE = 1.5, SLACK = 0.003, PIECES = 12;

export type Step = { op: "M" | "L" | "C" | "Z"; points: Point[] };

/** Zerlegt einen Pfad, den `pathFault` schon kennt. */
export function readPath(d: string): Step[] {
  return [...d.matchAll(/([MLCZ])([^MLCZ]*)/g)].map(([, op, rest]) => {
    const n = rest!.split(" ").filter(Boolean).map(Number), points = Array.from({ length: n.length / 2 }, (_, i): Point => [n[2 * i]!, n[2 * i + 1]!]);
    return { op: op as Step["op"], points };
  });
}

const cubic = (p: readonly Point[], t: number): Point => {
  const s = 1 - t, w = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t], sum = (k: 0 | 1) => p.reduce((all, q, i) => all + q[k] * w[i]!, 0);
  return [sum(0), sum(1)];
};

/** Punkte auf der Linie. Griffe einer Kurve gehören nicht dazu, sie dürfen darüber hinausragen. Bei einer Punktliste ihre Punkte: Die Linie bleibt innerhalb. */
export function pointsOn(shape: Outline): Point[] {
  if (typeof shape !== "string") return [...shape];
  let at: Point = [0, 0];
  return readPath(shape).flatMap(({ op, points }) => {
    const from = at;
    at = points.at(-1) ?? at;
    return op === "C" ? Array.from({ length: PIECES }, (_, i) => cubic([from, ...points], (i + 1) / PIECES)) : points;
  });
}

/** Was an einem Pfad nicht passt, sonst nichts. */
export function pathFault(d: string): string | undefined {
  if (!PATH.test(d)) return "andere Befehle als M, L, C und Z oder andere Schreibweise";
  if (d.length > LONGEST) return `${d.length} Zeichen, erlaubt sind ${LONGEST}`;
  return pointsOn(d).some(([x, y]) => Math.abs(x) > SIDE + SLACK || y < -SLACK || y > 1 + SLACK) ? "die Linie verlässt den Bereich x von -1,5 bis 1,5 und y von 0 bis 1" : undefined;
}
