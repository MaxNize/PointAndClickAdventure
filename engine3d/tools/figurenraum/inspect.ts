// Prüft eine Lieferung für den Figurenraum. Zwei Schritte, jeder ein eigener Prozess, damit der Server nur startet und wartet:
//   inspect.ts <ordner>       packt `eingang/` aus, legt je Figur einen Ordner unter `lieferung/` an und schreibt `figuren.json`
//   inspect.ts <ordner> <id>  baut und prüft eine davon wie `npm run figur -- … --nur-pruefen --bericht`, schreibt `<id>.gesehen.json`
// Beide schreiben nur in <ordner>.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Files } from "../../assets-src/kit/import/delivery.ts";
import { createCharacterRig, figureSchema, type FigureSpec } from "../../src/world/characterRig.ts";
import { loadFigure } from "../check/figure.ts";
import { adopt, isOwnAsset, type Adopted } from "../figuren/adopt.ts";
import { hintsOf } from "../figuren/hints.ts";
import { verdictOf, type Light } from "../figuren/report.ts";
import { readSource } from "../figuren/stale.ts";
import { ROOT } from "../lib/alias.mjs";
import { packagesOf, type Package } from "./packages.ts";

/** Meldungen im Original, `<code>: <text>` oder nur Text. Ohne `spec` ließ sich nichts bauen. */
export type Seen = { id: string; name: string; light: Light; errors: string[]; warnings: string[]; spec?: FigureSpec };
type Notes = Pick<Package, "id" | "errors" | "warnings">;

const read = <T>(file: string) => JSON.parse(fs.readFileSync(file, "utf8")) as T;
const write = (file: string, value: unknown) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value)); };
const CODED = /^[a-z]+\.[a-z][a-z-]*: /;

/** Eigene Ausnahmen tragen einen Code. Was beim Lesen sonst schiefgeht, bekommt einen. */
export function messageOf(e: unknown): string {
  const { name, message, issues } = e as Error & { issues?: { path: PropertyKey[]; message: string }[] };
  if (issues) return `figure.source-invalid: figur.json: ${issues.map((i) => `${i.path.map(String).join(".")} ${i.message}`.trim()).join("; ")}`;
  return CODED.test(message) ? message : `delivery.unreadable: ${name}: ${message}`;
}

/** Was der Import nur mit einer Meldung von Node ablehnt, sagen wir vorher verständlich. */
export function brokenFiles(files: Files): string[] {
  return Object.entries(files).flatMap(([name, bytes]) => {
    if (name.endsWith(".glb")) return new TextDecoder().decode(bytes.subarray(0, 4)) === "glTF" ? [] : [`figure.source-invalid: ${name} ist keine GLB-Datei`];
    try { JSON.parse(new TextDecoder().decode(bytes)); return []; } catch (e) { return [`figure.source-invalid: ${name} ist kein gültiges JSON (${(e as Error).message})`]; }
  });
}

function nameIn(files: Files, id: string): string {
  try { const { name } = JSON.parse(new TextDecoder().decode(files["steckbrief.json"])) as { name?: unknown }; return typeof name === "string" && name ? name : id; } catch { return id; }
}

/** Rolle der Figur aus dem Projekt. Die Lieferung kennt sie nicht, und ohne sie gälte die Grenze einer Nebenfigur. */
function roleIn(root: string, id: string): { role?: unknown } {
  const file = path.join(root, `world3d/figuren/${id}.json`), { role } = fs.existsSync(file) ? read<{ role?: unknown }>(file) : {};
  return role === undefined ? {} : { role };
}

/**
 * Zuerst wie der Import, also mit anpassung.json und den Angaben aus dem Projekt. Ist die Figur dort selbst gebaut oder passt
 * anpassung.json oder eine eigene Bewegung des Projekts nicht mehr, zeigt der Raum sie trotzdem, wie sie geliefert ist. `nowhere` ist ein Projekt ohne Figuren.
 */
async function adoptOrShow(root: string, nowhere: string, id: string, files: Files): Promise<{ adopted: Adopted; error?: string }> {
  try { return { adopted: await adopt(root, id, files, "") }; } catch (e) {
    const error = messageOf(e);
    if (!isOwnAsset(root, id) && !/^figure\.(override-unused|prop-lift|gait-reach|extend-lost|stage-bone|stage-reach|clip-missing): /.test(error)) throw e;
    const adopted = await adopt(nowhere, id, files, "");
    return { adopted: { ...adopted, spec: { ...adopted.spec, ...roleIn(root, id) } }, error };
  }
}

/** Angaben, mit denen sich die Figur bewegen lässt. Nennt `capsules` ein Gelenk, das es nicht gibt, bräche die Seite ab: Dann gibt es nichts zu zeigen. */
async function playable(box: string, { id, spec }: Adopted): Promise<{ spec?: FigureSpec }> {
  const { root, clips } = await loadFigure(new Uint8Array(fs.readFileSync(path.join(box, `${id}.glb`)))), parsed = figureSchema.parse(spec);
  try { createCharacterRig(root, clips, parsed).dispose(); return { spec: parsed }; } catch { return {}; }
}

export async function inspect(root: string, box: string, { id, errors, warnings }: Notes): Promise<Seen> {
  const files = readSource(id, path.join(box, "lieferung", id)), name = nameIn(files, id), broken = brokenFiles(files), red = (more: string[]): Seen => ({ id, name, light: "rot", errors: [...errors, ...more], warnings });
  if (broken.length) return red(broken);
  try {
    const { adopted, error } = await adoptOrShow(root, path.join(box, "leer"), id, files), verdict = await verdictOf(box, adopted);
    const all = [...errors, ...(error ? [error] : []), ...verdict.errors], soft = [...warnings, ...verdict.warnings], light = soft.length ? "gelb" : "grün";
    return { id, name, light: all.length ? "rot" : light, errors: all, warnings: [...soft, ...hintsOf(adopted.plan)], ...await playable(box, adopted) };
  } catch (e) { return red([messageOf(e)]); }
}

/** Legt die Figuren einer Lieferung ab. Dateinamen aus der Lieferung kommen dabei nicht vor, nur die vier bekannten. */
export function sort(box: string): Notes[] {
  const names = read<string[]>(path.join(box, "eingang/namen.json")), sent = names.map((name, i) => ({ path: name, bytes: new Uint8Array(fs.readFileSync(path.join(box, "eingang", `${i}.bin`))) }));
  return packagesOf(sent).map(({ id, files, errors, warnings }) => {
    const folder = path.join(box, "lieferung", id);
    fs.mkdirSync(folder, { recursive: true });
    for (const [name, bytes] of Object.entries(files)) fs.writeFileSync(path.join(folder, name), bytes);
    return { id, errors, warnings };
  });
}

async function main([box, id]: readonly string[]): Promise<void> {
  const list = path.join(box, "figuren.json");
  if (id) return write(path.join(box, `${id}.gesehen.json`), await inspect(ROOT, box, read<Notes[]>(list).find((n) => n.id === id)!));
  try { write(list, sort(box)); } catch (e) { write(list, { error: messageOf(e) }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
