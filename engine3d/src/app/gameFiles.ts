// Inhalt des gewählten Spiels, wie der Kern ihn bekommt. Eine Schicht (docs/vertrag/schicht.md) wird hier mit den Spielen darunter
// zusammengeführt, in Node macht das world/loadGame.ts. Fehlt eine Ebene, findet ihr Einsammeln nichts.
import { browserContentFiles } from "@engine/adapters/browserContent.ts";
import { parseContentFiles } from "@engine/adapters/contentFiles.ts";
import { joinChain, type Chained } from "../world/chapters.ts";
import { joinStack, type LevelFiles, type Stacked } from "../world/layerStack.ts";

type Level = NonNullable<typeof __LEVELS__>[number];
const below = import.meta.glob<string>(["@baseContent/**/*.json", "@baseContent/**/*.svg", "!@baseContent/walkthrough.json"], { eager: true, query: "?raw", import: "default" });
const bottom = import.meta.glob<string>(["@bottomContent/**/*.json", "@bottomContent/**/*.svg", "!@bottomContent/walkthrough.json"], { eager: true, query: "?raw", import: "default" });
const ground = import.meta.glob<string>(["@groundContent/**/*.json", "@groundContent/**/*.svg", "!@groundContent/walkthrough.json"], { eager: true, query: "?raw", import: "default" });
/** Was unter dem Spiel liegen kann, das unterste zuerst. So viele, wie tools/lib/games.mjs erlaubt. */
const BELOW = [ground, bottom, below];

const readLevel = (modules: Record<string, string>, { content, layer }: Level): LevelFiles => ({
  ...parseContentFiles(Object.fromEntries(Object.entries(modules).map(([key, text]) => [`content/${key.slice(key.indexOf(content) + content.length)}`, text]))), layer,
});

export function readGameFiles(): Stacked & Partial<Pick<Chained, "chapters">> {
  const own = browserContentFiles(), levels = __LEVELS__, { chapters } = __GAME__;
  if (!levels) return { ...own, ownFiles: own.files };
  const [lowest, ...layers] = BELOW.slice(1 - levels.length).map((modules, i) => readLevel(modules, levels[i]!));
  const top = { ...own, layer: levels.at(-1)!.layer };
  return chapters ? joinChain(chapters, lowest!, ...layers, top) : joinStack(lowest!, ...layers, top);
}
