// `npm run auslieferung` baut den Prolog so, wie er online steht, nach dist/pages (FA-E-61). Veröffentlicht wird hier nichts.
//   --spiel <name>    ein anderes Spiel, Vorgabe ist hauptspiel
//   --nach <ordner>   ein anderes Ziel
//   --assets <ordner> ein anderer Ordner mit Modellen und Licht, für Tests
//   --vorschau        startet den Build danach unter seinem Unterpfad, bis Strg+C
//   --ohne-bau        mit --vorschau: zeigt, was schon in dist/pages liegt
//   --dateien         schreibt nur die Pfade der Modelle und Lichtdateien, die mitgehen, z. B. für `git lfs pull`
// Der Unterpfad kommt aus BASE_PATH, Vorgabe ist die Adresse auf GitHub Pages.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { basePath } from "../lib/basePath.mjs";

export const PAGES = "/PointAndClickAdventure/", OUT = "dist/pages";
const OPTIONS = { spiel: { type: "string", default: "hauptspiel" }, nach: { type: "string", default: OUT }, assets: { type: "string", default: "assets-out" }, vorschau: { type: "boolean" }, "ohne-bau": { type: "boolean" }, dateien: { type: "boolean" } };
const mb = (bytes) => `${(bytes / 1e6).toFixed(1).replace(".", ",")} MB`;

/** Setzt Spiel und Unterpfad, bevor vite.config.ts und alias.mjs sie lesen. */
async function prepare({ spiel, nach, assets }) {
  process.env.GAME = spiel;
  process.env.BASE_PATH ??= PAGES;
  const { GAME, ROOT } = await import("../lib/alias.mjs"), { deliveredFiles } = await import("./files.ts"), dir = path.resolve(ROOT, assets);
  return { base: basePath(process.env), dir, outDir: path.resolve(ROOT, nach), list: () => deliveredFiles(GAME, { root: ROOT, dir }) };
}

async function buildPages({ dir, outDir, base, list }) {
  const files = list(), { deliveryConfig, sizesOf } = await import("./build.mjs"), { build } = await import("vite"), { default: config } = await import("../../vite.config.ts");
  await build(deliveryConfig(config, { dir, files, outDir }));
  const { files: count, total, page, title } = sizesOf(outDir, files);
  console.log(`Fertig unter ${outDir}, gebaut für ${base}`);
  console.log(`${count} Dateien, ${mb(total)}, davon ${mb(page)} Seite, ${files.models.length} Modelle und Licht für ${Object.keys(files.lights).length} Räume. Bis zum Titel: ${mb(title)}`);
}

async function main(argv) {
  const { values } = parseArgs({ options: OPTIONS, args: argv }), job = await prepare(values);
  if (values.dateien) { const { models, lights } = job.list(), { pathsOf } = await import("./files.ts"); console.log(pathsOf(models, Object.keys(lights)).join("\n")); return; }
  if (!values["ohne-bau"]) await buildPages(job);
  if (!values.vorschau) return;
  const { servePages } = await import("./serve.mjs"), { url } = await servePages({ dir: job.outDir, base: job.base, port: Number(process.env.PORT ?? 5310) });
  console.log(`Vorschau: ${url} (beenden mit Strg+C)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).catch((e) => { console.error(`FEHLER ${e.message}`); process.exitCode = 1; });
