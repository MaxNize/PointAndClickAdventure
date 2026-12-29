// Mehrere Schichten übereinander: Prolog, Kapitel 1, das nächste Kapitel. Sie werden von unten nach oben gefaltet, je zwei wie in
// layer.ts. Was bis dahin zusammenkam, ist für die nächste Ebene das Grundspiel. Die 3D-Seite faltet `joinWorlds` in layerWorld.ts.
import type { ContentFiles } from "@engine/core/content/load.ts";
import type { ContentError } from "@engine/core/schema/index.ts";
import { joinContent, parseLayer, type Joined, type Layer } from "./layer.ts";

/** Gelesene Dateien einer Ebene mit den Fehlern beim Lesen. `layer`: ihre `schicht.json` und wie eine Meldung sie nennt, ohne `text` fehlt sie */
export type LevelFiles = { files: ContentFiles; errors: ContentError[]; layer?: { readonly file: string; readonly text?: string | undefined } | undefined };
/** `layer` und `carried` gehören zur obersten Ebene, denn mit ihr beginnt das Spiel. `ownFiles`: ihre Dateien allein, `below`: alles darunter zusammengeführt */
export type Stacked = Joined & { layer?: Layer; ownFiles: ContentFiles; below: ContentFiles };

/** Alle Ebenen, die unterste zuerst. Fehlt eine `schicht.json` oder ist sie ungültig, bleibt nur die oberste, mit einem Fehler je Datei. */
export function joinStack(bottom: LevelFiles, ...layers: readonly LevelFiles[]): Stacked {
  const parsed = layers.map(({ layer }) => parseLayer(layer?.text, layer?.file)), invalid = parsed.flatMap((p) => p.errors), alone = ({ files, errors }: LevelFiles): Stacked => ({ files, errors, ownFiles: files, below: {} });
  if (invalid.length) { const own = alone(layers.at(-1)!); return { ...own, errors: [...own.errors, ...invalid] }; }
  return layers.reduce<Stacked>((under, own, i) => {
    const layer = parsed[i]!.layer!, joined = joinContent(under.files, own.files, layer);
    return { ...joined, layer, ownFiles: own.files, below: under.files, errors: [...under.errors, ...own.errors, ...joined.errors] };
  }, alone(bottom));
}
