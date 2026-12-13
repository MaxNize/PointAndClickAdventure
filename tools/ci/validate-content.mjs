// Gate-Schritt „Inhalte konsistent“ (NF-V-01): prüft die ausgelieferten Inhalte mit dem Content-Validator.
// `demo/` (FA-DEV-16) ist Pflicht, `content/` wird geprüft, sobald Dateien darin liegen. Fehlt der Ordner oder
// ist er leer, steht „übersprungen“ in der Ausgabe und der Schritt bleibt grün. Ein Fund steht als
// `<code> <datei> <meldung>` auf stderr, Exit-Code 1. `--root <ordner>` ersetzt das Repo-Verzeichnis (nur für die Tests).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { repoRoot } from "../check/docs/lib.mjs";
import { validateDir } from "../content/validate.mjs";

/** Ordner, die geprüft werden. `required`: fehlt oder leer ist ein Fehler, sonst „übersprungen“. */
const DIRS = [{ name: "demo", required: true }, { name: "content", required: false }];

/** Inhaltsdateien im Ordner, ohne Platzhalter wie `.gitkeep`. */
function contentFiles(dir) {
  if (!fs.existsSync(dir)) return null;
  return fs.readdirSync(dir, { recursive: true }).filter((f) => !path.basename(String(f)).startsWith(".")
    && fs.statSync(path.join(dir, String(f))).isFile());
}

/** @returns {{ lines: string[], errors: string[] }} Meldungen für stdout und Funde für stderr. */
export function checkShipped(root) {
  const lines = [];
  const errors = [];
  for (const { name, required } of DIRS) {
    const dir = path.join(root, name);
    const files = contentFiles(dir);
    if (!files?.length) {
      const why = files ? "leer" : "Ordner fehlt";
      if (required) errors.push(`content.dir-missing ${name} Pflichtordner ${name}/ ist ${why}`);
      else lines.push(`validate ${name}: übersprungen (${why})`);
      continue;
    }
    const r = validateDir(dir);
    lines.push(`validate ${name}: ${r.count} Dateien, ${r.errors.length} Fehler`);
    errors.push(...r.errors.map((e) => `${e.code} ${name}/${e.file.replace(/^content\//, "")} ${e.message}`));
  }
  return { lines, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf("--root");
  const { lines, errors } = checkShipped(i > 0 ? path.resolve(process.argv[i + 1]) : repoRoot());
  lines.forEach((l) => console.log(l));
  errors.forEach((e) => console.error(e));
  process.exit(errors.length ? 1 : 0);
}
