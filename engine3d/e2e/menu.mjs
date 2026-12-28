// Übersetzt die Eröffnung noch etwas? `npm run e2e:menue`: wartet im Hauptmenü, bis hinter ihm der nächste Raum samt Licht steht, klickt
// „Neues Spiel“ und zählt, welche Programme der Grafik erst danach beim Zeichnen entstehen. Soll: keins. Jedes hält das Bild an, zusammen
// waren es einmal bis zu acht Sekunden. Gezählt statt gemessen: Zeiten hängen von der Last des Rechners ab, die Zahl der Programme nicht.
//   … -- --adresse http://127.0.0.1:5310/  prüft eine Seite, die schon läuft, etwa einen älteren Build als Gegenprobe
import { parseArgs } from "node:util";

const { adresse } = parseArgs({ options: { adresse: { type: "string" } } }).values;
process.env.GAME = "hauptspiel"; // vor dem Laden der Werkzeuge: alias.mjs liest die Wahl beim Import
const { launch, startServer } = await import("../tools/lib/browser.mjs");

/** So lange (ms) zählt der Test nach dem Klick. Das reicht über den Titel hinaus bis in die Eröffnung. */
const WATCH = 12_500;

/** Läuft vor allem anderen und schreibt jede Pipeline mit: wann, unter welchem Namen und ob das Bild darauf wartet. Was mit „Async“ entsteht, übersetzt im Hintergrund. */
const watch = () => {
  const made = (window.__made = []);
  for (const make of ["createRenderPipeline", "createRenderPipelineAsync", "createComputePipeline", "createComputePipelineAsync"]) {
    const original = GPUDevice.prototype[make];
    GPUDevice.prototype[make] = function (d) { made.push({ at: performance.now(), name: d.label || make, halts: !make.endsWith("Async") }); return original.call(this, d); };
  }
};
/**
 * Klickt, sobald ein weiterer Raum gebaut ist und noch übersetzt, nach 10 bis 14 s. Genau dann fällt auf, wenn sein Licht Figuren und Türen
 * verändert hat: Vorher ist es noch nicht da, und ist der Raum erst bereit, sind sie mit ihm neu übersetzt. Gibt den Zeitpunkt des Klicks.
 */
const enter = () => {
  const { ctx: { stage }, warmup } = window.__spiel.game, coming = [...stage.rooms.keys()].find((id) => warmup.phase(id) === "warming");
  if (!coming) return undefined;
  const at = performance.now();
  document.querySelector("[data-testid=title-enter]").click();
  return { at, coming };
};

const server = adresse ? { base: adresse, close: async () => {} } : await startServer(), browser = await launch(), wrong = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), slow = { timeout: 280_000 };
  page.on("console", (m) => { if (m.type() === "error") wrong.push(`Konsole: ${m.text().slice(0, 300)}`); });
  page.on("pageerror", (e) => wrong.push(`Ausnahme: ${String(e).slice(0, 300)}`));
  await page.addInitScript(watch);
  await page.goto(server.base);
  await page.waitForFunction(() => document.querySelector("[data-testid=title]")?.dataset.phase === "ready", undefined, slow);
  const { at, coming } = await (await page.waitForFunction(enter, undefined, slow)).jsonValue();
  await page.waitForTimeout(WATCH);
  const { made, phase } = await page.evaluate(() => ({ made: window.__made, phase: document.querySelector("[data-testid=title]")?.dataset.phase })), after = made.filter((p) => p.at >= at), late = after.filter((p) => p.halts);
  if (phase === "ready") wrong.push("„Neues Spiel“ hat nichts ausgelöst");
  if (!made.length) wrong.push("Kein einziges Programm gesehen, der Test zählt nicht mit");
  if (late.length) wrong.push(`${late.length} Programme entstehen erst nach „Neues Spiel“: ${late.map((p) => `${p.name} (${Math.round(p.at - at)} ms)`).join(", ")}`);
  console.log(`${made.length - after.length} Programme vor dem Klick, danach ${late.length} beim Zeichnen und ${after.length - late.length} im Hintergrund, während „${coming}“ übersetzt`);
} catch (e) { wrong.push(e.message); } finally { await browser.close(); await server.close(); }
for (const w of wrong) console.error(`FEHLER ${w}`);
console.log(wrong.length ? "ROT" : "ok");
process.exitCode = wrong.length ? 1 : 0;
