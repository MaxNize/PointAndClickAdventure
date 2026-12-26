// Welche Lichtdateien ein Spiel geladen hat und welche es hätte laden müssen (e2e/start.mjs), und ob eine wirklich da ist.
// Läuft auch in altem Node, tools/figurenraum/preflight.mjs braucht es vor der Prüfung der Fassung.
import fs from "node:fs";
import path from "node:path";

const POINTER = "version https://git-lfs";
/** Liegt statt der Datei nur der Verweis von Git LFS da? */
export function isPointer(file) {
  const start = Buffer.alloc(POINTER.length), handle = fs.openSync(file, "r");
  try { fs.readSync(handle, start, 0, start.length, 0); } finally { fs.closeSync(handle); }
  return start.toString() === POINTER;
}

/** Räume, die beides haben: Lichtwerte im Spiel (`worlds`, bei einer Schicht auch der Ordner des Grundspiels) und gebackenes Licht (`npm run licht`). */
export const litRoomsOf = (root, worlds, rooms) => rooms.filter((r) => worlds.some((world) => fs.existsSync(path.resolve(root, world, r, "lights.json"))) && fs.existsSync(path.join(root, "assets-out/licht", `${r}.json`)));

/** @param {readonly string[]} asked Pfade aller Anfragen der Seite @param {readonly string[]} lit Räume mit Licht @returns {{ files: string[], faults: string[] }} */
export function checkLight(asked, lit) {
  const files = [...new Set(asked.filter((p) => p.startsWith("/licht/")))], own = lit.flatMap((r) => ["json", "bin"].map((kind) => `/licht/${r}.${kind}`));
  return { files, faults: [...files.filter((f) => !own.includes(f)).map((f) => `fremdes Licht geladen: ${f}`), ...own.filter((f) => !files.includes(f)).map((f) => `eigenes Licht nicht geladen: ${f}`)] };
}
