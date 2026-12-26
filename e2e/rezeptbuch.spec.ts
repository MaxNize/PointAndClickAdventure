// Rezeptbuch im Browser (FA-G-01, FA-G-03, FA-G-05, FA-G-15): herstellen, zweiter Meilenstein, alle Rezepte frei, nur mit der
// Tastatur, jeder Weg hinaus, Laden und längste erlaubte Texte. Meilensteine setzen die Sequenzen `rezepte-erste` (Trank auf
// Seite 1) und `rezepte-zweite` (Leim und Wundersalbe auf Seite 2 und 3).
import { readdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { engineState, waitForEngine } from "./helpers/raum";

type EngineWindow = { __engine?: { runEffects(effects: unknown): { ok: boolean }; getRecording(): { atRest: boolean } } };
type Content = { id: string; type?: string; name: string; summary: string; result: string };

const CONTENT = "e2e/fixtures/content";
const read = (file: string) => JSON.parse(readFileSync(`${CONTENT}/${file}`, "utf8")) as Content;
const RECIPES = readdirSync(`${CONTENT}/recipes`).map((file) => read(`recipes/${file}`));

const run = (page: Page, effects: unknown) => page.evaluate((list) => (window as unknown as EngineWindow).__engine!.runEffects(list), effects);
/** Spielt die Sequenz ganz ab: Solange sie läuft, bleibt das Buch zu. */
async function milestone(page: Page, which: "erste" | "zweite") {
  await run(page, [{ type: "startCutscene", cutscene: `rezepte-${which}` }]);
  await page.waitForFunction(() => (window as unknown as EngineWindow).__engine!.getRecording().atRest);
}
const book = (page: Page) => page.getByTestId("recipe-book");
const button = (page: Page) => page.getByTestId("recipe-book-button");
const sheet = (page: Page, nr: number) => book(page).locator(`.recipe-page[data-page="${nr}"]`);

/** Beide Meilensteine, das Buch ist zu. */
async function allUnlocked(page: Page) {
  await milestone(page, "erste");
  await expect(book(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await milestone(page, "zweite");
  await expect(page.getByTestId("recipe-book-news")).toHaveText("Neue Rezepte: Leim, Wundersalbe nach Meister");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await waitForEngine(page);
});

test("FA-G-01: ohne Rezept kein Buch, danach öffnet es sich von selbst, „Herstellen“ legt den Trank ins Inventar", async ({ page }) => {
  await expect(button(page)).toHaveCount(0);
  await page.keyboard.press("r");
  await expect(book(page)).toHaveCount(0);

  await milestone(page, "erste");
  await expect(book(page)).toBeVisible();
  await page.keyboard.press("Enter"); // galt noch dem Spiel davor
  expect((await engineState(page)).inventory).toEqual({});

  await expect(sheet(page, 1).locator("[data-held]")).toHaveText("noch nicht im Inventar");
  await book(page).getByRole("button", { name: "Trank herstellen" }).click();
  await expect(page.locator('[data-inventory-item="trank"]')).toHaveCount(1);
  await expect(sheet(page, 1).locator("[data-held]")).toHaveText("1 im Inventar");
  await expect(page.getByTestId("recipe-book-status")).toHaveText("Trank hergestellt, 1 im Inventar.");
  expect((await engineState(page)).inventory).toEqual({ trank: 1 });
});

test("FA-G-03: der zweite Meilenstein bringt seine Rezepte dazu, das erste bleibt auf seiner Seite, vorher ist dort nichts zu sehen", async ({ page }) => {
  await milestone(page, "erste");
  await expect(sheet(page, 1)).toHaveAttribute("data-recipe", "trank");
  // Seite 2 gehört dem gesperrten Leim und verrät nichts davon.
  await expect(sheet(page, 2)).toHaveText("2");
  await expect(book(page).getByRole("button", { name: "Weiterblättern" })).toBeHidden();
  await expect(page.getByTestId("recipe-register")).toHaveCount(0);
  await page.keyboard.press("Escape");

  await milestone(page, "zweite");
  await expect(button(page)).toHaveAttribute("data-news", "2");
  await expect(book(page)).toHaveCount(0);
  await button(page).click();
  await expect(sheet(page, 1)).toHaveAttribute("data-recipe", "trank");
  await expect(sheet(page, 2)).toHaveAttribute("data-recipe", "leim");
  // Das Register kommt mit der zweiten Doppelseite. Leim liegt schon auf, bleibt aber neu, bis man weiterblättert.
  const register = page.getByTestId("recipe-register"), star = (id: string) => register.locator(`[data-register="${id}"] [data-star]`);
  await expect(register.getByRole("button")).toHaveCount(3);
  await expect(sheet(page, 2).locator("[data-star]")).toHaveCount(1);
  await expect(star("leim")).toHaveCount(1);
  await register.locator('[data-register="salbe"]').click();
  await expect(sheet(page, 3)).toHaveAttribute("data-recipe", "salbe");
  await expect(star("leim")).toHaveCount(0);
  await expect(star("salbe")).toHaveCount(1);
  await register.locator('[data-register="trank"]').click();
  await expect(register.locator("[data-star]")).toHaveCount(0);
  await book(page).getByRole("button", { name: "Weiterblättern" }).click();
  await expect(sheet(page, 3)).toHaveAttribute("data-recipe", "salbe");
  await expect(sheet(page, 4)).toHaveText("4");
});

test("FA-G-05, FA-G-15: alle Rezepte frei: 0 Questgegenstände, 0 Rezepte ohne ihre Wirkung", async ({ page }) => {
  await allUnlocked(page);
  await button(page).click();
  const shown: string[] = [];
  for (let spread = 0; spread < Math.ceil(RECIPES.length / 2); spread++) {
    if (spread) await page.keyboard.press("ArrowRight");
    await expect(sheet(page, spread * 2 + 1)).toBeVisible();
    for (const one of await book(page).locator("[data-recipe]").all()) {
      const id = (await one.getAttribute("data-recipe"))!, own = RECIPES.find((r) => r.id === id)!;
      await expect(one).toContainText(own.summary);
      expect(read(`items/${own.result}/item.json`).type).not.toBe("quest");
      shown.push(id);
    }
  }
  expect(shown.sort()).toEqual(RECIPES.map((r) => r.id).sort());
});

test("FA-G-01: nur mit der Tastatur öffnen, herstellen, blättern und schließen, der Fokus kehrt zurück", async ({ page }) => {
  await allUnlocked(page);
  await button(page).focus();
  await page.keyboard.press("r");
  await expect(book(page).getByRole("button", { name: "Trank herstellen" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(book(page).getByRole("button", { name: "Leim herstellen" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await expect(book(page).getByRole("button", { name: "Wundersalbe nach Meister herstellen" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await engineState(page)).inventory).toEqual({ trank: 1, leim: 1, salbe: 1 });
  await page.keyboard.press("ArrowLeft");
  await expect(book(page).getByRole("button", { name: "Trank herstellen" })).toBeFocused();
  await page.keyboard.press("r");
  await expect(book(page)).toHaveCount(0);
  await expect(button(page)).toBeFocused();
});

test("FA-G-03: jeder Weg hinaus schließt das Buch: R, Esc, Knopf, Klick daneben, Rechtsklick und Raumwechsel", async ({ page }) => {
  await allUnlocked(page);
  const ways: (() => Promise<unknown>)[] = [
    () => page.keyboard.press("r"),
    () => page.keyboard.press("Escape"),
    () => book(page).getByRole("button", { name: "Rezeptbuch schließen" }).click(),
    () => page.mouse.click(10, 400),
    () => book(page).locator(".recipe-page").first().click({ button: "right" }),
    () => run(page, [{ type: "changeRoom", room: "nebenraum", spawn: "von-testraum" }]),
  ];
  for (const leave of ways) {
    await button(page).click();
    await expect(book(page)).toBeVisible();
    await leave();
    await expect(book(page)).toHaveCount(0);
  }
});

test("FA-G-03: nach dem Laden sind die Rezepte da, nichts springt auf und nichts ist neu", async ({ page }) => {
  await allUnlocked(page);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("save-feedback")).toHaveText("Gespeichert.");
  await page.reload();
  await waitForEngine(page);
  await expect(button(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Laden" }).click();
  await expect(button(page)).toBeVisible();
  await expect(book(page)).toHaveCount(0);
  await expect(button(page)).not.toHaveAttribute("data-news");
  await page.keyboard.press("r");
  await expect(sheet(page, 2)).toHaveAttribute("data-recipe", "leim");
});

for (const [width, height, pages] of [[1920, 1080, 2], [1280, 720, 2], [700, 900, 1]] as const)
  test(`FA-G-03: die längsten erlaubten Texte passen bei ${width} × ${height} auf die Seite, kleinste Schrift mindestens 14 Bildpunkte`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await allUnlocked(page);
    await button(page).click();
    await page.keyboard.press("ArrowRight");
    await expect(sheet(page, 3)).toBeVisible();
    await expect(book(page).locator(".recipe-page")).toHaveCount(pages);
    const problems = await sheet(page, 3).evaluate((el) => {
      const outer = el.getBoundingClientRect(), found: string[] = [];
      for (const part of el.querySelectorAll<HTMLElement>(":scope > :not(svg, [data-star])")) {
        const box = part.getBoundingClientRect();
        if (part.scrollHeight > part.clientHeight + 1 || part.scrollWidth > part.clientWidth + 1) found.push(`${part.className} läuft über`);
        if (box.left < outer.left || box.right > outer.right || box.bottom > outer.bottom) found.push(`${part.className} ragt hinaus`);
        if (parseFloat(getComputedStyle(part).fontSize) < 13.9) found.push(`${part.className} zu klein`);
      }
      return found;
    });
    expect(problems).toEqual([]);
    const register = await page.getByTestId("recipe-register").getByRole("button").evaluateAll((all) => all.map((one) => {
      const box = one.getBoundingClientRect(), cover = document.querySelector(".recipe-book__pages")!.getBoundingClientRect();
      return { size: parseFloat(getComputedStyle(one).fontSize) >= 13.9, free: box.left >= 0 && box.right < cover.left && one.scrollWidth <= one.clientWidth + 1 };
    }));
    expect(register).toEqual(RECIPES.map(() => ({ size: true, free: true })));
  });

/** Rechtsklick auf die Kiste, das Kontextmenü des Raums geht auf. */
async function openMenu(page: Page) {
  const box = (await page.locator('svg[data-room] g#hotspots [id="hotspot-kiste"]').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
  await expect(page.getByTestId("context-menu")).toBeVisible();
}

test("FA-G-01: bei offenem Kontextmenü bleibt das Buch zu, danach gilt schon der erste Klick auf „Herstellen“", async ({ page }) => {
  await allUnlocked(page);
  await openMenu(page);
  await page.keyboard.press("r");
  await expect(book(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("context-menu")).toHaveCount(0);
  await page.keyboard.press("r");
  await book(page).getByRole("button", { name: "Trank herstellen" }).click();
  await expect.poll(async () => (await engineState(page)).inventory).toEqual({ trank: 1 });
});

test("FA-G-01: eine gehaltene Eingabetaste stellt einmal her, Esc schließt nur das Buch, der Gegenstand bleibt in der Hand", async ({ page }) => {
  await allUnlocked(page);
  await page.keyboard.press("r");
  await expect(book(page).getByRole("button", { name: "Trank herstellen" })).toBeFocused();
  for (let i = 0; i < 4; i++) await page.keyboard.down("Enter"); // ab dem zweiten Mal als Wiederholung
  await page.keyboard.up("Enter");
  expect((await engineState(page)).inventory).toEqual({ trank: 1 });
  await page.keyboard.press("Escape");

  const held = page.locator('[data-inventory-item="trank"][data-held]');
  await page.locator('[data-inventory-item="trank"]').click({ button: "right" });
  await page.getByTestId("context-menu").getByText("Benutzen mit …").click();
  await expect(held).toHaveCount(1);
  await page.keyboard.press("r");
  await expect(book(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(book(page)).toHaveCount(0);
  await expect(held).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(held).toHaveCount(0);
});
