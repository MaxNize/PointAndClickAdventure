// Spielt mit der echten Maus wie ein Spieler: läuft hin, klickt Ziele und Menüs, stellt her und klickt Sprechtexte weg (start.mjs, stand.mjs).
// Erst laden, wenn das Spiel gewählt ist: Der Import von `@engine` hängt an tools/lib/alias.mjs.
import { holdToSkip } from "./hold.mjs";
import { placementOf } from "@engine/core/scene/placement.ts";

const VERBS = { look: "look", use: "use", talk: "talk", take: "take", open: "open" }, STEP_MS = 60_000;

/** Läuft in der Seite: Was liegt in der Bildmitte zuoberst, welche Fenster sind offen, wo steht die Figur? Sagt, warum ein Ziel fehlt. */
const coverOf = () => {
  const { room, player } = window.__spiel.state(), top = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
  return `Raum ${room}, Figur bei ${Math.round(player.x)}/${Math.round(player.y)}, zuoberst ${top?.tagName} ${top?.className}, offen: ${[...document.querySelectorAll("dialog[open]")].map((d) => d.className).join(", ") || "nichts"}`;
};

/**
 * `does`: ein Schritt des Lösungswegs je Art, `rest`: wartet, bis wieder etwas zu tun ist, `tapped`: So viele Sequenzen überstanden einen
 * kurzen Klick.
 */
export function hands(page) {
  let tapped = 0;
  const state = () => page.evaluate(() => window.__spiel.state());
  const pointOf = async (target) => {
    // Erst klicken, wenn die Kamera steht.
    for (let i = 0, last; i < 80; i++) {
      const p = await page.evaluate((t) => window.__spiel.screenOf(t), target);
      if (p && last && Math.hypot(p.x - last.x, p.y - last.y) < 1.5) return p;
      last = p;
      await page.waitForTimeout(60);
    }
    throw new Error(`„${target}“ ist im Bild nirgends zu treffen. ${await page.evaluate(coverOf)}`);
  };
  /** Ein Ziel kann kurz fehlen, etwa solange die Kamera nach einer Tür noch gleitet. Erst nach 1 s gilt es als außerhalb des Bildes. */
  const outside = async (target) => {
    for (let i = 0; i < 10; i++) {
      if (await page.evaluate((t) => window.__spiel.screenOf(t), target)) return false;
      await page.waitForTimeout(100);
    }
    return true;
  };
  /** Lange Räume zeigt die Folgekamera nur zum Teil: Liegt das Ziel außerhalb, geht Vita wie beim Spielen mit Klicks auf den Boden in seine Richtung. */
  const approach = async (target) => {
    for (let i = 0; i < 6 && await outside(target); i++) {
      const { def, x, flags, inventory } = await page.evaluate(() => {
        const { content, state: s } = window.__spiel.game.ctx.host.runtime;
        return { def: content.rooms.get(s.room).def, x: s.player.x, flags: [...s.flags], inventory: [...s.inventory] };
      });
      // Eine Figur kann mehrere Plätze haben, es gilt der sichtbare. In einem Kapitel steht der des Prologs zuerst.
      const right = (def.hotspots?.[target] ?? placementOf(def, target, { flags: new Set(flags), inventory: new Map(inventory) }))?.walkTo.x > x;
      await page.mouse.click(right ? 1720 : 200, 1000);
      await page.waitForTimeout(200);
      for (const end = Date.now() + 15_000; (await state()).player.path.length && Date.now() < end;) await page.waitForTimeout(100);
      await page.waitForTimeout(600);
    }
  };
  const click = async (target, button = "left") => { await approach(target); const { x, y } = await pointOf(target); await page.mouse.click(x, y, { button }); };
  const entry = (name) => page.locator(`[data-testid=context-menu] ${name}`).click({ timeout: 5000 });
  const book = page.locator("[data-testid=recipe-book]");
  /** Das Rezeptbuch geht beim ersten Rezept von selbst auf. Gleich danach überhört es Klicks, die Taste gilt immer. */
  const closeBook = async () => { if (await book.count()) { await page.keyboard.press("Escape"); await book.waitFor({ state: "detached", timeout: 5000 }); } };
  const does = {
    async interact(s) { await click(s.target, "right"); await entry(`[data-entry="${VERBS[s.verb]}"]`); },
    exit: (s) => click(s.target),
    // Erst hingehen, dann nehmen: Ein Klick auf den Boden legt den Gegenstand aus der Hand.
    async useItem(s) { await approach(s.target); await page.locator(`[data-inventory-item="${s.item}"]`).click({ button: "right" }); await entry('[data-entry="hold"]'); await click(s.target); },
    async combine(s) { await page.locator(`[data-inventory-item="${s.a}"]`).click({ button: "right" }); await entry('[data-entry="combine"]'); await entry(`[data-item="${s.b}"]`); },
    async craft(s) {
      if (!(await book.count())) await page.locator("[data-testid=recipe-book-button]").click({ timeout: 5000 });
      // Das Buch schlägt neue Rezepte auf. Steht das gesuchte auf einer anderen Seite, führt das Register hin.
      await book.waitFor({ timeout: 5000 });
      if (!(await page.locator(`[data-craft="${s.recipe}"]`).count())) await page.locator(`[data-register="${s.recipe}"]`).click({ timeout: 5000 });
      const { inventory: before } = await state();
      await page.locator(`[data-craft="${s.recipe}"]`).click({ timeout: 5000 });
      if (JSON.stringify((await state()).inventory) === JSON.stringify(before)) throw new Error("„Herstellen“ legt nichts ins Inventar");
    },
    choose: (s) => page.locator(`[data-option="${s.option}"]`).click({ timeout: 5000 }),
    wait: (s) => page.waitForTimeout(s.ms),
  };
  const calm = (s) => s.ended || s.dialog.length > 0 || !(s.busy || s.held || s.approaching || s.player.path.length);
  const inCutscene = () => page.evaluate(() => window.__spiel.inCutscene());
  /** Klickt einmal kurz. Spult das eine Sequenz vor, ist das ein Fehler: Übersprungen wird sie nur durch Halten. */
  const tap = async (label) => {
    if (!(await inCutscene())) return page.mouse.click(960, 1040);
    await page.evaluate(() => { window.__vorgespult = undefined; window.__spiel.game.ctx.host.runtime.events.on("cutsceneEnded", (e) => { if (e.skipped) window.__vorgespult ??= e.cutscene; }); });
    await page.mouse.click(960, 1040);
    await page.waitForTimeout(100);
    const jumped = await page.evaluate(() => window.__vorgespult);
    if (jumped) throw new Error(`${label}: Ein kurzer Klick überspringt die ganze Sequenz „${jumped}“`);
    tapped++;
    if (await inCutscene()) await holdToSkip(page);
  };
  /** Wartet, bis wieder etwas zu tun ist, und klickt Sprechtexte weg. */
  const rest = async (label) => {
    for (const end = Date.now() + STEP_MS; ;) {
      await closeBook();
      const s = await state();
      // Das Buch geht erst ein Bild nach dem Skript von selbst auf.
      if (calm(s)) { await page.waitForTimeout(100); if (await book.count()) continue; return s; }
      if (Date.now() > end) throw new Error(`${label}: kommt nicht zur Ruhe. Stand: ${JSON.stringify(s)}`);
      if (s.speech && !s.held) await tap(label);
      await page.waitForTimeout(60);
    }
  };
  return { does, rest, tapped: () => tapped };
}
