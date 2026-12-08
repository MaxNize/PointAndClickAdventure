// Werkzeug „Assets einsetzen“ des Testraums (FA-DEV-18, Architektur: Testraum): Liste der Figuren und Gegenstände,
// Aufstellung zum Größenvergleich und die Platzierung als Schnipsel für room.json. Reine Funktionen, in Node testbar.
// Was auf der Bühne steht, kommt aus dem abgeleiteten Inhalt (geklemmt in die begehbare Fläche, ohne die Spielfigur).
import type { ContentIndex } from "../../../../../core/content/load.ts";
import type { Room } from "../../../../../core/schema/index.ts";
import { stageEntry } from "../../../buehne/derive.ts";
import { STAGE_ID, STAGE_SPAWN } from "../../../buehne/studio.ts";
import { placedKey } from "../../../setup/capture.ts";
import { place, type Placement, type Pose, type SetupChange, type TestraumSetup } from "../../../setup/setup.ts";

type Kind = Placement["kind"];
type Asset = { kind: Kind; ref: string };

/** Eine Zeile der Liste. `blocked` nennt den Grund, warum sich das Asset nicht setzen lässt. */
export type AssetRow = Asset & { key: string; name: string; onStage: boolean; blocked?: string };

export const PLAYER_REASON = "ist die Spielfigur";
export const NO_WORLD_SVG = "ohne world.svg";

const sortedIds = <T>(map: ReadonlyMap<string, T>): [string, T][] => [...map].sort(([a], [b]) => a.localeCompare(b));

/** Schlüssel (`data-actor`) und Pose aller gesetzten Akteure, wie die Bühne sie zeigt. */
export function stagePlacements(content: ContentIndex): Map<string, Asset & Pose> {
  const def = content.rooms.get(STAGE_ID)?.def;
  const all: (Asset & Pose)[] = [
    ...(def?.characters ?? []).map((c) => ({ kind: "character" as const, ref: c.character, x: c.x, y: c.y, facing: c.facing })),
    ...(def?.items ?? []).map((i) => ({ kind: "item" as const, ref: i.item, x: i.x, y: i.y, facing: "front" as const })),
  ];
  return new Map(all.map((p) => [placedKey(p), p]));
}

/** Figuren, dann Gegenstände, je nach ID. `content` ist der abgeleitete Inhalt mit Bühne und Spielfigur. */
export function assetRows(base: ContentIndex, content: ContentIndex): AssetRow[] {
  const player = content.game?.player ?? "";
  const shown = stagePlacements(content);
  const row = (kind: Kind, ref: string, name: string, blocked: string | undefined): AssetRow => {
    const key = placedKey({ kind, ref });
    return { kind, ref, key, name, onStage: shown.has(key), ...(blocked ? { blocked } : {}) };
  };
  return [
    ...sortedIds(base.characters).map(([ref, c]) => row("character", ref, c.def.name, ref === player ? PLAYER_REASON : undefined)),
    ...sortedIds(base.items).map(([ref, i]) => row("item", ref, i.def.name, i.worldSvg === undefined ? NO_WORLD_SVG : undefined)),
  ];
}

/** Kleinstes und größtes x des Außenrands der begehbaren Fläche auf Höhe `y`. Schneidet nichts: ganze Breite. */
export function spanAt(walkable: Room["walkable"], y: number): [number, number] {
  const ring = walkable.outer;
  const crossings = ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    if (a[1] === b[1] || (a[1] - y) * (b[1] - y) > 0) return [];
    return [a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])];
  });
  const xs = crossings.length > 0 ? crossings : ring.map((p) => p[0]);
  return [Math.min(...xs), Math.max(...xs)];
}

/** `n` Plätze auf der Basislinie des Spawns `start`, gleichmäßig über die Breite der Fläche, Blick nach vorn. */
export function slots(stage: Room, n: number): Pose[] {
  const y = Math.round(stage.spawns[STAGE_SPAWN]?.y ?? (stage.depth.far.y + stage.depth.near.y) / 2);
  const [left, right] = spanAt(stage.walkable, y);
  return Array.from({ length: n }, (_, i) => ({ x: Math.round(left + ((i + 0.5) * (right - left)) / n), y, facing: "front" }));
}

/** Alle Figuren und alle Gegenstände mit world.svg in der Reihenfolge der Aufstellung, je mit ihrem Platz. */
function lineUpPoses(base: ContentIndex, setup: TestraumSetup): (Asset & Pose)[] {
  const assets: Asset[] = [
    ...sortedIds(base.characters).map(([ref]) => ({ kind: "character" as const, ref })),
    ...sortedIds(base.items).filter(([, i]) => i.worldSvg !== undefined).map(([ref]) => ({ kind: "item" as const, ref })),
  ];
  const poses = slots(stageEntry(base, setup.stage).def, assets.length);
  return assets.map((a, i) => ({ ...a, ...poses[i]! }));
}

const asPlacement = ({ kind, ref, x, y, facing }: Asset & Pose): Placement => ({ kind, ref, x, y, facing });

/**
 * „Alle aufstellen“: alle Figuren auf einer Basislinie zum Größenvergleich, die Gegenstände mit world.svg dazu. Die
 * Spielfigur zählt als ihr Exemplar und rückt auf ihren Platz, alles andere Gesetzte fällt weg.
 */
export const lineUp = (base: ContentIndex): SetupChange => (s) => {
  const player = base.characters.has(s.player) ? s.player : "";
  const poses = lineUpPoses(base, s);
  const own = poses.find((p) => p.kind === "character" && p.ref === player);
  const placed = poses.filter((p) => p !== own).map(asPlacement);
  return own ? { ...s, placed, playerAt: { x: own.x, y: own.y, facing: own.facing } } : { ...s, placed };
};

/** „Setzen“: das Asset an seinen Platz aus „Alle aufstellen“. */
export const placeAsset = (base: ContentIndex, kind: Kind, ref: string): SetupChange => (s) => {
  const at = lineUpPoses(base, s).find((p) => p.kind === kind && p.ref === ref);
  return at ? place(asPlacement(at))(s) : s;
};

/** „Alle entfernen“: Die Spielfigur bleibt. */
export const removeAll: SetupChange = (s) => ({ ...s, placed: [] });

/** Platzierung des Akteurs `key` als Schnipsel für `characters` bzw. `items` in room.json, ganze Einheiten. */
export function snippet(content: ContentIndex, key: string): string | undefined {
  const p = stagePlacements(content).get(key);
  if (!p) return undefined;
  const at = { x: Math.round(p.x), y: Math.round(p.y) };
  return JSON.stringify(p.kind === "character" ? { character: p.ref, ...at, facing: p.facing } : { item: p.ref, ...at }, null, 2);
}
