// Vergleichsbilder: `npm run vergleich -- --stand vorher`, dann etwas ändern, dann `--stand nachher`, zuletzt `--blatt`.
// Beide Stände haben dieselbe Kamera, dieselben Flags und dieselbe Zeit, sie stehen als Liste in vergleich.json.
// Gezeichnet wird in voller Innenauflösung, das Spiel selbst rechnet mit 0,57. `vorher` ist das alte Licht im heutigen Code.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../lib/browser.mjs";
import { blankReason } from "./blank.mjs";

const HELP = `npm run vergleich -- --stand <name> [Optionen]
  --stand <name>   Unterordner für die Bilder, z. B. vorher oder nachher
  --only <a,b>     nur Einträge, deren Name so beginnt, z. B. werkstatt oder werkstatt-nah
  --query <text>   Adresszusatz für alle. Vorgabe ist gfx=upscale:native, bei --stand vorher dazu licht=alt
  --out <ordner>   Zielordner (Vorgabe test-results/shots/vergleich)
  --frames <n>     Bilder bis zum Auslösen (Vorgabe 48)
  --blatt <a,b>    keine neuen Bilder: legt die Stände a und b mit Schrift nebeneinander (blatt-<name>.png)`;
const OPTIONS = { stand: "wert", only: "wert", query: "wert", out: "wert", frames: "wert", blatt: "wert", help: "flag" };
const LABEL = { vorher: "Vorher", nachher: "Nachher" };

/** Einträge mit gleichem Raum und Spielstand teilen sich eine Seite. */
export function pages(list) {
  return [...Map.groupBy(list, (e) => new URLSearchParams({ room: e.room, ...(e.flags ? { flags: e.flags.join(",") } : {}), ...(e.items ? { items: e.items.join(",") } : {}) }).toString())];
}

/** Was `--query` selbst setzt, geht den Vorgaben vor. */
export function queryFor(stand, query = "") {
  return new URLSearchParams({ gfx: "upscale:native", ...(stand === "vorher" ? { licht: "alt" } : {}), ...Object.fromEntries(new URLSearchParams(query)) }).toString();
}

async function shoot(list, { stand, query, out, frames }) {
  const server = await startServer(), dir = path.join(out, stand);
  let failed = 0;
  fs.mkdirSync(dir, { recursive: true });
  try {
    for (const [address, entries] of pages(list)) {
      const browser = await launch();
      try {
        const { page, errors, info } = await openPage(browser, `${server.base}index.html?ui=0&${query}&${address}`, { width: 1920, height: 1080, timeout: 180_000 });
        for (const { name, view, time = 2 } of info ? entries : []) {
          await page.evaluate(async ([v, t, n]) => { window.__k3d.setTime(t); window.__k3d.setView(v); await window.__k3d.settle(n); }, [view, time, frames]);
          const file = path.join(dir, `${name}.png`), png = await page.screenshot({ path: file }), blank = await page.evaluate(blankReason, png.toString("base64"));
          if (blank) errors.push(`${name}: ${blank}`);
          console.log(`Bild: ${file.replaceAll("\\", "/")}`);
        }
        for (const e of new Set(errors)) console.error(`FEHLER ${address}: ${e.slice(0, 1500)}`);
        failed += errors.length;
      } finally { await browser.close(); }
    }
  } finally { await server.close(); }
  return failed ? 1 : 0;
}

async function join(list, { out, stands }) {
  const browser = await launch();
  let missing = 0;
  try {
    for (const { name } of list) {
      const files = stands.map((s) => path.join(out, s, `${name}.png`));
      if (!files.every(fs.existsSync)) { console.error(`FEHLER ${name}: ${files.filter((f) => !fs.existsSync(f)).join(", ")} fehlt`); missing++; continue; }
      const page = await browser.newPage({ viewport: { width: 1920 * 2 + 8, height: 1080 } });
      const cell = (f, i) => `<div style="position:relative"><img style="display:block" src="data:image/png;base64,${fs.readFileSync(f).toString("base64")}"><span style="position:absolute;left:28px;top:20px;padding:6px 18px;background:#000a;font:36px sans-serif;color:#fff">${LABEL[stands[i]] ?? stands[i]}</span></div>`;
      await page.setContent(`<body style="margin:0;display:flex;gap:8px;background:#000">${files.map(cell).join("")}</body>`);
      const target = path.join(out, `blatt-${name}.png`);
      await page.screenshot({ path: target });
      await page.close();
      console.log(`Blatt: ${target.replaceAll("\\", "/")}`);
    }
  } finally { await browser.close(); }
  return missing ? 1 : 0;
}

async function main() {
  const args = parseArgs(process.argv.slice(2), OPTIONS);
  if (args.help || (!args.stand && !args.blatt)) { console.log(HELP); return args.help ? 0 : 2; }
  const wanted = args.only?.split(","), all = JSON.parse(fs.readFileSync(new URL("vergleich.json", import.meta.url), "utf8"));
  const list = wanted ? all.filter((e) => wanted.some((w) => e.name.startsWith(w))) : all, out = path.resolve(args.out ?? "test-results/shots/vergleich");
  if (!list.length) throw new Error(`Kein Eintrag beginnt mit „${args.only}“. Es gibt: ${all.map((e) => e.name).join(", ")}`);
  return args.blatt ? join(list, { out, stands: args.blatt.split(",") }) : shoot(list, { stand: args.stand, query: queryFor(args.stand, args.query), out, frames: Number(args.frames ?? 48) });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
