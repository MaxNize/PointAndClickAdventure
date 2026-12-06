// FA-E-24 Raumanimation: Akzeptanzkriterium „E2E-Test: Transform oder Deckkraft jedes animierten Teils ändert sich
// innerhalb von 500 ms. Ausgeblendete Teile: 0 laufende Animationen.“ Die animierten Teile liest der Test aus room.json
// des Testraums: `lampe` ist immer sichtbar, `deckel-zu` nur ohne Flag `kiste-offen` (FA-E-23). Eine laufende Animation
// trägt `data-animation` am Teil. Ob sie wirklich läuft, misst der Test an `transform` und `opacity` des Teils.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { waitForEngine } from "./helpers/raum";

const FLAG = "kiste-offen";
const BUDGET_MS = 500;
const ROOM_JSON = fileURLToPath(new URL("fixtures/content/rooms/testraum/room.json", import.meta.url));

type RoomJson = { parts: Record<string, unknown>; animations: { part: string }[] };
const room = JSON.parse(fs.readFileSync(ROOM_JSON, "utf8")) as RoomJson;
const animated = [...new Set(room.animations.map((a) => a.part))];

/** Raumteil (nicht in einer Figur) mit dem Namen `part`. */
const partSelector = (part: string) => `svg[data-room] > g:not([data-actor]) [data-part="${part}"]`;

/** Animierte Teile mit `data-animation`, ob sichtbar oder nicht. */
async function running(page: Page): Promise<string[]> {
  const names = await page.locator("svg[data-room] > g:not([data-actor]) [data-part][data-animation]").evaluateAll((els) =>
    els.map((el) => el.getAttribute("data-part")!),
  );
  return names.sort();
}

/** Ausgeblendete Teile (`display: none`, FA-E-23) mit `data-animation`. */
async function runningButHidden(page: Page): Promise<string[]> {
  return page
    .locator("svg[data-room] > g:not([data-actor]) [data-part][data-animation]")
    .evaluateAll((els) => els.filter((el) => (el as SVGElement).style.display === "none").map((el) => el.getAttribute("data-part")!));
}

/**
 * Im Browser gemessen: Millisekunden bis sich `transform` oder `opacity` des Teils zum ersten Mal ändert, längstens
 * `waitMs`. `Infinity`, wenn sich nichts ändert.
 */
async function msUntilChange(page: Page, part: string, waitMs: number): Promise<number> {
  return page.locator(partSelector(part)).evaluate(async (el, waitMs) => {
    const look = () => `${el.getAttribute("transform")}|${el.getAttribute("opacity")}`;
    const first = look();
    const t0 = performance.now();
    while (performance.now() - t0 < waitMs) {
      await new Promise((r) => requestAnimationFrame(r));
      if (look() !== first) return performance.now() - t0;
    }
    return Infinity;
  }, waitMs);
}

/** `transform` und `opacity` des Teils wie im Raum-SVG der Testinhalte: dort setzen die Deckel keines von beiden. */
async function restPose(page: Page, part: string) {
  return page.locator(partSelector(part)).evaluate((el) => ({ transform: el.getAttribute("transform"), opacity: el.getAttribute("opacity") }));
}

async function setFlag(page: Page, on: boolean) {
  await page.evaluate(([flag, on]) => {
    const engine = (window as unknown as { __engine: { setFlag(flag: string, on?: boolean): void } }).__engine;
    engine.setFlag(flag as string, on as boolean);
  }, [FLAG, on] as const);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] [data-part="lampe"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-24: Transform oder Deckkraft jedes animierten sichtbaren Teils ändert sich innerhalb von 500 ms", async ({ page }) => {
  expect([...animated].sort()).toEqual(["deckel-zu", "lampe"]);
  expect(await runningButHidden(page)).toEqual([]);
  expect(Object.keys(room.parts)).not.toContain("lampe");
  await expect.poll(() => running(page)).toEqual(["deckel-zu", "lampe"]);
  for (const part of animated) {
    const ms = await msUntilChange(page, part, 1000);
    expect(ms, `${part}: erste Änderung nach ${ms} ms`).toBeLessThanOrEqual(BUDGET_MS);
  }
});

test("FA-E-24: ausgeblendete Teile: 0 laufende Animationen, nach Wiedereinblenden läuft die Animation wieder", async ({ page }) => {
  await setFlag(page, true);
  await expect.poll(() => running(page)).toEqual(["lampe"]);
  expect(await runningButHidden(page)).toEqual([]);
  // Gestoppt heißt: Ruhepose und keine Änderung mehr, nicht nur kein Attribut.
  expect(await restPose(page, "deckel-zu")).toEqual({ transform: null, opacity: null });
  expect(await msUntilChange(page, "deckel-zu", BUDGET_MS)).toBe(Infinity);
  expect(await msUntilChange(page, "lampe", 1000)).toBeLessThanOrEqual(BUDGET_MS);

  await setFlag(page, false);
  await expect.poll(() => running(page)).toEqual(["deckel-zu", "lampe"]);
  expect(await runningButHidden(page)).toEqual([]);
  const ms = await msUntilChange(page, "deckel-zu", 1000);
  expect(ms, `deckel-zu: erste Änderung nach ${ms} ms`).toBeLessThanOrEqual(BUDGET_MS);
});
