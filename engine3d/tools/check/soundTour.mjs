// Pegel aller Räume eines Spiels, bei einer Schicht nur der Räume, zu denen sie Dateien hat, ein Prozess je Spiel, denn das Spiel steckt in den Pfaden von Vite (`GAME`): node tools/check/soundTour.mjs <spiel>
import fs from "node:fs";
import path from "node:path";
import { gameNamed } from "../lib/games.mjs";

const ROOT = path.join(import.meta.dirname, "../..");
/** Mit normaler Lautstärke darf die Begrenzung nicht eingreifen, mit voller darf nichts übersteuern. */
function judge(game, levels) {
  if (!levels.length) return [`${game}: kein Raum mit Klängen gefunden`];
  return levels.flatMap(({ room, volume, peak, rms, limited }) => [
    volume < 1 && limited > 0 && `${game}, ${room}: bei Lautstärke ${volume} übersteuert, Spitze ${peak.toFixed(2)}, erlaubt 0,70. „gain“ in ${room}/sounds.json senken`,
    peak > 0.98 && `${game}, ${room}: bei voller Lautstärke Spitze ${peak.toFixed(2)}, erlaubt 0,98`,
    rms < 0.003 && `${game}, ${room}: fast stumm, Mittelwert ${rms.toFixed(4)}`,
  ].filter(Boolean));
}

async function visitGame(game) {
  const { launch, startServer } = await import("../lib/browser.mjs"), server = await startServer(), errors = [];
  let browser;
  try {
    browser = await launch();
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(`${game}: Ausnahme: ${e.stack ?? e}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`${game}: Konsole: ${m.text()}`); });
    await page.goto(`${server.base}klang.html?messen`);
    await page.waitForFunction(() => window.__klang, undefined, { timeout: 30_000 });
    const levels = await page.evaluate((rooms) => window.__klang.levels(rooms), fs.readdirSync(path.join(ROOT, gameNamed(game).world)));
    return { errors: [...errors, ...judge(game, levels)], notes: levels.map((l) => `${l.room} ${Math.round(l.volume * 100)} %: Spitze ${l.peak.toFixed(2)}, Mittel ${(20 * Math.log10(l.rms)).toFixed(0)} dB`) };
  } finally { await browser?.close(); await server.close(); }
}

const game = process.argv[2];
process.env.GAME = game; // vor allem, was die Pfade des Spiels kennt, deshalb lädt `visitGame` es erst danach
console.log(`ERGEBNIS ${JSON.stringify(await visitGame(game))}`);
