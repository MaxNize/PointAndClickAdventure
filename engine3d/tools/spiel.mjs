// `npm run spiel -- hauptspiel` startet ein Spiel im Browser, ohne Namen die Demo. Dahinter gehen Schalter an Vite (`--open`).
// Ein eigener Befehl, weil `GAME=… npm run dev` unter Windows nicht in jeder Konsole geht.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { packageDir, ROOT } from "./lib/alias.mjs";
import { gameNamed } from "./lib/games.mjs";

/** Aufruf von Vite zu den Argumenten. Meldet ein Spiel, das es nicht gibt, bevor eine leere Seite aufgeht. */
export function viteCall(argv, root = ROOT) {
  const named = argv[0] !== undefined && !argv[0].startsWith("-"), { id, content } = gameNamed(named ? argv[0] : "demo");
  if (!fs.existsSync(path.join(root, content))) throw new Error(`game.folder-missing: Den Ordner ${content} gibt es nicht, „${id}“ hat noch keinen Inhalt`);
  return { args: [path.join(packageDir("vite"), "bin/vite.js"), ...argv.slice(named ? 1 : 0)], env: { GAME: id } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { args, env } = viteCall(process.argv.slice(2));
    spawn(process.execPath, args, { cwd: ROOT, stdio: "inherit", env: { ...process.env, ...env } }).on("close", (code) => { process.exitCode = code ?? 1; });
  } catch (e) { console.error(`FEHLER ${e.message}`); process.exitCode = 1; }
}
