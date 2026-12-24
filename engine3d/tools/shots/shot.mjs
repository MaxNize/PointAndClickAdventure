// Bildschirmfotos: `npm run shot -- --scene probe --view standard,kessel --out <ordner>`.
// Exit-Code 0 nur, wenn alle Bilder da sind und die Seite keinen Fehler gemeldet hat. Hilfe: `npm run shot -- --help`.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, SCENES, startServer } from "../lib/browser.mjs";
import { blankReason } from "./blank.mjs";

const HELP = `npm run shot -- [Optionen]
  --scene <name>    ${Object.keys(SCENES).join(", ")} oder ein Pfad wie probe.html (Vorgabe probe)
  --view <a,b|all>  feste Ansichten der Seite, "all" für alle (Vorgabe: die erste)
  --query <text>    Adresszusatz, z. B. "quality=ultra&backend=webgl"
  --out <ordner>    Zielordner (Vorgabe test-results/shots/lokal)
  --name <text>     Anfang des Dateinamens (Vorgabe: Name der Seite)
  --size <BxH>      Fenstergröße (Vorgabe 1920x1080)
  --time <s>        Zeit der Szene anhalten (Vorgabe 2)
  --live            Zeit laufen lassen
  --play <n>        n Bilder ab --time abspielen und auf dem letzten anhalten, zeigt Schlieren in der Bewegung
  --frames <n>      Bilder bis zum Auslösen, damit die Kantenglättung steht (Vorgabe 48)
  --verbose         Meldungen der Seite ausgeben`;

const OPTIONS = { scene: "wert", view: "wert", query: "wert", out: "wert", name: "wert", size: "wert", time: "wert", live: "flag", play: "wert", frames: "wert", verbose: "flag", help: "flag" };

async function main() {
  const args = parseArgs(process.argv.slice(2), OPTIONS);
  if (args.help) { console.log(HELP); return 0; }
  const scene = args.scene ?? "probe", file = SCENES[scene] ?? scene;
  const [width, height] = (args.size ?? "1920x1080").split("x").map(Number);
  if (!width || !height) throw new Error("--size erwartet z. B. 1920x1080");
  const out = path.resolve(args.out ?? "test-results/shots/lokal"), prefix = args.name ?? path.basename(file, ".html");
  fs.mkdirSync(out, { recursive: true });
  const server = await startServer();
  let browser;
  try {
    browser = await launch();
    const query = new URLSearchParams(args.query ?? "");
    if (!query.has("ui")) query.set("ui", "0");
    if (file === SCENES.probe && !query.has("width")) { query.set("width", width); query.set("height", height); }
    const { page, errors, notes, info } = await openPage(browser, `${server.base}${file}?${query}`, { width, height });
    if (info) {
      console.log(`Grafik: ${info.adapter} (${info.backend})`);
      const known = await page.evaluate(() => [...window.__k3d.views]);
      const views = args.view === "all" ? known : (args.view ?? known[0]).split(",");
      if (!args.live) await page.evaluate((s) => window.__k3d.setTime?.(s), Number(args.time ?? 2));
      for (const view of views) {
        if (!known.includes(view)) { errors.push(`Unbekannte Ansicht ${view}. Es gibt: ${known.join(", ")}`); continue; }
        await page.evaluate((v) => window.__k3d.setView(v), view);
        if (args.play) await page.evaluate(([from, n]) => {
          if (!window.__k3d.play) throw new Error("Diese Seite kann --play nicht");
          return window.__k3d.play(from, n);
        }, [Number(args.time ?? 2), Number(args.play)]);
        else await page.evaluate((n) => window.__k3d.settle(n), Number(args.frames ?? 48));
        const target = path.join(out, `${prefix}-${view}.png`);
        const png = await page.screenshot({ path: target });
        const blank = await page.evaluate(blankReason, png.toString("base64"));
        if (blank) errors.push(`${view}: ${blank}`);
        console.log(`Bild: ${target.replaceAll("\\", "/")}`);
      }
    }
    if (args.verbose) for (const n of notes) console.log(`  ${n}`);
    for (const e of [...new Set(errors)]) console.error(`FEHLER ${e}`);
    if (errors.length) console.error(`shot: ${new Set(errors).size} Fehler. Vorhandene Bilder nicht verwenden.`);
    return errors.length ? 1 : 0;
  } finally {
    await browser?.close();
    await server.close();
  }
}

main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
