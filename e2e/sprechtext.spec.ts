// FA-E-18 Sprechtext: Akzeptanzkriterium „Textblase liegt oberhalb der Figur, Anzeigedauer nach Formel aus `game.json`
// ± 100 ms.“ Den Sprechtext startet der DEV-Testzugang mit dem Effekt `say`, wie eine Aktion im Spiel. Die Dauer wird im
// Browser gemessen: vom Aufruf bis die Blase verschwindet, ohne Polling von Playwright.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { clickRoom, engineState, waitForEngine } from "./helpers/raum";

const game = JSON.parse(readFileSync("e2e/fixtures/content/game.json", "utf8")) as { text: { minMs: number; msPerChar: number } };
/** Sprechdauer = max(`text.minMs`, Zeichenzahl × `text.msPerChar`) (Asset-Vertrag: Spiel). */
const durationOf = (text: string) => Math.max(game.text.minMs, [...text].length * game.text.msPerChar);

type Box = { left: number; right: number; top: number; bottom: number };
type Result = { ok: boolean };
/** Stand direkt nach `runEffects` und die gemessene Anzeigedauer (`ms`, -1: Blase nach 20 s noch da). */
type SpeechRun = {
  result: Result; hidden: boolean; text: string | null; speaker: string | null; animation: string | null;
  bubble: Box; figure: Box; room: Box; ms: number;
};
type EffectWindow = { __engine?: { runEffects(effects: unknown): Result } };

const bubble = (page: Page) => page.getByTestId("speech-bubble");
const actor = (page: Page, key: string) => page.locator(`svg[data-room] > g[data-actor="${key}"]`);

/** Startet `effects` und misst, bis die Blase verschwindet. `actor`: Schlüssel der Figur, deren Box gemessen wird. */
function runAndMeasure(page: Page, effects: unknown[], actorKey: string): Promise<SpeechRun> {
  return page.evaluate(
    ({ effects, actorKey }) =>
      new Promise<SpeechRun>((resolve) => {
        const el = document.querySelector<HTMLElement>('[data-testid="speech-bubble"]')!;
        const figure = document.querySelector(`svg[data-room] > g[data-actor="${actorKey}"]`)!;
        const room = document.querySelector("svg[data-room]")!;
        const box = (r: DOMRect): Box => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
        const start = performance.now();
        const result = (window as unknown as EffectWindow).__engine!.runEffects(effects);
        const snap = {
          result, hidden: el.hasAttribute("hidden"), text: el.textContent, speaker: el.getAttribute("data-speech-actor"),
          animation: figure.getAttribute("data-animation"),
          bubble: box(el.getBoundingClientRect()), figure: box(figure.getBoundingClientRect()), room: box(room.getBoundingClientRect()),
        };
        const done = (ms: number) => {
          observer.disconnect();
          resolve({ ...snap, ms });
        };
        const observer = new MutationObserver(() => el.hasAttribute("hidden") && done(performance.now() - start));
        observer.observe(el, { attributes: true, attributeFilter: ["hidden"] });
        setTimeout(() => done(-1), 20_000);
      }),
    { effects, actorKey },
  );
}

function expectAbove(run: SpeechRun) {
  expect(run.bubble.bottom, "Unterkante der Blase über der Oberkante der Figur").toBeLessThanOrEqual(run.figure.top);
  const center = (run.figure.left + run.figure.right) / 2;
  expect(run.bubble.left, "Blase steht über der Figur").toBeLessThanOrEqual(center);
  expect(run.bubble.right).toBeGreaterThanOrEqual(center);
  expect(run.bubble.left, "Blase bleibt im Raum").toBeGreaterThanOrEqual(run.room.left);
  expect(run.bubble.right).toBeLessThanOrEqual(run.room.right);
  expect(run.bubble.top).toBeGreaterThanOrEqual(run.room.top);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(actor(page, "player")).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-18: Textblase über der Spielfigur, Text stimmt, Figur spielt talk, Anzeigedauer nach Formel ± 100 ms", async ({ page }) => {
  const text = "Das ist ein Satz, der länger dauert als die Mindestdauer.";
  expect(durationOf(text), "Text über der Mindestdauer, damit msPerChar zählt").toBeGreaterThan(game.text.minMs);
  const run = await runAndMeasure(page, [{ type: "say", text }], "player");
  expect(run.result).toEqual({ ok: true });
  expect(run.hidden).toBe(false);
  expect(run.text).toBe(text);
  expect(run.speaker).toBe("player");
  expect(run.animation).toBe("talk");
  expectAbove(run);
  expect(run.ms, "Blase nach 20 s noch da").toBeGreaterThan(0);
  expect(Math.abs(run.ms - durationOf(text)), `gemessen ${Math.round(run.ms)} ms, Formel ${durationOf(text)} ms`).toBeLessThanOrEqual(100);
  await expect(actor(page, "player")).toHaveAttribute("data-animation", "idle");
});

test("FA-E-18: platzierte Figur spricht mit speaker, die Blase steht über ihr, Mindestdauer ± 100 ms", async ({ page }) => {
  const text = "Hallo.";
  const run = await runAndMeasure(page, [{ type: "say", speaker: "figur-b", text }], "figur-figur-b");
  expect(run.result).toEqual({ ok: true });
  expect(run.text).toBe(text);
  expect(run.speaker).toBe("figur-figur-b");
  expect(run.animation).toBe("talk");
  expectAbove(run);
  expect(Math.abs(run.ms - game.text.minMs), `gemessen ${Math.round(run.ms)} ms`).toBeLessThanOrEqual(100);
  await expect(actor(page, "player")).toHaveAttribute("data-animation", "idle");
});

test("FA-E-18: Linksklick während des Sprechtexts überspringt ihn sofort, die Liste läuft weiter, die Figur bleibt stehen", async ({ page }) => {
  const before = await engineState(page);
  await page.evaluate(() =>
    (window as unknown as EffectWindow).__engine!.runEffects([
      { type: "say", text: "Ein langer Satz, den man überspringen möchte, weil er so lange dauert." },
      { type: "setFlag", flag: "e2e-nach-say" },
    ]),
  );
  await expect(bubble(page)).toBeVisible();
  await expect(actor(page, "player")).toHaveAttribute("data-animation", "talk");
  await clickRoom(page, { x: 1500, y: 800 });
  await expect(bubble(page)).toBeHidden({ timeout: 500 });
  const after = await engineState(page);
  expect(after.flags).toContain("e2e-nach-say");
  expect(after.player).toEqual(before.player);
  await expect(actor(page, "player")).toHaveAttribute("data-animation", "idle");
});

test("FA-E-18: die Blase folgt der laufenden Spielfigur und bleibt über ihr", async ({ page }) => {
  await clickRoom(page, { x: 1500, y: 800 });
  await expect(actor(page, "player")).toHaveAttribute("data-animation", "walk");
  const samples = await page.evaluate(async () => {
    const el = document.querySelector<HTMLElement>('[data-testid="speech-bubble"]')!;
    const figure = document.querySelector('svg[data-room] > g[data-actor="player"]')!;
    const sample = () => {
      const b = el.getBoundingClientRect();
      const f = figure.getBoundingClientRect();
      return { hidden: el.hasAttribute("hidden"), bubble: { left: b.left, right: b.right, top: b.top, bottom: b.bottom }, figure: { left: f.left, right: f.right, top: f.top, bottom: f.bottom } };
    };
    (window as unknown as EffectWindow).__engine!.runEffects([{ type: "say", text: "Ich gehe mal rüber." }]);
    const first = sample();
    await new Promise((r) => setTimeout(r, 500));
    return [first, sample()];
  });
  for (const [i, s] of samples.entries()) {
    expect(s.hidden, `Probe ${i}: Blase sichtbar`).toBe(false);
    const center = (s.figure.left + s.figure.right) / 2;
    expect(s.bubble.bottom, `Probe ${i}: über der Figur`).toBeLessThanOrEqual(s.figure.top);
    expect(s.bubble.left).toBeLessThanOrEqual(center);
    expect(s.bubble.right).toBeGreaterThanOrEqual(center);
  }
  const shift = (samples[1]!.bubble.left + samples[1]!.bubble.right - samples[0]!.bubble.left - samples[0]!.bubble.right) / 2;
  expect(shift, "Blase ist mit der Figur nach rechts gewandert").toBeGreaterThan(20);
});
