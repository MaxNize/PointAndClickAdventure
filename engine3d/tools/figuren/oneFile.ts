// Eine GLB bringt alles selbst mit. Verweist sie auf andere Dateien oder Adressen, riefe der Leser sie beim Prüfen ab.
import { fail } from "../../assets-src/kit/import/read.ts";

const GLTF = 0x46546c67, JSON_CHUNK = 0x4e4f534a;
type Refs = Partial<Record<"buffers" | "images", { uri?: unknown }[]>>;

/** Alle JSON-Teile einer GLB. Der Leser nimmt den letzten, ehrliche Dateien haben einen. Ist es keine GLB: nichts. */
function* jsonIn(glb: Uint8Array): Generator<Refs> {
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
  if (view.byteLength < 20 || view.getUint32(0, true) !== GLTF) return;
  for (let at = 12; at + 8 <= view.byteLength;) {
    const length = view.getUint32(at, true), from = at + 8;
    if (view.getUint32(at + 4, true) === JSON_CHUNK) yield JSON.parse(new TextDecoder().decode(glb.subarray(from, from + length))) as Refs;
    at = from + length;
  }
}

/** Bricht ab, wenn das Modell Daten oder Bilder außerhalb der GLB braucht. Eingebettete (`data:`) sind in Ordnung. */
export function refuseLinks(name: string, glb: Uint8Array): void {
  for (const { buffers = [], images = [] } of jsonIn(glb)) {
    const link = [...buffers, ...images].find(({ uri }) => uri !== undefined && !/^data:/i.test(String(uri)));
    if (link) fail("figure.source-invalid", `${name} verweist auf eine andere Datei („${String(link.uri).slice(0, 80)}“). Exportiere das Modell als eine GLB, in der Daten und Bilder eingebettet sind`);
  }
}
