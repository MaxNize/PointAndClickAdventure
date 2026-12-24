// Die Vorlage (quelle/vita-v4.glb) mit fester Prüfsumme und fester Liste ihrer Teile. Den Leser teilen sich alle Figuren.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { fail, readFigure, type Source as ImportedSource, type SourcePart as ImportedPart } from "../kit/import/read.ts";

/** Herkunft: quelle/HERKUNFT.md. Eine andere Datei bricht den Bau ab, damit niemand sie unbemerkt austauscht. */
export const SOURCE_FILE = fileURLToPath(new URL("./quelle/vita-v4.glb", import.meta.url));
export const SOURCE_SHA256 = "71047fbb84774ec1629c29a1d2bc2a31a206413bc5b1579ca33ec923186a046b";

export const SOURCE_NAMES = [
  "gesicht", "auge", "strich", "lidfalte", "braue", "mund", "augenlicht", "wangenlicht", "glanz", "linse", "haut", "haar",
  "muetze", "rock", "strumpf", "bluse", "rock-hell", "schnur", "kork", "leder-dunkel", "korsett", "stiefel", "leder", "korsett-hell", "stein",
  "messing", "schleppe", "glas", "trank", "blase", "trank-orange",
] as const;
export type SourceName = (typeof SOURCE_NAMES)[number];

export type SourcePart = ImportedPart<SourceName>;
export type Source = ImportedSource<SourceName>;

export async function readSource(file = SOURCE_FILE): Promise<Source> {
  const bytes = fs.readFileSync(file), hash = createHash("sha256").update(bytes).digest("hex");
  if (file === SOURCE_FILE && hash !== SOURCE_SHA256) fail("vita.source-changed", `${file} hat die Prüfsumme ${hash}, erwartet ist ${SOURCE_SHA256}`);
  const source = await readFigure(bytes, { skin: "vita.skin-mismatch", twice: "vita.part-twice" }), unknown = [...source.parts.keys()].filter((n) => !(SOURCE_NAMES as readonly string[]).includes(n)), lost = SOURCE_NAMES.filter((n) => !source.parts.has(n));
  if (unknown.length) fail("vita.part-unknown", `Teil „${unknown.join("“, „")}“`);
  if (lost.length) fail("vita.part-unknown", `es fehlen ${lost.join(", ")}`);
  return source as unknown as Source;
}
