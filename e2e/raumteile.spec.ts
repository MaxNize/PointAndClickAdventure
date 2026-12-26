// FA-E-23 Raumteile: Akzeptanzkriterium „Nach Setzen des Flags wechselt die Anzeige innerhalb von 100 ms, angezeigte
// Teile mit nicht erfüllter Bedingung: 0.“ Der Testraum hat `deckel-zu` (not kiste-offen) und `deckel-auf` (kiste-offen).
// Die Bedingungen liest der Test selbst aus room.json und wertet sie gegen die Flags aus `window.__engine` aus.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { engineState, waitForEngine } from "./helpers/raum";

const FLAG = "kiste-offen";
const ROOM_JSON = fileURLToPath(new URL("fixtures/content/rooms/testraum/room.json", import.meta.url));

type Condition = { flag: string } | { hasItem: string } | { not: Condition } | { all: Condition[] } | { any: Condition[] } | { atLeast: { count: number; of: Condition[] } };
type State = { flags: string[]; inventory: Record<string, number> };

const parts = (JSON.parse(fs.readFileSync(ROOM_JSON, "utf8")) as { parts: Record<string, { visibleIf: Condition }> }).parts;

function holds(c: Condition, s: State): boolean {
  if ("flag" in c) return s.flags.includes(c.flag);
  if ("hasItem" in c) return (s.inventory[c.hasItem] ?? 0) > 0;
  if ("not" in c) return !holds(c.not, s);
  if ("all" in c) return c.all.every((x) => holds(x, s));
  if ("any" in c) return c.any.some((x) => holds(x, s));
  return c.atLeast.of.filter((x) => holds(x, s)).length >= c.atLeast.count;
}

// „Angezeigt“ heißt hier wie bei Playwright `toBeVisible`: Das Teil hat einen nicht leeren Umriss. Ein Teil mit
// `display: none` hat keinen. `checkVisibility()` meldet solche SVG-Gruppen in Chromium als sichtbar.

/** Angezeigte Raumteile mit Eintrag in `parts` (ohne Teile eingebetteter Figuren), nach Name. */
async function shownParts(page: Page): Promise<string[]> {
  const shown = await page.locator("svg[data-room] > g:not([data-actor]) [data-part]").evaluateAll((els) =>
    els
      .filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0)
      .map((el) => el.getAttribute("data-part")!),
  );
  return shown.filter((name) => name in parts);
}

/** Angezeigte Teile, deren Bedingung beim aktuellen Zustand nicht erfüllt ist. */
async function shownButUnmet(page: Page): Promise<string[]> {
  const state = await engineState(page);
  return (await shownParts(page)).filter((name) => !holds(parts[name]!.visibleIf, state));
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] [data-part="deckel-zu"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-23: nach setFlag wechselt die Anzeige innerhalb von 100 ms, angezeigte Teile mit nicht erfüllter Bedingung: 0", async ({ page }) => {
  expect(Object.keys(parts).sort()).toEqual(["deckel-auf", "deckel-zu"]);
  expect((await engineState(page)).flags).not.toContain(FLAG);
  expect(await shownParts(page)).toContain("deckel-zu");
  expect(await shownParts(page)).not.toContain("deckel-auf");
  expect(await shownButUnmet(page)).toEqual([]);

  // Im Browser gemessen: vom Aufruf bis die Anzeige gewechselt hat, ohne den Weg zwischen Test und Browser.
  const ms = await page.evaluate(async (flag) => {
    const shown = (name: string) => {
      const box = document.querySelector(`svg[data-room] [data-part="${name}"]`)!.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    };
    const switched = () => shown("deckel-auf") && !shown("deckel-zu");
    const engine = (window as unknown as { __engine: { setFlag(flag: string): void } }).__engine;
    const t0 = performance.now();
    engine.setFlag(flag);
    while (!switched() && performance.now() - t0 < 1000) await new Promise((r) => requestAnimationFrame(r));
    return switched() ? performance.now() - t0 : Infinity;
  }, FLAG);
  expect(ms, `Wechsel nach ${ms} ms`).toBeLessThanOrEqual(100);

  expect((await engineState(page)).flags).toContain(FLAG);
  expect(await shownParts(page)).toEqual(["deckel-auf"]);
  expect(await shownButUnmet(page)).toEqual([]);
});

test("FA-E-23: nach Löschen des Flags ist wieder nur das Teil mit erfüllter Bedingung angezeigt", async ({ page }) => {
  await page.evaluate((flag) => {
    const engine = (window as unknown as { __engine: { setFlag(flag: string, on?: boolean): void } }).__engine;
    engine.setFlag(flag);
    engine.setFlag(flag, false);
  }, FLAG);
  expect(await shownParts(page)).toEqual(["deckel-zu"]);
  expect(await shownButUnmet(page)).toEqual([]);
});
