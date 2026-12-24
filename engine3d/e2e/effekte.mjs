// Bildstimmung im Browser: `npm run e2e:effekte`, mit `-- --backend webgl` in WebGL2. Rot, wenn „neutral“ das Bild ändert, ein
// Wechsel der Stimmung ein Programm baut oder ein Klick beim Schwanken danebengeht. `--shots <ordner>` speichert acht Bilder
// eines Umlaufs. `--room <a,b>` wählt die Räume, Vorgabe maschinenraum, `--nur neutral` lässt Wechsel und Schwanken weg.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { countPrograms } from "./programs.mjs";

/** Größter Abstand zweier Bilder je Kanal und Zahl der Bildpunkte, die sich unterscheiden */
const distance = async ([a, b]) => {
  const read = async (png) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), canvas = new OffscreenCanvas(image.width, image.height), g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(image, 0, 0);
    return g.getImageData(0, 0, image.width, image.height).data;
  };
  const [x, y] = [await read(a), await read(b)];
  let most = 0, count = 0;
  for (let i = 0; i < x.length; i += 4) {
    const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2]));
    if (d) count++;
    if (d > most) most = d;
  }
  return { most, count };
};

/** Ab `plain` reicht der Schritt der Bildstimmung sein Bild durch. So lässt sich auf derselben Seite vergleichen, zwei Seiten zeigen nie genau dasselbe. */
async function bypassable(page) {
  await page.route("**/src/render/grade.ts*", async (route) => {
    const answer = await route.fetch(), text = await answer.text(), changed = text.replace("node: (image) =>", "node: (image) => (globalThis.__layer = vec4(0), globalThis.__plain) ? image :");
    if (changed === text) throw new Error("grade.ts sieht anders aus, die Umgehung im Test passt nicht mehr");
    await route.fulfill({ response: answer, body: changed });
  });
}
/** Diese Werte galten, bevor `look.picture` im Spiel ankam. Räume mit eigenen Werten vergleicht der Test mit lights.json. */
const pictureOf = (room) => { const { exposure, bloom, vignette, occlusion } = JSON.parse(fs.readFileSync(new URL(`../world3d/${room}/lights.json`, import.meta.url), "utf8")).look.picture; return { exposure, bloom, vignette, occlusion }; };

async function main() {
  const args = parseArgs(process.argv.slice(2), { backend: "wert", room: "wert", shots: "wert", nur: "wert" }), backend = args.backend ?? "webgpu", rooms = (args.room ?? "maschinenraum").split(",");
  const server = await startServer(), browser = await launch(), failed = [];
  const expect = (what, ok, found) => { console.log(`${ok ? "ok  " : "ROT "} ${what}: ${found}`); if (!ok) failed.push(what); };
  const save = (name, png) => { if (args.shots) { fs.mkdirSync(args.shots, { recursive: true }); fs.writeFileSync(path.join(args.shots, `${name}.png`), Buffer.from(png, "base64")); } };
  const size = { width: args.shots ? 1920 : 1280, height: args.shots ? 1080 : 720 };
  try { for (const room of rooms) {
    const hooked = { newPage: async (o) => { const page = await browser.newPage(o); await bypassable(page); return page; } };
    const { page, errors } = await openPage(hooked, `${server.base}index.html?ui=0&room=${room}&quality=hoch&gfx=upscale:native&kanten=aus&backend=${backend}`, { ...size, timeout: 180_000 });
    if (errors.length) throw new Error(errors[0]);
    // Ohne Kantenglättung (`kanten=aus`), denn deren Versatz lässt auch ein angehaltenes Bild leicht flimmern.
    // Dieselbe Seite, dieselbe Zeit: Nur die Grundstimmung des Raums ändert sich, den Rest macht features/mood wie im Spiel.
    await page.evaluate(async () => {
      window.__mood = (name) => { window.__spiel.game.ctx.stage.active.world.mood = name; };
      window.__k3d.setTime(2);
      // Manches in den Räumen läuft nach der Uhr des Browsers, auch wenn die Szene steht.
      const now = performance.now(), date = Date.now();
      performance.now = () => now;
      Date.now = () => date;
      await window.__k3d.settle(60);
    });
    const shot = async () => (await page.screenshot()).toString("base64"), settle = (n) => page.evaluate((k) => window.__k3d.settle(k), n);
    const first = await shot();
    await settle(8);
    const same = await page.evaluate(distance, [first, await shot()]);
    console.log(`     ${room}: stehendes Bild gegen sich selbst Abstand ${same.most}, ${same.count} Bildpunkte`);
    // Die Kette hängt ihre Ausgabe neu zusammen, sobald eine Überlagerung kommt oder geht.
    await page.evaluate(() => { globalThis.__plain = true; window.__spiel.game.ctx.pipeline.addOverlay(globalThis.__layer)(); });
    await settle(8);
    const without = await shot(), plain = await page.evaluate(distance, [first, without]);
    expect(`${room}: ohne den Schritt ist das Bild dasselbe`, plain.most <= same.most, `Abstand ${plain.most}, ${plain.count} Bildpunkte`);
    save(`${room}-mit`, first); save(`${room}-ohne`, without);
    await page.evaluate(() => { globalThis.__plain = false; window.__spiel.game.ctx.pipeline.addOverlay(globalThis.__layer)(); });
    await settle(8);
    const now = await page.evaluate(() => { const { ctx: { view, pipeline: { controls: c } } } = window.__spiel.game; return { exposure: view.light, bloom: c.bloomStrength.value, vignette: c.vignette.value, occlusion: c.aoStrength.value }; });
    expect(`${room}: Bildwerte aus lights.json gelten`, JSON.stringify(now) === JSON.stringify(pictureOf(room)), JSON.stringify(now));
    if (args.nur === "neutral") { await page.close(); continue; }

    await countPrograms(page);
    const looks = [];
    for (const name of ["still", "werk", "verblasst", "kolben"]) { await page.evaluate((m) => window.__mood(m), name); await settle(6); looks.push(await page.evaluate(distance, [first, await shot()])); }
    expect("Jede Stimmung ändert das Bild", looks.every((l) => l.count > 100_000), looks.map((l) => l.count).join(", "));
    await page.evaluate(() => window.__mood("neutral"));
    await settle(8);
    const back = await page.evaluate(distance, [first, await shot()]);
    expect("Neutral ist wieder dasselbe Bild", back.most <= same.most, `Abstand ${back.most}, ${back.count} Bildpunkte`);
    expect("Der Wechsel baut keine Programme", (await page.evaluate(() => window.__programs)) === 0, await page.evaluate(() => window.__programs));

    // Ein voller Umlauf des Schwankens, danach je Lage ein echter Griff auf den projizierten Punkt.
    await page.evaluate(() => window.__mood("kolben"));
    const targets = await page.evaluate(() => window.__spiel.targets()), rolls = new Set();
    let missed = 0, asked = 0;
    for (let i = 0; i < 8; i++) {
      const found = await page.evaluate(({ list, from }) => {
        const { game } = window.__spiel;
        for (let k = 0; k < 45; k++) game.step(1 / 60);
        window.__k3d.setTime(from);
        const out = list.map((t) => { const p = window.__spiel.screenOf(t); return p ? game.pickAt(p.x, p.y)?.target === t : undefined; }).filter((v) => v !== undefined);
        return { out, roll: game.ctx.camera.quaternion.toArray().map((v) => v.toFixed(5)).join() };
      }, { list: targets, from: 2 + (i + 1) * 0.75 });
      asked += found.out.length;
      missed += found.out.filter((hit) => !hit).length;
      rolls.add(found.roll);
      if (args.shots) { await settle(2); save(`${room}-schwanken-${i + 1}`, await shot()); }
    }
    expect("Die Kamera schwankt", rolls.size === 8, `${rolls.size} verschiedene Lagen`);
    expect("Klicks treffen beim Schwanken", asked >= 8 && missed === 0, `${asked - missed} von ${asked}`);
    expect("Auch das Schwanken baut keine Programme", (await page.evaluate(() => window.__programs)) === 0, await page.evaluate(() => window.__programs));
    for (const e of new Set(errors)) expect("Keine Fehler in der Konsole", false, e.slice(0, 300));
    await page.close();
  } } finally { await browser.close(); await server.close(); }
  console.log(failed.length ? `e2e:effekte: ${failed.length} rot (${backend})` : `e2e:effekte: grün (${backend}, ${rooms.join(", ")})`);
  return failed.length ? 1 : 0;
}
main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.stack}`); process.exit(1); });
