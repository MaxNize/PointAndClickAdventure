// Trägt die Umrisse aus assets-src/schatten in die szenen.json der Räume ein: npm run schatten
// Ersetzt wird, was unter `shapes` als Text steht und so heißt wie ein SVG. Für einen neuen Umriss dort `"<name>": ""` anlegen.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../lib/alias.mjs";
import { readShadows } from "./shapes.ts";

/** Alle szenen.json der Spiele, Pfad ab Projektwurzel */
export const sceneFiles = (): string[] => fs.readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "node_modules").map((d) => (d.name === "world3d" ? d.name : `${d.name}/world3d`)).filter((d) => fs.existsSync(path.join(ROOT, d)))
  .flatMap((d) => fs.readdirSync(path.join(ROOT, d)).map((room) => `${d}/${room}/szenen.json`)).filter((f) => fs.existsSync(path.join(ROOT, f)));

/** Umrisse, die als Pfad in einer Datei stehen: [Epilog, Name, Pfad] */
export function pathsIn(text: string): [epilog: string, name: string, d: string][] {
  const { epilogs = {} } = JSON.parse(text) as { epilogs?: Record<string, { shapes: Record<string, unknown> }> };
  return Object.entries(epilogs).flatMap(([epilog, { shapes }]) => Object.entries(shapes).flatMap(([name, d]): [string, string, string][] => (typeof d === "string" ? [[epilog, name, d]] : [])));
}

/** Ändert nur die Pfade, der Rest der Datei bleibt Zeichen für Zeichen stehen. */
export function enter(text: string, shadows: ReadonlyMap<string, string>): string {
  for (const [epilog, name] of pathsIn(text)) if (!shadows.has(name)) throw new Error(`${epilog}: assets-src/schatten/${name}.svg fehlt`);
  return text.replace(/"([a-z0-9-]+)": "(?:M[^"]*)?"/g, (found, name: string) => (shadows.has(name) ? `"${name}": "${shadows.get(name)!}"` : found));
}

if (import.meta.main) {
  const shadows = readShadows();
  for (const file of sceneFiles()) {
    const full = path.join(ROOT, file), old = fs.readFileSync(full, "utf8"), next = enter(old, shadows);
    if (next !== old) { fs.writeFileSync(full, next); console.log(`${file}: Umrisse eingetragen`); }
  }
}
