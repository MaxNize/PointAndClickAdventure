// Misst, wie groß jedes Klickziel im Bild ist: `npm run e2e:ziele [-- --room galerie --at 800,720]`, mit `--spiel hauptspiel` im
// Hauptspiel. Die Spielfigur steht dafür nacheinander links, in der Mitte und rechts im Raum, weil die Kamera ihr folgt.
// `--at` nennt eigene Punkte im Grundriss. Rot, wenn ein Ziel von keinem der Punkte aus zu treffen ist oder überall schmaler als
// MIN_SIZE bleibt. Hat ein Raum mehrere Stände (`FLAGS`), wird jeder gemessen, und jedes Ziel muss in einem davon zu treffen sein.
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const text = { type: "string" }, { values: args } = parseArgs({ options: { at: text, size: text, room: text, query: text, spiel: text } });
// Vor dem Laden der Werkzeuge: alias.mjs liest die Wahl beim Import.
if (args.spiel) process.env.GAME = args.spiel;
const { launch, openPage, startServer } = await import("../tools/lib/browser.mjs"), { GAME, ROOT } = await import("../tools/lib/alias.mjs");
/** Flags je Raum: Niemand redet beim Betreten, und was erst später dazukommt, ist da (`visibleIf`). Eine Liste, wenn nie alles zugleich da ist. */
const FLAGS = { korridor: "korridor.betreten", pruefungssaal: "pruefung.begonnen", tore: ["tore.betreten", "tore.betreten,tore.offen,tore.hell,tore.cura"], vorplatz: "vorplatz.box", zimmer: "zimmer.betreten,tag.abend" };
const statesOf = (room) => [GAME.id === "demo" ? "hubert.in-werkstatt" : FLAGS[room] ?? ""].flat();
const world = path.resolve(ROOT, GAME.world), rooms = fs.readdirSync(world).filter((r) => fs.existsSync(path.join(world, r, "base.json")));
const [width, height] = (args.size ?? "1920x1080").split("x").map(Number);
const server = await startServer(), browser = await launch();
let code = 0;
/** Bildpunkte bei 1920 × 1080 */
const MIN_SIZE = 24;
/** Drei Punkte über die Breite der begehbaren Fläche. Der Kern schickt die Spielfigur zum nächsten erreichbaren. */
const spots = (page) => page.evaluate(() => {
  // Hinter der Rückwand (Anbau) liegt ein eigenes Bild, dort zählt jeder Platz vor einem Ziel.
  const { walkable, hotspots } = window.__spiel.game.ctx.stage.active.def, ring = walkable.outer.filter(([, y]) => y >= 0), beyond = Object.values(hotspots).map((h) => [h.walkTo.x, h.walkTo.y]).filter(([, y]) => y < 0), xs = ring.map(([x]) => x), ys = ring.map(([, y]) => y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return [...[0.15, 0.5, 0.85].map((t) => [Math.round(x0 + t * (x1 - x0)), Math.round(y0 + 0.65 * (y1 - y0))]), ...beyond];
});
try {
  for (const room of args.room ? [args.room] : rooms) {
    const best = new Map();
    for (const flags of statesOf(room)) {
      const { page, errors } = await openPage(browser, `${server.base}index.html?${args.query ?? "quality=niedrig"}&room=${room}&flags=${flags}`, { width, height });
      for (const e of errors) { console.error(`FEHLER ${e}`); code = 1; }
      if (errors.length) { await page.close(); continue; }
      for (const t of await page.evaluate(() => window.__spiel.targets())) best.set(t, best.get(t) ?? 0);
      for (const [x, y] of args.at ? args.at.split(";").map((p) => p.split(",").map(Number)) : await spots(page)) {
        await page.evaluate(([px, py]) => window.__spiel.walk(px, py), [x, y]);
        await page.waitForFunction(() => window.__spiel.state().player.path.length === 0);
        // Durch das Gemälde fährt die Kamera länger, als die Figur läuft. Gemessen wird die Ansicht, in der man danach spielt.
        await page.waitForFunction(() => window.__spiel.game.ctx.camera.userData.shot !== "gemaelde");
        await page.waitForTimeout(1500);
        const sizes = await page.evaluate(() => window.__spiel.targetSizes(5));
        for (const s of sizes) best.set(s.target, Math.max(best.get(s.target) ?? 0, Math.min(s.width, s.height)));
        console.log(`${room}${flags ? ` (${flags})` : ""}, Figur bei ${x},${y}: ${sizes.map((s) => `${s.target.replace("hotspot-", "")} ${s.width}×${s.height}`).join(", ")}`);
      }
      await page.close();
    }
    for (const [target, size] of best) if (size < MIN_SIZE) { console.error(`FEHLER ${room}: „${target}“ ${size ? `ist nirgends breiter als ${size} Punkte` : "ist von keinem Punkt aus zu treffen"}`); code = 1; }
  }
} finally { await browser.close(); await server.close(); }
process.exit(code);
