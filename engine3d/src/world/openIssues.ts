// Prüft die Wände eines offenen Raums (world3d, `frame.open`): Jede ist eine Strecke auf einer Kante des Umrisses.
import { ON, onEdge } from "./annexIssues.ts";
import type { Issue } from "./issues.ts";
import { DEFAULT_OUTLINE } from "./roomShape.ts";
import type { Room3D } from "./schema.ts";

export function openIssues({ frame: { outline, open } }: Pick<Room3D, "frame">, base: string): Issue[] {
  return (open?.walls ?? []).flatMap(({ from, to }, i) => {
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) > ON && onEdge(outline ?? DEFAULT_OUTLINE, from, to)) return [];
    return [{ level: "error", code: "room3d.open-wall", file: base, path: `frame.open.walls[${i}]`, message: "„from“ und „to“ sind zwei Punkte auf derselben Kante von „frame.outline“" } satisfies Issue];
  });
}
