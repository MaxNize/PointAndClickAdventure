// Aus den Dateien einer Lieferung werden Figuren: ZIP auspacken, je Ordner zusammenlegen, Namen klären. Schreibt nichts.
import path from "node:path";
import { fail } from "../../assets-src/kit/import/read.ts";
import { baseOf, belongs, DATA_FILES, MAX_BYTES, MAX_FIGURES } from "../../src/figurenraum/lieferungDateien.ts";
import { zipEntries } from "../figuren/zip.ts";

export type Sent = { path: string; bytes: Uint8Array };
/** Eine Figur der Lieferung. `files`: ihre höchstens vier Dateien unter den Namen, die der Import erwartet. */
export type Package = { id: string; files: Record<string, Uint8Array>; errors: string[]; warnings: string[] };

const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
/** Aus der Kennung werden Dateinamen: Zwei schreibt der Figurenraum selbst (`<name>.json`), die anderen gehören unter Windows zu Geräten. */
const TAKEN = /^(figuren|ergebnis|con|nul|aux|prn|com\d|lpt\d)$/;
export const isId = (id: unknown): id is string => typeof id === "string" && id.length <= 64 && ID.test(id) && !TAKEN.test(id);
const isZip = (name: string) => name.toLowerCase().endsWith(".zip"), isGlb = (name: string) => name.toLowerCase().endsWith(".glb");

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
  const why = TAKEN.test(String(named)) ? "ist als id vergeben. Nimm einen anderen Namen, auch für Modell und Ordner" : "geht nicht als id. Erlaubt sind kleine Buchstaben ohne Umlaute, Ziffern und Bindestriche";
  return [`figure.source-invalid: steckbrief.json: „${String(named)}“ ${why}`];
}

function gather(folder: string, group: readonly Sent[]): Package {
  const { files, errors } = dataOf(group), glbs = group.filter((f) => isGlb(f.path)), named = profileId(files["steckbrief.json"]);
  const id = [named, ...glbs.map((f) => baseOf(f.path).slice(0, -4)), plain(folder)].find(isId) ?? "figur", own = `${id}.glb`, glb = glbs.find((f) => baseOf(f.path) === own) ?? glbs[0];
  const wrong = idError(named);
  errors.push(...wrong);
  // Gilt die id nicht, ist `id` nur ein Ersatz. Mit ihm vergleichen hieße, falsche Namen zu verlangen
  if (glb && !wrong.length && baseOf(glb.path) !== own) errors.push(`figure.source-invalid: Das Modell heißt „${baseOf(glb.path)}“, nach dem Steckbrief muss es „${own}“ heißen`);
  const warnings = folder && !wrong.length && plain(folder) !== id ? [`delivery.name-mismatch: „${plain(folder)}“ statt „${id}“`] : [];
  return { id, files: glb ? { ...files, [own]: glb.bytes } : files, errors, warnings };
}

/** Alle Figuren, sortiert nach Ordner. Eine lose GLB zählt nur, wenn sonst nichts da ist: Oft ist sie eine Vorschau. */
export function packagesOf(sent: readonly Sent[]): Package[] {
  const budget = { left: MAX_BYTES }, groups = new Map<string, Sent[]>();
  for (const file of sent.flatMap((f) => unpack(f, budget))) {
    const folder = path.posix.dirname(file.path), key = folder === "." ? "" : folder;
    groups.set(key, [...(groups.get(key) ?? []), file]);
  }
  const withData = [...groups].filter(([, files]) => files.some((f) => (DATA_FILES as readonly string[]).includes(baseOf(f.path).toLowerCase())));
  const found = (withData.length ? withData : [...groups]).sort(([a], [b]) => (a < b ? -1 : 1)).map(([folder, files]) => gather(folder, files));
  if (!found.length) fail("figure.source-missing", "Keine Figur gefunden");
  if (found.length > MAX_FIGURES) fail("delivery.too-large", `${found.length} Figuren, höchstens ${MAX_FIGURES} auf einmal`);
  const twice = found.find((p, i) => found.findIndex((q) => q.id === p.id) < i);
  return twice ? fail("figure.source-invalid", `Die Figur „${twice.id}“ ist zweimal dabei`) : found;
}
