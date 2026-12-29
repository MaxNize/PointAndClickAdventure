// Inhalt des gewählten Spiels, wie der Kern ihn bekommt. Eine Schicht (docs/vertrag/schicht.md) wird hier mit den Spielen darunter
// zusammengeführt, in Node macht das world/loadGame.ts. Fehlt eine Ebene, findet ihr Einsammeln nichts.
import { browserContentFiles } from "@engine/adapters/browserContent.ts";
import { parseContentFiles } from "@engine/adapters/contentFiles.ts";
import { joinStack, type LevelFiles, type Stacked } from "../world/layerStack.ts";

type Level = NonNullable<typeof __LEVELS__>[number];
const below = import.meta.glob<string>(["@baseContent/**/*.json", "@baseContent/**/*.svg", "!@baseContent/walkthrough.json"], { eager: true, query: "?raw", import: "default" });
const bottom = import.meta.glob<string>(["@bottomContent/**/*.json", "@bottomContent/**/*.svg", "!@bottomContent/walkthrough.json"], { eager: true, query: "?raw", import: "default" });

const readLevel = (modules: Record<string, string>, { content, layer }: Level): LevelFiles => ({
  ...parseContentFiles(Object.fromEntries(Object.entries(modules).map(([key, text]) => [`content/${key.slice(key.indexOf(content) + content.length)}`, text]))), layer,
});

export function readGameFiles(): Stacked {
  const own = browserContentFiles(), levels = __LEVELS__;
  if (!levels) return { ...own, ownFiles: own.files, below: {} };
  const base = readLevel(below, levels.at(-2)!), top = { ...own, layer: levels.at(-1)!.layer };
  return levels.length > 2 ? joinStack(readLevel(bottom, levels.at(-3)!), base, top) : joinStack(base, top);
}
