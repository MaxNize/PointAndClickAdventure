// Aufstellung für „Alle aufstellen“ im Testraum (FA-DEV-18, Architektur: Testraum). Die Plätze liegen auf den freien
// Abschnitten der begehbaren Fläche (Außenrand minus Löcher, bei U-Form mehrere Abschnitte), gleichmäßig über deren
// Gesamtlänge. Der Abstand richtet sich nach dem breitesten Asset bei der Skalierung der Basislinie. Reicht eine Reihe
// nicht, kommen weitere Reihen auf eigenen Basislinien dazu, von hinten nach vorn. Reine Funktionen, in Node testbar.
import type { ContentIndex } from "../../../../../../core/content/load.ts";
import { rings, ringEdges } from "../../../../../../core/geometry/polygon.ts";
import { depthScale } from "../../../../../../core/scene/depth.ts";
import type { Room } from "../../../../../../core/schema/index.ts";
import { STAGE_SPAWN } from "../../../../buehne/studio.ts";
import type { Placement, Pose } from "../../../../setup/setup.ts";

export type Interval = readonly [number, number];
export type Layout = { poses: Pose[]; rows: number };
type Row = { y: number; spans: Interval[]; capacity: number };

/** Abstand zwischen zwei Plätzen in Breiten des breitesten Assets. */
export const SPACING = 1.1;
/** Mehr Reihen gibt es nicht. Reichen auch sie nicht, rücken die Plätze enger zusammen. */
export const MAX_ROWS = 6;

/** Freie Abschnitte der begehbaren Fläche auf Höhe `y`, von links nach rechts (gerade-ungerade über alle Ränder). */
export function intervalsAt(walkable: Room["walkable"], y: number): Interval[] {
  const xs = rings(walkable)
    .flatMap(ringEdges)
    .flatMap(([a, b]) => ((a[1] > y) !== (b[1] > y) ? [a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])] : []))
    .sort((p, q) => p - q);
  const spans: Interval[] = [];
  for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1]! > xs[i]!) spans.push([xs[i]!, xs[i + 1]!]);
  return spans;
}

const lengthOf = (spans: readonly Interval[]) => spans.reduce((sum, [l, r]) => sum + r - l, 0);

/** Punkt, der `d` Einheiten entlang der aneinandergereihten Abschnitte liegt. */
function atLength(spans: readonly Interval[], d: number): number {
  let rest = d;
  for (const [l, r] of spans) {
    if (rest <= r - l) return l + rest;
    rest -= r - l;
  }
  return spans.at(-1)?.[1] ?? 0;
}

/** `n` Plätze auf Höhe `y`, gleichmäßig über die Gesamtlänge der Abschnitte, Blick nach vorn. */
export function spread(spans: readonly Interval[], n: number, y: number): Pose[] {
  const total = lengthOf(spans);
  return Array.from({ length: n }, (_, i) => ({ x: Math.round(atLength(spans, ((i + 0.5) * total) / n)), y, facing: "front" as const }));
}

const VIEWBOX = /viewBox\s*=\s*["']\s*[-+\d.eE]+[\s,]+[-+\d.eE]+[\s,]+([+\d.eE]+)[\s,]+([+\d.eE]+)/;

function viewBoxSize(svg: string | undefined): { width: number; height: number } | undefined {
  const m = svg === undefined ? null : VIEWBOX.exec(svg);
  const size = m ? { width: Number(m[1]), height: Number(m[2]) } : undefined;
  return size && size.width > 0 && size.height > 0 ? size : undefined;
}

/** Breite eines Assets bei Skalierung 1 in Raumeinheiten, grob aus der viewBox wie beim Zeichnen. */
export function assetWidth(base: ContentIndex, asset: Pick<Placement, "kind" | "ref">): number {
  if (asset.kind === "item") return viewBoxSize(base.items.get(asset.ref)?.worldSvg)?.width ?? 100;
  const c = base.characters.get(asset.ref);
  const size = viewBoxSize(c?.svg);
  const height = c?.def.height ?? 200;
  return size ? (height / size.height) * size.width : height / 2;
}

/** Basislinien für `r` Reihen: eine auf dem Spawn `start`, mehrere gleichmäßig über die Höhe der Fläche. */
function rowYs(stage: Room, r: number): number[] {
  const ys = stage.walkable.outer.map((p) => p[1]);
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  if (r === 1) return [Math.round(stage.spawns[STAGE_SPAWN]?.y ?? (top + bottom) / 2)];
  return Array.from({ length: r }, (_, j) => Math.round(top + ((j + 0.5) * (bottom - top)) / r));
}

/** Mindestabstand zweier Plätze auf Höhe `y` für Assets der Breite `width` (bei Skalierung 1). */
export const minGap = (stage: Room, y: number, width: number): number => Math.max(1, width * depthScale(y, stage.depth) * SPACING);

function rowAt(stage: Room, y: number, width: number): Row {
  const found = intervalsAt(stage.walkable, y);
  const xs = stage.walkable.outer.map((p) => p[0]);
  const spans = found.length > 0 ? found : [[Math.min(...xs), Math.max(...xs)] as const];
  return { y, spans, capacity: Math.floor(lengthOf(spans) / minGap(stage, y, width)) };
}

/** Reihe mit dem meisten Platz im Verhältnis zur Kapazität, bei Gleichstand die hintere. -1: alle voll. */
const emptiest = (caps: readonly number[], counts: readonly number[]) =>
  caps.reduce((best, cap, j) => (counts[j]! < cap && (best < 0 || counts[j]! / cap < counts[best]! / caps[best]!) ? j : best), -1);

/** Verteilt `n` Plätze auf Reihen mit den Kapazitäten `caps`, gleichmäßig gefüllt. `undefined`, wenn sie nicht reichen. */
export function split(caps: readonly number[], n: number): number[] | undefined {
  const counts = caps.map(() => 0);
  for (let k = 0; k < n; k++) {
    const j = emptiest(caps, counts);
    if (j < 0) return undefined;
    counts[j]!++;
  }
  return counts;
}

const placeRows = (rows: readonly Row[], counts: readonly number[]): Layout => ({
  poses: rows.flatMap((row, j) => spread(row.spans, counts[j]!, row.y)),
  rows: counts.filter((c) => c > 0).length,
});

/** Plätze für Assets der Breiten `widths` (bei Skalierung 1), in dieser Reihenfolge von hinten links nach vorn rechts. */
export function layout(stage: Room, widths: readonly number[]): Layout {
  const n = widths.length;
  const widest = Math.max(0, ...widths);
  for (let r = 1; r <= MAX_ROWS; r++) {
    const rows = rowYs(stage, r).map((y) => rowAt(stage, y, widest));
    const counts = split(rows.map((row) => row.capacity), n);
    if (counts) return placeRows(rows, counts);
  }
  const rows = rowYs(stage, MAX_ROWS).map((y) => rowAt(stage, y, widest));
  return placeRows(rows, split(rows.map(() => n), n)!);
}
