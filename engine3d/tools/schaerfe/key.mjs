// Fingerabdruck der Rezepte: Passt er nicht mehr zu muster.json, sind die gemessenen Mustergrößen veraltet.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../lib/alias.mjs";

export const TABLE = path.join(ROOT, "tools/schaerfe/muster.json");
const DIR = path.join(ROOT, "src/materials");
/** Figuren zählen hier nicht, ihre Rezepte dürfen sich ändern. */
const FIGURES = /^recipes-(figur|stoff)\.ts$/;
/** Ganze Importe und Weitergaben, auch über mehrere Zeilen. `import type` fällt beim Übersetzen weg und ändert kein Muster. */
const IMPORTS = /^(?:import|export)\s+(?!type\b)(?:[^;"]*?\bfrom\s+)?"(\.[^"]+\.ts)"/gm;
const read = (dir, file) => fs.readFileSync(path.join(dir, file), "utf8").replaceAll("\r\n", "\n");

/** Alle Dateien, aus denen Muster entstehen: `recipes.ts` und was es einbindet. Eine neue Rezeptdatei gehört damit von selbst dazu. */
export function patternFiles(dir = DIR) {
  const found = new Set(["recipes.ts"]);
  for (const file of found) {
    for (const [, target] of read(dir, file).matchAll(IMPORTS)) {
      const next = path.posix.join(path.posix.dirname(file), target);
      if (!FIGURES.test(next)) found.add(next);
    }
  }
  return [...found].sort();
}

export function patternKey(dir = DIR) {
  const hash = createHash("sha256");
  for (const f of patternFiles(dir)) hash.update(f).update("\0").update(read(dir, f)).update("\0");
  return hash.digest("hex").slice(0, 16);
}
