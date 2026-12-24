// Bildfolge auf einem Blatt, um Bewegung zu beurteilen: `npm run series -- --query "room=werkstatt&flags=…" --view "…"`.
// Zwischen zwei Bildern laufen echte 60 Bilder je Sekunde, Nachziehen und Flimmern sind also mit drauf.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../lib/browser.mjs";

const HELP = `npm run series -- [Optionen]
  --query <text>    Adresszusatz der Spielseite, z. B. "room=werkstatt&flags=werkstatt.presse-repariert"
  --view <text>     feste Ansicht oder frei "x,y,z>x,y,z@fov" in Metern des Raums (Vorgabe standard)
  --from <s>        Zeit des ersten Bildes (Vorgabe 2)
  --count <n>       Zahl der Bilder (Vorgabe 8)
  --step <n>        Bilder zu je 1/60 s dazwischen (Vorgabe 5, also 83 ms)
  --crop <x,y,b,h>  Ausschnitt in Bildpunkten
  --size <BxH>      Fenstergröße (Vorgabe 1920x1080)
  --cols <n>        Spalten (Vorgabe 4)
  --wide <n>        Breite des Blatts in Bildpunkten (Vorgabe 1400)
  --out <datei>     Zieldatei (Vorgabe test-results/shots/lokal/folge.png)`;
const OPTIONS = { query: "wert", view: "wert", from: "wert", count: "wert", step: "wert", crop: "wert", size: "wert", cols: "wert", wide: "wert", out: "wert", help: "flag" };

async function main() {
  const args = parseArgs(process.argv.slice(2), OPTIONS);
  if (args.help) { console.log(HELP); return 0; }
  const [width, height] = (args.size ?? "1920x1080").split("x").map(Number), out = path.resolve(args.out ?? "test-results/shots/lokal/folge.png");
  const from = Number(args.from ?? 2), count = Number(args.count ?? 8), step = Number(args.step ?? 5), [x, y, w, h] = (args.crop ?? `0,0,${width},${height}`).split(",").map(Number);
  const server = await startServer();
  let browser;
  try {
    browser = await launch();
    const { page, errors, info } = await openPage(browser, `${server.base}index.html?ui=0&${args.query ?? ""}`, { width, height, timeout: 90_000 });
    if (info) {
      const images = [];
      await page.evaluate(async ([view, at]) => { window.__k3d.setTime(0.5); window.__k3d.setView(view); await window.__k3d.settle(20); await window.__k3d.play(at - 0.35, 21); }, [args.view ?? "standard", from]);
      for (let i = 0; i < count; i++) {
        if (i) await page.evaluate(([at, n]) => window.__k3d.play(at, n), [from + ((i - 1) * step) / 60, step]);
        images.push((await page.screenshot({ clip: { x, y, width: w, height: h } })).toString("base64"));
      }
      const cols = Number(args.cols ?? 4), cell = Math.min(w, Math.floor(Number(args.wide ?? 1400) / cols));
      const sheet = await browser.newPage({ viewport: { width: cell * cols, height: 100 } });
      await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${cell}px);background:#000;font:14px sans-serif;color:#fff">${images.map((b, i) => `<div style="position:relative"><img width="${cell}" style="display:block" src="data:image/png;base64,${b}"><span style="position:absolute;left:6px;top:4px">${Math.round((i * step * 1000) / 60)} ms</span></div>`).join("")}</body>`);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      await sheet.screenshot({ path: out, fullPage: true });
      console.log(`Folge: ${out.replaceAll("\\", "/")} (${info.adapter}, ${info.backend})`);
    }
    for (const e of [...new Set(errors)]) console.error(`FEHLER ${e.slice(0, 1500)}`);
    return errors.length ? 1 : 0;
  } finally {
    await browser?.close();
    await server.close();
  }
}

main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
