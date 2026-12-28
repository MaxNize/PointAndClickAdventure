// Übernimmt eine Figur ins Projekt: Quelle mit Summen, eine Zeile Asset, Begleitdaten. Schreibt nur, was sich ändert.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CHANGES_FILE, fineFile, knownFiles, ORIGIN_FILE, readChanges, readDelivery, type Changes, type Delivery, type Files } from "../../assets-src/kit/import/delivery.ts";
import type { Extend } from "../../assets-src/kit/import/extend.ts";
import { asDelivered, planFigure, planFine, type Imported } from "../../assets-src/kit/import/figure.ts";
import { fail } from "../../assets-src/kit/import/read.ts";
import { fineOf } from "../../assets-src/kit/figur/limits.ts";
import { figureBefore, readBefore, sumOf, type Before } from "./before.ts";
import { changesOf } from "./changes.ts";
import { figureOf, mergeFigure } from "./derive.ts";
import { extensionIn, fineIndexOf, fineOwner, indexOf, isOwnAsset, readIf } from "./indexFile.ts";
import { refuseLinks } from "./oneFile.ts";
import { firstOrigin, nextOrigin } from "./origin.ts";
import { specFile } from "./specFile.ts";
import { contentOf, differences } from "./stale.ts";

export { isOwnAsset } from "./indexFile.ts";
export type Adopted = {
  id: string; state: "neu" | "gleich" | "geändert"; plan: Imported; /** Feine Fassung, wenn eine geliefert ist */ fine?: Imported;
  /** Das Projekt hat eine feine Fassung, die Lieferung nicht: So lässt sie sich nicht schreiben (`refuseLostFine`) */ fineLost: boolean; /** Die feine Fassung baut das Projekt selbst */ fineOwn: boolean;
  /** Die normale GLB ist neu, die feine dieselbe wie in der letzten Lieferung */ fineOld: boolean;
  /** Was `--ohne-fein` entfernt, ab Projektordner, in dieser Reihenfolge */ removes: string[];
  /** Angaben für die Laufzeit, wie sie im Projekt stünden */ spec: Record<string, unknown>; /** Ihre Datei, ab Projektordner */ specFile: string; changes: string[]; /** Von Hand geändert und behalten */ kept: string[]; /** Stand im Projekt und wird überschrieben */ replaced: string[]; /** Datei (ab Projektordner) → Inhalt */ writes: Map<string, string | Uint8Array>;
};

/** Eigene Clips und Teile der Figur. Geladen wird nur Code aus dem Projekt, nie aus der Lieferung. */
async function extendOf(dir: string, id: string): Promise<Extend | undefined> {
  const found = extensionIn(readIf(path.join(dir, "index.ts"))?.toString() ?? "", id);
  if (!found) return undefined;
  const extend = (await import(pathToFileURL(path.join(dir, found.file)).href) as Record<string, unknown>)[found.name];
  return typeof extend === "function" ? extend as Extend : fail("figure.extend-lost", `assets-src/${id}/${found.file} gibt ${found.name} nicht her`);
}

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const same = (id: string, a: Files, b: Files) => knownFiles(id).every((n) => sumOf(a, n) === sumOf(b, n));

const originOf = (before: Before | undefined, delivery: Delivery, files: Files, day: string) => (before?.origin === undefined ? firstOrigin(delivery, files, day) : nextOrigin(before.origin, before.delivery, delivery, files, day));

/** Was sich gegenüber den Dateien im Projekt wirklich ändert. */
const onlyNew = (root: string, files: ReadonlyMap<string, string | Uint8Array>) => new Map([...files].filter(([file, data]) => !readIf(path.join(root, file))?.equals(Buffer.from(data as Uint8Array))));
/** Passt die Quelle nicht zu ihren Summen, ist nichts „gleich“: Der Bau lehnt sie ab, bis HERKUNFT.md neu geschrieben ist. */
const stateOf = (id: string, files: Files, before?: Before): Adopted["state"] => (before ? (before.intact && same(id, files, before.files) ? "gleich" : "geändert") : "neu");
/** Angaben für die Laufzeit: die neue Lieferung über dem, was im Projekt steht */
async function specOf(file: string, delivery: Delivery, before: Before | undefined, changes: Changes) {
  const now = readIf(file), next = await figureOf(delivery, changes);
  return mergeFigure(next, now && JSON.parse(now.toString()) as Record<string, unknown>, before && await figureBefore(before, changes, next), changes.reach ? ["reach"] : []);
}

/** Angaben in `inhalt/`, die gleich anders dastehen, von Hand geändert oder durch die neue Lieferung. */
function contentLost(dir: string, content: Record<string, object>): string[] {
  return Object.entries(content).flatMap(([name, next]) => { const now = readIf(path.join(dir, "inhalt", name)); return now ? differences(JSON.parse(now.toString()), next).map((d) => `inhalt/${name}: ${d}`) : []; });
}

/**
 * Was es von der feinen Fassung dieser einen Figur gibt. Der Ordner enthält nur die erzeugte Zeile, sonst wäre er ein eigenes Asset.
 * Die gebaute GLB geht zuerst weg: Bricht es danach ab, zeigt das Spiel sie trotzdem nicht mehr.
 */
const fineTraces = (root: string, id: string) => [`assets-out/${fineOf(id)}.glb`, `assets-out/${fineOf(id)}.report.json`, `assets-src/${fineOf(id)}/index.ts`, `assets-src/${fineOf(id)}`, `assets-src/${id}/quelle/${fineFile(id)}`].filter((f) => fs.existsSync(path.join(root, f)));

const without = (files: Files, name: string): Files => Object.fromEntries(Object.entries(files).filter(([n]) => n !== name));
/** Was eine neue Lieferung ändert. Nur die feine Fassung neu heißt: an der normalen nichts. */
async function changed(id: string, files: Files, before: Before, plan: Imported): Promise<string[]> {
  if (!before.intact || !before.delivery) return [`${ORIGIN_FILE} passte nicht zu den Dateien in quelle/, beides entsteht neu aus dieser Lieferung`];
  const fine = fineFile(id), now = files[fine], old = before.files[fine], normal = same(id, without(files, fine), without(before.files, fine)) ? [] : changesOf(asDelivered(plan), await planFigure(before.delivery, { schemaVersion: 1, parts: {} }));
  if (now && old) return sumOf(files, fine) === sumOf(before.files, fine) ? normal : [...normal, "feine Fassung geändert"];
  return now || old ? [...normal, `feine Fassung ${now ? "neu" : "entfällt"}`] : normal;
}

/** Quelle und HERKUNFT.md, wenn die Lieferung anders ist als das, was dasteht. Die Summen zuletzt: Erst mit ihnen gilt die Quelle als übernommen. */
function sourceWrites(id: string, files: Files, before: Before | undefined, delivery: Delivery, day: string): [string, string | Uint8Array][] {
  const own = `assets-src/${id}/quelle`;
  return [...knownFiles(id).flatMap((name): [string, Uint8Array][] => (files[name] ? [[`${own}/${name}`, files[name]]] : [])), [`${own}/${ORIGIN_FILE}`, originOf(before, delivery, files, day)]];
}

function refuseOwn(root: string, id: string, fineTouched: boolean): void {
  const own = isOwnAsset(root, id) ? id : fineTouched && fineOwner(root, id) === "own" ? fineOf(id) : undefined;
  if (own) fail("figure.own-asset", `assets-src/${own} ist ein eigenes Asset und wird nicht überschrieben`);
}

/** Eine vorhandene Zeile in index.ts bleibt, sie kann eigene Clips und Teile einbinden. Die der feinen Fassung folgt ihr. */
function indexWrites(id: string, dir: string, fine: boolean): [string, string][] {
  const now = readIf(path.join(dir, "index.ts"))?.toString();
  return [...(now === undefined ? [[`assets-src/${id}/index.ts`, indexOf(id)] as [string, string]] : []), ...(fine ? [[`assets-src/${fineOf(id)}/index.ts`, fineIndexOf(id, extensionIn(now ?? "", id))] as [string, string]] : [])];
}

/** Dieselbe Datei wie in der letzten Lieferung. Maßgeblich sind die Summen, nach einem Abbruch liegen in `quelle/` schon neue Dateien. */
const isLast = (before: Before | undefined, files: Files, name: string) => before?.sums.get(name) === sumOf(files, name);

/** Wie es um die feine Fassung im Projekt steht */
function fineState(root: string, id: string, before: Before | undefined, files: Files, withoutFine: boolean): Pick<Adopted, "fineLost" | "fineOwn" | "fineOld" | "removes"> {
  const owner = fineOwner(root, id), fine = fineFile(id), there = owner === "import" || Boolean(before?.files[fine]);
  return { fineLost: there && !files[fine] && !withoutFine, fineOld: Boolean(files[fine]) && isLast(before, files, fine) && !isLast(before, files, `${id}.glb`), fineOwn: owner === "own", removes: withoutFine ? fineTraces(root, id) : [] };
}

/** Beide Fassungen lesen und planen. Geplant wird mit allem, was im Projekt zu dieser Figur steht. */
async function planBoth(dir: string, delivery: Delivery, changes: Changes): Promise<Pick<Adopted, "plan" | "fine">> {
  const extend = await extendOf(dir, delivery.id), plan = await planFigure(delivery, changes, extend);
  return delivery.fine ? { plan, fine: await planFine(plan, extend) } : { plan };
}

/**
 * `day`: Datum der Übernahme. Es ändert sich nur mit der Quelle, sonst bliebe ein zweiter Lauf nicht gleich. `withoutFine`: ohne feine
 * Fassung übernehmen, auch wenn eine dabei ist, und eine vorhandene entfernen. Schreibt und löscht noch nichts.
 */
export async function adopt(root: string, id: string, sent: Files, day: string, { withoutFine = false }: { withoutFine?: boolean } = {}): Promise<Adopted> {
  const files = withoutFine ? without(sent, fineFile(id)) : sent, dir = path.join(root, "assets-src", id), hasFine = Boolean(files[fineFile(id)]);
  refuseOwn(root, id, withoutFine || hasFine);
  for (const [name, data] of Object.entries(files)) if (name.endsWith(".glb")) refuseLinks(name, data);
  const delivery = readDelivery(id, files), before = readBefore(id, dir), changes: Changes = readChanges(readIf(path.join(dir, CHANGES_FILE))), versions = await planBoth(dir, delivery, changes), { plan } = versions, state = stateOf(id, files, before);
  const target = specFile(root, id), { figure, kept, replaced } = await specOf(path.join(root, target), delivery, before, changes), content = contentOf(asDelivered(plan));
  const writes = new Map<string, string | Uint8Array>([
    ...indexWrites(id, dir, hasFine),
    ...Object.entries(content).map(([name, data]): [string, string] => [`assets-src/${id}/inhalt/${name}`, json(data)]),
    [target, json(figure)],
    // Zuletzt: Bis dahin steht in quelle/ die alte Lieferung, und ein neuer Lauf erkennt, was von Hand geändert ist
    ...(state === "gleich" ? [] : sourceWrites(id, files, before, delivery, day)),
  ]);
  return { id, state, ...versions, ...fineState(root, id, before, files, withoutFine), spec: figure, specFile: target, kept, replaced: [...replaced, ...contentLost(dir, content)], writes: onlyNew(root, writes), changes: state === "geändert" ? await changed(id, files, before!, plan) : [] };
}

/** Die alte feine Fassung passte nicht zur neuen normalen, und von selbst löscht der Import sie nicht. */
export function refuseLostFine({ id, fineLost }: Pick<Adopted, "id" | "fineLost">): void {
  if (fineLost) fail("figure.source-missing", `In dieser Lieferung fehlt die feine Fassung ${fineFile(id)}. Im Spiel steht noch die aus der letzten Lieferung, und die passt vielleicht nicht mehr zur neuen normalen. Übernommen ist deshalb nichts. Leg die feine Datei dazu. Soll es keine feine Fassung mehr geben, häng --ohne-fein an, dann wird sie bei dieser Figur entfernt`);
}

export function write(root: string, adopted: Adopted): void {
  refuseLostFine(adopted);
  // Ein Ordner geht nur leer weg, damit nie etwas anderes mitgeht
  for (const file of adopted.removes) { const full = path.join(root, file); if (fs.statSync(full).isDirectory()) fs.rmdirSync(full); else fs.rmSync(full); }
  for (const [file, data] of adopted.writes) { const full = path.join(root, file); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, data); }
}
