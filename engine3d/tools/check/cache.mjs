// Eigener Zwischenspeicher von ESLint und tsc, je Worktree und nur auf dem eigenen Rechner. Beide prüfen selbst am Inhalt der Dateien,
// was sich geändert hat, und melden bekannte Fehler jedes Mal wieder. In der CI und mit `ENGINE3D_STORE=aus` rechnen sie alles.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { packageDir } from "../lib/alias.mjs";
import { mayRemember } from "../lib/store.mjs";

/** Datei für den Zwischenspeicher, `undefined`, wenn nichts gemerkt werden darf */
export function cacheFile(root, name, env = process.env) {
  if (!mayRemember(env)) return undefined;
  const dir = path.join(root, "node_modules/.cache/engine3d-check");
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name);
}

/**
 * ESLint kennt seine eigene Fassung und die Regeln, nicht aber die Fassung von TypeScript, mit der die Dateien gelesen werden. Ändert sich
 * eines der Pakete oder die Konfiguration, beginnt er deshalb mit einer neuen Datei.
 */
export function lintCacheName(root, versions = (name) => fs.readFileSync(path.join(packageDir(name), "package.json"))) {
  const hash = createHash("sha256");
  for (const name of ["eslint", "typescript-eslint", "eslint-plugin-react-hooks", "typescript"]) hash.update(versions(name)).update("\0");
  return `eslint-${hash.update(fs.readFileSync(path.join(root, "eslint.config.js"))).digest("hex").slice(0, 16)}.json`;
}
