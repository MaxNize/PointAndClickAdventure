// Inhalt des gewählten Spiels, wie der Kern ihn bekommt. Eine Schicht (docs/vertrag/schicht.md) wird hier mit ihrem Grundspiel
// zusammengeführt, in Node macht das world/loadGame.ts. Ohne Schicht findet das zweite Einsammeln nichts.
import { browserContentFiles } from "@engine/adapters/browserContent.ts";
import { parseContentFiles } from "@engine/adapters/contentFiles.ts";
import type { ContentFiles } from "@engine/core/content/load.ts";
import { joinGame } from "../world/layer.ts";

const below = import.meta.glob<string>(["@baseContent/**/*.json", "@baseContent/**/*.svg", "!@baseContent/walkthrough.json"], { eager: true, query: "?raw", import: "default" });

/** `ownFiles`: Dateien des Spiels allein, ohne die des Grundspiels */
export function readGameFiles(): ReturnType<typeof joinGame> & { ownFiles: ContentFiles } {
  const own = browserContentFiles(), layer = __LAYER__;
  if (!layer) return { ...own, ownFiles: own.files };
  const named = Object.entries(below).map(([key, text]) => [`content/${key.slice(key.indexOf(layer.content) + layer.content.length)}`, text]);
  return { ...joinGame(parseContentFiles(Object.fromEntries(named)), own, layer.text), ownFiles: own.files };
}
