// Platzhalter für eine Figur, die es noch nicht gibt: Körper, Skelett und Clips der unbekannten Person unter eigenem Namen.
// `assets-src/<id>/index.ts` besteht dann nur aus `export default await placeholderFigure("<id>");`, so schreibt es `npm run neu`.
import type { AssetDef } from "../index.ts";
import { importedFigure } from "./figure.ts";

/** Einzeln als Text genannt, damit der Fingerabdruck jedes Platzhalters diese Dateien kennt (tools/lib/sources.mjs). */
export const PERSON_FILES = [
  new URL("../../unbekannte-person/quelle/unbekannte-person.glb", import.meta.url), new URL("../../unbekannte-person/quelle/figur.json", import.meta.url),
  new URL("../../unbekannte-person/quelle/materialien.json", import.meta.url), new URL("../../unbekannte-person/quelle/steckbrief.json", import.meta.url),
  new URL("../../unbekannte-person/quelle/HERKUNFT.md", import.meta.url), new URL("../../unbekannte-person/anpassung.json", import.meta.url),
];

export const placeholderFigure = async (id: string): Promise<AssetDef> => ({ ...(await importedFigure("unbekannte-person")), id });
