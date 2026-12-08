// Kacheln der Asset-Galerie (FA-DEV-23, Architektur: Testraum): je icon.svg und je world.svg eines Gegenstands eine
// Kachel, je Raum eine, je Figur und Ansicht eine. Die Ansichten einer Figur bestimmt die Figuren-Vorschau
// (`previewEntries`): jede Ansicht, die in animations.json für mindestens eine Animation steht. Jede Art kommt aus
// einer Quelle in `TILE_SOURCES`, eine weitere Art (Props, FA-DEV-25) ist eine weitere Quelle. Reine Funktionen, in
// Node testbar.
import type { ContentIndex } from "../../../../../../core/content/load.ts";
import { classifyPath } from "../../../../../../core/content/paths.ts";
import type { View } from "../../../../../../core/scene/view.ts";
import type { ContentError, Room } from "../../../../../../core/schema/index.ts";
import { previewEntries, VIEWS } from "../../../../../figuren-vorschau/entries.ts";

export type TileKind = "icon" | "world" | "room" | "character-view";

export type Tile = {
  kind: TileKind;
  /** Eindeutig über alle Kacheln, z. B. `character-view:figur-a:side` */
  key: string;
  /** ID des Assets (Gegenstand, Raum, Figur) */
  id: string;
  /** SVG-Text, `undefined`, wenn die Datei fehlt (z. B. character.svg) */
  svg: string | undefined;
  /** Dateien des Assets. Inhaltsfehler zu einer davon markieren die Kachel. */
  files: readonly string[];
  errors: ContentError[];
  view?: View;
  /** Gegenstand: `type` aus item.json und Typordner (`undefined` beim flachen Pfad `items/<id>/`) */
  itemType?: string;
  folder?: string;
  /** Raum: Definition für die Reihenfolge der Ebenen */
  room?: Room;
};

export type TileDraft = Omit<Tile, "errors">;
export type TileSource = { group: string; title: string; tiles(content: ContentIndex): TileDraft[] };
export type TileGroup = { group: string; title: string; tiles: Tile[] };

export const KIND_LABEL: Readonly<Record<TileKind, string>> = {
  icon: "Icon", world: "im Raum", room: "Raum", "character-view": "Ansicht",
};

const sibling = (file: string, name: string) => file.replace(/[^/]+$/, name);
const byId = <T>(map: ReadonlyMap<string, T>): [string, T][] => [...map].sort(([a], [b]) => a.localeCompare(b));

const items: TileSource = {
  group: "items",
  title: "Gegenstände",
  tiles: (content) =>
    byId(content.items).flatMap(([id, entry]) => {
      const path = classifyPath(entry.file);
      const folder = "folder" in path ? path.folder : undefined;
      const common = { id, itemType: entry.def.type, ...(folder === undefined ? {} : { folder }) };
      const icon: TileDraft[] = entry.iconSvg === undefined ? [] : [{
        ...common, kind: "icon", key: `icon:${id}`, svg: entry.iconSvg, files: [entry.file, sibling(entry.file, "icon.svg")],
      }];
      const world: TileDraft[] = entry.worldSvg === undefined ? [] : [{
        ...common, kind: "world", key: `world:${id}`, svg: entry.worldSvg, files: [entry.file, sibling(entry.file, "world.svg")],
      }];
      return [...icon, ...world];
    }),
};

const rooms: TileSource = {
  group: "rooms",
  title: "Räume",
  tiles: (content) =>
    byId(content.rooms).map(([id, entry]) => ({
      kind: "room", key: `room:${id}`, id, svg: entry.svg, room: entry.def, files: [entry.file, sibling(entry.file, "room.svg")],
    })),
};

/** Ansichten einer Figur wie in der Figuren-Vorschau, jede einmal, in der Reihenfolge side, front, back. */
export const characterViews = (entry: Parameters<typeof previewEntries>[0]): View[] => {
  const used = new Set(previewEntries(entry).map((e) => e.view));
  return VIEWS.filter((v) => used.has(v));
};

const characters: TileSource = {
  group: "characters",
  title: "Figuren",
  tiles: (content) =>
    byId(content.characters).flatMap(([id, entry]) => {
      const files = [entry.file, sibling(entry.file, "character.svg"), sibling(entry.file, "animations.json")];
      return characterViews(entry.animations).map((view): TileDraft => ({
        kind: "character-view", key: `character-view:${id}:${view}`, id, view, svg: entry.svg, files,
      }));
    }),
};

/** Quellen der Galerie in ihrer Reihenfolge. Props (FA-DEV-25) kommen als weitere Quelle dazu. */
export const TILE_SOURCES: readonly TileSource[] = [items, rooms, characters];

/** Gruppen mit allen Kacheln. Inhaltsfehler zu den Dateien einer Kachel hängen an ihr, die Kachel bleibt. */
export function galleryGroups(
  content: ContentIndex, errors: readonly ContentError[], sources: readonly TileSource[] = TILE_SOURCES,
): TileGroup[] {
  return sources.map(({ group, title, tiles }) => ({
    group,
    title,
    tiles: tiles(content).map((t) => ({ ...t, errors: errors.filter((e) => t.files.includes(e.file)) })),
  }));
}

/** Figuren ohne Ansicht (ohne animations.json oder ohne Ansicht darin): Sie haben keine Kachel, die Galerie nennt sie. */
export const charactersWithoutView = (content: ContentIndex): string[] =>
  byId(content.characters).filter(([, e]) => characterViews(e.animations).length === 0).map(([id]) => id);
