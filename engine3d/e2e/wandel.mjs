// Verwandlung im Browser: `npm run e2e:wandel`, mit `-- --backend webgl` in WebGL2, `--quality niedrig`. Fährt den Putto der Rotunde von
// Stein zu Gold und zurück. Rot, wenn das ein Programm baut, wenn Stand 0 das Bild ändert oder die Kante nachzieht.
// Bilder wie im Spiel: 2560 x 1440 mit der Vorgabe für das Hochrechnen. `--shots <ordner>` speichert sie.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { countPrograms } from "./programs.mjs";

/** Ausschnitt um den Putto im Fenster */
const CLIP = { x: 780, y: 200, width: 1000, height: 1100 };
/** Abstand zweier Bilder je Bildpunkt (größter Kanal): Mittel, Anteil über 12 Stufen in Prozent. Mit `from` und `to` nur dort,
 *  wo sich diese beiden um mehr als 24 Stufen unterscheiden: Das ist der Streifen, über den die Kante zuletzt gelaufen ist. */
const distance = async ([a, b, from, to]) => {
  const read = async (png) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), g = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true });
    g.drawImage(image, 0, 0);
    return g.getImageData(0, 0, image.width, image.height).data;
  };
  const x = await read(a), y = await read(b), u = from && await read(from), v = to && await read(to);
  const apart = (p, q, i) => Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]));
  let sum = 0, far = 0, count = 0;
  for (let i = 0; i < x.length; i += 4) { if (u && apart(u, v, i) <= 24) continue; const d = apart(x, y, i); count++; sum += d; if (d > 12) far++; }
  return { mean: sum / count, far: (100 * far) / count, count };
};

async function main() {
  const args = parseArgs(process.argv.slice(2), { backend: "wert", quality: "wert", shots: "wert" }), backend = args.backend ?? "webgpu", quality = args.quality ?? "hoch";
  const server = await startServer(), browser = await launch(), failed = [];
  const expect = (what, ok, found) => { console.log(`${ok ? "ok  " : "ROT "} ${what}: ${found}`); if (!ok) failed.push(what); };
  const text = ({ mean, far }) => `im Mittel ${mean.toFixed(2)} Stufen, ${far.toFixed(2)} % über 12`;
  try {
    const { page, errors } = await openPage(browser, `${server.base}index.html?ui=0&room=foyer&flags=foyer.tor-offen&quality=${quality}&backend=${backend}`, { width: 2560, height: 1440, timeout: 240_000 });
    if (errors.length) throw new Error(errors[0]);
    await page.evaluate(() => {
      const { game } = window.__spiel, { camera, stage } = game.ctx, root = stage.active.asset("brunnen").root, V = camera.position.constructor;
      const from = root.localToWorld(new V(-0.9, 1.75, -1.9)), to = root.localToWorld(new V(0, 1.4, 0)), side = new V(1, 0, 0);
      window.__pan = 0;
      game.setShot(() => { camera.position.copy(from).addScaledVector(side, window.__pan); camera.lookAt(to); camera.fov = 24; camera.updateProjectionMatrix(); });
      window.__k3d.setTime(2);
      /** Fährt in `frames` Bildern von `a` nach `b`, mit `pan` Metern Kamerafahrt dazu, und hält auf dem letzten an */
      window.__run = async (a, b, frames, pan = 0) => { for (let i = 0; i <= frames; i++) { const t = i / frames; window.__pan = pan * (t - 1); stage.active.changes.force("putto", a + (b - a) * t); await window.__k3d.settle(1); } };
    });
    const settle = (n) => page.evaluate((k) => window.__k3d.settle(k), n), run = (...a) => page.evaluate((v) => window.__run(...v), a);
    const shot = async (name) => { const png = await page.screenshot({ clip: CLIP }); if (args.shots) { fs.mkdirSync(args.shots, { recursive: true }); fs.writeFileSync(path.join(args.shots, `${name}.png`), png); } return png.toString("base64"); };
    const compare = async (...images) => page.evaluate(distance, images);

    await settle(60);
    const old = await shot("alt");
    await settle(30);
    const noise = await compare(old, await shot("alt-2"));
    console.log(`     stehendes Bild gegen sich selbst: ${text(noise)}`);
    await countPrograms(page);
    // Zehn Bilder vor dem Ende der Fahrt unten, für den Streifen
    await run(0.545, 0.545, 1);
    await settle(70);
    const before = await shot("zehn-davor");
    // Im Tempo des Spiels: 3 s für den ganzen Weg, 60 Bilder je Sekunde
    for (const [name, pan] of [["steht", 0], ["fahrt", 0.5]]) {
      // Vergleich: dieselbe Kamerafahrt mit stehender Kante. Nach einer Fahrt schwingt das ganze Bild noch ein, ohne WebGPU länger.
      await run(0.6, 0.6, 54, pan);
      await settle(6);
      const still = await shot(`${name}-ohne-lauf`);
      await settle(70);
      const rest = await shot(`${name}-ohne-lauf-ruhe`), usual = await compare(still, rest, before, rest);
      await run(0.3, 0.6, 54, pan);
      const moving = await shot(`${name}-bewegt`);
      await settle(6);
      const soon = await shot(`${name}-sechs`);
      await settle(70);
      const calm = await shot(`${name}-ruhe`);
      const first = await compare(moving, calm, before, calm), later = await compare(soon, calm, before, calm);
      console.log(`     Kamera ${name}, letztes Bild der Bewegung: ${text(first)}`);
      expect(`Kamera ${name}: sechs Bilder nach dem Durchgang zieht nichts nach`, later.count > 5000 && later.mean < usual.mean + 3, `${text(later)} (ohne Lauf ${text(usual)}), Streifen ${later.count} Bildpunkte`);
    }
    await run(0.6, 1, 30);
    await settle(40);
    const gold = await compare(old, await shot("gold"));
    expect("Aus Stein wird Gold", gold.far > 10, text(gold));
    await run(1, 0, 60);
    await settle(70);
    const back = await compare(old, await shot("zurueck"));
    expect("Zurück bei 0 ist alles wie vorher", back.mean < noise.mean + 0.3 && back.far < noise.far + 0.3, text(back));
    const built = await page.evaluate(() => window.__programs);
    expect("Hin und zurück baut keine Programme", built === 0, built);
    for (const e of new Set(errors)) expect("Keine Fehler in der Konsole", false, e.slice(0, 300));
  } finally { await browser.close(); await server.close(); }
  console.log(failed.length ? `e2e:wandel: ${failed.length} rot (${backend}, ${quality})` : `e2e:wandel: grün (${backend}, ${quality})`);
  return failed.length ? 1 : 0;
}
main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.stack}`); process.exit(1); });
