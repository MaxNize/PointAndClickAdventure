// Alias für Node: `node --import ./tools/lib/alias.mjs …` löst `@engine/…`, `@content/…`, `@world/…` und `@game` auf wie Vite.
// Einzige Quelle der Pfade, vite.config.ts benutzt dieselbe Liste.
import fs from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import v8 from "node:v8";
import { gameOf, stackOf } from "./games.mjs";

/**
 * Neue Node-Fassungen rechnen `**` und `Math.pow` mit der Bibliothek des Betriebssystems, alte mit einer eigenen. Die letzte
 * Stelle weicht ab, und damit wären GLB und Licht auf jedem Rechner anders. Gewählt ist überall die eigene. Node 22 kennt den
 * Schalter nicht und rechnet schon so, deshalb erst die Probe. Zahlen wie `10 ** -5` rechnet Node beim Lesen einer Datei aus:
 * Der Schalter gilt nur für Dateien, die danach geladen werden. Programme, die Bytes erzeugen, brauchen darum `--import`.
 */
const ownPower = () => Math.pow(Number("10"), Number("-5")) === 0.000009999999999999999;
if (!ownPower()) v8.setFlagsFromString("--no-use-std-math-pow");

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** Ordner eines npm-Pakets, gesucht wie von Node: Er kann im `node_modules` eines Ordners darüber liegen (npm-Workspace). */
export function packageDir(name) {
  const places = createRequire(path.join(ROOT, "package.json")).resolve.paths(name) ?? [], found = places.map((p) => path.join(p, name)).find((p) => fs.existsSync(path.join(p, "package.json")));
  if (!found) throw new Error(`Paket „${name}“ ist nicht installiert. Zuerst: npm install`);
  return found;
}

/** Das gewählte Spiel (`GAME`). `CONTENT_DIR` und `WORLD_DIR` zeigen für Tests auf andere Ordner. */
export const GAME = gameOf(process.env), CONTENT_DIR = GAME.content, WORLD_DIR = GAME.world;
/** Die Spiele unter einer Schicht (docs/vertrag/schicht.md): `@base…` ist das gleich darunter, `@bottom…` das unter diesem, `@ground…` das dritte darunter. */
const [BASE, BOTTOM, GROUND] = stackOf(GAME).reverse().slice(1);
/** Fehlt eine Ebene, zeigen ihre Aliase auf einen Ort, den es nicht gibt. Vite sammelt dort nichts ein. */
const NOWHERE = "ohne-schicht";

export const ALIAS = {
  "@engine": path.join(ROOT, "../src/engine"),
  "@content": path.resolve(ROOT, CONTENT_DIR),
  "@world": path.resolve(ROOT, WORLD_DIR),
  "@baseContent": path.resolve(ROOT, BASE?.content ?? `${NOWHERE}/content`),
  "@baseWorld": path.resolve(ROOT, BASE?.world ?? `${NOWHERE}/world3d`),
  "@bottomContent": path.resolve(ROOT, BOTTOM?.content ?? `${NOWHERE}/content`),
  "@bottomWorld": path.resolve(ROOT, BOTTOM?.world ?? `${NOWHERE}/world3d`),
  "@groundContent": path.resolve(ROOT, GROUND?.content ?? `${NOWHERE}/content`),
  "@groundWorld": path.resolve(ROOT, GROUND?.world ?? `${NOWHERE}/world3d`),
  "@game": path.join(ROOT, GAME.extras ?? "src/world/noExtras.ts"),
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    for (const [name, dir] of Object.entries(ALIAS)) {
      if (specifier === name || specifier.startsWith(`${name}/`)) {
        return nextResolve(pathToFileURL(path.join(dir, specifier.slice(name.length))).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
