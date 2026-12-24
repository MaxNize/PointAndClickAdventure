// Hitzeflimmern im Browser: `npm run e2e:hitze`, mit `-- --backend webgl` in WebGL2. Rot, wenn sich über dem Kessel nichts verschiebt, wenn
// eine Figur davor sich ändert oder von ihr etwas in die Luft dahinter gerät, wenn „Bewegung verringern“ nicht wirkt oder der Schalter ein
// Programm baut. Uhr und Kanten stehen still, an und aus unterscheiden sich also nur durch das Flimmern. `--shots <ordner>` speichert die Bilder.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { countPrograms } from "./programs.mjs";

/** Zahl der Bildpunkte, die sich um mehr als eine Stufe unterscheiden, dazu ihr Rahmen */
const distance = async ([a, b]) => {
  const read = async (png) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), canvas = new OffscreenCanvas(image.width, image.height), g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(image, 0, 0);
    return g.getImageData(0, 0, image.width, image.height);
  };
  const [{ data: x, width }, { data: y }] = [await read(a), await read(b)];
  let count = 0, left = Infinity, top = Infinity, right = 0, bottom = 0;
  for (let i = 0; i < x.length; i += 4) {
    if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) <= 1) continue;
    const u = (i / 4) % width, v = Math.floor(i / 4 / width);
    count++; left = Math.min(left, u); right = Math.max(right, u); top = Math.min(top, v); bottom = Math.max(bottom, v);
  }
  return { count, box: count ? [left, top, right, bottom] : [] };
};

async function main() {
  const args = parseArgs(process.argv.slice(2), { backend: "wert", shots: "wert" }), backend = args.backend ?? "webgpu", failed = [];
  const server = await startServer(), browser = await launch();
  const expect = (what, ok, found) => { console.log(`${ok ? "ok  " : "ROT "} ${what}: ${found}`); if (!ok) failed.push(what); };
  try {
    // Ohne alles, was Unterschiede in die Nachbarschaft trägt
    const gfx = "upscale:native,heat:1,bloom:0,indirect:aus,godrays:0,dof:0";
    const { page, errors } = await openPage(browser, `${server.base}index.html?ui=0&room=maschinenraum&flags=maschinenraum.laeuft&quality=hoch&gfx=${gfx}&kanten=aus&raster=aus&backend=${backend}`, { width: 1280, height: 720, timeout: 180_000 });
    if (errors.length) throw new Error(errors[0]);
    await page.evaluate(async () => {
      const { game } = window.__spiel, now = performance.now(), date = Date.now();
      window.__k3d.setTime(2);
      performance.now = () => now; Date.now = () => date;
      window.__heat = (on) => game.ctx.settings.graphics.change({ heat: on });
      // Lio vor die Feuertür, dichter an der Kamera als die heiße Luft
      const room = game.ctx.stage.active.group, lio = game.ctx.actor("player").root, spot = lio.position.clone().set(2.2, 0, 3);
      game.onFrame(() => { lio.position.copy(room.localToWorld(spot.clone())); lio.updateMatrixWorld(true); });
      window.__alone = () => {
        const inside = new Set(); lio.traverse((o) => inside.add(o));
        game.ctx.scene.traverse((o) => { if (o.isMesh && !inside.has(o) && [o.material].flat()[0].name !== "hitze") o.layers.disableAll(); });
      };
      window.__leave = () => lio.traverse((o) => { if (o.isMesh) o.layers.disableAll(); });
      await window.__k3d.settle(60);
    });
    await countPrograms(page);
    const shot = async (name) => { await page.evaluate(() => window.__k3d.settle(6)); const png = await page.screenshot(); if (args.shots) { fs.mkdirSync(args.shots, { recursive: true }); fs.writeFileSync(path.join(args.shots, `${name}.png`), png); } return png.toString("base64"); };
    const pair = async (name) => { await page.evaluate(() => window.__heat(true)); const on = await shot(`${name}-an`); await page.evaluate(() => window.__heat(false)); return page.evaluate(distance, [on, await shot(`${name}-aus`)]); };

    const air = await pair("raum");
    expect("Über Kessel und Feuertür verschiebt sich das Bild", air.count > 2000, `${air.count} Bildpunkte, Rahmen ${air.box}`);
    expect("Der übrige Raum steht still", air.count > 0 && air.box[2] < 420, `rechter Rand bei ${air.box[2]} von 1280`);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const calm = await pair("ruhig");
    expect("Bei „Bewegung verringern“ kein Unterschied", calm.count === 0, `${calm.count} Bildpunkte`);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    // Nur Lio und die Luft vor leerem Grund: Jeder Unterschied hieße, dass er flimmert oder dass seine Farbe in die Luft hinter ihm gerät.
    await page.evaluate(() => window.__alone());
    const figure = await pair("figur"), there = await shot("figur-da");
    await page.evaluate(() => window.__leave());
    const seen = await page.evaluate(distance, [there, await shot("figur-weg")]), middle = (seen.box[0] + seen.box[2]) / 2;
    expect("Die Figur steht vor der Luft im Bild", seen.count > 1500 && middle > air.box[0] + 40 && middle < air.box[2] - 40, `${seen.count} Bildpunkte, Rahmen ${seen.box}`);
    expect("Eine Figur davor bleibt gleich und färbt nicht ab", figure.count === 0, `${figure.count} Bildpunkte, Rahmen ${figure.box}`);
    expect("Der Schalter baut keine Programme", (await page.evaluate(() => window.__programs)) === 0, await page.evaluate(() => window.__programs));
    for (const e of new Set(errors)) expect("Keine Fehler in der Konsole", false, e.slice(0, 300));
  } finally { await browser.close(); await server.close(); }
  console.log(failed.length ? `e2e:hitze: ${failed.length} rot (${backend})` : `e2e:hitze: grün (${backend})`);
  return failed.length ? 1 : 0;
}
main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.stack}`); process.exit(1); });
