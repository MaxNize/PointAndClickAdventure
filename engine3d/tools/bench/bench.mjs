// Leistungsmessung der Probeszene: `npm run bench` (alle Stufen, WebGPU und WebGL2), `npm run bench -- --help`.
// Jede Messung läuft mehrfach in verschachtelter Reihenfolge, damit Erwärmung und Takt nicht eine Zeile bevorzugen.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, SCENES, startServer } from "../lib/browser.mjs";
import { table } from "./table.mjs";

const HELP = `npm run bench -- [Optionen]
  --set <name>     stufen (Vorgabe), schalter (Hoch, je ein Teil aus) oder eigene Fälle:
  --case <text>    "Name=quality=hoch&off=ao", mehrfach mit ";" getrennt
  --scene <name>   probe (Vorgabe), game oder viewer. game braucht --case.
                   probe und viewer anders mit width und height im Fall.
                   Stilprobe: --scene viewer --case "Hoch=scene=stilprobe"
  --size <BxH>     Ausgabe (Vorgabe 2560x1440, die Vorgabe des Spiels)
  --mode <name>    ausgelastet (Vorgabe) oder vsync
  --runs <n>       Wiederholungen (Vorgabe 3)
  --frames <n>     Bilder je Wiederholung (Vorgabe 180)
  --out <datei>    Rohwerte als JSON
  --no-passes      ohne GPU-Zeiten je Pass (prüft, ob die Messung selbst bremst)`;

const STUFEN = ["webgpu", "webgl"].flatMap((b) => ["niedrig", "mittel", "hoch", "ultra"].map((q) => [`${b} ${q}`, `quality=${q}&backend=${b}`]));
const SCHALTER = [
  ["Hoch", ""], ["ohne GTAO", "off=ao"], ["ohne Lichtbahnen", "off=godrays"], ["ohne Leuchten", "off=bloom"], ["ohne Spot-Schatten", "off=spotshadow"],
  ["ohne Sondengitter", "off=grid"], ["ohne prozedurale Muster", "off=materials"], ["alle Lichter ohne lightsNode", "off=lightsnode"],
  ["mit Tiefenschärfe", "dof=1"], ["mit BundleGroup", "bundle=1"],
  ["Effekte in halber Ausgabe", "fxscale=0.746"], ["Innenauflösung 0,6", "scale=0.6"], ["225k Dreiecke", "triangles=225000"],
].map(([n, q]) => [n, `quality=hoch${q ? `&${q}` : ""}`]);

/** Im Spiel bestimmt das Fenster die Ausgabe, Probeszene und Betrachter lesen sie aus der Adresse. */
const sized = (query, game, [width, height]) => (game || /(^|&)width=/.test(query) ? query : `${query}&width=${width}&height=${height}`);

const OPTIONS = { scene: "wert", size: "wert", set: "wert", case: "wert", mode: "wert", runs: "wert", frames: "wert", out: "wert", "no-passes": "flag", help: "flag" };

function cases(args) {
  if (args.case) return args.case.split(";").map((c) => { const at = c.indexOf("="); return [c.slice(0, at).trim(), c.slice(at + 1).trim()]; });
  const sets = { stufen: STUFEN, schalter: SCHALTER }, name = args.set ?? "stufen";
  if (!sets[name]) throw new Error(`Unbekannter Satz ${name}`);
  return sets[name];
}

async function main() {
  const args = parseArgs(process.argv.slice(2), OPTIONS);
  if (args.help) { console.log(HELP); return 0; }
  const mode = args.mode ?? "ausgelastet", runs = Number(args.runs ?? 3), frames = Number(args.frames ?? 180);
  if (!["ausgelastet", "vsync"].includes(mode)) throw new Error(`Unbekannte Betriebsart ${mode}`);
  const game = args.scene === "game", [width, height] = (args.size ?? "2560x1440").split("x").map(Number);
  if (!width || !height) throw new Error("--size erwartet z. B. 1920x1080");
  if (args.scene && !SCENES[args.scene]) throw new Error(`Unbekannte Szene ${args.scene}`);
  if (game && !args.case) throw new Error("--scene game braucht --case");
  const list = cases(args), results = list.map(([name, query]) => ({ name, query, runs: [] }));
  const server = await startServer();
  let failed = false;
  const adapters = new Set();
  try {
    for (let run = 0; run < runs; run++) for (const result of results) {
      // Je Messung ein frischer Browser: kein Speicher und keine Programme der vorigen.
      const browser = await launch(), opened = performance.now();
      try {
        const { page, errors, info } = await openPage(browser, `${server.base}${SCENES[args.scene ?? "probe"]}?ui=0&${sized(result.query, game, [width, height])}`, { width: game ? width : 1280, height: game ? height : 720, timeout: 150_000 });
        const readyMs = performance.now() - opened;
        const value = info && await page.evaluate((o) => window.__k3d.measure(o), { mode, frames, warmup: 60, perPass: !args["no-passes"] });
        for (const e of new Set(errors)) console.error(`FEHLER ${result.name}: ${e.slice(0, 400)}`);
        if (errors.length || !value) { failed = true; continue; }
        adapters.add(`${info.adapter} (${info.backend}), Ausgabe ${info.output.join(" × ")}`);
        result.runs.push({ ...value, readyMs });
        console.error(`  Lauf ${run + 1} ${result.name}: ${value.interval.median.toFixed(1)} ms`);
      } finally { await browser.close(); }
    }
  } finally { await server.close(); }
  for (const a of adapters) console.log(`Grafik: ${a}`);
  console.log(`Betriebsart ${mode}, ${runs} × ${frames} Bilder\n`);
  console.log(table(results));
  if (args.out) {
    fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
    fs.writeFileSync(args.out, JSON.stringify({ adapters: [...adapters], mode, runs, frames, results }, null, 1));
  }
  return failed ? 1 : 0;
}

main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
