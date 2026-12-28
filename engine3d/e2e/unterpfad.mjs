// Spielt den fertigen Build des Prologs unter einem Unterpfad auf dem Lösungsweg durch und zählt fehlende Dateien, Soll 0 (FA-E-61):
//   npm run e2e:unterpfad                               baut die Auslieferung, startet sie und spielt sie
//   npm run e2e:unterpfad -- --ohne-bau                 nimmt, was schon in dist/pages liegt
//   npm run e2e:unterpfad -- --loeschen rezeptbuch.glb  Gegenprobe: ohne diese Datei muss der Lauf rot werden
// Den Weg spielt e2e/start.mjs mit echten Mausklicks, `--bilder` und `--query` gehen dorthin durch. Ist die Auslieferung für einen
// anderen Pfad gebaut als hier gestartet, fehlt schon das Bündel. BASE_PATH ändert beides zugleich.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const { loeschen, bilder, query, "ohne-bau": keep } = parseArgs({ options: { "ohne-bau": { type: "boolean" }, loeschen: { type: "string" }, bilder: { type: "string" }, query: { type: "string", default: "" } } }).values;
const SPIEL = "hauptspiel";
Object.assign(process.env, { GAME: SPIEL });
const { ROOT } = await import("../tools/lib/alias.mjs"), { basePath } = await import("../tools/lib/basePath.mjs"), { OUT, PAGES } = await import("../tools/auslieferung/run.mjs"), { servePages } = await import("../tools/auslieferung/serve.mjs");
process.env.BASE_PATH ??= PAGES;

/** Wartet, statt wie `spawnSync` alles anzuhalten: Der Server läuft in diesem Prozess. */
const run = (args) => new Promise((done) => { spawn(process.execPath, args, { cwd: ROOT, stdio: "inherit", env: process.env }).on("close", (code) => done(code ?? 1)); });
if (!keep && await run(["tools/auslieferung/run.mjs", "--spiel", SPIEL]) !== 0) process.exit(1);

const dir = path.join(ROOT, OUT);
if (loeschen) fs.rmSync(path.join(dir, loeschen)); // Fehlt sie schon, ist die Gegenprobe falsch gestellt und bricht hier ab.
const { url, missing, served, close } = await servePages({ dir, base: basePath(process.env) });
let played;
try { played = await run(["e2e/start.mjs", "--spiel", SPIEL, "--adresse", url, "--query", query, ...(bilder ? ["--bilder", path.resolve(bilder)] : [])]); } finally { await close(); }

for (const m of new Set(missing)) console.error(`FEHLER ${m}`);
const models = [...served].filter((f) => f.endsWith(".glb")).length, wrong = played !== 0 || missing.length > 0 || models === 0;
console.log(`${wrong ? "ROT" : "ok"}: ${url}, ${missing.length} fehlende Dateien, ${served.size} geladen, davon ${models} Modelle`);
process.exitCode = wrong ? 1 : 0;
