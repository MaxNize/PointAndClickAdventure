// Erster Teil von `openLight` (codec.ts) für den Rechenfaden: Er schickt nur Zahlen zurück, `parseLight` liest sie erst neben dem Bild.
// Eigene Datei, weil codec.ts in den Schlüssel der Lichtdateien eingeht (tools/licht/key.mjs) und sich an der Dateiform nichts ändert.
import { unpackLight } from "./codec.ts";
import { LIGHT_VERSION, type LightHeader } from "./lightFile.ts";

/** Die entpackten Zahlen, `parseLight` macht daraus die Datei. */
export async function plainLight(json: unknown, bin: ArrayBuffer): Promise<ArrayBuffer> {
  const head = json as LightHeader;
  // Fremde Fassungen lehnt parseLight ab, ihr Aufbau ist hier unbekannt.
  if (head?.version !== LIGHT_VERSION) return bin;
  const plain = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return unpackLight(head, new Uint8Array(plain)).buffer as ArrayBuffer;
}
