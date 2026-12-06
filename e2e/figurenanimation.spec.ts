// FA-E-12 Figurenanimation: Akzeptanzkriterium „stehen → `idle`, laufen → `walk`, sprechen → `talk`. Die Transforms
// der animierten Teile ändern sich innerhalb von 500 ms.“ Welche Animation läuft, steht in `data-animation` am Akteur.
// Sprechen ohne Text löst hier der DEV-Testzugang aus: `window.__engine.speak(akteur, ms)`. Sprechtext mit `say`
// testet e2e/sprechtext.spec.ts (FA-E-18).
import { expect, test, type Page } from "@playwright/test";
import { clickRoom, engineState, waitForEngine, type RoomPoint } from "./helpers/raum";

type SpeakWindow = { __engine?: { speak(actor: string, durationMs: number): void } };
/** `ms`: Zeit bis zur ersten Änderung, -1 ohne Änderung. `animation`: `data-animation` in diesem Moment. */
type Movement = { ms: number; animation: string | null };

const actor = (page: Page, key: string) => page.locator(`svg[data-room] > g[data-actor="${key}"]`);

/**
 * Misst im Browser je Frame, wann sich das transform eines Teils der sichtbaren Ansicht zum ersten Mal ändert, höchstens
 * 2 s lang. Mit `speakMs` startet die Messung direkt nach `speak`, also ab dem Wechsel des Zustands.
 */
function measureMovement(page: Page, key: string, speakMs?: number): Promise<Movement> {
  return actor(page, key).evaluate(
    (outer, { key, speakMs }) =>
      new Promise<Movement>((resolve) => {
        if (speakMs !== undefined) (window as unknown as SpeakWindow).__engine!.speak(key, speakMs);
        const parts = [...outer.querySelectorAll(`[id^="${key}--view-"]:not([display="none"]) [data-part]`)].filter(
          (p) => p.getAttribute("data-part") !== "anchor",
        );
        const before = parts.map((p) => p.getAttribute("transform"));
        const start = performance.now();
        const frame = () => {
          const ms = performance.now() - start;
          if (parts.some((p, i) => p.getAttribute("transform") !== before[i]))
            return resolve({ ms, animation: outer.getAttribute("data-animation") });
          if (ms > 2000) return resolve({ ms: -1, animation: outer.getAttribute("data-animation") });
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
    { key, speakMs },
  );
}

async function expectMovesWithin500ms(page: Page, key: string, animation: string, speakMs?: number) {
  const moved = await measureMovement(page, key, speakMs);
  expect(moved.animation, `${key}: data-animation beim ersten veränderten Teil`).toBe(animation);
  expect(moved.ms, `${key}: ms bis zur ersten Änderung eines Teils (-1: keine)`).toBeGreaterThanOrEqual(0);
  expect(moved.ms).toBeLessThanOrEqual(500);
}

async function walkAndWait(page: Page, target: RoomPoint) {
  await clickRoom(page, target);
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(actor(page, "player")).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-12: stehend spielt jede Figur idle, die Teile bewegen sich innerhalb von 500 ms", async ({ page }) => {
  for (const key of ["player", "figur-figur-b"]) {
    await expect(actor(page, key)).toHaveAttribute("data-animation", "idle");
    await expectMovesWithin500ms(page, key, "idle");
  }
});

test("FA-E-12: nach Klick auf die Fläche walk, am Ziel wieder idle", async ({ page }) => {
  const player = actor(page, "player");
  await clickRoom(page, { x: 1500, y: 800 });
  await expect(player).toHaveAttribute("data-animation", "walk");
  await expectMovesWithin500ms(page, "player", "walk");
  await expect(actor(page, "figur-figur-b")).toHaveAttribute("data-animation", "idle");

  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  await expect(player).toHaveAttribute("data-animation", "idle");
  await expectMovesWithin500ms(page, "player", "idle");
});

test("FA-E-12: sprechend talk (über den DEV-Testzugang), nach der Dauer wieder idle", async ({ page }) => {
  const player = actor(page, "player");
  await expectMovesWithin500ms(page, "player", "talk", 1500);
  await expect(player).toHaveAttribute("data-animation", "talk");
  await expect(player).toHaveAttribute("data-animation", "idle", { timeout: 5000 });
});

test("FA-E-12: platzierte Figuren sprechen auch, fehlt talk in der Rückansicht, spielt dort idle", async ({ page }) => {
  await expectMovesWithin500ms(page, "figur-figur-b", "talk", 1500);
  await expect(actor(page, "player")).toHaveAttribute("data-animation", "idle");

  await walkAndWait(page, { x: 320, y: 720 });
  await expect(actor(page, "player").locator('[id="player--view-back"]')).toBeVisible();
  await expectMovesWithin500ms(page, "player", "idle", 60_000);
  // Sie spricht weiter: Nach dem Weg nach vorn zeigt sie in der Vorderansicht wieder talk.
  await walkAndWait(page, { x: 320, y: 950 });
  await expect(actor(page, "player").locator('[id="player--view-front"]')).toBeVisible();
  await expect(actor(page, "player")).toHaveAttribute("data-animation", "talk");
});
