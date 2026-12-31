// Auflösen im Browser: `npm run e2e:aufloesen`, mit `-- --backend webgl` in WebGL2. Der Brunnen der Rotunde zerfällt samt Putto (den Eintrag
// dazu gibt es nur im Test, dissolvePage.mjs). Rot, wenn Stand 0 anders aussieht als ohne Eintrag, wenn hinter der Front noch etwas steht,
// wenn zehn Bilder nach der Front noch ein Abbild des alten Stoffs steht, wenn der Lauf ein Programm baut oder wenn das Modell beim Laden mit gesetztem Flag auch nur einmal gezeichnet wird.
// `--shots <ordner>` speichert die Bilder, `--film <ordner>` den Lauf mit 30 Bildern je Sekunde.
import fs from "node:fs";
import path from "node:path";
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { ENTRY, FLAG, HOTSPOT, openFountain, SEC } from "./dissolvePage.mjs";
import { countPrograms } from "./programs.mjs";

/** Ausschnitt um den Brunnen */
const CLIP = { x: 460, y: 0, width: 1000, height: 1080 };

/** Rechtecke im Ausschnitt: Kopf und Lupe, Putto mit Schale, Beckenrand vorn. Das Wasser und seine Ringe sehen bei jedem Laden anders aus. */
const HEAD = [440, 290, 180, 60], PUTTO = [430, 280, 240, 290], RIM = [180, 920, 640, 140], STONE = [PUTTO, RIM];

/** So viele Stufen darf das Bild kurz nach der Front im Mittel vom ausgeschwungenen abweichen. Gemessen am Kopf mit laufender Uhr: 0,48 und 0,49 in WebGPU, 0,39 in WebGL2, ohne die Marke der Front 1,06 (WebGPU) */
const GHOST = 0.6;

/** Abstand zweier Bilder (größter Kanal). `spot`: nur Bildpunkte, an denen sich diese beiden um mehr als 24 Stufen unterscheiden, also die des Modells. `areas`: nur in diesen Rechtecken. `near`: Anteil bis 12 Stufen in Prozent */
const distance = async ([a, b, spot, areas]) => {
  let wide = 0;
  const read = async (png) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), g = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true });
    g.drawImage(image, 0, 0);
    wide = image.width;
    return g.getImageData(0, 0, image.width, image.height).data;
  };
  const x = await read(a), y = await read(b), u = spot && await read(spot[0]), v = spot && await read(spot[1]), all = [];
  const apart = (p, q, i) => Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]));
  const inside = (n) => !areas || areas.some(([left, top, w, h]) => { const c = n % wide - left, l = Math.floor(n / wide) - top; return c >= 0 && c < w && l >= 0 && l < h; });
  for (let i = 0; i < x.length; i += 4) if (inside(i / 4) && (!u || apart(u, v, i) > 24)) all.push(apart(x, y, i));
  return { mean: all.reduce((sum, d) => sum + d, 0) / all.length, near: (100 * all.filter((d) => d <= 12).length) / all.length, count: all.length };
};

/** Setzt das Flag über den Kern und rechnet Bild für Bild weiter, bis der Brunnen weg ist: 60 Bilder je Sekunde Spielzeit, egal wie schnell der Rechner ist. */
async function run(page, film) {
  const start = await page.evaluate(([hotspot]) => {
    const { game } = window.__spiel, { runtime } = game.ctx.host;
    window.__levels = [];
    return runtime.dispatch({ type: "interact", target: hotspot, verb: "look" });
  }, [HOTSPOT]);
  if (!start.ok) throw new Error(`Der Kern lehnt den Klick ab: ${JSON.stringify(start)}`);
  if (film) fs.mkdirSync(film, { recursive: true });
  for (let i = 0; i < 300; i++) {
    const now = await page.evaluate(async ([entry, flag, frames]) => {
      const { game } = window.__spiel, { stage, host } = game.ctx, root = stage.active.asset("brunnen").root;
      for (let k = 0; k < frames; k++) {
        await new Promise(requestAnimationFrame);
        game.step(1 / 60);
        if (host.runtime.state.flags.has(flag)) window.__levels.push([stage.active.dissolves.levelOf(entry), root.visible]);
      }
      return window.__levels.at(-1)?.[0] ?? 0;
    }, [ENTRY, FLAG, film ? 2 : 10]);
    if (film) await page.screenshot({ path: path.join(film, `${String(i).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
    if (now >= 1) break;
  }
  return page.evaluate(() => ({ levels: window.__levels, programs: window.__programs }));
}

const text = ({ mean, near }) => `im Mittel ${mean.toFixed(2)} Stufen, ${near.toFixed(2)} % gleich`;
const settle = (page, n = 60) => page.evaluate((k) => window.__k3d.settle(k), n);
const quiet = (expect, where, errors) => expect(`${where}: keine Fehler in der Konsole`, errors.length === 0, [...new Set(errors)].join(" | ").slice(0, 600) || "keine");

/** Zweimal dieselbe Seite ohne Eintrag: So stark schwankt das Bild von selbst. */
async function without({ open, shot, expect }) {
  const { page, errors } = await open({ entry: false });
  await settle(page);
  const usual = await shot(page, "ohne-eintrag");
  await settle(page, 30);
  const again = await shot(page, "ohne-eintrag-2");
  quiet(expect, "Ohne Eintrag", errors);
  await page.close();
  return { usual, again };
}

/** Der Lauf: zeitlich richtig, im Bild bis zum Ende, ohne neue Programme */
async function checkRun({ expect, film }, page) {
  await countPrograms(page);
  const { levels, programs } = await run(page, film), rising = levels.every(([l], i) => i === 0 || l >= levels[i - 1][0]), under = levels.filter(([l]) => l < 1).length, wrong = levels.filter(([l, visible]) => visible !== l < 1).length;
  expect("Das Flag lässt die Front einmal ganz durchlaufen", rising && levels.at(-1)?.[0] === 1 && Math.abs(under - 60 * SEC) < 3, `${under} Bilder für ${SEC} s, Ende bei ${levels.at(-1)?.[0]}`);
  expect("Bis zum Ende im Bild, danach weg", wrong === 0, `${wrong} Bilder falsch`);
  expect("Der Lauf baut keine Programme", programs === 0, programs);
}

/** Kein Geisterbild: Die Front läuft Bild für Bild bis `to` und hält, die Uhr läuft mit. Erst nach zehn weiteren Bildern steht sie, damit beide Aufnahmen denselben Augenblick zeigen. Dort, wo Stoff war, sieht es dann aus wie ausgeschwungen. `force` zeigt sie ohne Staub. */
async function checkGhost({ shot, expect }, page, heal, gone) {
  for (const [from, to, area, what] of [[0, 0.4, HEAD, "am Kopf"], [0.4, 1, RIM, "am Becken"]]) {
    await page.evaluate(async ([name, start, end, sec]) => {
      let clock = 120; // wie beim Öffnen, dissolvePage.mjs
      const { game } = window.__spiel, { dissolves } = game.ctx.stage.active, n = Math.round((end - start) * sec * 60), step = async (level) => { await new Promise(requestAnimationFrame); window.__k3d.setTime(clock += 1 / 60); dissolves.force(name, level); game.step(1 / 60); };
      dissolves.force(name, start);
      await window.__k3d.settle(70);
      for (let i = 1; i <= n; i++) await step(start + ((end - start) * i) / n);
      for (let i = 0; i < 10; i++) await step(end);
    }, [ENTRY, from, to, SEC]);
    const soon = await shot(page, `geist-${to}`);
    await settle(page, 70);
    const left = await page.evaluate(distance, [soon, await shot(page, `geist-${to}-ruhe`), [heal, gone], [area]]);
    expect(`Kein Geisterbild ${what}, 10 Bilder nach der Front`, left.count > 1000 && left.mean < GHOST, `${text(left)}, ${left.count} Bildpunkte`);
  }
}

async function withEntry(test, { usual, again }) {
  const { open, shot, expect } = test, { page, errors } = await open({ entry: true }), compare = (...images) => page.evaluate(distance, images);
  await settle(page);
  const whole = await shot(page, "heil"), noise = await compare(usual, again, undefined, STONE), zero = await compare(usual, whole, undefined, STONE);
  expect("Stand 0 sieht aus wie ohne Eintrag", zero.mean < noise.mean + 0.5 && zero.near > noise.near - 1, `${text(zero)} (dieselbe Seite zweimal: ${text(noise)})`);
  await checkRun(test, page);

  const stand = async (level) => { await page.evaluate(([name, l]) => window.__spiel.game.ctx.stage.active.dissolves.force(name, l), [ENTRY, level]); await settle(page, 70); return shot(page, `stand-${level}`); };
  const gone = await stand(1), heal = await stand(0), half = await stand(0.4);
  await stand(0.85);
  const model = await compare(heal, gone, [heal, gone]), head = await compare(half, gone, [heal, gone], [HEAD]), rim = await compare(half, heal, [heal, gone], [RIM]);
  expect("Bei 1 ist der Brunnen weg", model.count > 50_000, `${model.count} Bildpunkte anders als heil`);
  expect("Bei 0,4 fehlt der Kopf", head.count > 1000 && head.near > 80, `${text(head)} wie weg, ${head.count} Bildpunkte`);
  expect("Bei 0,4 steht das Becken noch heil da", rim.count > 1000 && rim.near > 95, `${text(rim)} wie heil, ${rim.count} Bildpunkte`);
  await checkGhost(test, page, heal, gone);
  quiet(expect, "Mit Eintrag", errors);
  await page.close();
  return gone;
}

async function loadedGone({ open, shot, expect }, gone) {
  const { page, errors } = await open({ entry: true, flags: [FLAG] });
  await settle(page);
  const empty = await page.evaluate(distance, [await shot(page, "geladen"), gone, undefined, STONE]);
  const { drawn, warm, level } = await page.evaluate((name) => ({ drawn: window.__drawn, warm: window.__warm, level: window.__spiel.game.ctx.stage.active.dissolves.levelOf(name) }), ENTRY);
  expect("Geladen mit Flag: kein einziges Mal gezeichnet", drawn === 0 && level === 1, `${drawn} Zeichenaufrufe, dazu ${warm} beim Aufwärmen, Stand ${level}`);
  expect("Geladen mit Flag: dasselbe Bild wie nach dem Lauf", empty.near > 95, text(empty));
  quiet(expect, "Geladen mit Flag", errors);
}

async function main() {
  const { backend = "webgpu", quality = "hoch", shots, film } = parseArgs(process.argv.slice(2), { backend: "wert", quality: "wert", shots: "wert", film: "wert" }), failed = [];
  const query = `quality=${quality}&backend=${backend}&gfx=output:1080p,upscale:native`, server = await startServer(), browser = await launch();
  const test = {
    film, open: (options) => openFountain(browser, server.base, { ...options, query }),
    expect(what, ok, found) { console.log(`${ok ? "ok  " : "ROT "} ${what}: ${found}`); if (!ok) failed.push(what); },
    async shot(page, name) { const png = await page.screenshot({ clip: CLIP }); if (shots) { fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, `${backend}-${name}.png`), png); } return png.toString("base64"); },
  };
  try { await loadedGone(test, await withEntry(test, await without(test))); } finally { await browser.close(); await server.close(); }
  console.log(failed.length ? `e2e:aufloesen: ${failed.length} rot (${backend}, ${quality})` : `e2e:aufloesen: grün (${backend}, ${quality})`);
  return failed.length ? 1 : 0;
}
main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.stack}`); process.exit(1); });
