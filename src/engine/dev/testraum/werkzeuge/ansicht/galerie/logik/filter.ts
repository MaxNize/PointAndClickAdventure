// Einstellungen und Filter der Asset-Galerie (FA-DEV-23, Architektur: Testraum). Die Einstellungen stehen im Setup als
// `w.galerie=<JSON>`, auch ob die Galerie als Reiter offen ist: Das Gerüst hält den Reiter nicht in der URL. Nur
// abweichende Werte stehen darin, ohne Abweichung fehlt `w.galerie`. Reine Funktionen, in Node testbar.
import { setTool, type SetupChange } from "../../../../setup/setup.ts";
import type { Tile, TileGroup } from "./tiles.ts";

export const GALLERY_ID = "galerie";
export const BACKGROUNDS = ["hell", "dunkel", "schach"] as const;
export const SIZES = ["klein", "mittel", "gross"] as const;
export type Background = (typeof BACKGROUNDS)[number];
export type Size = (typeof SIZES)[number];

export type GallerySettings = {
  /** Galerie als Hauptreiter offen */
  open: boolean;
  background: Background;
  size: Size;
  /** Textfilter auf die ID, bei Props auch auf Kategorie und Tags, ohne Groß- und Kleinschreibung */
  query: string;
  /** Gegenstände nur dieses Typs (`quest`, `alchemie`, …), `""` alle */
  itemType: string;
};

export const DEFAULT_SETTINGS: GallerySettings = { open: false, background: "hell", size: "mittel", query: "", itemType: "" };

/** Form in der URL: kurze Schlüssel, nur Abweichungen von `DEFAULT_SETTINGS`. */
type Stored = { open?: boolean; bg?: Background; size?: Size; q?: string; typ?: string };
const CHECKS: Record<keyof Stored, (v: unknown) => boolean> = {
  open: (v) => typeof v === "boolean",
  bg: (v) => (BACKGROUNDS as readonly unknown[]).includes(v),
  size: (v) => (SIZES as readonly unknown[]).includes(v),
  q: (v) => typeof v === "string",
  typ: (v) => typeof v === "string",
};
const KEYS: Readonly<Record<keyof Stored, keyof GallerySettings>> = { open: "open", bg: "background", size: "size", q: "query", typ: "itemType" };

export type ParsedSettings = { settings: GallerySettings; error?: string };

/** Einstellung aus dem Setup. Falsche Form: Vorgabe und eine Meldung, was nicht passt. */
export function parseSettings(raw: unknown): ParsedSettings {
  if (raw === undefined) return { settings: DEFAULT_SETTINGS };
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { settings: DEFAULT_SETTINGS, error: "erwartet ein Objekt" };
  const wrong = Object.entries(raw).find(([k, v]) => !Object.hasOwn(CHECKS, k) || !CHECKS[k as keyof Stored](v));
  if (wrong) return { settings: DEFAULT_SETTINGS, error: `„${wrong[0]}“: ${JSON.stringify(wrong[1])} passt nicht` };
  const read = Object.entries(raw).map(([k, v]) => [KEYS[k as keyof Stored], v]);
  return { settings: { ...DEFAULT_SETTINGS, ...Object.fromEntries(read) } };
}

/** Form für das Setup, `undefined` ohne Abweichung von der Vorgabe (dann fehlt `w.galerie` in der URL). */
export function storeSettings(s: GallerySettings): Stored | undefined {
  const changed = Object.entries(KEYS).filter(([, key]) => s[key] !== DEFAULT_SETTINGS[key]);
  return changed.length === 0 ? undefined : Object.fromEntries(changed.map(([short, key]) => [short, s[key]]));
}

/** Ändert Einstellungen auf dem jeweils aktuellen Setup. Eine ungültige Einstellung wird dabei durch die Vorgabe ersetzt. */
export const changeSettings = (patch: Partial<GallerySettings>): SetupChange => (s) =>
  setTool(GALLERY_ID, storeSettings({ ...parseSettings(s.tools[GALLERY_ID]).settings, ...patch }))(s);

/** Typ für den Filter: Gibt es keinen Gegenstand dieses Typs, gelten alle (`""`), statt alles wegzufiltern. */
export const activeItemType = (groups: readonly TileGroup[], itemType: string): string =>
  itemTypes(groups).includes(itemType) ? itemType : "";

const matches = (t: Tile, query: string) =>
  [t.id, t.category ?? "", ...(t.tags ?? [])].some((text) => text.toLowerCase().includes(query));

/** Kacheln nach Text (ID, bei Props auch Kategorie und Tags), Gegenstände zusätzlich nach Typ. Leere Gruppen bleiben, damit ihr Titel „0“ zeigen kann. */
export function filterGroups(groups: readonly TileGroup[], s: Pick<GallerySettings, "query" | "itemType">): TileGroup[] {
  const query = s.query.trim().toLowerCase();
  const type = activeItemType(groups, s.itemType);
  return groups.map((g) => ({
    ...g,
    tiles: g.tiles.filter(
      (t) => matches(t, query) && (type === "" || t.itemType === undefined || t.itemType === type),
    ),
  }));
}

/** Typen der Gegenstände für den Filter, sortiert. */
export const itemTypes = (groups: readonly TileGroup[]): string[] =>
  [...new Set(groups.flatMap((g) => g.tiles.flatMap((t) => (t.itemType === undefined ? [] : [t.itemType]))))].sort();
