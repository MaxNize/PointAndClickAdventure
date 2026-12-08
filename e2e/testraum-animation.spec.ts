// Testraum, Werkzeug „Animation auslösen“ (FA-DEV-19). Akzeptanzkriterium: „E2E-Test je Animation in `animations.json`:
// Die am Akteur ablesbare Animation = die gewählte. In Schleife läuft sie nach 2 × `duration` noch, nach „Stopp“ nicht
// mehr.“ Je Testfigur und Animation ein Test, der jede definierte Ansicht über die Knöpfe der Blickrichtung prüft. Die
// Fälle kommen aus den Dateien. Ablesbar ist `data-animation` an der Spielfigur. „Läuft noch“ heißt: `data-animation`
// blieb die ganze Zeit die gewählte und ein Teil bewegt sich danach noch von Frame zu Frame (nur bei Ansichten mit
// Spuren). „Nicht mehr“ heißt: Die erzwungene Schleife ist weg (`data-animation-forced` fehlt) und es läuft wieder,
// was der Zustand vorgibt, hier `idle`.
import { expect, test, type Page } from "@playwright/test";
import { engineState } from "./helpers/raum";
import { clickStage, engineErrors, openTestraum, playerActor, waitForEpoch } from "./helpers/testraum";
import {
  animationCases, animationRow, FACING_OF, fixtureAnimations, playerView, playOnceAndRecord, stillRunningAfter, type View,
} from "./helpers/testraum-animation";

const AT = "960,860";
type EngineWindow = { __engine?: { getState(): { player: { path: unknown[] } } } };

// Die Fälle warten zusammen etwa eine Minute (2 × duration je Ansicht), parallel verteilen sie sich auf die Worker.
test.describe.configure({ mode: "parallel", timeout: 60_000 });

const turn = (page: Page, facing: string) => page.locator(`[data-tool="animation"] [data-facing="${facing}"]`).click();

/** Schleife starten, nach 2 × duration prüfen, stoppen. */
async function loopAndStop(page: Page, name: string, duration: number, view: { view: View; tracks: number }) {
  const player = playerActor(page);
  await animationRow(page, name).getByRole("button", { name: "Schleife" }).click();
  await expect(player).toHaveAttribute("data-animation-forced", name);
  await expect(player).toHaveAttribute("data-animation", name);
  const running = await stillRunningAfter(page, name, 2 * duration, duration);
  expect(running.steady, `${view.view}: data-animation blieb die gewählte`).toBe(true);
  expect(running.animation, `${view.view}: data-animation nach 2 × duration`).toBe(name);
  if (view.tracks > 0) expect(running.ms, `${view.view}: ms bis zur nächsten Bewegung (-1: keine)`).toBeGreaterThanOrEqual(0);

  await page.getByTestId("animation-stopp").click();
  await expect(player).not.toHaveAttribute("data-animation-forced");
  await expect(player).toHaveAttribute("data-animation", "idle");
}

test("FA-DEV-19: die Testfiguren haben Animationen", () => {
  expect(animationCases().length).toBeGreaterThan(0);
});

for (const c of animationCases()) {
  const views = c.views.map((v) => v.view).join(", ");
  test(`FA-DEV-19: ${c.character} ${c.name}: einmal, in Schleife (${views}) nach 2 × duration noch, nach Stopp nicht mehr`, async ({ page }) => {
    const [first] = c.views;
    expect(first, "mindestens eine Ansicht").toBeDefined();
    await openTestraum(page, `figur=${c.character}&at=${AT},${FACING_OF[first!.view]}`);
    await expect(playerActor(page)).toHaveAttribute("data-animation", "idle");

    // Einmal: wie im Spiel über playAnimation, danach wieder der Zustand.
    const seen = await playOnceAndRecord(page, c.name, c.duration);
    expect(seen, "data-animation bei „Einmal“").toEqual(c.name === "idle" ? ["idle"] : ["idle", c.name, "idle"]);

    for (const [i, view] of c.views.entries()) {
      if (i > 0) {
        await turn(page, FACING_OF[view.view]);
        await waitForEpoch(page, i);
      }
      await expect(playerView(page, view.view)).toBeVisible();
      await loopAndStop(page, c.name, c.duration, view);
    }
    expect(await engineErrors(page)).toEqual([]);
  });
}

test("FA-DEV-19: das Feld listet jede Animation der Figur, ohne fehlende Teile", async ({ page }) => {
  const [character] = animationCases().map((c) => c.character);
  await openTestraum(page, `figur=${character}`);
  const names = Object.keys(fixtureAnimations(character!));
  await expect(page.locator("[data-animation-row]")).toHaveCount(names.length);
  for (const name of names) await expect(animationRow(page, name)).toContainText(name);
  await expect(page.getByTestId("animation-fehlende-teile")).toHaveCount(0);
});

test("FA-DEV-19: Blickrichtung über das Setup, die Schleife übersteht den Wechsel und das Neuladen", async ({ page }) => {
  // Eine Animation mit side, aber ohne back (z. B. talk von figur-a): So läuft auch der Rückfall auf idle.
  const c = animationCases().find((x) => x.views.some((v) => v.view === "side") && !x.views.some((v) => v.view === "back"));
  expect(c, "Testfigur mit einer Animation in side, aber ohne back").toBeDefined();
  await openTestraum(page, `figur=${c!.character}&at=${AT},right`);
  const player = playerActor(page);
  await animationRow(page, c!.name).getByRole("button", { name: "Schleife" }).click();
  await expect(player).toHaveAttribute("data-animation", c!.name);

  const facings = [["back", "back"], ["front", "front"], ["left", "side"]] as const;
  for (const [i, [facing, view]] of facings.entries()) {
    await turn(page, facing);
    await waitForEpoch(page, i + 1);
    await expect(playerView(page, view)).toBeVisible();
    expect(new URL(page.url()).searchParams.get("at")).toBe(`${AT},${facing}`);
    await expect(player).toHaveAttribute("data-animation-forced", c!.name);
    // In back fehlt die Animation: Die Figur spielt dort idle, die Schleife bleibt erzwungen.
    await expect(player).toHaveAttribute("data-animation", view === "back" ? "idle" : c!.name);
  }

  expect(JSON.parse(new URL(page.url()).searchParams.get("w.animation")!)).toEqual({ actor: "player", name: c!.name });
  await page.reload();
  await waitForEpoch(page, 0);
  await expect(player).toHaveAttribute("data-animation-forced", c!.name);
  await expect(player).toHaveAttribute("data-animation", c!.name);
  await page.getByTestId("animation-stopp").click();
  await expect(player).not.toHaveAttribute("data-animation-forced");
  expect(new URL(page.url()).searchParams.has("w.animation")).toBe(false);
});

test("FA-DEV-19: die Schleife geht beim Laufen vor walk und übersteht den Ansichtswechsel ohne neue Laufzeit", async ({ page }) => {
  const c = animationCases().find((x) => x.name !== "walk" && x.name !== "idle" && ["side", "front"].every((v) => x.views.some((w) => w.view === v)));
  expect(c, "Testfigur mit einer Animation außer idle und walk in side und front").toBeDefined();
  await openTestraum(page, `figur=${c!.character}&at=960,620,right`);
  const player = playerActor(page);
  await animationRow(page, c!.name).getByRole("button", { name: "Schleife" }).click();
  await expect(player).toHaveAttribute("data-animation", c!.name);

  // Nach unten laufen: Die Ansicht wechselt auf front, der Zustand ist walk, es bleibt dieselbe Laufzeit.
  await clickStage(page, { x: 960, y: 1040 });
  await expect(playerView(page, "front")).toBeVisible();
  const during = await page.evaluate(() => ({
    path: (window as unknown as EngineWindow).__engine!.getState().player.path.length,
    animation: document.querySelector('svg[data-room] > g[data-actor="player"]')!.getAttribute("data-animation"),
  }));
  expect(during.path, "läuft noch").toBeGreaterThan(0);
  expect(during.animation, "erzwungen vor walk").toBe(c!.name);
  await expect(page.getByTestId("dev-testraum")).toHaveAttribute("data-epoch", "0");
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  await expect(player).toHaveAttribute("data-animation", c!.name);
});

test("FA-DEV-19: Sprechen zeigt talk und endet nach der Dauer", async ({ page }) => {
  const c = animationCases().find((x) => x.name === "talk" && x.views.some((v) => v.view === "front"));
  expect(c, "Testfigur mit talk in der Vorderansicht").toBeDefined();
  await openTestraum(page, `figur=${c!.character}&at=${AT},front`);
  const player = playerActor(page);
  await page.getByTestId("animation-sprechen").click();
  await expect(player).toHaveAttribute("data-animation", "talk");
  await expect(player).toHaveAttribute("data-animation", "idle", { timeout: 6000 });

  // Während einer Schleife verdeckte sie talk: Der Knopf ist gesperrt, bis „Stopp“.
  await animationRow(page, "idle").getByRole("button", { name: "Schleife" }).click();
  await expect(page.getByTestId("animation-sprechen")).toBeDisabled();
  await page.getByTestId("animation-stopp").click();
  await expect(page.getByTestId("animation-sprechen")).toBeEnabled();
});

test("FA-DEV-19: unbekannte Animation in der Schleife: Hinweis im Feld, es läuft der Zustand", async ({ page }) => {
  await openTestraum(page, `w.animation=${encodeURIComponent('{"actor":"player","name":"gibt-es-nicht"}')}`);
  const status = page.getByTestId("animation-schleife");
  await expect(status).toHaveAttribute("data-state", "missing");
  await expect(status).toContainText("Animation fehlt");
  await expect(playerActor(page)).not.toHaveAttribute("data-animation-forced");
  await expect(playerActor(page)).toHaveAttribute("data-animation", "idle");
  await expect(page.getByTestId("animation-sprechen")).toBeEnabled();
  // Stopp räumt die Einstellung weg.
  await page.getByTestId("animation-stopp").click();
  await expect(status).toHaveAttribute("data-state", "none");
});

test("FA-DEV-19: ungültige Einstellung in der URL fällt weg und wird gemeldet", async ({ page }) => {
  await openTestraum(page, `w.animation=${encodeURIComponent('{"actor":"player"}')}`);
  await expect(page.getByTestId("testraum-status")).toHaveAttribute("data-code", "testraum.animation-invalid");
  await expect.poll(() => new URL(page.url()).searchParams.has("w.animation")).toBe(false);
  await expect(playerActor(page)).not.toHaveAttribute("data-animation-forced");
});
