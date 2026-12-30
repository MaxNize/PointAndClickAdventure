// Baut ein Spiel so, wie es online steht (FA-E-61): nur die Spielseite und nur die Dateien, die es laden kann. Alles andere ist der
// gewöhnliche Build aus vite.config.ts. Vorher `GAME` und `BASE_PATH` setzen und alias.mjs laden (run.mjs).
import fs from "node:fs";
import path from "node:path";
import { listModule } from "../lib/builtAssets.mjs";
import { pathsOf } from "./files.ts";
import { LICENSES, licenses } from "./licenses.mjs";

/** Ersetzt das Plugin `built-assets`: nennt der Seite nur `files` und legt genau diese aus `dir` daneben, dazu die Lizenztexte. */
export const deliveredAssets = (dir, files) => ({
  ...listModule(() => files),
  writeBundle({ dir: dist }) {
    fs.writeFileSync(path.join(dist, LICENSES), licenses());
    for (const file of pathsOf(files.models, Object.keys(files.lights))) {
      fs.mkdirSync(path.dirname(path.join(dist, file)), { recursive: true });
      fs.copyFileSync(path.join(dir, file), path.join(dist, file));
    }
  },
});

/** Aus dem gewöhnlichen Build der für online. `dir`: Ordner der Assets, `files`: aus `deliveredFiles`, `outDir`: Ziel */
export const deliveryConfig = (config, { dir, files, outDir }) => ({
  ...config, configFile: false, publicDir: false,
  plugins: config.plugins.map((p) => (p?.name === "built-assets" ? deliveredAssets(dir, files) : p)),
  build: { ...config.build, outDir, emptyOutDir: true, rollupOptions: { ...config.build.rollupOptions, input: ["index.html"] } },
});

/** Größen in Byte: alles, und was bis zum Titel lädt (Seite, Startraum, Spielfigur, Licht des Startraums) */
export function sizesOf(outDir, { first, ...files }) {
  const size = (file) => fs.statSync(path.join(outDir, file)).size, sum = (list) => list.reduce((n, file) => n + size(file), 0);
  const assets = pathsOf(files.models, Object.keys(files.lights)), all = fs.readdirSync(outDir, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => fs.statSync(path.join(outDir, f)).isFile());
  const page = sum(all.filter((f) => !assets.includes(f)));
  return { files: all.length, total: sum(all), page, title: page + sum(pathsOf(first.models, first.lights)) };
}
