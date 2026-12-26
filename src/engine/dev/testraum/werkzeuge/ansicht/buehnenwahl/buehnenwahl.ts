// Werkzeug „Bühne wählen“ des Testraums (FA-DEV-24, Architektur: Testraum): Auswahl Studio oder ein Raum des Inhalts,
// Gründe für ungültige Räume, Fehler je Raum, Tiefe des Studios in Grenzen und die Flags, von denen die Raumteile
// abhängen (Schalter im Panel, Einstellung `w.buehnenwahl`). Reine Funktionen, ohne DOM, in Node testbar.
import type { ContentIndex } from "../../../../../core/content/load.ts";
import type { Condition, ContentError, Room } from "../../../../../core/schema/index.ts";
import { subConditions } from "../../../../../core/state/conditions.ts";
import { setStage, type StageSource, type TestraumSetup } from "../../../setup/setup.ts";
import { STUDIO_PARAM } from "../../../setup/url.ts";
import { STAGE_ID } from "../../../buehne/studio.ts";

export const TOOL_ID = "buehnenwahl";
const ROOMS = "content/rooms/";

export type StageOption = { value: string; label: string; disabled: boolean; reason?: string };

/** Ungültige Räume: Ordner mit Fehlern unter `content/rooms/<id>/`, aber nicht geladen. Grund ist der erste Fehler. */
function invalidRooms(content: ContentIndex, errors: readonly ContentError[]): Map<string, ContentError> {
  const out = new Map<string, ContentError>();
  for (const e of errors) {
    // Nur Dateien in einem Raumordner: `content/rooms/notiz.txt` ist kein Raum.
    const id = /^content\/rooms\/([^/]+)\//.exec(e.file)?.[1];
    if (id && !content.rooms.has(id) && !out.has(id)) out.set(id, e);
  }
  return out;
}

/** Studio zuerst, dann jeder Raum nach ID. Ungültige Räume sind nicht wählbar und nennen ihren Grund. */
export function stageOptions(content: ContentIndex, errors: readonly ContentError[]): StageOption[] {
  const valid = [...content.rooms].map(([id, r]): StageOption => ({ value: id, label: `${r.def.name} (${id})`, disabled: false }));
  const invalid = [...invalidRooms(content, errors)].map(
    ([id, e]): StageOption => ({ value: id, label: `${id}: ungültig, ${e.code}`, disabled: true, reason: `${e.code}: ${e.message}` }),
  );
  const rooms = [...valid, ...invalid].sort((a, b) => a.value.localeCompare(b.value));
  return [{ value: STUDIO_PARAM, label: "Studio", disabled: false }, ...rooms];
}

/** Wert der Auswahl für die Bühne im Setup. */
export const stageValue = (stage: StageSource): string => (stage.kind === "room" ? stage.id : STUDIO_PARAM);

/** Gewählter Raum, der im Inhalt fehlt (z. B. nach Hot Reload): Es steht das Studio da. */
export const missingRoom = (content: ContentIndex, stage: StageSource): string | undefined =>
  stage.kind === "room" && !content.rooms.has(stage.id) ? stage.id : undefined;

/** Fehler des Validators in den Dateien des Raums (`content/rooms/<id>/`). */
export const roomErrors = (errors: readonly ContentError[], id: string): ContentError[] =>
  errors.filter((e) => e.file.startsWith(`${ROOMS}${id}/`));

type Reads = { flags: Set<string>; items: Set<string> };

function collect(c: Condition, out: Reads): void {
  if ("flag" in c) out.flags.add(c.flag);
  else if ("hasItem" in c) out.items.add(c.hasItem);
  else subConditions(c).forEach((sub) => collect(sub, out));
}

/** Bedingungen im Bild des Raums, die über seine Sichtbarkeit entscheiden. Eine weitere Quelle ist eine Zeile. */
const CONDITION_SOURCES: ((room: Partial<Room>) => (Condition | undefined)[])[] = [
  (room) => Object.values(room.parts ?? {}).map((p) => p.visibleIf),
  (room) => (room.props ?? []).map((p) => p.visibleIf),
];

/** Flags und Gegenstände, die `visibleIf` der Raumteile und Props liest, je sortiert. Gegenstände lassen sich nicht schalten. */
export function partConditions(room: Partial<Room> | undefined): { flags: string[]; items: string[] } {
  const out: Reads = { flags: new Set(), items: new Set() };
  for (const c of CONDITION_SOURCES.flatMap((source) => (room ? source(room) : []))) if (c) collect(c, out);
  return { flags: [...out.flags].sort(), items: [...out.items].sort() };
}

/** Fehlercode für eine Einstellung `w.buehnenwahl` in falscher Form. */
export const SETTING_INVALID = "testraum.buehnenwahl-invalid";

/** Einstellung aus der URL: `{ flags: string[] }`. Sonst keine Flags, `invalid` sagt warum nicht. */
export function readSetting(value: unknown): { flags: string[]; invalid: boolean } {
  if (value === undefined) return { flags: [], invalid: false };
  const flags = typeof value === "object" && value !== null ? (value as { flags?: unknown }).flags : undefined;
  if (!Array.isArray(flags) || !flags.every((f) => typeof f === "string")) return { flags: [], invalid: true };
  return { flags: [...new Set(flags)].sort(), invalid: false };
}

/** Wert für `setTool`: ohne Flags `undefined`, damit die URL kurz bleibt. */
export const settingOf = (flags: readonly string[]) => (flags.length > 0 ? { flags: [...new Set(flags)].sort() } : undefined);

/** Gesetzte Flags nach einem Schalter. */
export const toggled = (flags: readonly string[], flag: string, on: boolean): string[] =>
  on ? [...flags.filter((f) => f !== flag), flag] : flags.filter((f) => f !== flag);

/** Soll-Stand je Flag der Raumteile: gesetzt, wenn die Einstellung es nennt, sonst gelöscht. */
export const flagStates = (roomFlags: readonly string[], chosen: readonly string[]): [string, boolean][] =>
  roomFlags.map((f) => [f, chosen.includes(f)]);

/** Soll-Stand je Flag der Bühne im abgeleiteten Inhalt nach der Einstellung im Setup, z. B. für eine neue Laufzeit. */
export const stageFlagStates = (content: ContentIndex, setup: TestraumSetup): [string, boolean][] =>
  flagStates(partConditions(content.rooms.get(STAGE_ID)?.def).flags, readSetting(setup.tools[TOOL_ID]).flags);

/** Setup nach dem Wechsel der Bühne: Es bleiben nur Flags, die der neue Raum liest. Studio mit Vorgabe-Tiefe. */
export function switchStage(setup: TestraumSetup, source: StageSource, room: Partial<Room> | undefined): TestraumSetup {
  const roomFlags = partConditions(room).flags;
  const kept = readSetting(setup.tools[TOOL_ID]).flags.filter((f) => roomFlags.includes(f));
  const { [TOOL_ID]: _, ...tools } = setup.tools;
  const value = settingOf(kept);
  return setStage(source)({ ...setup, tools: value ? { ...tools, [TOOL_ID]: value } : tools });
}

export type DepthField = "farY" | "farScale" | "nearY" | "nearScale";
export type Bounds = { min: number; max: number; step: number };
const Y_GAP = 10;
const Y_MAX = 1080;
const SCALE: Bounds = { min: 0.1, max: 3, step: 0.05 };
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const clampScale = (s: number) => clamp(s, SCALE.min, SCALE.max);

/** Tiefe in den Grenzen: Skalen 0,1 bis 3, fern y 0 bis 1070, nah y von fern y + 10 bis 1080. Auch für Werte aus der URL. */
export function clampDepth(d: Room["depth"]): Room["depth"] {
  const farY = clamp(d.far.y, 0, Y_MAX - Y_GAP);
  return { far: { y: farY, scale: clampScale(d.far.scale) }, near: { y: clamp(d.near.y, farY + Y_GAP, Y_MAX), scale: clampScale(d.near.scale) } };
}

/** Grenzen je Feld, gemessen an der begrenzten Tiefe. nah y bleibt mindestens 10 über fern y, so übersteht die Tiefe die URL. */
export function depthBounds(depth: Room["depth"]): Record<DepthField, Bounds> {
  const d = clampDepth(depth);
  return {
    farY: { min: 0, max: d.near.y - Y_GAP, step: Y_GAP },
    farScale: SCALE,
    nearY: { min: d.far.y + Y_GAP, max: Y_MAX, step: Y_GAP },
    nearScale: SCALE,
  };
}

/** Liest ein Feld der Tiefe. */
export const depthValue = (d: Room["depth"], field: DepthField): number =>
  ({ farY: d.far.y, farScale: d.far.scale, nearY: d.near.y, nearScale: d.near.scale })[field];

const sameDepth = (a: Room["depth"], b: Room["depth"]) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Tiefe nach einer Eingabe `raw` in `field`: gerundet (y ganz, Skala auf 2 Stellen), dann in die Grenzen geholt, die
 * übrigen Felder ebenso. `undefined`, wenn sich nichts ändert: leer, unlesbar, gleich dem angezeigten Wert oder gleiche Tiefe.
 */
export function depthEdit(d: Room["depth"], field: DepthField, raw: string): Room["depth"] | undefined {
  const value = raw.trim() === "" ? NaN : Number(raw);
  if (!Number.isFinite(value) || value === depthValue(d, field)) return undefined;
  const base = clampDepth(d);
  const { min, max } = depthBounds(base)[field];
  const factor = field.endsWith("Y") ? 1 : 100;
  const v = clamp(Math.round(value * factor) / factor, min, max);
  const key = field.startsWith("far") ? "far" : "near";
  const next = { ...base, [key]: { ...base[key], [field.endsWith("Y") ? "y" : "scale"]: v } };
  return sameDepth(next, d) ? undefined : next;
}

/** Zahl mit Dezimalkomma. */
const num = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

/** Tiefe und begehbare Fläche eines Raums als Text für die Anzeige. */
export function roomFacts(def: Room): { depth: string; area: string } {
  const xs = def.walkable.outer.map(([x]) => x);
  const ys = def.walkable.outer.map(([, y]) => y);
  const holes = def.walkable.holes?.length ?? 0;
  return {
    depth: `fern y ${num(def.depth.far.y)}, Skala ${num(def.depth.far.scale)} · nah y ${num(def.depth.near.y)}, Skala ${num(def.depth.near.scale)}`,
    area: `x ${num(Math.min(...xs))} bis ${num(Math.max(...xs))}, y ${num(Math.min(...ys))} bis ${num(Math.max(...ys))}, ${xs.length} Ecken, ${holes} ${holes === 1 ? "Loch" : "Löcher"}`,
  };
}
