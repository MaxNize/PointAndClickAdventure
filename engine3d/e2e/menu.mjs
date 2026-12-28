// Übersetzt die Eröffnung noch etwas? `npm run e2e:menue`: wartet im Hauptmenü, bis hinter ihm der nächste Raum gebaut ist und noch übersetzt, klickt
// „Neues Spiel“ und zählt bis zum Ende der Eröffnung, welche Programme der Grafik erst beim Zeichnen entstehen. Soll: keins. Jedes hält das
// Bild an, zusammen waren es einmal bis zu acht Sekunden. Gezählt statt gemessen: Zeiten hängen von der Last des Rechners ab, die Zahl der Programme nicht.
//   … -- --adresse http://127.0.0.1:5310/  prüft eine Seite, die schon läuft, etwa einen älteren Build als Gegenprobe
import { parseArgs } from "node:util";

const { adresse } = parseArgs({ options: { adresse: { type: "string" } } }).values;
process.env.GAME = "hauptspiel"; // vor dem Laden der Werkzeuge: alias.mjs liest die Wahl beim Import
const { launch, startServer } = await import("../tools/lib/browser.mjs"), { RIDE } = await import("../src/hauptspiel/opening/ride.ts");

/**
 * Läuft vor allem anderen und schreibt jede Pipeline mit: wann, unter welchem Namen, ob das Bild darauf wartet und ob der Titel noch da ist.
 * Was mit „Async“ entsteht, übersetzt im Hintergrund. Der Titel geht erst mit dem Ende der Eröffnung, danach übersetzen die übrigen Räume weiter.
 */
const watch = () => {
  const made = (window.__made = []);
  for (const make of ["createRenderPipeline", "createRenderPipelineAsync", "createComputePipeline", "createComputePipelineAsync"]) {
    const original = GPUDevice.prototype[make];
    GPUDevice.prototype[make] = function (d) { made.push({ at: performance.now(), name: d.label || make, halts: !make.endsWith("Async"), title: document.querySelector("[data-testid=title]") !== null }); return original.call(this, d); };
  }
};
/**
 * Klickt, sobald ein weiterer Raum gebaut ist und noch übersetzt, nach 10 bis 14 s. Genau dann fällt auf, wenn sein Licht Figuren und Türen
 * verändert hat: Vorher ist es noch nicht da, und ist der Raum erst bereit, sind sie mit ihm neu übersetzt. Gibt den Zeitpunkt des Klicks.
 */
const enter = () => {
  const { ctx: { stage }, warmup } = window.__spiel.game, others = [...stage.rooms.keys()].filter((id) => id !== stage.active.id), coming = others.find((id) => warmup.phase(id) === "warming");
  const early = others.filter((id) => warmup.phase(id) === "ready");
  if (!coming && !early.length) return undefined;
  const at = performance.now();
  document.querySelector("[data-testid=title-enter]").click();
  return { at, coming, early };
};

const server = adresse ? { base: adresse, close: async () => {} } : await startServer(), browser = await launch(), wrong = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), slow = { timeout: 280_000 };
  page.on("console", (m) => { if (m.type() === "error") wrong.push(`Konsole: ${m.text().slice(0, 300)}`); });
  page.on("pageerror", (e) => wrong.push(`Ausnahme: ${String(e).slice(0, 300)}`));
  await page.addInitScript(watch);
  await page.goto(server.base);
  await page.waitForFunction(() => document.querySelector("[data-testid=title]")?.dataset.phase === "ready", undefined, slow);
  const { at, coming, early } = await (await page.waitForFunction(enter, undefined, slow)).jsonValue();
  if (early.length) wrong.push(`Beim Klick ist „${early.join("“, „")}“ schon bereit, die Prüfung sähe weniger`);
  const end = await (await page.waitForFunction(() => !document.querySelector("[data-testid=title]") && performance.now(), undefined, slow)).jsonValue(), lasted = (end - at) / 1000;
  if (lasted < RIDE.marks.end) wrong.push(`Die Eröffnung endet schon nach ${lasted.toFixed(1)} s statt nach ${RIDE.marks.end} s`);
  const made = await page.evaluate(() => window.__made), after = made.filter((p) => p.at >= at && p.title), late = after.filter((p) => p.halts);
  if (!made.length) wrong.push("Kein einziges Programm gesehen, der Test zählt nicht mit");
  if (late.length) wrong.push(`${late.length} Programme entstehen erst in der Eröffnung: ${late.map((p) => `${p.name} (${Math.round(p.at - at)} ms)`).join(", ")}`);
  console.log(`${made.filter((p) => p.at < at).length} Programme vor dem Klick, in den ${lasted.toFixed(1)} s bis zum Spiel ${late.length} beim Zeichnen und ${after.length - late.length} im Hintergrund. Beim Klick übersetzt „${coming}“`);
} catch (e) { wrong.push(e.message); } finally { await browser.close(); await server.close(); }
for (const w of wrong) console.error(`FEHLER ${w}`);
console.log(wrong.length ? "ROT" : "ok");
process.exitCode = wrong.length ? 1 : 0;
