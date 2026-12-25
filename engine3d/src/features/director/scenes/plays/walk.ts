// Weg einer Figur in einer Szene (`figure`, FA-E-41). Reine Rechnung in Metern des Raums, für das Spiel und die Prüfung gleich.
import type { PlayOf } from "../../../../world/sceneSchema.ts";

type Way = Pick<PlayOf<"figure">, "points" | "speed" | "go">;
type Point = Way["points"][number];
export type Ground = readonly [x: number, z: number, ground: number];
export type Step = {
  at: Ground; moving: boolean;
  /** Richtung, in die der Weg hier zeigt, davor die des Anfangs, danach die des Endes. `undefined`: Die Figur hat keinen Weg. */
  along: readonly [dx: number, dz: number] | undefined;
};

const place = ([x, z, y = 0]: Point, [x2, z2, y2 = 0]: Point, k: number): Ground => [x + (x2 - x) * k, z + (z2 - z) * k, y + (y2 - y) * k];

/** Stand `t` Sekunden nach dem Anker des Bausteins. Das Tempo gilt in der Ebene. Vor dem ersten `go` steht sie am Anfang. */
export function stepAt({ points, speed = 0, go = [] }: Way, t: number): Step {
  let left = speed * go.reduce((sum, [from, to]) => sum + Math.max(0, Math.min(t, to) - from), 0), along: Step["along"];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long > 0) along = [b[0] - a[0], b[1] - a[1]];
    if (left < long) return { at: place(a, b, left / long), along, moving: go.some(([from, to]) => t >= from && t < to) };
    left -= long;
  }
  return { at: place(points.at(-1)!, points.at(-1)!, 0), along, moving: false };
}
/** Ort `[x, z, Höhe des Bodens]` eines Körpers `t` Sekunden nach dem Anker seines Bausteins, Meter des Raums */
export const placeAt = (way: Way, t: number): Ground => stepAt(way, t).at;

/** Zwei Einträge für dieselbe Figur: Es gilt der letzte, dessen erstes `go` erreicht ist, davor der erste, auch wenn seine Marke noch fehlt. `since`: Sekunden seit einer Marke */
export function activeOf<T extends { mark?: string | undefined; go?: Way["go"] }>(plays: readonly T[], since: (mark: string | undefined) => number | undefined): T {
  return plays.findLast(({ mark, go }) => (since(mark) ?? -Infinity) >= (go?.[0]?.[0] ?? 0)) ?? plays[0]!;
}
