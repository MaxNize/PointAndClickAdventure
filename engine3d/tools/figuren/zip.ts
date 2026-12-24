// Liest eine ZIP-Datei: Inhaltsverzeichnis am Ende, Einträge gespeichert oder mit Deflate gepackt. Mehr kommt nicht vor.
import { inflateRawSync } from "node:zlib";
import { fail } from "../../assets-src/kit/import/read.ts";

const END = 0x06054b50, ENTRY = 0x02014b50;

function endOf(view: DataView): number {
  for (let at = view.byteLength - 22; at >= Math.max(0, view.byteLength - 65_557); at--) if (view.getUint32(at, true) === END) return at;
  return fail("figure.source-invalid", "keine ZIP-Datei");
}

/** Dateiname ohne Ordner → Inhalt, nur für die genannten Namen. Liegt einer davon in zwei Ordnern, ist nicht klar, welcher gilt. */
export function readZip(bytes: Uint8Array, wanted: readonly string[]): Record<string, Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), end = endOf(view), files: Record<string, Uint8Array> = {};
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left--) {
    if (view.getUint32(at, true) !== ENTRY) fail("figure.source-invalid", "ZIP-Verzeichnis beschädigt");
    const method = view.getUint16(at + 10, true), packed = view.getUint32(at + 20, true), length = view.getUint16(at + 28, true), local = view.getUint32(at + 42, true);
    const full = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + length)), name = full.slice(full.lastIndexOf("/") + 1), from = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true), data = bytes.subarray(from, from + packed);
    if (files[name]) fail("figure.source-invalid", `${name} liegt mehrfach in der ZIP-Datei, zuletzt als ${full}`);
    if (wanted.includes(name)) files[name] = method === 0 ? data.slice() : new Uint8Array(inflateRawSync(data));
    at += 46 + length + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}
