// Welche Lichtdateien ein Spiel geladen hat und welche es hätte laden müssen (e2e/start.mjs).
import fs from "node:fs";
import path from "node:path";

/** Räume, die beides haben: eigene Lichtwerte im Spiel (`world`) und gebackenes Licht (`npm run licht`). */
export const litRoomsOf = (root, world, rooms) => rooms.filter((r) => fs.existsSync(path.resolve(root, world, r, "lights.json")) && fs.existsSync(path.join(root, "assets-out/licht", `${r}.json`)));

/** @param {readonly string[]} asked Pfade aller Anfragen der Seite @param {readonly string[]} lit Räume mit Licht @returns {{ files: string[], faults: string[] }} */
export function checkLight(asked, lit) {
  const files = [...new Set(asked.filter((p) => p.startsWith("/licht/")))], own = lit.flatMap((r) => ["json", "bin"].map((kind) => `/licht/${r}.${kind}`));
  return { files, faults: [...files.filter((f) => !own.includes(f)).map((f) => `fremdes Licht geladen: ${f}`), ...own.filter((f) => !files.includes(f)).map((f) => `eigenes Licht nicht geladen: ${f}`)] };
}
