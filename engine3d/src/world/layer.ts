// Ein Kapitel als Schicht über einem anderen Spiel (`over` in tools/lib/games.mjs): Beide Inhalte werden vor dem Kern zu einem
// Spiel. Vor dem Flag `since` gelten die Einträge des Grundspiels, danach die der Schicht. Mehr als zwei Ebenen faltet layerStack.ts.
// Klickziele stehen in layerHotspots.ts, die gemeinsamen Verknüpfungen in layerRules.ts, die 3D-Seite in layerWorld.ts.
// Baugerüst: Mit dem Umzug des Kapitels ins Hauptspiel entfallen diese Dateien. Regeln: docs/vertrag/schicht.md.
import { z } from "zod";
import type { CarriedState, ContentFiles } from "@engine/core/content/load.ts";
import { flag, id, positive } from "@engine/core/schema/common.ts";
import { contentSchemas, parseContent, type Condition, type ContentError, type Effect, type Room } from "@engine/core/schema/index.ts";
import type { WorldState } from "@engine/core/state/conditions.ts";
import { joinHotspots } from "./layerHotspots.ts";
import { either, fail, invalid, isRecord, only, withoutShape, type Ctx } from "./layerRules.ts";
import { strict } from "./strict.ts";

/** Datei der Schicht neben ihrem Ordner `content/` */
export const LAYER_FILE = "schicht.json";
const layerSchema = strict({
  schemaVersion: z.literal(1),
  /** Ab diesem Flag gilt die Schicht */
  since: flag,
  /** Spielstand, mit dem das Grundspiel endet. Damit beginnt die Schicht, wenn man sie allein startet. */
  start: strict({ flags: z.array(flag), inventory: z.array(strict({ item: id, count: positive.int() })) }),
});
export type Layer = Pick<z.infer<typeof layerSchema>, "since" | "start">;

/** `text`: Inhalt der Datei, `undefined`, wenn sie fehlt */
export function parseLayer(text: string | undefined, file = LAYER_FILE): { layer?: Layer; errors: ContentError[] } {
  if (text === undefined) return { errors: [fail("layer.invalid", file, "fehlt. Sie nennt „since“ und „start“ der Schicht")] };
  let json: unknown;
  try { json = JSON.parse(text); } catch (e) { return { errors: [fail("layer.invalid", file, `kein gültiges JSON: ${(e as Error).message}`)] }; }
  const { data, error } = layerSchema.safeParse(json);
  return data ? { layer: { since: data.since, start: data.start }, errors: [] } : { errors: invalid("layer.invalid", file, error, json) };
}

// ---- Eine Ergänzung: room.json der Schicht zu einem Raum des Grundspiels ----

const core = contentSchemas.room.shape;
/** Form und Zeichnung des Raums kommen immer vom Grundspiel. */
const ROOM_SHAPE = ["name", "walkable", "depth", "layers", "animations", "props"];
const extensionSchema = strict({
  schemaVersion: core.schemaVersion, id: core.id, spawns: core.spawns.optional(), characters: core.characters, parts: core.parts, onEnter: core.onEnter,
  /** Raumteile des Grundspiels, für die ab `since` eine andere Bedingung gilt */
  inheritedParts: core.parts,
  hotspots: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
});
type Parts = NonNullable<Room["parts"]>;

/** Vereinigt benannte Einträge. Denselben Namen auf beiden Seiten gibt es nicht. */
function unite<T>({ file, errors }: Ctx, section: string, base: Record<string, T> = {}, own: Record<string, T> = {}): Record<string, T> {
  for (const name of Object.keys(own)) if (name in base) errors.push(fail("layer.file-duplicate", file, `${section}.${name}: gibt es schon im Grundspiel. Nimm einen anderen Namen${section === "parts" ? ", oder setz es unter „inheritedParts“ neu" : ""}`));
  return { ...own, ...base };
}

/** Geerbte Raumteile gelten weiter, denn Licht hängt daran. Nennt die Schicht eines unter `inheritedParts`, gilt ab `since` ihre
 *  Bedingung. Zwei Schlüssel, damit weder ein Tippfehler noch ein neuer Name im Grundspiel still etwas anderes bedeutet. */
function joinParts(ctx: Ctx, base: Parts = {}, own: Parts = {}, inherited: Parts = {}): Parts {
  const out = unite(ctx, "parts", base, Object.fromEntries(Object.entries(own).map(([name, part]) => [name, only(ctx.since, part)])));
  for (const [name, { visibleIf }] of Object.entries(inherited)) {
    if (Object.hasOwn(base, name)) out[name] = { visibleIf: either(ctx, visibleIf, base[name]!.visibleIf) };
    else ctx.errors.push(fail("layer.part-unknown", ctx.file, `inheritedParts.${name}: gibt es im Grundspiel nicht. Prüf den Namen, ein neues Raumteil gehört unter „parts“`));
  }
  return out;
}

const guarded = <T extends { visibleIf?: Condition | undefined }>(when: Condition, list: readonly T[] = []): T[] => list.map((entry) => only(when, entry));
const guard = (cond: Condition, then: Effect[] | undefined): Effect[] => (then ? [{ type: "if", cond, then }] : []);

function joinRoom(ctx: Ctx, base: Room, json: unknown): Room {
  const rest = isRecord(json) ? withoutShape(ctx, json, ROOM_SHAPE) : json, { data: own, error } = extensionSchema.safeParse(rest);
  if (!own) { ctx.errors.push(...invalid("content.schema", ctx.file, error, rest)); return base; }
  if (own.id !== base.id) ctx.errors.push(fail("content.id-mismatch", ctx.file, `id „${own.id}“ weicht vom Namen „${base.id}“ ab`));
  return {
    ...base,
    spawns: unite(ctx, "spawns", base.spawns, own.spawns),
    hotspots: joinHotspots(ctx, base.hotspots ?? {}, own.hotspots ?? {}),
    characters: [...guarded(ctx.before, base.characters), ...guarded(ctx.since, own.characters)],
    items: guarded(ctx.before, base.items),
    parts: joinParts(ctx, base.parts, own.parts, own.inheritedParts),
    onEnter: [...guard(ctx.before, base.onEnter), ...guard(ctx.since, own.onEnter)],
  };
}

// ---- Alle Dateien ----

const GAME_FILE = "content/game.json", LAYER_ONLY = [GAME_FILE, "content/walkthrough.json"], ROOM = /^content\/rooms\/([^/]+)\/room\.json$/;

/** Spielstand, mit dem das Grundspiel endet, dazu das Flag der Schicht */
export const startEffects = ({ since, start }: Layer): Effect[] => [
  ...start.flags.map((name) => ({ type: "setFlag" as const, flag: name })),
  ...start.inventory.flatMap(({ item, count }) => Array.from({ length: count }, () => ({ type: "addItem" as const, item }))),
  { type: "setFlag", flag: since },
];

/** Schicht samt dem Raum, in dem sie allein beginnt */
export type Opening = Layer & { startRoom: string };
export const openingOf = (layer: Layer | undefined, game: { startRoom: string } | undefined): Opening | undefined => layer && game && { ...layer, startRoom: game.startRoom };
/** Spielstand, wie ihn der Startraum gleich setzen wird (`withStart`), für alles, was schon hinter dem Titel richtig stehen muss. Überall
 *  sonst und ab `since` ist es `state` selbst. Am Spielstand ändert sich nichts. */
export function afterStart(opening: Opening | undefined, state: WorldState & { readonly room?: string }): WorldState {
  if (!opening || state.room !== opening.startRoom || state.flags.has(opening.since)) return state;
  const flags = new Set(state.flags), inventory = new Map(state.inventory);
  for (const e of startEffects(opening)) if (e.type === "setFlag") flags.add(e.flag); else if (e.type === "addItem") inventory.set(e.item, (inventory.get(e.item) ?? 0) + 1);
  return { flags, inventory };
}

/** Beginnt die Schicht ohne das Grundspiel, setzt ihr Startraum zuerst dessen Endstand. Ist `since` schon gesetzt, geschieht nichts.
 *  Kommt man aus dem Grundspiel, muss `since` deshalb vor dem Raumwechsel gesetzt sein, sonst liegen dessen Gegenstände doppelt im Inventar.
 *  `carried` nennt dem Kern die Stelle: Nur dort darf auch der Stand eines Handlungszählers stehen. */
function withStart(files: ContentFiles, base: ContentFiles, layer: Layer, errors: ContentError[]): { files: ContentFiles; carried?: CarriedState } {
  const game = files[GAME_FILE], file = `content/rooms/${isRecord(game) ? String(game.startRoom) : ""}/room.json`, room = files[file];
  if (file in base) errors.push(fail("layer.invalid", GAME_FILE, "startRoom: gehört dem Grundspiel. Beginne in einem Raum der Schicht, sonst begänne sie schon, wenn man ihn im Grundspiel betritt"));
  if (file in base || !isRecord(room) || !(room.onEnter === undefined || Array.isArray(room.onEnter))) return { files };
  const onEnter = [{ type: "if", cond: { not: { flag: layer.since } }, then: startEffects(layer) }, ...(room.onEnter ?? [])];
  return { files: { ...files, [file]: { ...room, onEnter } }, carried: { file, where: "onEnter.0.then" } };
}

/** `carried`: wo der Endstand des Grundspiels im Startraum steht, für `validateContent` */
export type Joined = { files: ContentFiles; errors: ContentError[]; carried?: CarriedState };

/** `defaults.useItem` aus game.json, wie der Kern ihn sagt. Fehlt er, meldet das der Kern. */
function standardUse(game: unknown): Effect[] | undefined {
  const text = isRecord(game) && isRecord(game.defaults) ? game.defaults.useItem : undefined;
  return typeof text === "string" ? [{ type: "say", text }] : undefined;
}

/** Beide Inhalte als einer. `game.json` und der Lösungsweg kommen von der Schicht, sonst gehört jede Datei einer Seite. */
export function joinContent(base: ContentFiles, own: ContentFiles, layer: Layer): Joined {
  const files: ContentFiles = Object.fromEntries(Object.entries(base).filter(([file]) => !LAYER_ONLY.includes(file))), errors: ContentError[] = [], since: Condition = { flag: layer.since }, useItem = standardUse(own[GAME_FILE]);
  for (const [file, json] of Object.entries(own)) {
    const room = file in files ? ROOM.exec(file)?.[1] : undefined;
    if (!(file in files)) files[file] = json;
    else if (room === undefined) errors.push(fail("layer.file-duplicate", file, "gibt es schon im Grundspiel. Lösch sie in der Schicht, sie benutzt die Datei des Grundspiels mit"));
    else {
      const parsed = parseContent("room", files[file], file);
      // Ein ungültiger Raum des Grundspiels bleibt stehen, den Fehler meldet der Kern.
      if (parsed.ok) files[file] = joinRoom({ since, before: { not: since }, file, errors, useItem }, parsed.value, json);
    }
  }
  return { ...withStart(files, base, layer, errors), errors };
}
