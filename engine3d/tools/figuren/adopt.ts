// Übernimmt eine Figur ins Projekt: Quelle mit Summen, eine Zeile Asset, Begleitdaten. Schreibt nur, was sich ändert.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CHANGES_FILE, deliveryFiles, ORIGIN_FILE, readChanges, readDelivery, sha256, type Changes, type Delivery, type Files } from "../../assets-src/kit/import/delivery.ts";
import type { Extend } from "../../assets-src/kit/import/extend.ts";
import { asDelivered, planFigure, type Imported } from "../../assets-src/kit/import/figure.ts";
import { fail } from "../../assets-src/kit/import/read.ts";
import { changesOf } from "./changes.ts";
import { figureOf, mergeFigure } from "./derive.ts";
import { refuseLinks } from "./oneFile.ts";
import { firstOrigin, nextOrigin } from "./origin.ts";
import { contentOf, differences, readIf, readSource } from "./stale.ts";

export type Adopted = { id: string; state: "neu" | "gleich" | "geändert"; plan: Imported; /** Angaben für die Laufzeit, wie sie im Projekt stünden */ spec: Record<string, unknown>; changes: string[]; /** Von Hand geändert und behalten */ kept: string[]; /** Stand im Projekt und wird überschrieben */ replaced: string[]; /** Datei (ab Projektordner) → Inhalt */ writes: Map<string, string | Uint8Array> };

/** Quelltext einer übernommenen Figur. Mit `extend` hat sie eigene Clips und Teile und bleibt trotzdem eine Lieferung. Steht in index.ts etwas anderes, ist es ein eigenes Asset, etwa `vita`. */
const indexOf = (id: string) => `import { importedFigure } from "../kit/import/figure.ts";\n\nexport default await importedFigure("${id}");\n`;
export const isOwnAsset = (root: string, id: string): boolean => { const now = readIf(path.join(root, "assets-src", id, "index.ts")); return now !== undefined && now.toString().replaceAll("\r\n", "\n") !== indexOf(id) && !extensionIn(now.toString(), id); };
/** `extend` steht in einer Datei neben index.ts und kommt mit einer eigenen Import-Zeile herein (docs/figuren-import.md). */
function extensionIn(text: string, id: string): { name: string; file: string } | undefined {
  const name = new RegExp(`^export default await importedFigure\\("${id}", \\{ extend: (\\w+) \\}\\);$`, "m").exec(text)?.[1], file = name && new RegExp(`^import \\{ ${name} \\} from "\\./([\\w-]+\\.ts)";$`, "m").exec(text)?.[1];
  return name && file ? { name, file } : undefined;
}
/** Eigene Clips und Teile der Figur. Geladen wird nur Code aus dem Projekt, nie aus der Lieferung. */
async function extendOf(dir: string, id: string): Promise<Extend | undefined> {
  const found = extensionIn(readIf(path.join(dir, "index.ts"))?.toString() ?? "", id);
  if (!found) return undefined;
  const extend = (await import(pathToFileURL(path.join(dir, found.file)).href) as Record<string, unknown>)[found.name];
  return typeof extend === "function" ? extend as Extend : fail("figure.extend-lost", `assets-src/${id}/${found.file} gibt ${found.name} nicht her`);
}

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const same = (id: string, a: Files, b: Files) => deliveryFiles(id).every((n) => a[n] && b[n] && sha256(a[n]) === sha256(b[n]));

type Before = { files: Files; delivery: Delivery } | undefined;
function readBefore(id: string, dir: string): Before {
  const files = readSource(id, path.join(dir, "quelle"));
  return Object.keys(files).length ? { files, delivery: readDelivery(id, files) } : undefined;
}

const originOf = (text: string | undefined, before: Before, delivery: Delivery, files: Files, day: string) => (text !== undefined && before ? nextOrigin(text, before.delivery, delivery, files, day) : firstOrigin(delivery, files, day));

/** Was sich gegenüber den Dateien im Projekt wirklich ändert. */
const onlyNew = (root: string, files: ReadonlyMap<string, string | Uint8Array>) => new Map([...files].filter(([file, data]) => !readIf(path.join(root, file))?.equals(Buffer.from(data as Uint8Array))));
const stateOf = (id: string, files: Files, before: Before): Adopted["state"] => (before ? (same(id, files, before.files) ? "gleich" : "geändert") : "neu");
/** Angaben für die Laufzeit: die neue Lieferung über dem, was im Projekt steht */
async function specOf(file: string, next: Delivery, before: Before, changes: Changes) {
  const now = readIf(file);
  return mergeFigure(await figureOf(next, changes), now && JSON.parse(now.toString()) as Record<string, unknown>, before && await figureOf(before.delivery, changes), changes.reach ? ["reach"] : []);
}

/** Angaben in `inhalt/`, die gleich anders dastehen, von Hand geändert oder durch die neue Lieferung. */
function contentLost(dir: string, content: Record<string, object>): string[] {
  return Object.entries(content).flatMap(([name, next]) => { const now = readIf(path.join(dir, "inhalt", name)); return now ? differences(JSON.parse(now.toString()), next).map((d) => `inhalt/${name}: ${d}`) : []; });
}

/** `day`: Datum der Übernahme. Es ändert sich nur mit der Quelle, sonst bliebe ein zweiter Lauf nicht gleich. */
export async function adopt(root: string, id: string, files: Files, day: string): Promise<Adopted> {
  if (isOwnAsset(root, id)) fail("figure.own-asset", `assets-src/${id} ist ein eigenes Asset und wird nicht überschrieben`);
  if (files[`${id}.glb`]) refuseLinks(`${id}.glb`, files[`${id}.glb`]);
  const dir = path.join(root, "assets-src", id), delivery = readDelivery(id, files), before = readBefore(id, dir), changes: Changes = readChanges(readIf(path.join(dir, CHANGES_FILE)));
  const plan = await planFigure(delivery, changes, await extendOf(dir, id)), state = stateOf(id, files, before);
  const specFile = `world3d/figuren/${id}.json`, { figure, kept, replaced } = await specOf(path.join(root, specFile), delivery, before, changes);
  const writes = new Map<string, string | Uint8Array>(), own = `assets-src/${id}`, content = contentOf(asDelivered(plan));
  if (state !== "gleich") {
    for (const name of deliveryFiles(id)) writes.set(`${own}/quelle/${name}`, files[name]);
    writes.set(`${own}/quelle/${ORIGIN_FILE}`, originOf(readIf(path.join(dir, "quelle", ORIGIN_FILE))?.toString(), before, delivery, files, day));
  }
  // Eine vorhandene Zeile bleibt, sie kann eigene Clips und Teile einbinden
  if (!readIf(path.join(dir, "index.ts"))) writes.set(`${own}/index.ts`, indexOf(id));
  for (const [name, data] of Object.entries(content)) writes.set(`${own}/inhalt/${name}`, json(data));
  writes.set(specFile, json(figure));
  return { id, state, plan, spec: figure, kept, replaced: [...replaced, ...contentLost(dir, content)], writes: onlyNew(root, writes), changes: state === "geändert" ? changesOf(asDelivered(plan), await planFigure(before!.delivery, { schemaVersion: 1, parts: {} })) : [] };
}

export function write(root: string, { writes }: Adopted): void {
  for (const [file, data] of writes) { const full = path.join(root, file); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, data); }
}
