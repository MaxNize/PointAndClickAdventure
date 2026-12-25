// Aus den Dateien einer Lieferung werden Figuren: ZIP auspacken, je Ordner zusammenlegen, Namen klären. Schreibt nichts.
import path from "node:path";
import { fineOf, normalOf } from "../../assets-src/kit/figur/limits.ts";
import { fail } from "../../assets-src/kit/import/read.ts";
import { baseOf, belongs, DATA_FILES, MAX_BYTES, MAX_FIGURES } from "../../src/figurenraum/lieferungDateien.ts";
import { zipEntries } from "../figuren/zip.ts";

export type Sent = { path: string; bytes: Uint8Array };
/** Eine Figur der Lieferung. `files`: ihre höchstens fünf Dateien unter den Namen, die der Import erwartet. `hints` ändern die Ampel nicht. */
export type Package = { id: string; files: Record<string, Uint8Array>; errors: string[]; warnings: string[]; hints: string[] };

const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
/** Aus der Kennung werden Dateinamen: Zwei schreibt der Figurenraum selbst (`<name>.json`), die anderen gehören unter Windows zu Geräten. */
const TAKEN = /^(figuren|ergebnis|con|nul|aux|prn|com\d|lpt\d)$/;
export const isId = (id: unknown): id is string => typeof id === "string" && id.length <= 64 && ID.test(id) && !TAKEN.test(id) && normalOf(id) === undefined;
const isZip = (name: string) => name.toLowerCase().endsWith(".zip"), isGlb = (name: string) => name.toLowerCase().endsWith(".glb"), isFine = (name: string) => name.toLowerCase().endsWith(fineOf("") + ".glb");

/** Pfade, die aus dem Ordner herausführen, hat keine ehrliche Lieferung. */
export function safePath(name: string): string {
  if (/[:\0\\]/.test(name) || name.startsWith("/") || name.split("/").includes("..")) fail("delivery.path-forbidden", `„${name.replaceAll("\0", "")}“`);
  return name;
}

/** Packt ZIP-Dateien aus, auch ZIPs je Figur in einer ZIP-Datei. `budget` zählt mit, was dabei entsteht. */
function unpack({ path: name, bytes }: Sent, budget: { left: number }, depth = 0): Sent[] {
  safePath(name);
  if (!belongs(name)) return [];
  if (!isZip(name)) return [{ path: name, bytes }];
  if (depth > 1) return [];
  const folder = name.slice(0, -4);
  return entriesOf(name, bytes).flatMap(({ full, read }) => {
    safePath(full);
    if (full.endsWith("/") || !belongs(full)) return [];
    const data = readEntry(name, full, () => read(budget.left));
    budget.left -= data.length;
    if (budget.left <= 0) fail("delivery.too-large", `„${name}“ ist ausgepackt zu groß`);
    return unpack({ path: `${folder}/${full}`, bytes: data }, budget, depth + 1);
  });
}
function entriesOf(name: string, bytes: Uint8Array) {
  try { return zipEntries(bytes); } catch (e) { return fail("figure.source-invalid", `${name} lässt sich nicht öffnen (${(e as Error).message.replace(/^figure\.source-invalid: /, "")})`); }
}
function readEntry(name: string, full: string, read: () => Uint8Array): Uint8Array {
  try { return read(); } catch (e) {
    return (e as { code?: string }).code === "ERR_BUFFER_TOO_LARGE" ? fail("delivery.too-large", `„${name}“ ist ausgepackt zu groß`) : fail("figure.source-invalid", `${full} in ${name} ist beschädigt`);
  }
}

const profileId = (bytes?: Uint8Array): unknown => { try { return (JSON.parse(new TextDecoder().decode(bytes)) as { id?: unknown }).id; } catch { return undefined; } };
/** Name des Ordners ohne das, was Browser und Explorer beim Kopieren anhängen: „regina (1)“, „regina - Kopie“ */
const plain = (folder: string) => baseOf(folder.replace(/\/quelle$/, "")).replace(/( \(\d+\)| - Kopie| Kopie| copy)+$/, "");

/** Die Dateien mit Angaben. Zweimal dieselbe heißt: zwei Figuren ohne eigenen Ordner. */
function dataOf(group: readonly Sent[]): Pick<Package, "files" | "errors"> {
  const files: Record<string, Uint8Array> = {}, errors: string[] = [];
  for (const { path: full, bytes } of group.filter((f) => !isGlb(f.path))) {
    const name = baseOf(full).toLowerCase();
    if (files[name]) errors.push(`figure.source-invalid: ${name} ist zweimal dabei. Jede Figur braucht ihren eigenen Ordner oder ihre eigene ZIP-Datei`);
    files[name] = bytes;
  }
  return { files, errors };
}

/** Was an der `id` im Steckbrief nicht geht. Fehlt sie, meldet das der Import. */
function idError(named: unknown): string[] {
  if (named === undefined || isId(named)) return [];
  const allowed = normalOf(String(named)) === undefined ? "geht nicht als id. Erlaubt sind kleine Buchstaben ohne Umlaute, Ziffern und Bindestriche" : "geht nicht als id. Die Endung „-fein“ gehört der feinen Fassung einer Figur";
  return [`figure.source-invalid: steckbrief.json: „${String(named)}“ ${TAKEN.test(String(named)) ? "ist als id vergeben. Nimm einen anderen Namen, auch für Modell und Ordner" : allowed}`];
}

/** Die GLB, die so heißt, sonst die erste: Auch falsch benannt lässt sie sich ansehen. */
const pick = (glbs: readonly Sent[], own: string) => glbs.find((f) => baseOf(f.path) === own) ?? glbs[0];
const stem = ({ path: full }: Sent) => baseOf(full).slice(0, -4);

const idOf = (named: unknown, glbs: readonly Sent[], fines: readonly Sent[], folder: string): string => [named, ...glbs.map(stem), ...fines.map((f) => normalOf(stem(f).toLowerCase())), plain(folder)].find(isId) ?? "figur";
/** Modelle unter fremdem Namen. */
function nameErrors(id: string, glb: Sent | undefined, fine: Sent | undefined): string[] {
  const own = `${id}.glb`, ownFine = `${fineOf(id)}.glb`;
  return [
    ...(glb && baseOf(glb.path) !== own ? [`figure.source-invalid: Das Modell heißt „${baseOf(glb.path)}“, nach dem Steckbrief muss es „${own}“ heißen`] : []),
    ...(fine && baseOf(fine.path) !== ownFine ? [`figure.source-invalid: Die feine Fassung heißt „${baseOf(fine.path)}“, nach dem Steckbrief muss sie „${ownFine}“ heißen`] : []),
  ];
}
/** `loose`: feine Fassungen, die außerhalb aller Figurenordner liegen. `npm run figur` sähe sie auch nicht. */
function looseHints(id: string, loose: readonly Sent[]): string[] {
  const name = `${fineOf(id)}.glb`;
  return loose.some((f) => baseOf(f.path).toLowerCase() === name) ? [`„${name}“ liegt nicht im selben Ordner wie die übrigen Dateien dieser Figur, deshalb zählt sie nicht mit. Leg sie neben ${id}.glb und zieh alles zusammen noch einmal herein`] : [];
}

function gather(folder: string, group: readonly Sent[], loose: readonly Sent[]): Package {
  const { files, errors } = dataOf(group), glbs = group.filter((f) => isGlb(f.path) && !isFine(f.path)), fines = group.filter((f) => isFine(f.path)), named = profileId(files["steckbrief.json"]);
  const id = idOf(named, glbs, fines, folder), glb = pick(glbs, `${id}.glb`), fine = pick(fines, `${fineOf(id)}.glb`), wrong = idError(named);
  // Gilt die id nicht, ist `id` nur ein Ersatz. Mit ihm vergleichen hieße, falsche Namen zu verlangen
  errors.push(...(wrong.length ? wrong : nameErrors(id, glb, fine)));
  const warnings = folder && !wrong.length && plain(folder) !== id ? [`delivery.name-mismatch: „${plain(folder)}“ statt „${id}“`] : [];
  return { id, files: { ...files, ...(glb && { [`${id}.glb`]: glb.bytes }), ...(fine && { [`${fineOf(id)}.glb`]: fine.bytes }) }, errors, warnings, hints: fine ? [] : looseHints(id, loose) };
}

/** Alle Figuren, sortiert nach Ordner. Eine lose GLB zählt nur, wenn sonst nichts da ist: Oft ist sie eine Vorschau. */
export function packagesOf(sent: readonly Sent[]): Package[] {
  const budget = { left: MAX_BYTES }, groups = new Map<string, Sent[]>();
  for (const file of sent.flatMap((f) => unpack(f, budget))) {
    const folder = path.posix.dirname(file.path), key = folder === "." ? "" : folder;
    groups.set(key, [...(groups.get(key) ?? []), file]);
  }
  const withData = [...groups].filter(([, files]) => files.some((f) => (DATA_FILES as readonly string[]).includes(baseOf(f.path).toLowerCase())));
  const loose = [...groups].filter((g) => withData.length && !withData.includes(g)).flatMap(([, files]) => files).filter((f) => isFine(f.path));
  const found = (withData.length ? withData : [...groups]).sort(([a], [b]) => (a < b ? -1 : 1)).map(([folder, files]) => gather(folder, files, loose));
  if (!found.length) fail("figure.source-missing", "Keine Figur gefunden");
  if (found.length > MAX_FIGURES) fail("delivery.too-large", `${found.length} Figuren, höchstens ${MAX_FIGURES} auf einmal`);
  const twice = found.find((p, i) => found.findIndex((q) => q.id === p.id) < i);
  return twice ? fail("figure.source-invalid", `Die Figur „${twice.id}“ ist zweimal dabei`) : found;
}
