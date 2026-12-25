// Baut Assets: `npm run assets` alle geänderten, `npm run assets -- siegelpresse uhr` nur diese, `--force` immer.
// Jedes Asset läuft in einem eigenen Prozess: Ein Absturz trifft nur dieses Asset, und mehrere laufen zugleich.
// Geändert ist, was einen anderen Fingerabdruck hat als sein Bericht. Hat ein anderer Worktree denselben Stand schon gebaut,
// kommt die GLB aus dem gemeinsamen Vorrat (tools/lib/store.mjs).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { runNode } from "../check/exec.mjs";
import { normalOf } from "../../assets-src/kit/figur/limits.ts";
import { ROOT } from "../lib/alias.mjs";
import { nameOf, openSources } from "../lib/sources.mjs";
import { openStore } from "../lib/store.mjs";
import { strangers } from "../lib/watchReads.mjs";

export const SOURCES = path.join(ROOT, "assets-src"), OUT = path.join(ROOT, "assets-out");
/** Was jedes Asset zum Bauen braucht: das Programm, das Kit und die Rechnung der Potenzen. */
const PROGRAM = ["tools/assets/one.mjs", "tools/lib/alias.mjs"].map((f) => path.join(ROOT, f));
const PACKAGES = ["three", "manifold-3d"];

/** Alle Asset-Ordner. `kit` ist keiner. */
export const assetIds = (dir = SOURCES) => fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== "kit" && fs.existsSync(path.join(dir, e.name, "index.ts"))).map((e) => e.name).sort();

const filesIn = (dir) => fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)).filter((f) => fs.statSync(f).isFile() && !/\.test\.ts$/.test(f));

/** Ordner, in denen jede Datei zum Asset gehört. Die feine Fassung einer Figur entsteht aus den Dateien der normalen. */
const homesOf = (id) => [id, normalOf(id)].filter((name) => name && fs.existsSync(path.join(SOURCES, name))).map((name) => path.join(SOURCES, name));

/** Alles, was das Ergebnis bestimmt: was `index.ts` direkt oder über andere einbindet, und jede Datei in seinen Ordnern außer Tests. */
export function sourcesOf(id, sources = openSources()) {
  const { files, packages } = sources.collect([...PROGRAM, path.join(SOURCES, id, "index.ts")], homesOf(id).flatMap(filesIn));
  return { files, packages: new Set([...PACKAGES, ...packages]) };
}

/** Fingerabdruck aus allen Quellen und Paketversionen. `potenzen eigene`: siehe alias.mjs */
export const hashOf = (id, sources = openSources()) => sources.fingerprint(sourcesOf(id, sources), "potenzen eigene");

const glbFile = (id, out) => path.join(out, `${id}.glb`), reportFile = (id, out) => path.join(out, `${id}.report.json`);
const reportOf = (id, out) => { try { return JSON.parse(fs.readFileSync(reportFile(id, out), "utf8")); } catch { return null; } };
/** Eine andere Fassung von Node könnte die letzte Stelle anders rechnen. In der CI legt der Workflow sie fest. */
const sameEngine = (report, env) => Boolean(env.CI) || report.v8 === process.versions.v8;
export function isFresh(id, { sources, out = OUT, env = process.env } = {}) {
  const report = fs.existsSync(glbFile(id, out)) ? reportOf(id, out) : null;
  return report?.hash === hashOf(id, sources) && sameEngine(report, env);
}

/** Bricht der Lauf zwischendrin ab, fehlt der Bericht, und die GLB gilt als veraltet. Läge der alte noch da, könnte sie als frisch gelten. */
function place(out, id, glb, report) {
  fs.rmSync(reportFile(id, out), { force: true });
  fs.writeFileSync(glbFile(id, out), glb);
  fs.writeFileSync(reportFile(id, out), `${JSON.stringify(report, null, 1)}\n`);
}

/** Baut in einem eigenen Prozess. Gibt { glb, report } oder { error } zurück. */
async function run(id) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "asset-"));
  try {
    const sources = openSources(), { files } = sourcesOf(id, sources), hash = hashOf(id, sources);
    const { code, out } = await runNode(ROOT, ["--import", "./tools/lib/alias.mjs", "tools/assets/one.mjs", id, dir]);
    // Stürzt der Prozess ab, etwa ohne freien Speicher, sagt er nichts. Ohne Text gälte das Asset als gebaut
    if (code !== 0) return { error: out || `Der Bau brach ohne Meldung ab (Exit-Code ${code}). Bitte noch einmal bauen.` };
    const { report, reads } = JSON.parse(fs.readFileSync(path.join(dir, "bericht.json"), "utf8")), unknown = strangers(reads, files, ...homesOf(id));
    if (unknown.length) return { error: `Der Bau liest ${unknown.map(nameOf).join(", ")}. Der Fingerabdruck kennt das nicht, eine Änderung daran bliebe unbemerkt. Als Text neben dem Code nennen (new URL("./datei.json", import.meta.url)) oder in den Ordner des Assets legen.` };
    if (hashOf(id) !== hash) return { changed: true, error: "Die Quellen haben sich während des Baus geändert. Bitte noch einmal bauen." };
    return { glb: fs.readFileSync(path.join(dir, "fertig.glb")), report: { ...report, hash, v8: process.versions.v8 } };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** Je Fassung von Node ein eigener Eintrag, siehe `sameEngine` */
const storeKey = (id, hash) => `${id}-${hash}-v8-${process.versions.v8}`;

/** Holt ein Asset aus dem Vorrat oder baut es. */
async function make(id, { force, store, out }) {
  const key = storeKey(id, hashOf(id)), stored = force ? undefined : store?.take("glb", key);
  if (stored?.bytes) { place(out, id, stored.bytes, stored.note); return { report: stored.note, stored: true }; }
  let made = await run(id);
  if (made.changed) made = await run(id);
  if (made.error) return { error: made.error };
  place(out, id, made.glb, made.report);
  store?.keep("glb", storeKey(id, made.report.hash), made.report, made.glb);
  return { report: made.report };
}

/** Baut, was fehlt oder sich geändert hat. Gibt je Asset { id, report?, error?, built, stored?, seconds } zurück, `onDone` bekommt jedes sofort. */
export async function buildAssets(ids = assetIds(), { force = false, store = openStore(), out = OUT, onDone = () => {} } = {}) {
  fs.mkdirSync(out, { recursive: true });
  const sources = openSources(), fresh = new Set(force ? [] : ids.filter((id) => isFresh(id, { sources, out })));
  const results = [...fresh].map((id) => ({ id, report: reportOf(id, out), built: false, seconds: 0 })), queue = ids.filter((id) => !fresh.has(id));
  const worker = async () => {
    for (let id; (id = queue.shift());) {
      const start = performance.now(), made = await make(id, { force, store, out });
      results.push({ id, ...made, built: !made.stored, seconds: (performance.now() - start) / 1000 });
      onDone(results.at(-1));
    }
  };
  if (queue.length) store?.sweep();
  await Promise.all(Array.from({ length: Math.min(4, Math.max(1, os.availableParallelism() - 2)) }, worker));
  return results.sort((a, b) => a.id.localeCompare(b.id));
}

async function main() {
  const args = process.argv.slice(2), force = args.includes("--force"), wanted = args.filter((a) => a !== "--force"), known = assetIds();
  const unknown = wanted.filter((id) => !known.includes(id));
  if (unknown.length) throw new Error(`Kein Asset ${unknown.join(", ")}. Es gibt: ${known.join(", ")}, dazu --force`);
  const results = await buildAssets(wanted.length ? wanted : known, { force });
  for (const { id, report: r, error, built, stored, seconds } of results) {
    if (error) { console.error(`FEHLER ${id}\n${error}`); continue; }
    if (!built) { console.log(`=  ${id} ${stored ? "aus dem Vorrat" : "unverändert"}`); continue; }
    const share = Math.round((100 * r.triangles) / r.budget.triangles);
    console.log(`ok ${id} ${seconds.toFixed(1)} s, ${r.triangles} Dreiecke (${share} % vom Budget), ${r.drawCalls} Aufrufe, ${r.size.join(" × ")} m, ${(r.bytes / 1024).toFixed(0)} kB`);
  }
  return results.some((r) => r.error) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
