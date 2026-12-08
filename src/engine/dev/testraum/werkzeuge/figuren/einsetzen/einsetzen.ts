// Werkzeug „Assets einsetzen“ des Testraums (FA-DEV-18, Architektur: Testraum): Liste der Figuren und Gegenstände,
// „Alle aufstellen“ zum Größenvergleich, Übernehmen als Spielfigur und die Platzierung als Schnipsel für room.json.
// Reine Funktionen, in Node testbar. Was auf der Bühne steht, kommt aus dem abgeleiteten Inhalt (geklemmt in die
// begehbare Fläche, ohne die Spielfigur). Wo die Plätze liegen, rechnet aufstellung/aufstellung.ts.
import type { ContentIndex } from "../../../../../core/content/load.ts";
import type { GameState } from "../../../../../core/runtime/state.ts";
import { stageEntry } from "../../../buehne/derive.ts";
import { STAGE_ID } from "../../../buehne/studio.ts";
import { placedKey, takeOver } from "../../../setup/capture.ts";
import { place, removePlaced, type Placement, type Pose, type SetupChange, type TestraumSetup } from "../../../setup/setup.ts";
import { assetWidth, layout } from "./aufstellung/aufstellung.ts";

type Kind = Placement["kind"];
type Asset = { kind: Kind; ref: string };

/** Eine Zeile der Liste. `blocked` nennt den Grund, warum sich das Asset nicht setzen lässt. */
export type AssetRow = Asset & { key: string; name: string; onStage: boolean; blocked?: string };

export const PLAYER_REASON = "ist die Spielfigur";
export const NO_WORLD_SVG = "ohne world.svg";
export const NO_CHARACTER_SVG = "ohne character.svg";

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

const characterReason = (ref: string, svg: string | undefined, player: string) =>
  ref === player ? PLAYER_REASON : svg === undefined ? NO_CHARACTER_SVG : undefined;

/** Figuren, dann Gegenstände, je nach ID. `content` ist der abgeleitete Inhalt mit Bühne und Spielfigur. */
export function assetRows(base: ContentIndex, content: ContentIndex): AssetRow[] {
  const player = content.game?.player ?? "";
  const shown = stagePlacements(content);
  const row = (kind: Kind, ref: string, name: string, blocked: string | undefined): AssetRow => {
    const key = placedKey({ kind, ref });
    return { kind, ref, key, name, onStage: shown.has(key), ...(blocked ? { blocked } : {}) };
  };
  return [
    ...sortedIds(base.characters).map(([ref, c]) => row("character", ref, c.def.name, characterReason(ref, c.svg, player))),
    ...sortedIds(base.items).map(([ref, i]) => row("item", ref, i.def.name, i.worldSvg === undefined ? NO_WORLD_SVG : undefined)),
  ];
}

/** Alle Figuren mit character.svg und alle Gegenstände mit world.svg in der Reihenfolge der Aufstellung. */
function lineUpAssets(base: ContentIndex): Asset[] {
  return [
    ...sortedIds(base.characters).filter(([, c]) => c.svg !== undefined).map(([ref]) => ({ kind: "character" as const, ref })),
    ...sortedIds(base.items).filter(([, i]) => i.worldSvg !== undefined).map(([ref]) => ({ kind: "item" as const, ref })),
  ];
}

/** Jedes aufzustellende Asset mit seinem Platz, dazu die Anzahl der Reihen. */
export function lineUpPlan(base: ContentIndex, setup: TestraumSetup): { poses: (Asset & Pose)[]; rows: number } {
  const assets = lineUpAssets(base);
  const plan = layout(stageEntry(base, setup.stage).def, assets.map((a) => assetWidth(base, a)));
  return { poses: assets.map((a, i) => ({ ...a, ...plan.poses[i]! })), rows: plan.rows };
}

const asPlacement = ({ kind, ref, x, y, facing }: Asset & Pose): Placement => ({ kind, ref, x, y, facing });

/**
 * „Alle aufstellen“: alle Figuren zum Größenvergleich nebeneinander, die Gegenstände mit world.svg dazu. Die Spielfigur
 * zählt als ihr Exemplar und rückt auf ihren Platz, alles andere Gesetzte fällt weg.
 */
export const lineUp = (base: ContentIndex): SetupChange => (s) => {
  const player = base.characters.has(s.player) ? s.player : "";
  const { poses } = lineUpPlan(base, s);
  const own = poses.find((p) => p.kind === "character" && p.ref === player);
  const placed = poses.filter((p) => p !== own).map(asPlacement);
  return own ? { ...s, placed, playerAt: { x: own.x, y: own.y, facing: own.facing } } : { ...s, placed };
};

/** „Setzen“: das Asset an seinen Platz aus „Alle aufstellen“. */
export const placeAsset = (base: ContentIndex, kind: Kind, ref: string): SetupChange => (s) => {
  const at = lineUpPlan(base, s).poses.find((p) => p.kind === kind && p.ref === ref);
  return at ? place(asPlacement(at))(s) : s;
};

/** „Alle entfernen“: Die Spielfigur bleibt, auch versteckte Einträge (z. B. der Spielfigur) fallen weg. */
export const removeAll: SetupChange = (s) => ({ ...s, placed: [] });

/**
 * Eine gesetzte Figur wird Spielfigur (`takeOver`). Ein versteckter Eintrag der bisherigen Spielfigur in `placed`
 * (sie war gesetzt, bevor sie Spielfigur wurde) fällt vorher weg, sonst stünde sie mit der alten Pose zweimal darin.
 */
export const adopt = (character: string, state: GameState): SetupChange => (s) =>
  takeOver(removePlaced("character", s.player)(s), character, state);

/** Platzierung des Akteurs `key` für `characters` bzw. `items` in room.json, gültig nach dem Raum-Schema, ganze Einheiten. */
export function snippet(content: ContentIndex, key: string): string | undefined {
  const p = stagePlacements(content).get(key);
  if (!p) return undefined;
  const at = { x: Math.round(p.x), y: Math.round(p.y) };
  const entry =
    p.kind === "character"
      ? { character: p.ref, ...at, facing: p.facing, walkTo: at, verbs: { look: [] } }
      : { item: p.ref, ...at, walkTo: at };
  return JSON.stringify(entry, null, 2);
}
