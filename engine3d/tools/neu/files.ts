// Gemeinsames des Gerüsts (FA-DEV-09): Fehler, Plan aus neuen Dateien und Zeilen für vorhandene, Schreiben ohne Überschreiben.
import fs from "node:fs";
import path from "node:path";
import { formatJson } from "../content3d/formatJson.mjs";

/** Fehler des Gerüsts mit Code am Anfang der Meldung */
export const fail = (code: string, message: string): never => { throw new Error(`${code}: ${message}`); };

/** Was in eine vorhandene Datei gehört: Objekte kommen zu den Einträgen dort dazu, Listen werden verlängert. */
export type Lines = { file: string; add: Record<string, unknown> };

/** `files`: Pfad ab engine3d/ → JSON oder fertiger Text. `next`: Befehle, die danach nötig sind */
export type Plan = { files: Record<string, unknown>; lines: Lines[]; next: string[] };

export function readJson<T>(root: string, file: string): T | undefined {
  const full = path.join(root, file);
  return fs.existsSync(full) ? (JSON.parse(fs.readFileSync(full, "utf8")) as T) : undefined;
}

/** Bricht vor dem ersten Schreiben ab, wenn ein Ordner oder eine Datei schon da ist. */
export function refuseExisting(root: string, places: readonly string[]): void {
  const there = places.filter((p) => fs.existsSync(path.join(root, p)));
  if (there.length) fail("scaffold.exists", `${there.join(", ")} gibt es schon, das Gerüst überschreibt nichts`);
}

export function writePlan(root: string, { files }: Plan): string[] {
  refuseExisting(root, Object.keys(files));
  return Object.entries(files).map(([file, content]) => {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, typeof content === "string" ? content : formatJson(content), { flag: "wx" });
    return file;
  });
}

const indented = (text: string, by: string) => text.trimEnd().split("\n").map((l) => by + l).join("\n");
/** Einträge ohne die Klammer darum, damit man sie so in das Objekt oder die Liste einfügen kann */
const entries = (value: unknown): string => (Array.isArray(value)
  ? value.map((v) => formatJson(v).trimEnd()).join(",\n")
  : Object.entries(value as object).map(([k, v]) => `${JSON.stringify(k)}: ${formatJson(v).trimEnd()}`).join(",\n"));

/** Die Zeilen, die jemand selbst einträgt, zum Abschreiben */
export const showLines = ({ file, add }: Lines): string =>
  [file, ...Object.entries(add).flatMap(([key, value]) => [`  unter "${key}":`, indented(entries(value), "    ")])].join("\n");
