// Baut Assets: `npm run assets` alle geänderten, `npm run assets -- siegelpresse uhr` nur diese, `--force` immer.
// Jedes Asset läuft in einem eigenen Prozess: Ein Absturz trifft nur dieses Asset, und mehrere laufen zugleich.
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { runNode } from "../check/exec.mjs";
import { packageDir, ROOT } from "../lib/alias.mjs";

export const SOURCES = path.join(ROOT, "assets-src"), OUT = path.join(ROOT, "assets-out");

/** Alle Asset-Ordner. `kit` ist keiner. */
export const assetIds = (dir = SOURCES) => fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== "kit" && fs.existsSync(path.join(dir, e.name, "index.ts"))).map((e) => e.name).sort();

const filesIn = (dir) => fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)).filter((f) => fs.statSync(f).isFile() && !/\.test\.ts$/.test(f)).sort();

/** Fingerabdruck aus allem, was das Ergebnis bestimmt: Asset-Ordner, Kit, Materialnamen, Beinrechnung der Clips, Paketversionen, Rechnung der Potenzen (alias.mjs). */
export function hashOf(id) {
  const hash = createHash("sha256"), version = (name) => JSON.parse(fs.readFileSync(path.join(packageDir(name), "package.json"), "utf8")).version;
  for (const file of [...filesIn(path.join(SOURCES, "kit")), ...filesIn(path.join(SOURCES, id)), path.join(ROOT, "src/materials/names.ts"), path.join(ROOT, "src/world/ik.ts")]) {
    hash.update(path.relative(ROOT, file).replaceAll("\\", "/")).update("\0").update(fs.readFileSync(file)).update("\0");
  }
  return hash.update(`three ${version("three")} manifold ${version("manifold-3d")} potenzen eigene`).digest("hex").slice(0, 16);
}

const reportOf = (id) => { try { return JSON.parse(fs.readFileSync(path.join(OUT, `${id}.report.json`), "utf8")); } catch { return null; } };
export const isFresh = (id) => fs.existsSync(path.join(OUT, `${id}.glb`)) && reportOf(id)?.hash === hashOf(id);

/** Baut, was fehlt oder sich geändert hat. Gibt je Asset { id, report?, error?, built, seconds } zurück. */
export async function buildAssets(ids = assetIds(), { force = false } = {}) {
  fs.mkdirSync(OUT, { recursive: true });
  const queue = [...ids], results = [];
  const worker = async () => {
    for (let id; (id = queue.shift());) {
      const start = performance.now();
      if (!force && isFresh(id)) { results.push({ id, report: reportOf(id), built: false, seconds: 0 }); continue; }
      const { code, out } = await runNode(ROOT, ["--import", "./tools/lib/alias.mjs", "tools/assets/one.mjs", id]);
      results.push({ id, built: true, seconds: (performance.now() - start) / 1000, ...(code === 0 ? { report: reportOf(id) } : { error: out }) });
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, Math.max(1, os.availableParallelism() - 2)) }, worker));
  return results.sort((a, b) => a.id.localeCompare(b.id));
}

async function main() {
  const args = process.argv.slice(2), force = args.includes("--force"), wanted = args.filter((a) => a !== "--force"), known = assetIds();
  const unknown = wanted.filter((id) => !known.includes(id));
  if (unknown.length) throw new Error(`Kein Asset ${unknown.join(", ")}. Es gibt: ${known.join(", ")}, dazu --force`);
  const results = await buildAssets(wanted.length ? wanted : known, { force });
  for (const { id, report: r, error, built, seconds } of results) {
    if (error) { console.error(`FEHLER ${id}\n${error}`); continue; }
    if (!built) { console.log(`=  ${id} unverändert`); continue; }
    const share = Math.round((100 * r.triangles) / r.budget.triangles);
    console.log(`ok ${id} ${seconds.toFixed(1)} s, ${r.triangles} Dreiecke (${share} % vom Budget), ${r.drawCalls} Aufrufe, ${r.size.join(" × ")} m, ${(r.bytes / 1024).toFixed(0)} kB`);
  }
  return results.some((r) => r.error) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
