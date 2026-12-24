// Kontaktblatt eines Assets in einem Aufruf: `npm run sheet -- siegelpresse --svg werkstatt:siegelpresse`.
// Baut das Asset, wenn nötig, rendert die Zellen, setzt das Original daneben und schreibt Maße und Budget darunter.
import fs from "node:fs";
import path from "node:path";
import { assetIds, buildAssets } from "../assets/build.mjs";
import { launch, openPage, parseArgs, startServer } from "../lib/browser.mjs";
import { blankReason } from "./blank.mjs";

const HELP = `npm run sheet -- <asset> [Optionen]
  --svg <datei:auswahl>  Original daneben, z. B. werkstatt:siegelpresse, item/zahnrad, figur/lio:view-front
  --svghide <a,b>        Teile des Originals ausblenden, z. B. presse-laeuft
  --cells "<a> <b>"      Zellen mit Leerzeichen: ansicht[@knoten][;schalter=wert&…]
                         Ansichten: vorn rechts hinten links schraeg schraeg-links schraeg-hinten oben unten
                         Vorgabe: vorn schraeg rechts hinten schraeg-hinten, mit Original davor
  --query <text>         Schalter für alle Zellen, z. B. "light=studio&hide=part:x"
  --size <BxH>           Größe einer Zelle (Vorgabe 800x640). Eine einzelne Zelle wird ein Bild ohne Rahmen.
  --columns <n>          Spalten (Vorgabe 3)
  --time <s>             Zeit für Clips und Drehungen (Vorgabe 0). Je Zelle: links;clip=walk&time=0.18
  --times <a,b,…>        jede Zelle zu jeder dieser Zeiten, z. B. --cells links --times 0,0.09,0.18
  --settle <n>           Bilder bis zum Auslösen je Zelle (Vorgabe 40)
  --out <ordner>         Zielordner (Vorgabe test-results/shots/lokal)
  --name <text>          Dateiname ohne Endung (Vorgabe: Asset)`;
const OPTIONS = { svg: "wert", svghide: "wert", cells: "wert", query: "wert", size: "wert", columns: "wert", time: "wert", times: "wert", settle: "wert", out: "wert", name: "wert", help: "flag" };
const CELLS = "vorn schraeg rechts hinten schraeg-hinten";
const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

async function main() {
  const args = parseArgs(process.argv.slice(2), OPTIONS), [id] = args._;
  if (args.help || !id) { console.log(HELP); return args.help ? 0 : 1; }
  if (!assetIds().includes(id)) throw new Error(`Kein Asset ${id}. Es gibt: ${assetIds().join(", ")}`);
  const [built] = await buildAssets([id]);
  if (built.error) throw new Error(`Asset baut nicht\n${built.error}`);
  const r = built.report, base = (args.cells ?? CELLS).split(/\s+/).filter(Boolean), cells = args.times ? base.flatMap((c) => args.times.split(",").map((t) => `${c}${c.includes(";") ? "&" : ";"}time=${t}`)) : base, [width, height] = (args.size ?? "800x640").split("x").map(Number);
  if (!width || !height) throw new Error("--size erwartet z. B. 800x640");
  const out = path.resolve(args.out ?? "test-results/shots/lokal"), target = path.join(out, `${args.name ?? id}.png`);
  fs.mkdirSync(out, { recursive: true });
  const server = await startServer(), browser = await launch();
  try {
    const query = new URLSearchParams(args.query ?? "");
    query.set("asset", id); query.set("ui", "0");
    const { page, errors, info } = await openPage(browser, `${server.base}viewer.html?${query}`, { width, height });
    const pictures = [];
    if (info) {
      await page.evaluate((s) => window.__k3d.setTime(s), Number(args.time ?? 0));
      for (const cell of cells) {
        await page.evaluate((c) => window.__viewer.cell(c), cell);
        await page.evaluate((n) => window.__k3d.settle(n), Number(args.settle ?? 40));
        const png = await page.screenshot(), text = png.toString("base64"), blank = await page.evaluate(blankReason, text);
        if (blank) errors.push(`${cell}: ${blank}`);
        pictures.push({ cell, png, text });
      }
      if (cells.length === 1 && !args.svg) fs.writeFileSync(target, pictures[0].png);
      else {
        const original = args.svg ? await page.evaluate(([s, h]) => window.__viewer.original(s, h), [args.svg, (args.svghide ?? "").split(",").filter(Boolean)]) : null;
        const n = pictures.length + (original ? 1 : 0), columns = Math.min(n, Number(args.columns ?? 3)), rows = Math.ceil(n / columns), foot = 64, share = Math.round((100 * r.triangles) / r.budget.triangles);
        const facts = `${id}   ${r.triangles.toLocaleString("de")} Dreiecke (${share} % von ${r.budget.triangles.toLocaleString("de")})   ${r.drawCalls} Aufrufe   ${r.size.map((v) => v.toFixed(2)).join(" × ")} m (Soll ${r.budget.size.join(" × ")})   ${Math.round(r.bytes / 1024)} kB   ${Object.keys(r.materials).join(", ")}`;
        const frame = (caption, body) => `<figure>${body}<figcaption>${escape(caption)}</figcaption></figure>`;
        const compose = await browser.newPage({ viewport: { width: columns * width, height: rows * height + foot }, deviceScaleFactor: 1 });
        await compose.setContent(`<style>body{margin:0;background:#160d14;color:#f0d9b8;font:15px system-ui}main{display:grid;grid-template-columns:repeat(${columns},${width}px)}figure{margin:0;position:relative;height:${height}px;overflow:hidden;background:#42243a}figure img,figure svg{width:100%;height:100%;display:block}figcaption{position:absolute;left:10px;top:8px;background:#160d14bb;padding:2px 8px;border-radius:4px}p{margin:0;padding:10px 14px;line-height:1.4}</style><main>${original ? frame(`Original ${args.svg}`, original) : ""}${pictures.map((p) => frame(p.cell, `<img src="data:image/png;base64,${p.text}">`)).join("")}</main><p>${escape(facts)}</p>`, { waitUntil: "load" });
        await compose.screenshot({ path: target });
      }
      console.log(`Grafik: ${info.adapter} (${info.backend})\nBild: ${target.replaceAll("\\", "/")}`);
    }
    for (const e of new Set(errors)) console.error(`FEHLER ${e}`);
    return errors.length ? 1 : 0;
  } finally { await browser.close(); await server.close(); }
}

main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
