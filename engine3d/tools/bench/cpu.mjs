// CPU-Profil des laufenden Spiels: `node tools/bench/cpu.mjs --room werkstatt --seconds 10`.
// Zeigt, wofür der Haupt-Thread seine Zeit braucht. Der Grafikprozess des Browsers steckt nicht darin.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../lib/browser.mjs";
import { functionTimes } from "./profile.mjs";

const HELP = `node tools/bench/cpu.mjs [Optionen]
  --room <name>     Raum (Vorgabe werkstatt)
  --seconds <n>     Dauer des Profils (Vorgabe 10)
  --query <text>    Adresszusatz (Vorgabe quality=hoch&gfx=upscale:native)
  --functions <a,b> Funktionen, die immer in der Tabelle stehen (Vorgabe: was Bündel sparen könnten)
  --top <n>         dazu die n Funktionen mit der meisten eigenen Zeit (Vorgabe 15)
  --out <datei>     Profil als .cpuprofile, öffnet sich in den Entwicklerwerkzeugen`;
const OPTIONS = { room: "wert", seconds: "wert", query: "wert", functions: "wert", top: "wert", out: "wert", help: "flag" };
/** Aus three/src/renderers/common: Zeichnen, Szene durchgehen, Sortieren, Abgleich je Netz */
const WATCHED = "render,_renderObjects,_renderObjectDirect,project,sort,updateForRender";

const num = (v) => v.toFixed(2).replace(".", ",");

async function main() {
  const args = parseArgs(process.argv.slice(2), OPTIONS);
  if (args.help) { console.log(HELP); return 0; }
  const seconds = Number(args.seconds ?? 10), top = Number(args.top ?? 15);
  if (!(seconds > 0) || !(top >= 0)) throw new Error("--seconds und --top erwarten eine Zahl");
  const server = await startServer(), browser = await launch();
  try {
    const { page, errors, info } = await openPage(browser, `${server.base}index.html?ui=0&${args.query ?? "quality=hoch&gfx=upscale:native"}&room=${args.room ?? "werkstatt"}`, { width: 1920, height: 1080, timeout: 180_000 });
    if (info) {
      await page.evaluate(() => { window.__times = []; window.__spiel.game.onFrame(() => window.__times.push(performance.now())); });
      const session = await page.context().newCDPSession(page);
      await session.send("Profiler.enable");
      await session.send("Profiler.setSamplingInterval", { interval: 250 });
      await page.evaluate(() => { window.__times.length = 0; });
      await session.send("Profiler.start");
      await new Promise((r) => setTimeout(r, seconds * 1000));
      const { profile } = await session.send("Profiler.stop");
      const stamps = await page.evaluate(() => window.__times), gaps = stamps.slice(1).map((t, i) => t - stamps[i]).sort((a, b) => a - b), frames = stamps.length;
      if (frames < 2) throw new Error("Im Profil steht kein einziges Bild");
      const { times, busy } = functionTimes(profile), row = (name, { total, self }) => console.log(`| ${name} | ${num(total / frames)} | ${num((100 * total) / busy)} | ${num(self / frames)} |`);
      console.log(`Grafik: ${info.adapter} (${info.backend}), ${frames} Bilder in ${seconds} s, Bildabstand ${num(gaps[gaps.length >> 1])} ms, Haupt-Thread ${num(busy / frames)} ms je Bild\n`);
      console.log("| Funktion | mit Aufgerufenem ms je Bild | Anteil % | eigene Zeit ms je Bild |\n| --- | --- | --- | --- |");
      const watched = (args.functions ?? WATCHED).split(",");
      for (const name of watched) { if (times.has(name)) row(name, times.get(name)); else console.log(`| ${name} | kommt nicht vor | | |`); }
      console.log("| **Meiste eigene Zeit** | | | |");
      for (const [name, t] of [...times].filter(([name]) => !["(idle)", "(root)", ...watched].includes(name)).sort((a, b) => b[1].self - a[1].self).slice(0, top)) row(name, t);
      if (args.out) { fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true }); fs.writeFileSync(args.out, JSON.stringify(profile)); }
    }
    for (const e of new Set(errors)) console.error(`FEHLER ${e.slice(0, 1500)}`);
    return errors.length ? 1 : 0;
  } finally { await browser.close(); await server.close(); }
}

main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
