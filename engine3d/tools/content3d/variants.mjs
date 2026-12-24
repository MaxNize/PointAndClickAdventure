// Fassungen des Inhalts: wenige geänderte Dateien über content3d/. Jede Fassung ist eine Folge von Schritten
// { ersetzen: [{ datei, pfad, alt, neu }], entfernen: [{ datei, pfad, wo }], dateien: [weg] }. Heraus kommen je Fassung
// spielfigur3d/<name>.json mit allen betroffenen Dateien, ganz und geprüft. `null` heißt: Datei gibt es hier nicht.
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { DeriveError, locate } from "./derive.mjs";
import { formatJson } from "./formatJson.mjs";

/** Schritte je Fassung. Wer Vita spielt, trifft sie nicht: Ihre Fassung beginnt mit derselben Streichung. */
export const VARIANTS = { "lio-ohne-gast": ["ohne-gast"], vita: ["ohne-gast", "spielfigur-vita"] };

export function readVariantSteps(root) {
  const names = [...new Set(Object.values(VARIANTS).flat())];
  return Object.fromEntries(names.map((n) => [n, JSON.parse(fs.readFileSync(path.join(root, `tools/content3d/${n}.json`), "utf8"))]));
}

/** @param files Ergebnis von deriveContent @returns {Map<string, string>} Dateien für spielfigur3d/ */
export function deriveVariants(files, steps) {
  return new Map(Object.entries(VARIANTS).map(([name, list]) => {
    const changed = new Map();
    const target = (datei) => {
      if (!changed.has(datei) && files.has(datei)) changed.set(datei, JSON.parse(files.get(datei)));
      return changed.get(datei) ?? (() => { throw new DeriveError("variant.file-missing", datei, `Fassung „${name}“ ändert eine Datei, die es nicht gibt`); })();
    };
    for (const { ersetzen, entfernen, dateien } of list.map((s) => steps[s])) {
      for (const { datei, pfad, alt, neu } of ersetzen) {
        const { parent, key } = locate(target(datei), datei, pfad);
        if (!isDeepStrictEqual(parent[key], alt)) throw new DeriveError("variant.alt-mismatch", datei, `${pfad} ist ${JSON.stringify(parent[key])}, „${name}“ erwartet ${JSON.stringify(alt)}`);
        parent[key] = structuredClone(neu);
      }
      for (const { datei, pfad, wo } of entfernen) {
        const { parent, key } = locate(target(datei), datei, pfad);
        const wrong = Object.entries(wo).filter(([k, v]) => !isDeepStrictEqual(parent[key]?.[k], v));
        if (!Array.isArray(parent) || wrong.length) throw new DeriveError("variant.alt-mismatch", datei, `${pfad} ist nicht ${JSON.stringify(wo)}`);
        parent.splice(key, 1);
      }
      for (const datei of dateien) { target(datei); changed.set(datei, null); }
    }
    return [`${name}.json`, formatJson(Object.fromEntries([...changed].sort(([a], [b]) => (a < b ? -1 : 1))))];
  }));
}
