// Speichern der Werte (FA-DEV-22) über den Schreibweg des Dev-Servers (FA-DEV-10, schreibweg/devContent.ts): Datei
// frisch lesen, nur die geänderten Felder ersetzen, zurückschreiben. Schlüsselreihenfolge bleibt, der Endpunkt schreibt
// mit 2 Leerzeichen Einrückung und Zeilenumbruch am Ende. Die Ein-/Ausgabe ist austauschbar, damit Node es testet.
import type { CharacterEntry } from "../../../../../../core/content/load.ts";
import { readContentJson, writeContentJson } from "../../../../../schreibweg/devContent.ts";
import { FIELDS, type Override } from "./werte.ts";

/** Fehler mit stabilem Code, z. B. `testraum.werte-file-invalid` oder vom Schreibweg `dev.unreachable`. */
export class WerteFileError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`${code}: ${message}`);
    this.code = code;
  }
}

export type ContentIo = { read(path: string): Promise<unknown>; write(path: string, data: unknown): Promise<void> };
const DEV_IO: ContentIo = { read: readContentJson, write: writeContentJson };

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

function objectIn(file: string, json: unknown, what: string): Json {
  if (!isObject(json)) throw new WerteFileError("testraum.werte-file-invalid", `${file}: ${what} ist kein Objekt`);
  return json;
}

/** character.json mit neuen `height`/`speed`, alle anderen Felder und die Reihenfolge unverändert. */
export function applyToCharacter(file: string, json: unknown, o: Override): Json {
  const values = Object.fromEntries(FIELDS.filter((f) => o[f] !== undefined).map((f) => [f, o[f]]));
  return { ...objectIn(file, json, "Datei"), ...values };
}

/** animations.json mit neuen `duration`-Werten. Fehlt eine Animation in der Datei: Fehler, nichts wird geschrieben. */
export function applyToAnimations(file: string, json: unknown, durations: Readonly<Record<string, number>>): Json {
  const next = { ...objectIn(file, json, "Datei") };
  for (const [name, duration] of Object.entries(durations)) next[name] = { ...objectIn(file, next[name], `Animation „${name}“`), duration };
  return next;
}

/** Pfad der animations.json neben character.json, wie beim Laden (content/load.ts). */
export const animationsFile = (characterFile: string) => characterFile.replace(/[^/]+$/, "animations.json");

/**
 * Schreibt die Werte einer Figur in ihre Dateien, nur die Dateien mit Änderungen. Erst werden beide gelesen und
 * geprüft, dann geschrieben: Ist eine Datei kaputt, bleibt auch die andere unberührt. Liefert die geschriebenen Pfade.
 */
export async function saveOverride(entry: CharacterEntry, o: Override, io: ContentIo = DEV_IO): Promise<string[]> {
  const writes: { path: string; data: Json }[] = [];
  if (FIELDS.some((f) => o[f] !== undefined)) writes.push({ path: entry.file, data: applyToCharacter(entry.file, await io.read(entry.file), o) });
  const durations = o.duration ?? {};
  if (Object.keys(durations).length > 0) {
    const file = animationsFile(entry.file);
    writes.push({ path: file, data: applyToAnimations(file, await io.read(file), durations) });
  }
  for (const w of writes) await io.write(w.path, w.data);
  return writes.map((w) => w.path);
}

/** Code und Text eines Fehlers beim Speichern, für Statuszeile und Feld. */
export function saveError(e: unknown): { code: string; message: string } {
  const code = e instanceof Error && "code" in e && typeof e.code === "string" ? e.code : "testraum.werte-save-failed";
  return { code, message: e instanceof Error ? e.message : String(e) };
}
