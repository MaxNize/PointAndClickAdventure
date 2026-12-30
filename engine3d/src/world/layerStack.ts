// Mehrere Schichten übereinander: Prolog, Kapitel 1, weitere Kapitel. Sie werden von unten nach oben gefaltet, je zwei wie in
// layer.ts. Was bis dahin zusammenkam, ist für die nächste Ebene das Grundspiel. Die 3D-Seite faltet `joinWorlds` in layerWorld.ts.
import type { ContentFiles } from "@engine/core/content/load.ts";
import type { ContentError } from "@engine/core/schema/index.ts";
import { joinContent, LAYER_FILE, parseLayer, type Joined, type Layer } from "./layer.ts";
import { fail } from "./layerRules.ts";

/** Gelesene Dateien einer Ebene mit den Fehlern beim Lesen. `layer`: ihre `schicht.json` und wie eine Meldung sie nennt, ohne `text` fehlt sie */
export type LevelFiles = { files: ContentFiles; errors: ContentError[]; layer?: { readonly file: string; readonly text?: string | undefined } | undefined };
/** `layer` und `carried` gehören zur obersten Ebene, denn mit ihr beginnt das Spiel. `ownFiles`: ihre Dateien allein */
export type Stacked = Joined & { layer?: Layer; ownFiles: ContentFiles };

/** Der Anfang einer Schicht nennt das `since` jeder Schicht darunter. Sonst gäbe deren Startraum ihren Anfang noch einmal. */
const startIssues = (under: readonly Layer[], { start }: Layer, file = LAYER_FILE): ContentError[] => under.filter(({ since }) => !start.flags.includes(since))
  .map(({ since }) => fail("layer.invalid", file, `„${since}“ fehlt in start.flags, das ist das „since“ einer Schicht darunter. Trag es ein, sonst beginnt sie in ihrem Startraum noch einmal, und ihre Gegenstände liegen doppelt im Inventar`));

/** Alle Ebenen, die unterste zuerst. Fehlt eine `schicht.json` oder ist sie ungültig, bleibt nur die oberste, mit einem Fehler je Datei. */
export function joinStack(bottom: LevelFiles, ...layers: readonly LevelFiles[]): Stacked {
  const parsed = layers.map(({ layer }) => parseLayer(layer?.text, layer?.file)), known = parsed.flatMap((p) => p.layer ?? []), invalid = parsed.flatMap((p) => p.errors), alone = ({ files, errors }: LevelFiles): Stacked => ({ files, errors, ownFiles: files });
  if (invalid.length) { const own = alone(layers.at(-1)!); return { ...own, errors: [...own.errors, ...invalid] }; }
  return layers.reduce<Stacked>((under, own, i) => {
    const layer = known[i]!, joined = joinContent(under.files, own.files, layer);
    return { ...joined, layer, ownFiles: own.files, errors: [...under.errors, ...own.errors, ...startIssues(known.slice(0, i), layer, own.layer?.file), ...joined.errors] };
  }, alone(bottom));
}
