// Misst, wie groß jedes Klickziel im Bild ist: `npm run e2e:ziele [-- --room galerie --at 800,720]`. Lio steht dafür nacheinander
// links, in der Mitte und rechts im Raum, weil die Kamera ihm folgt. `--at` nennt eigene Punkte im Grundriss. Rot, wenn ein Ziel von
// keinem der Punkte aus zu treffen ist oder überall schmaler als MIN_SIZE bleibt.
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";

const args = parseArgs(process.argv.slice(2), { at: "wert", size: "wert", room: "wert", query: "wert" });
const [width, height] = (args.size ?? "1920x1080").split("x").map(Number);
const server = await startServer(), browser = await launch();
let code = 0;
/** Bildpunkte bei 1920 × 1080 */
const MIN_SIZE = 24;
/** Drei Punkte über die Breite der begehbaren Fläche. Der Kern schickt Lio zum nächsten erreichbaren. */
const spots = (page) => page.evaluate(() => {
  // Hinter der Rückwand (Anbau) liegt ein eigenes Bild, dort zählt jeder Platz vor einem Ziel.
  const { walkable, hotspots } = window.__spiel.game.ctx.stage.active.def, ring = walkable.outer.filter(([, y]) => y >= 0), beyond = Object.values(hotspots).map((h) => [h.walkTo.x, h.walkTo.y]).filter(([, y]) => y < 0), xs = ring.map(([x]) => x), ys = ring.map(([, y]) => y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return [...[0.15, 0.5, 0.85].map((t) => [Math.round(x0 + t * (x1 - x0)), Math.round(y0 + 0.65 * (y1 - y0))]), ...beyond];
});
try {
  for (const room of args.room ? [args.room] : ["foyer", "galerie", "werkstatt", "buehne", "maschinenraum"]) {
    const { page, errors } = await openPage(browser, `${server.base}index.html?${args.query ?? "quality=mittel"}&room=${room}&flags=hubert.in-werkstatt`, { width, height });
    for (const e of errors) { console.error(`FEHLER ${e}`); code = 1; }
    if (errors.length) { await page.close(); continue; }
    const best = new Map((await page.evaluate(() => window.__spiel.targets())).map((t) => [t, 0]));
    for (const [x, y] of args.at ? args.at.split(";").map((p) => p.split(",").map(Number)) : await spots(page)) {
      await page.evaluate(([px, py]) => window.__spiel.walk(px, py), [x, y]);
      await page.waitForFunction(() => window.__spiel.state().player.path.length === 0);
      // Durch das Gemälde fährt die Kamera länger, als Lio läuft. Gemessen wird die Ansicht, in der man danach spielt.
      await page.waitForFunction(() => window.__spiel.game.ctx.camera.userData.shot !== "gemaelde");
      await page.waitForTimeout(1500);
      const sizes = await page.evaluate(() => window.__spiel.targetSizes(5));
      for (const s of sizes) best.set(s.target, Math.max(best.get(s.target) ?? 0, Math.min(s.width, s.height)));
      console.log(`${room}, Lio bei ${x},${y}: ${sizes.map((s) => `${s.target.replace("hotspot-", "")} ${s.width}×${s.height}`).join(", ")}`);
    }
    for (const [target, size] of best) if (size < MIN_SIZE) { console.error(`FEHLER ${room}: „${target}“ ${size ? `ist nirgends breiter als ${size} Punkte` : "ist von keinem Punkt aus zu treffen"}`); code = 1; }
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
process.exit(code);
