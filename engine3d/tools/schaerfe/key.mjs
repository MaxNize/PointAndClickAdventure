// Fingerabdruck der Rezepte: Passt er nicht mehr zu muster.json, sind die gemessenen Mustergrößen veraltet.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../lib/alias.mjs";

export const TABLE = path.join(ROOT, "tools/schaerfe/muster.json");
const DIR = path.join(ROOT, "src/materials");
/** Figuren zählen hier nicht, ihre Rezepte dürfen sich ändern. */
const files = () => fs.readdirSync(DIR).filter((f) => /^(recipes(-halls|-wand)?|surface|filter|noise)\.ts$/.test(f)).sort();

export function patternKey() {
  const hash = createHash("sha256");
  for (const f of files()) hash.update(f).update("\0").update(fs.readFileSync(path.join(DIR, f), "utf8").replaceAll("\r\n", "\n")).update("\0");
  return hash.digest("hex").slice(0, 16);
}
