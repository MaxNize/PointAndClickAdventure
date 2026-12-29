// Content-Validator als Befehl (NF-V-01): `npm run validate` prüft content/, `npm run validate -- <ordner>` einen
// anderen Ordner. Ein Fund steht als `<code> <datei> <meldung>` auf stderr, Exit-Code 1. Prüft JSON und SVG mit
// demselben Kern wie das Spiel (src/engine/core/content/validate.ts). Warnungen stehen auch da, ändern den Exit-Code aber nicht.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { clockWarnings } from "../../src/engine/core/content/clockChecks.ts";
import { validateContent } from "../../src/engine/core/content/validate.ts";
import { readContent } from "./readContent.mjs";

export function validateDir(dir) {
  const read = readContent(dir);
  const { content, errors } = validateContent(read.files);
  return { errors: [...read.errors, ...errors], warnings: clockWarnings(content), count: Object.keys(read.files).length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = path.resolve(process.argv[2] ?? "content");
  const { errors, warnings, count } = validateDir(dir);
  for (const e of errors) console.error(`${e.code} ${e.file} ${e.message}`);
  for (const w of warnings) console.error(`Warnung ${w.code} ${w.file} ${w.message}`);
  console.log(`validate ${path.relative(process.cwd(), dir) || "."}: ${count} Dateien, ${errors.length} Fehler`);
  process.exit(errors.length ? 1 : 0);
}
