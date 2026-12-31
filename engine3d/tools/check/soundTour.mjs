// Pegel aller Räume eines Spiels, bei einer Schicht nur der Räume, zu denen sie Dateien hat, ein Prozess je Spiel, denn das Spiel steckt
// in den Pfaden von Vite (`GAME`): node --import ./tools/lib/alias.mjs tools/check/soundTour.mjs <spiel>
import { gameNamed } from "../lib/games.mjs";
import { judge, loudest } from "./soundRules.mjs";

async function visitGame(game) {
  const { launch, startServer } = await import("../lib/browser.mjs"), { loadGame } = await import("../../src/world/loadGame.ts"), { roomMixes } = await import("./soundMixes.mjs");
  const { mixes, errors } = roomMixes(loadGame(gameNamed(game)), gameNamed(game)), server = await startServer();
  let browser;
  try {
    browser = await launch();
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(`Ausnahme: ${e.stack ?? e}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`Konsole: ${m.text()}`); });
    await page.goto(`${server.base}klang.html?messen`);
    await page.waitForFunction(() => window.__klang, undefined, { timeout: 30_000 });
    const all = await page.evaluate((rooms) => window.__klang.levels(rooms), mixes), levels = loudest(all), missing = Object.keys(mixes).filter((id) => !levels.some((l) => l.room === id));
    if (missing.length) errors.push(`nicht gemessen: ${missing.join(", ")}`);
    const count = (id) => all.filter((l) => l.room === id && l.volume < 1).length;
    return { errors: [...errors.map((e) => `${game}: ${e}`), ...judge(game, levels)], notes: levels.map((l) => `${l.room} ${Math.round(l.volume * 100)} %: Spitze ${l.peak.toFixed(2)}, Mittel ${(20 * Math.log10(l.rms)).toFixed(0)} dB${count(l.room) > 1 ? ` (${count(l.room)} Mengen)` : ""}`) };
  } finally { await browser?.close(); await server.close(); }
}

const game = process.argv[2];
process.env.GAME = game; // vor allem, was die Pfade des Spiels kennt, deshalb lädt `visitGame` es erst danach
console.log(`ERGEBNIS ${JSON.stringify(await visitGame(game))}`);
