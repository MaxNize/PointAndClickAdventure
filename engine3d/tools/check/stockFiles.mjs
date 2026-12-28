// Dateien aus world3d/{figuren,figurenlook} gegen ihr Schema: der Vorrat (Schritt `figuren`) und eigene Dateien eines Spiels
// (Schritt `inhalt`). `effekte` prüft der Schritt `room3d` für jedes Spiel, denn die Räume verweisen darauf.
import fs from "node:fs";
import path from "node:path";
import { figureSchema } from "../../src/world/characterRig.ts";
import { formatIssue, fromZod } from "../../src/world/issues.ts";
import { fabricLookSchema } from "../../src/materials/fabrics.ts";
import { nightLookSchema } from "../../src/world/nightLook.ts";
import { soulIssues } from "../../src/world/soulIssues.ts";
import { SHARED } from "../../src/world/stock.ts";

const NIGHT = "world3d/figurenlook/stufen.json";
const FABRICS = "world3d/figurenlook/stoffe.json";
const parse = (schema, json, file) => { const { data, error } = schema.safeParse(json); return { data, issues: (error?.issues ?? []).map((i) => fromZod(i, json, file)) }; };
const wrong = (code, file, message, at) => ({ level: "error", code, file, message, ...(at && { path: at }) });

/** Angaben zu einer Figur. `data` fehlt, wenn etwas daran falsch ist. */
export function readFigure(file, json) {
  const { data, issues } = parse(figureSchema, json, file), name = path.posix.basename(file, ".json");
  if (data && data.id !== name) issues.push(wrong("room3d.id-mismatch", file, `erwartet „${name}“ wie der Dateiname, gefunden „${data.id}“`, "id"));
  if (data?.acquaintance) issues.push(...soulIssues(data.acquaintance, file));
  return { data: issues.length ? undefined : data, issues };
}

const CHECKS = {
  figuren: (file, json) => readFigure(file, json).issues,
  figurenlook: (file, json) => (file === NIGHT || file === FABRICS ? parse(file === NIGHT ? nightLookSchema : fabricLookSchema, json, file).issues : [wrong("figure.look-unknown", file, "Hier gibt es nur stufen.json und stoffe.json")]),
};

/** Meldungen zu diesen Dateien. Schlüssel wie bei `readWorld` */
export const stockErrors = (files) => Object.entries(files).flatMap(([file, json]) => CHECKS[file.split("/")[1]]?.(file, json) ?? []).map(formatIssue);

/** Eigene Dateien eines Spiels, die eine aus dem Vorrat ersetzen oder ergänzen. `files` kommt aus `readWorld` und enthält auch den Vorrat. */
export const ownStock = (files, root, world) =>
  Object.fromEntries(Object.entries(files).filter(([file]) => { const [, folder, name] = file.split("/"); return SHARED.includes(folder) && fs.existsSync(path.resolve(root, world, folder, name)); }));
