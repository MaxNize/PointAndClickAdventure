// Ordnet einen Pfad unter content/ seiner Dateiart zu (Asset-Vertrag: Verzeichnis). Der Ordner- bzw. Dateiname ist die ID.

export type ContentFileKind =
  | "game"
  | "room"
  | "roomSvg"
  | "character"
  | "characterSvg"
  | "animations"
  | "dialog"
  | "cutscene"
  | "item"
  | "itemWorld"
  | "itemIcon"
  | "prop"
  | "propSvg"
  | "recipe"
  | "counter"
  | "scale"
  | "book"
  | "clock";

export type ClassifiedPath =
  /**
   * `folder`: Typordner eines Gegenstands (`quest`, `alchemie`), fehlt beim flachen Pfad `items/<id>/` (FA-G-12).
   * Bei Props die Kategorie, ungeprüft: Das ID-Format prüft der Loader (`prop.category-invalid`, FA-E-25).
   */
  | { kind: ContentFileKind; id: string; folder?: string }
  /** im Vertrag vorgesehen, aber noch ohne Schema (Lösungsweg, Zustände) */
  | { kind: "later" }
  | { kind: "unknown" };

const SEG = "(?<id>[^/]+)";
/**
 * Gegenstand flach (`items/<id>/`) oder im Typordner (`items/quest/<id>/`, `items/alchemie/<id>/`, FA-G-12).
 * `quest` und `alchemie` sind direkt unter `items/` immer Typordner und als Gegenstands-ID nicht möglich, weder flach
 * noch im Typordner.
 */
const ITEM = "content/items/(?:(?<folder>quest|alchemie)/)?(?!(?:quest|alchemie)/)(?<id>[^/]+)";
/** Prop: `props/<kategorie>/<prop-id>/` (FA-E-25). Jeder Ordnername ist eine Kategorie, die Engine führt keine Liste. */
const PROP = "content/props/(?<folder>[^/]+)/(?<id>[^/]+)";

const RULES: ReadonlyArray<[RegExp, ContentFileKind | "later"]> = [
  [/^content\/game\.json$/, "game"],
  [new RegExp(`^content/rooms/${SEG}/room\\.json$`), "room"],
  [new RegExp(`^content/rooms/${SEG}/room\\.svg$`), "roomSvg"],
  [new RegExp(`^content/characters/${SEG}/character\\.json$`), "character"],
  [new RegExp(`^content/characters/${SEG}/character\\.svg$`), "characterSvg"],
  [new RegExp(`^content/characters/${SEG}/animations\\.json$`), "animations"],
  [new RegExp(`^content/dialogs/${SEG}\\.json$`), "dialog"],
  [new RegExp(`^content/cutscenes/${SEG}\\.json$`), "cutscene"],
  [new RegExp(`^${ITEM}/world\\.svg$`), "itemWorld"],
  [new RegExp(`^${ITEM}/item\\.json$`), "item"],
  [new RegExp(`^${ITEM}/icon\\.svg$`), "itemIcon"],
  [new RegExp(`^${PROP}/prop\\.json$`), "prop"],
  [new RegExp(`^${PROP}/prop\\.svg$`), "propSvg"],
  [new RegExp(`^content/recipes/${SEG}\\.json$`), "recipe"],
  [new RegExp(`^content/counters/${SEG}\\.json$`), "counter"],
  [new RegExp(`^content/scales/${SEG}\\.json$`), "scale"],
  [new RegExp(`^content/books/${SEG}\\.json$`), "book"],
  [new RegExp(`^content/clocks/${SEG}\\.json$`), "clock"],
  [/^content\/walkthrough\.json$/, "later"],
  [/^content\/states\/(manual\/)?[^/]+\.json$/, "later"],
];

export function classifyPath(path: string): ClassifiedPath {
  for (const [re, kind] of RULES) {
    const m = re.exec(path);
    if (!m) continue;
    if (kind === "later") return { kind };
    const { id = "", folder } = m.groups ?? {};
    return folder === undefined ? { kind, id } : { kind, id, folder };
  }
  return { kind: "unknown" };
}
