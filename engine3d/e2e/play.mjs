// Klicktest: `npm run e2e`. Spielt das Kapitel im Browser mit echten Mausklicks auf projizierte Punkte, einmal den Hauptweg
// (content3d/walkthrough.json), einmal den Nebenweg (tools/content3d/nebenweg.json). Rot bei jedem Konsolenfehler, bei
// unerwarteten Fehlerereignissen des Kerns und wenn ein Ziel nicht zu treffen ist. Optionen: --only haupt|neben,
// --shots <ordner> für ein Bild je Station, --query "quality=hoch" (oder "quality=niedrig&backend=webgl"), --size 1920x1080.
// --von 14 --bis 25 spielt nur diese Schritte (ab 1 gezählt), --raum werkstatt nur die in diesem Raum, je Besuch auf einer
// eigenen Seite. --figur vita wählt sie wie ein Spieler auf dem Titel und spielt mit ihren Texten. Den Spielstand davor rechnet der Kern aus, und am Ende eines Abschnitts muss der Stand im Browser dazu passen.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { ROOT } from "../tools/lib/alias.mjs";
import { queryOf, sectionsOf, statesOf } from "../tools/content3d/sections.mjs";
import { choosePlayer, checkPlayer } from "./player.mjs";
import { countPrograms } from "./programs.mjs";

const read = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8")).steps;
const RUNS = {
  haupt: { steps: read("content3d/walkthrough.json"), errors: ["inventory.quest-limit"], seals: 4 },
  neben: { steps: read("tools/content3d/nebenweg.json"), errors: [], seals: 4 },
};
/** Mit WebGL2 übersetzt der Browser viel langsamer: unter Last 114 s, bis alle Räume bereit sind. Mit WebGPU gilt die Vorgabe von 60 s. */
const WEBGL_READY_MS = 180_000;
const VERBS = { look: "look", take: "take", use: "use", open: "open", talk: "talk" };

/** `section`: Abschnitt aus `sectionsOf`, `states`: Stand laut Kern vor jedem Schritt */
async function play(page, name, { steps, errors, seals }, shoot, { from, to }, states, player) {
  const state = () => page.evaluate(() => window.__spiel.state());
  const until = async (what, test, timeout = 30_000) => {
    const end = Date.now() + timeout;
    for (let s = await state(); ; s = await state()) {
      if (test(s)) return s;
      if (Date.now() > end) throw new Error(`${what}: nach ${timeout / 1000} s nicht erreicht. Stand: ${JSON.stringify(s)}`);
      await page.waitForTimeout(40);
    }
  };
  const pointOf = async (target) => {
    // Die Kamera folgt Lio, deshalb erst klicken, wenn der Punkt steht.
    for (let i = 0, last; i < 60; i++) {
      const p = await page.evaluate((t) => window.__spiel.screenOf(t), target);
      if (p && last && Math.hypot(p.x - last.x, p.y - last.y) < 1.5) return p;
      last = p;
      await page.waitForTimeout(60);
    }
    throw new Error(`„${target}“ ist im Bild nirgends zu treffen`);
  };
  const click = async (target, button) => { const p = await pointOf(target); await page.mouse.click(p.x, p.y, { button }); };
  const entry = (selector) => page.locator(`[data-testid=context-menu] ${selector}`).click({ timeout: 5000 });
  const item = (id) => page.locator(`[data-inventory-item="${id}"]`);
  const actions = {
    async interact(s) { await click(s.target, "right"); await entry(`[data-entry="${VERBS[s.verb]}"]`); },
    exit: (s) => click(s.target, "left"),
    // Beim Anwenden abwechselnd beide Wege, die das Spiel anbietet: Hand und „Gegenstand benutzen …“.
    async useItem(s, i) {
      if (i % 2) { await click(s.target, "right"); await entry('[data-entry="useItem"], [data-testid=context-menu] [data-entry="give"]'); await entry(`[data-item="${s.item}"]`); return; }
      await item(s.item).click({ button: "right" });
      await entry('[data-entry="hold"]');
      await click(s.target, "left");
    },
    async combine(s) { await item(s.a).click({ button: "right" }); await entry('[data-entry="combine"]'); await entry(`[data-item="${s.b}"]`); },
    choose: (s) => page.locator(`[data-option="${s.option}"]`).click({ timeout: 5000 }),
    wait: (s) => page.waitForTimeout(s.ms),
  };
  /** Sprechtexte überspringt der Test wie ein Spieler mit Klicks auf leeren Boden, bis wieder etwas zu tun ist. */
  const rest = async (label) => {
    const end = Date.now() + 180_000; // Theaterstück und Finale dauern ungestört über eine Minute
    let shot = false;
    for (;;) {
      const s = await state();
      if (s.speech && !shot) { shot = true; await shoot(`${label}-text`); }
      if (s.ended || s.dialog.length || (!s.busy && !s.held && !s.approaching && !s.player.path.length)) return s;
      if (Date.now() > end) throw new Error(`${label}: kommt nicht zur Ruhe. Stand: ${JSON.stringify(s)}`);
      // Türfahrt und Schlussszene laufen ungestört, sie sollen einmal ganz zu sehen sein.
      const scene = await page.evaluate(() => window.__spiel.inCutscene());
      if (s.speech && !s.held && !scene) await page.mouse.click(960, 1040);
      await page.waitForTimeout(60);
    }
  };

  await countPrograms(page);
  const programs = () => page.evaluate(() => window.__programs);
  if (from === 0) {
    await choosePlayer(page, player);
    await page.locator("[data-testid=title-enter]").click({ timeout: 5000 });
    const first = await until("Start", (s) => s.speech !== undefined);
    if (first.room !== "foyer" || !(await page.evaluate(() => window.__spiel.screenOf("kolben")))) throw new Error("Kolben ist beim Start in der Rotunde nicht zu sehen");
  }
  await rest("start");
  await shoot(`${String(from).padStart(2, "0")}-start`);
  for (let i = from; i < to; i++) {
    const step = steps[i];
    const label = `${String(i + 1).padStart(2, "0")}-${step.do}-${step.target ?? step.option ?? step.a}`.replace("hotspot-", "");
    const before = await state(), built = await programs();
    await actions[step.do](step, i);
    const locked = step.target === "hotspot-tuer-maschinenraum" && !before.flags.includes("hubert.erlaubnis");
    if (step.do === "exit" && !locked) {
      await until(`${label}: Türfahrt`, (s) => s.held);
      if (name === "neben") {
        // Ein Klick beschleunigt die Fahrt nur, auch Rechtsklick und Doppelklick erreichen den Kern nicht.
        const sent = await page.evaluate(() => window.__spiel.commands.length), t = Date.now();
        await page.mouse.dblclick(900, 700);
        await page.mouse.click(900, 700, { button: "right" });
        await until(`${label}: Ende der Fahrt`, (x) => !x.held);
        // Ungestört dauert die Fahrt 6,35 s (transitPath.ts), beschleunigt die Hälfte.
        if (Date.now() - t > 3700) throw new Error(`${label}: Klick beschleunigt die Fahrt nicht (${Date.now() - t} ms)`);
        if ((await page.evaluate(() => window.__spiel.commands.length)) !== sent) throw new Error(`${label}: Klick während der Fahrt schickte einen Befehl`);
      } else for (const n of [1, 2, 3]) { await page.waitForTimeout(700); await shoot(`${label}-fahrt${n}`); }
      const after = await until(`${label}: Ende der Fahrt`, (s) => !s.held || s.ended);
      if (after.room === before.room) throw new Error(`${label}: Raum blieb ${after.room}`);
      const fresh = (await programs()) - built;
      if (fresh) throw new Error(`${label}: ${fresh} Programme und Pipelines während der Türfahrt neu gebaut, das Bild stockt`);
    }
    const s = await rest(label);
    if (step.do === "exit" && locked && s.room !== before.room) throw new Error(`${label}: Tür ging ohne Erlaubnis auf`);
    await shoot(label);
    if (s.ended) break;
  }
  await checkPlayer(page, player);
  const end = await state(), seen = await page.evaluate(() => window.__spiel.errors);
  const expected = from === 0 && to === steps.length ? errors : states[to].errors.slice(states[from].errors.length);
  if (JSON.stringify(seen) !== JSON.stringify(expected)) throw new Error(`Fehlerereignisse ${JSON.stringify(seen)}, erwartet ${JSON.stringify(expected)}`);
  const done = `${to - from} Schritte, ${(await page.evaluate(() => window.__spiel.footsteps()))} Fußtritte`;
  if (to < steps.length) {
    const pick = ({ room, flags, inventory }) => JSON.stringify({ room, flags, inventory });
    if (pick(end) !== pick(states[to])) throw new Error(`Stand nach Schritt ${to}: ${pick(end)}, laut Kern ${pick(states[to])}`);
    return done;
  }
  if (!end.ended) throw new Error(`kein Endbildschirm nach dem letzten Schritt. Stand: ${JSON.stringify(end)}`);
  await page.locator("[data-end-screen]").waitFor({ timeout: 5000 });
  if (!(await page.locator("[data-end-screen] p").evaluate((p) => { const r = p.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === p; }))) throw new Error("„Ende“ ist auf dem Endbildschirm verdeckt");
  if (shoot.on) await page.waitForTimeout(2800); // erst, wenn das Schild ganz da ist
  await shoot("99-ende");
  if ((end.inventory.siegel ?? 0) !== seals) throw new Error(`${end.inventory.siegel ?? 0} Siegel statt ${seals}`);
  return done;
}

/** Ab einem späteren Schritt gibt es keinen Titel: Dann stehen Spielstand und Figur in der Adresse. */
const addressOf = ({ query = "quality=niedrig", figur }, { from }, states) => [query, ...(from ? [queryOf(states[from]), ...(figur ? [`figur=${figur}`] : [])] : [])].join("&");

async function main() {
  const args = parseArgs(process.argv.slice(2), { only: "wert", shots: "wert", query: "wert", size: "wert", raum: "wert", von: "wert", bis: "wert", figur: "wert" });
  const names = args.only ? [args.only] : Object.keys(RUNS), [width, height] = (args.size ?? "1920x1080").split("x").map(Number);
  for (const n of names) if (!RUNS[n]) throw new Error(`Unbekannter Weg ${n}. Es gibt: ${Object.keys(RUNS).join(", ")}`);
  if (args.shots) fs.mkdirSync(args.shots, { recursive: true });
  const number = (v) => (v === undefined ? undefined : Number(v));
  const jobs = names.flatMap((name) => {
    const { steps } = RUNS[name], states = statesOf(steps);
    return sectionsOf(steps, states, { raum: args.raum, von: number(args.von), bis: number(args.bis) }).map((section) => ({ name, section, states, part: section.to - section.from < steps.length }));
  });
  const server = await startServer(), browser = await launch();
  let failed = 0;
  try {
    for (const { name, section, states, part } of jobs) {
      const query = addressOf(args, section, states), start = Date.now(), { page, errors } = await openPage(browser, `${server.base}index.html?${query}`, { width, height, timeout: /backend=webgl(&|$)/.test(query) ? WEBGL_READY_MS : undefined });
      let done = "";
      const shoot = async (label) => { if (args.shots) await page.screenshot({ path: path.join(args.shots, `${name}-${label}.jpg`), type: "jpeg", quality: 82 }); };
      shoot.on = args.shots !== undefined;
      try { if (!errors.length) done = await play(page, name, RUNS[name], shoot, section, states, args.figur); } catch (e) { errors.push(e.message); await shoot("fehler").catch(() => {}); }
      for (const e of [...new Set(errors)]) console.error(`FEHLER ${name}: ${e}`);
      if (errors.length) failed++;
      console.log(`${errors.length ? "ROT " : "ok  "} ${name}${part ? ` ${section.from + 1} bis ${section.to}` : ""} (${((Date.now() - start) / 1000).toFixed(0)} s) ${done}`);
      await page.close();
    }
  } finally { await browser.close(); await server.close(); }
  return failed ? 1 : 0;
}
main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
