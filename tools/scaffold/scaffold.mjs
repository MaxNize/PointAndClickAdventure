// Gerüst-Generator (FA-DEV-09): legt vertragskonforme Startdateien für einen Raum oder eine Figur an.
// Aufruf: `npm run scaffold -- room <id>` bzw. `npm run scaffold -- character <id>`, optional `--dir <ordner>`
// (Standard content/). Überschreibt nie etwas. Ein Fehler steht als `<code> <datei> <meldung>` auf stderr, Exit-Code 1.
// Gegenstand und Rezept folgen nach der Entscheidung zur Alchemie-Mechanik.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { id as idSchema } from "../../src/engine/core/schema/common.ts";

const TEMPLATES = path.join(path.dirname(fileURLToPath(import.meta.url)), "templates");

/** Je Typ: Unterordner im Inhaltsordner und Vorlagen. JSON-Vorlagen bekommen `id` und `name`, sofern vorhanden. */
export const KINDS = {
  room: { folder: "rooms", files: ["room.json", "room.svg"] },
  character: { folder: "characters", files: ["character.json", "character.svg", "animations.json"] },
};

export class ScaffoldError extends Error {
  constructor(code, file, message) {
    super(message);
    this.code = code;
    this.file = file;
  }
}

/** Liest eine Vorlage. JSON wird geparst, `id` und `name` gesetzt und formatiert ausgegeben, SVG bleibt Text. */
function render(file, id) {
  const text = fs.readFileSync(path.join(TEMPLATES, file), "utf8");
  if (!file.endsWith(".json")) return text;
  const data = JSON.parse(text);
  if ("id" in data) data.id = id;
  if ("name" in data) data.name = id;
  return `${JSON.stringify(data, null, 2)}\n`;
}

/**
 * Legt das Gerüst an und gibt die geschriebenen Pfade zurück.
 * @param {{ kind: string, id: string, dir?: string }} args
 */
export function scaffold({ kind, id, dir = "content" }) {
  const spec = Object.hasOwn(KINDS, kind) ? KINDS[kind] : undefined;
  if (!spec) throw new ScaffoldError("scaffold.kind-unknown", kind ?? "", `Typ „${kind}“ unbekannt, erlaubt: ${Object.keys(KINDS).join(", ")}`);
  if (!idSchema.safeParse(id).success)
    throw new ScaffoldError("scaffold.id-invalid", id ?? "", "ID-Format: Kleinbuchstaben, Ziffern, Bindestrich, z. B. „alte-kueche“");
  const parent = path.join(dir, spec.folder);
  const target = path.join(parent, id);
  fs.mkdirSync(parent, { recursive: true });
  try {
    fs.mkdirSync(target);
  } catch (e) {
    if (e.code === "EEXIST") throw new ScaffoldError("scaffold.exists", target, "gibt es schon, das Gerüst überschreibt nichts");
    throw e;
  }
  return spec.files.map((file) => {
    const out = path.join(target, file);
    fs.writeFileSync(out, render(file, id), { flag: "wx" });
    return out;
  });
}

/** `<typ> <id> [--dir <ordner>]` */
export function parseArgs(argv) {
  const rest = [...argv];
  let dir = "content";
  const at = rest.indexOf("--dir");
  if (at >= 0) [, dir] = rest.splice(at, 2);
  if (rest.length !== 2 || !dir)
    throw new ScaffoldError("scaffold.usage", "", "Aufruf: npm run scaffold -- <room|character> <id> [--dir <ordner>]");
  return { kind: rest[0], id: rest[1], dir };
}

function main(argv) {
  try {
    const written = scaffold(parseArgs(argv));
    for (const f of written) console.log(`angelegt ${path.relative(process.cwd(), f)}`);
    return 0;
  } catch (e) {
    if (!(e instanceof ScaffoldError)) throw e;
    console.error(`${e.code} ${e.file} ${e.message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)));
