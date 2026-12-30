// Lösungsweg und Wege des gewählten Spiels für den Browser. Erst beim Öffnen der Szenenauswahl geladen, sonst lüde jede Änderung an einem
// Weg die Seite neu. Der übrige Inhalt kommt aus app/gameFiles.ts, dort fehlt der Lösungsweg mit Absicht.
import type { NamedWay, Way } from "./marks.ts";

type Files = Record<string, () => Promise<string>>;
const files: Files = import.meta.glob<string>(["@content/walkthrough.json", "@content/../wege/*.json"], { query: "?raw", import: "default" });
/** Lösungswege der Spiele darunter, nur ein durchgehendes Spiel nimmt sie */
const below: Files = import.meta.glob<string>(["@baseContent/walkthrough.json", "@bottomContent/walkthrough.json", "@groundContent/walkthrough.json"], { query: "?raw", import: "default" });

/** Der Lösungsweg zuerst, dann jeder Weg mit `marks`. Ein durchgehendes Spiel nennt den Lösungsweg jedes Kapitels, weitere Wege bleiben bei
 *  dessen Einzelspiel. Eine kaputte Datei fällt weg und steht in der Konsole. */
export async function readWays(): Promise<NamedWay[]> {
  const { chapters } = __GAME__, levels = __LEVELS__ ?? [], all = { ...below, ...files };
  if (chapters) return (await Promise.all(chapters.map(({ id, name }, i) => read(`${levels[i]!.content}walkthrough.json`, all, (_, way) => [{ id: i ? id : "", title: name, way, follows: i > 0 }])))).flat();
  return (await Promise.all(Object.keys(files).map((file) => read(file, files, pickWay)))).flat().sort((a, b) => a.id.localeCompare(b.id));
}

async function read(file: string, from: Files, pick: (file: string, way: Way) => NamedWay[]): Promise<NamedWay[]> {
  try { return pick(file, JSON.parse(await from[file]!()) as Way); } catch (e) { console.warn(`${file} liefert keine Szenen: ${String(e)}`); return []; }
}

function pickWay(file: string, way: Way): NamedWay[] {
  if (file.endsWith("/walkthrough.json")) return [{ id: "", title: __GAME__.title, way }];
  return way.marks ? [{ id: file.slice(file.lastIndexOf("/") + 1, -".json".length), title: way.marks, way }] : [];
}
