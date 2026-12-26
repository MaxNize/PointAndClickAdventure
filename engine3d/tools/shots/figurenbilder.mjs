// Prüfansichten einer Figur im Licht der Räume, ohne selbst zu klicken: `npm run figurenbilder -- <id>` (docs/figurenraum.md, FA-DEV-27).
// Öffnet den Figurenraum ohne Fenster, stellt jede Ansicht ein und speichert das Bild, das auch „Bild speichern“ gäbe.
// Exit-Code 0 nur, wenn alle Bilder da sind und die Seite keinen Fehler gemeldet hat.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { launch, openPage, parseArgs, startServer } from "../lib/browser.mjs";
import { LOOKS } from "../../src/figurenraum/address.ts";
import { blankReason } from "./blank.mjs";

/** Was sich gegenüber der Vorgabe ändert, in den Namen von `View` (src/figurenraum/address.ts). `circle`: Die Kamera geht herum, das Licht auf der Figur bleibt. */
export const VIEWS = {
  ganz: { zoom: 0 }, hinten: { zoom: 0, circle: 180 }, links: { zoom: 0, circle: 90 }, rechts: { zoom: 0, circle: -90 },
  halbnah: { zoom: 0.55 }, nah: { zoom: 0.9 }, haar: { zoom: 0.75, circle: 150 }, paar: { zoom: 0, pair: true },
};
const ALL = { turn: 20, pitch: 6, circle: 0, zoom: 0, loop: true, look: "bekannt" }, TIMEOUT = 180_000, PANEL = 340;

const HELP = `npm run figurenbilder -- <figur> [Optionen]
  --raum <a,b>      studio, werkstatt, foyer, galerie, maschinenraum, buehne (Vorgabe studio,foyer,werkstatt)
  --ansicht <a,b>   ${Object.keys(VIEWS).join(", ")} (Vorgabe: alle)
  --bewegung <clip> Bewegung (Vorgabe idle)
  --zeiten <a,b>    Stellen der Bewegung in Sekunden, je Stelle ein Bild (Vorgabe 0)
  --neben <figur>   wer bei „paar“ daneben steht (Vorgabe vita, neben Vita Regina)
  --aussehen <x>    ${LOOKS.join(", ")} (Vorgabe bekannt)
  --out <ordner>    Zielordner (Vorgabe test-results/shots/figuren)
  --name <text>     Anfang des Dateinamens (Vorgabe: die Figur)`;
const OPTIONS = { raum: "wert", ansicht: "wert", bewegung: "wert", zeiten: "wert", neben: "wert", aussehen: "wert", out: "wert", name: "wert", help: "flag" };
const list = (text) => text.split(",").map((s) => s.trim()).filter(Boolean);

function wanted(args) {
  const names = list(args.ansicht ?? Object.keys(VIEWS).join(",")), times = list(args.zeiten ?? "0").map(Number), unknown = names.filter((n) => !Object.hasOwn(VIEWS, n));
  if (unknown.length) throw new Error(`Unbekannte Ansicht ${unknown.join(", ")}. Es gibt: ${Object.keys(VIEWS).join(", ")}`);
  if (!times.length || times.some((t) => !(t >= 0))) throw new Error("--zeiten erwartet Sekunden, z. B. 0,0.4,0.8");
  return { names, times };
}

/** Die Adresse des Figurenraums nimmt jeden Wert an, damit alte Links öffnen. Ein Tippfehler fiele also erst am Bild auf. */
export function checkLook(look) {
  if (!LOOKS.includes(look)) throw new Error(`shots.look-unknown: Das Aussehen „${look}“ gibt es nicht. Es gibt: ${LOOKS.join(", ")}`);
  return look;
}

/** Jede Aufnahme mit Dateiname und Einstellung, Raum für Raum, weil nur der Raumwechsel lange dauert. */
export function pictures(figure, args = {}) {
  const { names, times } = wanted(args), { neben = figure === "vita" ? "regina-aurum-zimmerpartnerin" : "vita", bewegung: clip = "idle", aussehen: look = ALL.look, name = figure } = args;
  checkLook(look);
  const moving = clip === "idle" ? "" : `-${clip}`, still = (hold) => (times.length > 1 || hold ? `-${hold.toFixed(2)}` : "");
  return list(args.raum ?? "studio,foyer,werkstatt").flatMap((room) => names.flatMap((view) => times.map((hold) => {
    const { pair, ...camera } = VIEWS[view];
    return { file: `${name}-${room}-${view}${moving}${still(hold)}.png`, view: { ...ALL, ...camera, look, figure, room, clip, hold, other: pair ? neben : "" } };
  })));
}

/**
 * Seite für den ganzen Lauf. Das Aussehen steht schon in der Adresse: Stellt man es erst danach um, wandelt sich die Figur wie im
 * Spiel über gut 5 s (world3d/figurenlook/stufen.json, `wave`), und die Bilder zeigten den Übergang.
 */
export const startAddress = ({ figure, room, look }) => `figuren.html?figur=${figure}&raum=${room}&aussehen=${look}&neben=&gfx=output:1080p,upscale:native`;

/** Stellt eine Ansicht ein und liefert das Bild in voller Schärfe als Base64. Was die Seite nicht kennt, wird zum Fehler statt zu einem anderen Bild. */
async function take(page, view) {
  await page.evaluate((v) => window.__figurenraum.change(v), view);
  await page.waitForFunction((v) => { const { show, error } = window.__figurenraum; return error || (show?.room === v.room && !document.querySelector(".curtain")); }, view, { timeout: TIMEOUT });
  await page.waitForTimeout(400);
  return page.evaluate(async (v) => {
    const { show, view: now, error } = window.__figurenraum;
    if (error) throw new Error(error);
    if (show.hero.body.entry.key !== v.figure) throw new Error(`Die Figur ${v.figure} gibt es im Figurenraum nicht`);
    if (now.clip !== v.clip || !document.querySelector(`[data-clip="${v.clip}"]`)) throw new Error(`Die Bewegung ${v.clip} hat ${v.figure} nicht. Es gibt: ${[...document.querySelectorAll("[data-clip]")].map((b) => b.dataset.clip).join(", ")}`);
    const bytes = new Uint8Array(await (await show.picture()).arrayBuffer());
    let text = "";
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  }, view);
}

async function main() {
  const args = parseArgs(process.argv.slice(2), OPTIONS), [figure] = args._;
  if (args.help || !figure) { console.log(HELP); return args.help ? 0 : 1; }
  const all = pictures(figure, args), out = path.resolve(args.out ?? "test-results/shots/figuren");
  fs.mkdirSync(out, { recursive: true });
  const server = await startServer(), browser = await launch();
  try {
    const { view } = all[0], { page, errors, info } = await openPage(browser, `${server.base}${startAddress(view)}`, { width: 1920 + PANEL, height: 1080, timeout: TIMEOUT });
    if (info) for (const { file, view: next } of all) {
      const png = await take(page, next), target = path.join(out, file), blank = await page.evaluate(blankReason, png);
      if (blank) errors.push(`${file}: ${blank}`);
      fs.writeFileSync(target, Buffer.from(png, "base64"));
      console.log(`Bild: ${target.replaceAll("\\", "/")}`);
    }
    for (const e of new Set(errors)) console.error(`FEHLER ${e}`);
    return errors.length ? 1 : 0;
  } finally { await browser.close(); await server.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
