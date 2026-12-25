// Prüft den Figurenraum (docs/figurenraum.md, FA-DEV-27) auf einer echten Grafikkarte:
//   npm run e2e:figurenraum                       jede Figur, jeder Raum, jede Bewegung, Normal und Fein, Laufen, Adresse, Bild speichern
//   npm run e2e:figurenraum -- --bilder <ordner>  dazu ein Bildpaar Spiel und Figurenraum, gleicher Platz, gleiche Kamera
// Rot bei jeder Fehlermeldung der Konsole, bei Bewegungen, die stehen bleiben, und wenn das Licht vom Spiel abweicht.
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { launch, openPage, startServer } from "../tools/lib/browser.mjs";

const { bilder } = parseArgs({ options: { bilder: { type: "string" } } }).values;
const ROOMS = ["werkstatt", "foyer", "galerie", "maschinenraum", "buehne", "studio"], PANEL = 340, SIZE = { width: 1280, height: 720 }, TIMEOUT = 180_000;
/** Größter erlaubter Unterschied der mittleren Helligkeit auf der Figur zwischen Spiel und Figurenraum (0 bis 255) */
const SAME = 6;
const failed = [];
const check = (ok, text) => { console.log(`${ok ? "ok  " : "FEHLT"} ${text}`); if (!ok) failed.push(text); };

const open = (browser, base, query, extra = {}) => openPage(browser, `${base}/figuren.html?${query}`, { width: SIZE.width + PANEL, height: SIZE.height, timeout: TIMEOUT, ...extra });
/** Summe der Gelenkwinkel, ändert sich bei jeder Bewegung */
const stance = (page) => page.evaluate(() => { let sum = 0; window.__figurenraum.show.hero.body.root.traverse((o) => { if (o.isBone) sum += Math.abs(o.quaternion.x) + Math.abs(o.quaternion.y) * 3 + Math.abs(o.quaternion.z) * 7; }); return sum; });

async function everyFigure(page) {
  const keys = await page.$$eval("[data-testid=figur] option", (all) => all.map((o) => o.value));
  for (const key of keys) {
    await page.selectOption("[data-testid=figur]", key);
    await page.waitForTimeout(300);
    const shown = await page.evaluate(() => { const { body } = window.__figurenraum.show.hero; return [body.entry.key, body.root.visible]; });
    check(shown[0] === key && shown[1], `Figur ${key} steht im Bild`);
    const [own, offered] = await page.evaluate(() => [window.__figurenraum.show.hero.body.clips.map((c) => c.name), [...document.querySelectorAll("[data-clip]")].map((b) => b.dataset.clip)]);
    check(own.join() === offered.join(), `Unter „Bewegung“ stehen die ${own.length} Bewegungen von ${key}`);
  }
}

async function everyClip(page) {
  await page.selectOption("[data-testid=figur]", "vita");
  for (const clip of await page.$$eval("[data-clip]", (all) => all.map((b) => b.dataset.clip))) {
    await page.click(`[data-clip="${clip}"]`);
    await page.waitForTimeout(150);
    const before = await stance(page);
    await page.waitForTimeout(250);
    const now = await page.evaluate(() => window.__figurenraum.view.clip);
    check(now === clip && Math.abs((await stance(page)) - before) > 1e-4, `Bewegung ${clip} läuft`);
  }
  await page.click("[data-clip=idle]");
  await page.click("[data-testid=abspielen]");
  await page.waitForTimeout(200);
  const still = await stance(page);
  await page.waitForTimeout(300);
  check(Math.abs((await stance(page)) - still) < 1e-6, "Pause hält die Figur an");
  await page.waitForTimeout(300);
  check(/zeit=/.test(page.url()), "Die angehaltene Stelle steht in der Adresse");
}

/** Umschalten zwischen den Fassungen: Haltung, Zeit und Kamera bleiben, nichts wird nachgeladen (FA-DEV-29). */
async function bothVersions(page) {
  const now = () => page.evaluate(() => { const { hero, camera } = window.__figurenraum.show; return { key: hero.body.entry.key, triangles: hero.body.triangles, time: hero.clock.time, camera: [...camera.position.toArray(), ...camera.quaternion.toArray()] }; });
  const far = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))), asked = [], note = (r) => asked.push(r.url());
  await page.selectOption("[data-testid=figur]", "vita");
  await page.click("[data-testid=abspielen]");
  await page.waitForTimeout(1500);
  const normal = await now(), pose = await stance(page);
  page.on("request", note);
  await page.click("[data-modell=fein]");
  await page.waitForTimeout(300);
  const fine = await now();
  check(fine.key === "vita#fein" && fine.triangles > normal.triangles, `Fein zeigt die feine Fassung (${normal.triangles} und ${fine.triangles} Dreiecke)`);
  check(fine.time === normal.time && Math.abs((await stance(page)) - pose) < 1e-6 && far(fine.camera, normal.camera) < 1e-4, "In der Pause bleiben Haltung, Zeit und Kamera beim Umschalten gleich");
  await page.click("[data-testid=abspielen]");
  await page.waitForTimeout(500);
  const [from, to] = await page.evaluate(async () => {
    const { show } = window.__figurenraum, { clock } = show.hero, frame = () => new Promise((done) => { const stop = show.onFrame(() => { stop(); done(); }); }), was = clock.time;
    document.querySelector("[data-modell=normal]").click();
    await frame(); await frame();
    return [was, clock.time];
  });
  check(to > from && to - from < 0.4 && (await now()).key === "vita", `In Bewegung läuft sie weiter (${from.toFixed(2)} s, dann ${to.toFixed(2)} s)`);
  page.off("request", note);
  check(!asked.length, `Umschalten lädt nichts nach${asked.length ? `: ${asked.join(", ")}` : ""}`);
  await page.selectOption("[data-testid=figur]", "lio");
  await page.waitForTimeout(300);
  check(await page.isDisabled("[data-modell=fein]"), "Ohne feine Fassung lässt sich „Fein“ nicht wählen");
  await page.selectOption("[data-testid=figur]", "vita");
}

async function dragAndWalk(page) {
  const turn = () => page.evaluate(() => window.__figurenraum.show.hero.turn), from = await turn();
  await page.mouse.move(600, 300); await page.mouse.down(); await page.mouse.move(700, 300, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(100);
  check(Math.abs((await turn()) - from) > 20, "Ziehen dreht die Figur");
  await page.click("[data-view=vorn]");
  await page.click("[data-testid=laufen]");
  await page.waitForTimeout(300);
  const place = () => page.evaluate(() => window.__figurenraum.show.hero.position.toArray()), start = await place();
  await page.mouse.click(420, 640);
  await page.waitForTimeout(1500);
  const end = await place();
  check(Math.hypot(end[0] - start[0], end[2] - start[2]) > 0.15, "Klick auf den Boden schickt die Figur los");
}

async function everyRoom(page) {
  for (const room of ROOMS) {
    const begin = Date.now();
    await page.click(`[data-choice=${room}]`);
    await page.waitForFunction((r) => window.__figurenraum.show?.room === r && !document.querySelector(".curtain"), room, { timeout: TIMEOUT });
    await page.waitForTimeout(500);
    check(true, `Raum ${room} steht nach ${((Date.now() - begin) / 1000).toFixed(1)} s`);
  }
}

/** Mittlere Farbe auf Brust und Kopf der Figur */
const tone = (page, box) => page.evaluate(async ([x, y, w, h, url]) => {
  const image = await createImageBitmap(await (await fetch(url)).blob()), g = new OffscreenCanvas(w, h).getContext("2d");
  g.drawImage(image, -x, -y);
  const { data } = g.getImageData(0, 0, w, h), sum = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += data[i + k];
  return sum.map((v) => v / (w * h));
}, box);

async function sameLight(browser, base, dir) {
  const at = "raum=werkstatt&figur=kolben&platz=280,640&drehung=90&neben=&bewegung=wippen&gfx=upscale:native", room = await open(browser, base, at), game = await openPage(browser, `${base}/index.html?room=werkstatt&ui=0&stufe=bekannt&gfx=output:1080p,upscale:native`, { ...SIZE, timeout: TIMEOUT });
  const camera = await room.page.evaluate(() => { const { camera: c } = window.__figurenraum.show; return { at: c.position.toArray(), turn: c.quaternion.toArray(), fov: c.fov }; });
  await game.page.evaluate(({ at: from, turn, fov }) => { const { game: g } = window.__spiel, { camera: c } = g.ctx; g.setShot(() => { c.position.fromArray(from); c.quaternion.fromArray(turn); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); }); }, camera);
  await room.page.addStyleTag({ content: ".views{display:none!important}" });
  await game.page.waitForTimeout(4000);
  const clip = { x: 0, y: 0, ...SIZE }, shots = await Promise.all([game, room].map(({ page }) => page.screenshot({ clip })));
  if (dir) { fs.mkdirSync(dir, { recursive: true }); ["spiel", "figurenraum"].forEach((name, i) => fs.writeFileSync(path.join(dir, `licht-${name}.png`), shots[i])); }
  const [a, b] = await Promise.all(shots.map((s) => tone(room.page, [560, 130, 160, 300, `data:image/png;base64,${s.toString("base64")}`])));
  const off = Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  check(off <= SAME, `Licht wie im Spiel: Unterschied ${off.toFixed(1)} von 255 (${a.map(Math.round)} gegen ${b.map(Math.round)})`);
  return [...room.errors, ...game.errors];
}

const server = await startServer(), browser = await launch(), base = server.base.replace(/\/$/, "");
try {
  const { page, errors } = await open(browser, base, "figur=vita&neben=lio");
  await everyFigure(page);
  await everyClip(page);
  await bothVersions(page);
  await dragAndWalk(page);
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("[data-testid=speichern]")]);
  check(fs.statSync(await file.path()).size > 50_000, `Bild gespeichert: ${file.suggestedFilename()}`);
  await everyRoom(page);
  await page.close();
  for (const e of [...errors, ...(await sameLight(browser, base, bilder))]) check(false, `Konsole: ${String(e).slice(0, 300)}`);
} finally { await browser.close(); await server.close(); }
console.log(failed.length ? `\n${failed.length} Punkte rot` : "\nAlles grün");
process.exitCode = failed.length ? 1 : 0;
