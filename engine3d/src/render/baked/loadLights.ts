// Lädt die Lichtdateien, die `npm run licht` gebaut hat. Ohne Datei oder bei einem Fehler behält der Raum sein altes Licht.
import { openLight } from "./codec.ts";
import type { LightFile } from "./lightFile.ts";

export type LoadedLight = { file: LightFile; /** Assets, die seit dem Backen neu gebaut wurden */ stale: readonly string[] };

/** `lights`: je Raum mit Lichtdatei die veralteten Assets (virtual:built-assets) */
export async function loadLights(lights: Readonly<Record<string, readonly string[]>>, get: (url: string) => Promise<Response> = fetch): Promise<Map<string, LoadedLight>> {
  const out = new Map<string, LoadedLight>();
  await Promise.all(Object.entries(lights).map(async ([room, stale]) => {
    try {
      const [head, bin] = await Promise.all(["json", "bin"].map((kind) => get(`/licht/${room}.${kind}`)));
      out.set(room, { file: await openLight(await head!.json(), await bin!.arrayBuffer()), stale });
    } catch (e) { console.error(`light.load-failed: Gebackenes Licht für „${room}“ fehlt, es bleibt beim alten: ${String(e)}`); }
  }));
  return out;
}
