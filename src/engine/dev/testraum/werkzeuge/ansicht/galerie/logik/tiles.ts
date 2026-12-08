// Kacheln der Asset-Galerie (FA-DEV-23, Architektur: Testraum): je icon.svg und je world.svg eines Gegenstands eine
// Kachel, je Raum eine, je Figur und Ansicht eine, dazu je Prop eine (FA-DEV-25, mit Kategorie und Tags). Ansichten sind die drei Pflichtgruppen des Vertrags (`view-side`,
// `view-front`, `view-back`, Asset-Vertrag: Figur), unabhängig von animations.json, die fehlen darf. Nach links
// spiegelt die Engine `view-side`, das ist keine eigene Ansicht. Fehlt eine Gruppe oder character.svg, bleibt die
// Kachel und zeigt den Fehler. Jede Art kommt aus einer Quelle in `TILE_SOURCES`. Reine Funktionen, in Node testbar.
import type { ContentIndex } from "../../../../../../core/content/load.ts";
import { classifyPath } from "../../../../../../core/content/paths.ts";
import type { View } from "../../../../../../core/scene/view.ts";
import type { ContentError, Room } from "../../../../../../core/schema/index.ts";
import { VIEWS } from "../../../../../figuren-vorschau/entries.ts";

/** Arten der Galerie. Eine weitere Art ergänzt den Typ, `KIND_LABEL` und eine Quelle. */
export const TILE_KINDS = ["icon", "world", "room", "character-view", "prop"] as const;
export type TileKind = (typeof TILE_KINDS)[number];

export type Tile = {
  kind: TileKind;
  /** Eindeutig über alle Kacheln, z. B. `character-view:figur-a:side` */
  key: string;
  /** ID des Assets (Gegenstand, Raum, Figur) */
  id: string;
  /** SVG-Text, `undefined`, wenn die Datei fehlt (z. B. character.svg) */
  svg: string | undefined;
  /** SVG-Datei der Kachel. Inhaltsfehler zu ihr markieren die Kachel, Befunde zu JSON-Dateien nicht. */
  file: string;
  errors: ContentError[];
  view?: View;
  /** Gegenstand: `type` aus item.json und Typordner (`undefined` beim flachen Pfad `items/<id>/`) */
  itemType?: string;
  folder?: string;
  /** Raum: Definition für die Reihenfolge der Ebenen */
  room?: Room;
  /** Prop: `name` und `tags` aus prop.json (ohne `tags` leer), Kategorie ist der Ordnername unter `content/props/` */
  name?: string;
  category?: string;
  tags?: string[];
};

export type TileDraft = Omit<Tile, "errors">;
export type TileSource = {
  group: string;
  title: string;
  tiles(content: ContentIndex): TileDraft[];
  /** Assets der Gruppe ohne Kachel, mit Grund, z. B. Gegenstand ohne SVG */
  without?(content: ContentIndex): string[];
};
export type TileGroup = { group: string; title: string; tiles: Tile[]; without: string[] };

export const KIND_LABEL: Readonly<Record<TileKind, string>> = {
  icon: "Icon", world: "im Raum", room: "Raum", "character-view": "Ansicht", prop: "Prop",
};
export const VIEW_LABEL: Readonly<Record<View, string>> = { side: "Seite", front: "Vorn", back: "Hinten" };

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
        ...common, kind: "icon", key: `icon:${id}`, svg: entry.iconSvg, file: sibling(entry.file, "icon.svg"),
      }];
      const world: TileDraft[] = entry.worldSvg === undefined ? [] : [{
        ...common, kind: "world", key: `world:${id}`, svg: entry.worldSvg, file: sibling(entry.file, "world.svg"),
      }];
      return [...icon, ...world];
    }),
  without: (content) =>
    byId(content.items).filter(([, e]) => e.iconSvg === undefined && e.worldSvg === undefined).map(([id]) => `${id} (ohne icon.svg und world.svg)`),
};

const rooms: TileSource = {
  group: "rooms",
  title: "Räume",
  tiles: (content) =>
    byId(content.rooms).map(([id, entry]) => ({
      kind: "room", key: `room:${id}`, id, svg: entry.svg, room: entry.def, file: sibling(entry.file, "room.svg"),
    })),
};

const characters: TileSource = {
  group: "characters",
  title: "Figuren",
  tiles: (content) =>
    byId(content.characters).flatMap(([id, entry]) =>
      VIEWS.map((view): TileDraft => ({
        kind: "character-view", key: `character-view:${id}:${view}`, id, view, svg: entry.svg, file: sibling(entry.file, "character.svg"),
      })),
    ),
};

// Je Prop eine Kachel, nicht je Platzierung. Kategorie ist der Ordner, Tags stehen in prop.json (Asset-Vertrag: Prop).
const props: TileSource = {
  group: "props",
  title: "Props",
  tiles: (content) =>
    byId(content.props).map(([id, entry]) => ({
      kind: "prop", key: `prop:${id}`, id, svg: entry.svg, file: sibling(entry.file, "prop.svg"),
      name: entry.def.name, category: entry.category, tags: entry.def.tags ?? [],
    })),
};

/** Quellen der Galerie in ihrer Reihenfolge. */
export const TILE_SOURCES: readonly TileSource[] = [items, rooms, characters, props];

/** Betrifft der Befund die gezeigte Grafik? Datei der Kachel, bei Figuren nur Befunde ohne oder zu ihrer Ansicht. */
export function concerns(tile: TileDraft, e: ContentError): boolean {
  if (e.file !== tile.file) return false;
  const views = VIEWS.filter((v) => e.message.includes(`view-${v}`));
  return tile.view === undefined || views.length === 0 || views.includes(tile.view);
}

/** Gruppen mit allen Kacheln. Inhaltsfehler zur Grafik einer Kachel hängen an ihr, die Kachel bleibt. */
export function galleryGroups(
  content: ContentIndex, errors: readonly ContentError[], sources: readonly TileSource[] = TILE_SOURCES,
): TileGroup[] {
  return sources.map(({ group, title, tiles, without }) => ({
    group,
    title,
    tiles: tiles(content).map((t) => ({ ...t, errors: errors.filter((e) => concerns(t, e)) })),
    without: without?.(content) ?? [],
  }));
}

export type ErrorSummary = { code: string; count: number; messages: string[] };

/** Gleiche Codes zusammengefasst, in der Reihenfolge ihres ersten Auftretens. */
export function summarizeErrors(errors: readonly ContentError[]): ErrorSummary[] {
  const byCode = new Map<string, ErrorSummary>();
  for (const e of errors) {
    const entry = byCode.get(e.code) ?? { code: e.code, count: 0, messages: [] };
    entry.count += 1;
    entry.messages.push(e.message);
    byCode.set(e.code, entry);
  }
  return [...byCode.values()];
}
