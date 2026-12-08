// Speichern der Werte (FA-DEV-22) über den Schreibweg des Dev-Servers (FA-DEV-10, schreibweg/devContent.ts): Datei
// frisch lesen, nur die geänderten Felder ersetzen, zurückschreiben. Die Schlüsselreihenfolge bleibt. Der Endpunkt
// schreibt aber jede Datei neu mit 2 Leerzeichen Einrückung, LF und Zeilenumbruch am Ende (tools/dev/devContent.mjs).
// Ist eine Datei anders formatiert (z. B. kompakt), wird sie dabei ganz umformatiert: `reformats` erkennt das vorher,
// das Feld warnt. Zwei Dateien werden nacheinander geschrieben, nicht atomar: Scheitert die zweite, steht die erste
// schon auf der Platte, und der Fehler nennt beide. Die Ein-/Ausgabe ist austauschbar, damit Node es testet.
import type { CharacterEntry } from "../../../../../../core/content/load.ts";
import { DEV_CONTENT_ENDPOINT, readContentJson, writeContentJson } from "../../../../../schreibweg/devContent.ts";
import { FIELDS, own, type Override } from "./werte.ts";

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
  for (const [name, duration] of Object.entries(durations))
    next[name] = { ...objectIn(file, own(next, name), `Animation „${name}“`), duration };
  return next;
}

/** Pfad der animations.json neben character.json, wie beim Laden (content/load.ts). */
export const animationsFile = (characterFile: string) => characterFile.replace(/[^/]+$/, "animations.json");

/** Dateien, die Speichern für diese Werte anfasst. */
export const filesFor = (entry: Pick<CharacterEntry, "file">, o: Override): string[] => [
  ...(FIELDS.some((f) => o[f] !== undefined) ? [entry.file] : []),
  ...(Object.keys(o.duration ?? {}).length > 0 ? [animationsFile(entry.file)] : []),
];

/** Neuer Inhalt jeder Datei, die Speichern schreibt, aus dem frisch gelesenen. */
async function plannedWrites(entry: Pick<CharacterEntry, "file">, o: Override, read: ContentIo["read"]) {
  const writes: { path: string; data: Json }[] = [];
  for (const path of filesFor(entry, o)) {
    const json = await read(path);
    writes.push({ path, data: path === entry.file ? applyToCharacter(path, json, o) : applyToAnimations(path, json, o.duration ?? {}) });
  }
  return writes;
}

/**
 * Schreibt die Werte einer Figur in ihre Dateien, nur die Dateien mit Änderungen. Erst werden alle gelesen und
 * geprüft, dann nacheinander geschrieben: Ist eine Datei kaputt, bleibt auch die andere unberührt. Scheitert ein
 * Schreiben, nennt der Fehler (Code des Schreibwegs) die schon geschriebenen und die nicht geschriebenen Dateien.
 */
export async function saveOverride(entry: Pick<CharacterEntry, "file">, o: Override, io: ContentIo = DEV_IO): Promise<string[]> {
  const writes = await plannedWrites(entry, o, io.read);
  const done: string[] = [];
  for (const w of writes) {
    try {
      await io.write(w.path, w.data);
    } catch (e) {
      const { code, message } = saveError(e);
      const missing = writes.slice(done.length).map((x) => x.path);
      const written = done.length > 0 ? `Geschrieben: ${done.join(", ")}. ` : "";
      throw new WerteFileError(code, `${written}Nicht geschrieben: ${missing.join(", ")} (${message})`);
    }
    done.push(w.path);
  }
  return done;
}

/** Code und Text eines Fehlers beim Speichern, für Statuszeile und Feld. */
export function saveError(e: unknown): { code: string; message: string } {
  const code = e instanceof Error && "code" in e && typeof e.code === "string" ? e.code : "testraum.werte-save-failed";
  return { code, message: e instanceof Error ? e.message : String(e) };
}

/**
 * true, wenn der Schreibweg die Datei über die geänderten Felder hinaus umformatieren würde: Ihr Text weicht schon
 * unverändert von dem ab, was der Endpunkt schriebe (2 Leerzeichen, Zeilenumbruch am Ende). Zeilenenden (CRLF/LF) und
 * ein fehlender Zeilenumbruch am Ende zählen nicht, sie ergeben keinen großen Diff. Kein JSON: false (Speichern meldet
 * den Fehler selbst).
 */
export function reformats(text: string): boolean {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return false;
  }
  const lf = text.replace(/\r\n/g, "\n").replace(/\n?$/, "\n");
  return lf !== `${JSON.stringify(value, null, 2)}\n`;
}

/** Rohtext einer Datei über den Lesweg des Dev-Servers (GET liefert den Dateitext unverändert), `undefined` bei Fehler. */
export async function readContentText(path: string): Promise<string | undefined> {
  try {
    const res = await fetch(`${DEV_CONTENT_ENDPOINT}?path=${encodeURIComponent(path)}`, { cache: "no-store" });
    return res.ok ? await res.text() : undefined;
  } catch {
    return undefined;
  }
}
