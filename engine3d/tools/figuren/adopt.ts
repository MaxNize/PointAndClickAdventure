// Übernimmt eine Figur ins Projekt: Quelle mit Summen, eine Zeile Asset, Begleitdaten. Schreibt nur, was sich ändert.
import fs from "node:fs";
import path from "node:path";
import { CHANGES_FILE, deliveryFiles, ORIGIN_FILE, readChanges, readDelivery, sha256, type Changes, type Delivery, type Files } from "../../assets-src/kit/import/delivery.ts";
import { planFigure, type Imported } from "../../assets-src/kit/import/figure.ts";
import { fail } from "../../assets-src/kit/import/read.ts";
import { changesOf } from "./changes.ts";
import { animationsOf, characterOf, figureOf, mergeFigure } from "./derive.ts";

export type Adopted = { id: string; state: "neu" | "gleich" | "geändert"; plan: Imported; /** Angaben für die Laufzeit, wie sie im Projekt stünden */ spec: Record<string, unknown>; changes: string[]; /** Von Hand geändert und behalten */ kept: string[]; /** Datei (ab Projektordner) → Inhalt */ writes: Map<string, string | Uint8Array> };

const readIf = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file) : undefined);
/** Der ganze Quelltext einer übernommenen Figur. Steht in index.ts etwas anderes, ist es ein eigenes Asset, etwa `vita`. */
const indexOf = (id: string) => `import { importedFigure } from "../kit/import/figure.ts";\n\nexport default await importedFigure("${id}");\n`;
export const isOwnAsset = (root: string, id: string): boolean => { const now = readIf(path.join(root, "assets-src", id, "index.ts")); return now !== undefined && now.toString().replaceAll("\r\n", "\n") !== indexOf(id); };

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const origin = ({ id, profile }: Delivery, files: Files, day: string) => `# Herkunft: ${profile.name}

Gelieferte Figur, unverändert übernommen am ${day} mit \`npm run figur\`. Die Dateien hier ändert niemand von Hand: Passen sie nicht zu den Summen, bricht der Bau ab (\`figure.source-changed\`). Anpassungen stehen in \`../${CHANGES_FILE}\`, eine neue Fassung kommt wieder mit \`npm run figur\` herein.

| Datei | SHA-256 |
|---|---|
${deliveryFiles(id).map((name) => `| \`${name}\` | \`${sha256(files[name])}\` |`).join("\n")}
`;

const same = (id: string, a: Files, b: Files) => deliveryFiles(id).every((n) => a[n] && b[n] && sha256(a[n]) === sha256(b[n]));

type Before = { files: Files; delivery: Delivery } | undefined;
function readBefore(id: string, dir: string): Before {
  const files = Object.fromEntries(deliveryFiles(id).flatMap((n) => { const bytes = readIf(path.join(dir, "quelle", n)); return bytes ? [[n, bytes]] : []; }));
  return Object.keys(files).length ? { files, delivery: readDelivery(id, files) } : undefined;
}

/** Was sich gegenüber den Dateien im Projekt wirklich ändert. */
const onlyNew = (root: string, files: ReadonlyMap<string, string | Uint8Array>) => new Map([...files].filter(([file, data]) => !readIf(path.join(root, file))?.equals(Buffer.from(data as Uint8Array))));
const stateOf = (id: string, files: Files, before: Before): Adopted["state"] => (before ? (same(id, files, before.files) ? "gleich" : "geändert") : "neu");
/** Angaben für die Laufzeit: die neue Lieferung über dem, was im Projekt steht */
async function specOf(file: string, next: Delivery, before: Before, changes: Changes) {
  const now = readIf(file);
  return mergeFigure(await figureOf(next, changes), now && JSON.parse(now.toString()) as Record<string, unknown>, before && await figureOf(before.delivery, changes));
}

/** `day`: Datum der Übernahme. Es ändert sich nur mit der Quelle, sonst bliebe ein zweiter Lauf nicht gleich. */
export async function adopt(root: string, id: string, files: Files, day: string): Promise<Adopted> {
  if (isOwnAsset(root, id)) fail("figure.own-asset", `assets-src/${id} ist ein eigenes Asset und wird nicht überschrieben`);
  const dir = path.join(root, "assets-src", id), delivery = readDelivery(id, files), before = readBefore(id, dir), changes: Changes = readChanges(readIf(path.join(dir, CHANGES_FILE)));
  const plan = await planFigure(delivery, changes), state = stateOf(id, files, before);
  const specFile = `world3d/figuren/${id}.json`, { figure, kept } = await specOf(path.join(root, specFile), delivery, before, changes);
  const writes = new Map<string, string | Uint8Array>(), own = `assets-src/${id}`;
  if (state !== "gleich") {
    for (const name of deliveryFiles(id)) writes.set(`${own}/quelle/${name}`, files[name]);
    writes.set(`${own}/quelle/${ORIGIN_FILE}`, origin(delivery, files, day));
  }
  writes.set(`${own}/index.ts`, indexOf(id));
  writes.set(`${own}/inhalt/character.json`, json(characterOf(plan)));
  writes.set(`${own}/inhalt/animations.json`, json(animationsOf(plan)));
  writes.set(specFile, json(figure));
  return { id, state, plan, spec: figure, kept, writes: onlyNew(root, writes), changes: state === "geändert" ? changesOf(plan, await planFigure(before!.delivery, { schemaVersion: 1, parts: {} })) : [] };
}

export function write(root: string, { writes }: Adopted): void {
  for (const [file, data] of writes) { const full = path.join(root, file); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, data); }
}
