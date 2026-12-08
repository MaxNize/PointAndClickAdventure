// Helfer der E2E-Tests zur Zeitsteuerung des Testraums (FA-DEV-20): Pause setzen, Einzelschritt, Animation ablesen.
// Keine Spec-Datei, damit Playwright hier keine Tests sucht. Gemeinsame Testraum-Helfer: helpers/testraum.ts.
import { expect, type Page } from "@playwright/test";
import { engineState, type RoomPoint } from "./raum";
import { playerActor } from "./testraum";

type EngineWindow = { __engine?: { getState(): { player: RoomPoint } } };

/** Feld „Zeit“ in der Seitenleiste mit `data-paused` und `data-tempo`. */
export const zeitPanel = (page: Page) => page.getByTestId("testraum-zeit");

/** Pause bzw. Weiter per Knopf, wartet, bis das Feld den Zustand zeigt (die Uhr liest ihn ab dem nächsten Frame). */
export async function setPaused(page: Page, paused: boolean): Promise<void> {
  if ((await zeitPanel(page).getAttribute("data-paused")) !== String(paused)) await page.getByTestId("zeit-pause").click();
  await expect(zeitPanel(page)).toHaveAttribute("data-paused", String(paused));
}

/** `transform` jedes Teils (`data-part`) der Spielfigur: daran ist die laufende Animation abzulesen. */
export const partTransforms = (page: Page) =>
  playerActor(page).locator("[data-part]").evaluateAll((els) => els.map((el) => el.getAttribute("transform") ?? ""));

/**
 * Pose der Spielfigur, sobald sie über zwei Frames gleich bleibt. Ein Einzelschritt wirkt erst im nächsten Frame der Uhr:
 * Wer direkt nach dem Tastendruck liest, liest sonst mal vor und mal nach dem Schritt (#304).
 */
export async function settledTransforms(page: Page): Promise<string[]> {
  const twoFrames = () => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  let pose = await partTransforms(page);
  await expect
    .poll(async () => {
      const before = pose;
      await twoFrames();
      pose = await partTransforms(page);
      return pose.join("|") === before.join("|");
    }, { message: "Pose bleibt über zwei Frames gleich" })
    .toBe(true);
  return pose;
}

/**
 * Weg der Spielfigur je Echtzeit über `ms` Millisekunden, gemessen im Browser (Raumeinheiten je Sekunde). Grob: Der
 * Zeitraum endet nicht genau an einem Frame.
 */
export const measuredSpeed = (page: Page, ms: number) =>
  page.evaluate(async (wait) => {
    const engine = (window as unknown as EngineWindow).__engine!;
    const [a, t0] = [engine.getState().player, performance.now()];
    await new Promise((r) => setTimeout(r, wait));
    const [b, t1] = [engine.getState().player, performance.now()];
    return (Math.hypot(b.x - a.x, b.y - a.y) * 1000) / (t1 - t0);
  }, ms);

/** Fußpunkt der Spielfigur laut Zustand der Laufzeit. */
export async function playerPoint(page: Page): Promise<RoomPoint> {
  const { player } = await engineState(page);
  return { x: player.x, y: player.y };
}

/** Wartet, bis die Spielfigur nicht mehr bei `from` steht, und liefert den neuen Fußpunkt. */
export async function movedFrom(page: Page, from: RoomPoint): Promise<RoomPoint> {
  await expect.poll(async () => (await playerPoint(page)).x !== from.x || (await playerPoint(page)).y !== from.y).toBe(true);
  return playerPoint(page);
}
