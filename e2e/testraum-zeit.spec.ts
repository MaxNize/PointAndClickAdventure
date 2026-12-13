// Zeitsteuerung im Testraum (FA-DEV-20). Akzeptanzkriterium, E2E-Teil: „Positionsänderung der laufenden Figur in 500 ms
// Pause: 0.“ Dazu: In der Pause steht auch die Animation, ein Einzelschritt rückt die Figur um genau einen Frame vor
// und die Animation sichtbar weiter. Exakt geprüft sind Tempo, Pause und Einzelschritt für Kern und Animation im
// Unit-Test (src/engine/dev/testraum/werkzeuge/ansicht/zeit/zeit.test.mjs), das Tempo hier nur grob.
import { expect, test, type Page } from "@playwright/test";
import { anchorOf, distance, waitForEngine } from "./helpers/raum";
import { clickStage, engineErrors, fixtureCharacters, openTestraum, playerActor } from "./helpers/testraum";
import { measuredSpeed, movedFrom, partTransforms, settledTransforms, playerPoint, setPaused, zeitPanel } from "./helpers/testraumZeit";

// Flache Tiefe (Skala überall 1): Ein Frame Laufen ist genau `speed` / 60 Einheiten. Die Figuren des Testinhalts
// laufen mit `speed` 300, also 5 Einheiten je Frame. Das Ziel liegt weit weg auf derselben Höhe, der Weg ist gerade.
const FLAT = "tiefe=600,1,1040,1&at=200,900,right";
const FAR = { x: 1800, y: 900 };
const SPEED = 300;
const FRAME_UNITS = SPEED / 60;

async function startWalking(page: Page, query = "") {
  await openTestraum(page, `figur=${fixtureCharacters()[0]}&${FLAT}${query}`);
  const start = await playerPoint(page);
  await clickStage(page, FAR);
  await movedFrom(page, start);
}

test("FA-DEV-20: Positionsänderung der laufenden Figur in 500 ms Pause: 0, die Animation steht auch", async ({ page }) => {
  await startWalking(page);
  // Die Laufanimation läuft: Ohne Pause ändern sich die Teile.
  const running = await partTransforms(page);
  await expect.poll(() => partTransforms(page)).not.toEqual(running);

  await setPaused(page, true);
  const state = await playerPoint(page);
  const anchor = await anchorOf(page, "player");
  const parts = await partTransforms(page);
  await page.waitForTimeout(500);

  expect(distance(await playerPoint(page), state), "Zustand der Laufzeit").toBe(0);
  expect(distance(await anchorOf(page, "player"), anchor), "gezeigter Anker").toBe(0);
  expect(await partTransforms(page), "Teile der Laufanimation").toEqual(parts);
  expect(distance(state, FAR), "die Figur ist noch unterwegs").toBeGreaterThan(100);

  await setPaused(page, false);
  await movedFrom(page, state);
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-20: ein Einzelschritt bewegt die Figur um genau einen Frame, die Animation läuft mit", async ({ page }) => {
  await startWalking(page);
  await setPaused(page, true);
  const before = await playerPoint(page);
  const parts = await partTransforms(page);

  await page.getByTestId("zeit-schritt").click();
  const after = await movedFrom(page, before);
  expect(distance(after, before), "ein Frame Laufen").toBeCloseTo(FRAME_UNITS, 6);
  // Der Schritt wirkt erst im nächsten Frame der Uhr: warten, bis die Pose über zwei Frames gleich bleibt (#304).
  const stepped = await settledTransforms(page);
  await page.waitForTimeout(300);
  expect(distance(await playerPoint(page), after), "nach dem Schritt steht die Figur wieder").toBe(0);

  // Fünf Schritte per Taste: fünf Frames.
  for (let i = 0; i < 5; i++) await page.keyboard.press(".");
  await expect.poll(async () => distance(await playerPoint(page), after)).toBeCloseTo(5 * FRAME_UNITS, 6);
  // Die Laufanimation geht mit. Nicht nur Anfang und Ende vergleichen: Die Beine schwingen symmetrisch, nach 0,1 s kann
  // dieselbe Pose wiederkehren. Vor, nach einem und nach sechs Frames sind aber nie alle drei gleich.
  const poses = new Set([parts, stepped, await partTransforms(page)].map((p) => JSON.stringify(p)));
  expect(poses.size, "verschiedene Posen der Laufanimation").toBeGreaterThan(1);
  expect(await engineErrors(page)).toEqual([]);
});

test("FA-DEV-20: Einzelschritt nur in der Pause, Leertaste schaltet Pause außerhalb von Eingabefeldern", async ({ page }) => {
  await openTestraum(page);
  await expect(page.getByTestId("zeit-schritt")).toBeDisabled();
  await page.keyboard.press(" ");
  await expect(zeitPanel(page)).toHaveAttribute("data-paused", "true");
  await expect(page.getByTestId("zeit-schritt")).toBeEnabled();
  // Die Pause steht in der URL und übersteht Neuladen: Die Bühne steht, obwohl der Kern keinen Frame bekommt.
  await expect.poll(() => JSON.parse(new URL(page.url()).searchParams.get("w.zeit") ?? "null")).toEqual({ paused: true, tempo: 1 });
  await page.reload();
  await expect(zeitPanel(page)).toHaveAttribute("data-paused", "true");
  await expect(playerActor(page)).toBeVisible();
  await waitForEngine(page);
  // Im Schieberegler gehört die Taste dem Feld.
  const slider = page.getByTestId("zeit-regler");
  await slider.press(" ");
  await expect(zeitPanel(page)).toHaveAttribute("data-paused", "true");
  await slider.evaluate((el) => (el as HTMLElement).blur());
  await page.keyboard.press(" ");
  await expect(zeitPanel(page)).toHaveAttribute("data-paused", "false");
});

test("FA-DEV-20: Tempo-Stufe steht in der URL und gilt beim Öffnen dieser URL, die Figur läuft grob mit diesem Tempo", async ({ page }) => {
  await openTestraum(page);
  await page.getByTestId("zeit-stufe-0.5").click();
  await expect(zeitPanel(page)).toHaveAttribute("data-tempo", "0.5");
  // Die URL schreibt ein Effekt nach dem Rendern: lesen, sobald sie steht.
  const zeitParam = () => new URL(page.url()).searchParams.get("w.zeit");
  await expect.poll(() => JSON.parse(zeitParam() ?? "null")).toEqual({ paused: false, tempo: 0.5 });

  await startWalking(page, `&w.zeit=${encodeURIComponent(zeitParam()!)}`);
  await expect(zeitPanel(page)).toHaveAttribute("data-tempo", "0.5");
  await expect(page.getByTestId("zeit-tempo")).toHaveText("0,5×");
  // Grob, exakt ist der Unit-Test: halbes Tempo, Toleranz ±40 %.
  const speed = await measuredSpeed(page, 600);
  expect(speed / (SPEED * 0.5)).toBeGreaterThan(0.6);
  expect(speed / (SPEED * 0.5)).toBeLessThan(1.4);

  await page.getByTestId("zeit-stufe-1").click();
  await expect(zeitPanel(page)).toHaveAttribute("data-tempo", "1");
  await expect.poll(() => new URL(page.url()).searchParams.has("w.zeit"), "Vorgabe steht nicht in der URL").toBe(false);
});

test("FA-DEV-20: ungültige Einstellung in der URL: Vorgabe, Fehler testraum.zeit-invalid in der Statuszeile", async ({ page }) => {
  await openTestraum(page, `w.zeit=${encodeURIComponent(JSON.stringify({ tempo: 5 }))}`);
  await expect(page.getByTestId("testraum-status")).toHaveAttribute("data-code", "testraum.zeit-invalid");
  await expect(zeitPanel(page)).toHaveAttribute("data-tempo", "1");
  await expect(zeitPanel(page)).toHaveAttribute("data-paused", "false");
  await expect.poll(() => new URL(page.url()).searchParams.has("w.zeit")).toBe(false);
});

test("FA-DEV-20: erzwungene Schleife (FA-DEV-19) läuft in Zeitlupe, steht in der Pause und geht im Einzelschritt weiter", async ({ page }) => {
  // figur-c nickt in der Datei einmal (`loop: false`), das Werkzeug „Animation“ erzwingt die Schleife über die URL.
  const loop = encodeURIComponent(JSON.stringify({ actor: "player", name: "nicken" }));
  const slow = encodeURIComponent(JSON.stringify({ paused: false, tempo: 0.5 }));
  await openTestraum(page, `figur=figur-c&at=960,860,right&w.animation=${loop}&w.zeit=${slow}`);
  await expect(playerActor(page)).toHaveAttribute("data-animation-forced", "nicken");
  await expect(zeitPanel(page)).toHaveAttribute("data-tempo", "0.5");
  // Zeitlupe: Nach 2 × duration Echtzeit (1,2 s) bewegt sich der Kopf noch.
  await page.waitForTimeout(1200);
  const slowPose = await partTransforms(page);
  await expect.poll(() => partTransforms(page)).not.toEqual(slowPose);

  await setPaused(page, true);
  const paused = await partTransforms(page);
  await page.waitForTimeout(500);
  expect(await partTransforms(page), "Pause: die Schleife steht").toEqual(paused);

  // Einzelschritte, bis sich der Kopf sichtbar bewegt (an den Umkehrpunkten ändert ein Frame kaum etwas).
  await expect.poll(async () => (await page.keyboard.press("."), partTransforms(page))).not.toEqual(paused);
  // Der letzte Tastendruck wirkt erst im nächsten Frame der Uhr: Ohne dieses Warten liegt die Lesung mal vor, mal nach
  // dem letzten Schritt, und die Kontrolle 300 ms später sieht einen Frame Unterschied (#304).
  const stepped = await settledTransforms(page);
  await page.waitForTimeout(300);
  expect(await partTransforms(page), "nach den Schritten steht sie wieder").toEqual(stepped);
  await expect(playerActor(page)).toHaveAttribute("data-animation-forced", "nicken");
  expect(await engineErrors(page)).toEqual([]);
});
