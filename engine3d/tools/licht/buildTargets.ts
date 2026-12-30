// Was sich auflöst, bekommt sein Licht aus den Messpunkten wie alles Bewegte: Beim Backen fehlt es ganz, als Empfänger und als
// Schattenwerfer. Sonst bliebe sein Schatten stehen, wenn es weg ist. Ebenso, was von einer Figur zurückbleibt (`leaves`): Sein Schatten läge schon vorher da. Der Name beginnt mit „build“, damit die Datei nicht zum
// Fingerabdruck aller Räume zählt (key.mjs). Dort steht auch, welche Ziele es gibt.
import type { Room3D } from "../../src/world/schema.ts";
import { dissolveTargets } from "./key.mjs";

/** Raum ohne seine auflösbaren Modelle und das, was von Figuren zurückbleibt, und `hidden` samt den auflösbaren Knoten */
export function withoutTargets(world: Room3D, hidden: ReadonlySet<string>): { world: Room3D; hidden: Set<string> } {
  const { assets, nodes } = dissolveTargets(world.dissolves);
  return { world: { ...world, assets: world.assets.filter((a) => !assets.includes(a.id)) }, hidden: new Set([...hidden, ...nodes]) };
}
