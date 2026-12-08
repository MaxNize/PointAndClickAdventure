// FA-E-20 Zwischensequenz im Browser: Die Testsequenz `test-sequenz` (e2e/fixtures/content/cutscenes) lässt Figur B
// laufen, sich nach vorn drehen, „Fertig.“ sagen, wartet und setzt dann das Flag `sequenz-gesehen`. Gestartet wird sie
// über den DEV-Testzugang wie eine Aktion im Spiel. Ein Klick während der Sequenz schickt `skip`: Der Zustand ist sofort
// der nach vollständigem Ablauf. `basislinie-sequenz` lässt Figur B über die Basislinie von `layer-mid-block` laufen
// (FA-E-02).
import { expect, test, type Page } from "@playwright/test";
import { anchorOf, clickRoom, distance, engineState, waitForEngine } from "./helpers/raum";

type Result = { ok: boolean; error?: { code: string } };
type EngineWindow = { __engine?: { runEffects(effects: unknown): Result; dispatch(command: unknown): Result } };

const B = "figur-figur-b";
const PLACED = { x: 1400, y: 980 };
const TARGET = { x: 1000, y: 950 };

const actor = (page: Page, key: string) => page.locator(`svg[data-room] > g[data-actor="${key}"]`);
const bubble = (page: Page) => page.getByTestId("speech-bubble");

function startCutscene(page: Page): Promise<Result> {
  return page.evaluate(() => (window as unknown as EngineWindow).__engine!.runEffects([{ type: "startCutscene", cutscene: "test-sequenz" }]));
}

function dispatch(page: Page, command: unknown): Promise<Result> {
  return page.evaluate((c) => (window as unknown as EngineWindow).__engine!.dispatch(c), command);
}

/** Endzustand nach vollständigem Ablauf: Figur B am Ziel mit Blick nach vorn, Flag gesetzt, kein Text, Spielfigur am Spawn. */
async function expectEndState(page: Page) {
  await expect.poll(async () => (await engineState(page)).flags).toContain("sequenz-gesehen");
  await expect(bubble(page)).toBeHidden();
  expect(distance(await anchorOf(page, B), TARGET), "Figur B steht am Ziel").toBeLessThan(2);
  await expect(actor(page, B).locator(`[id="${B}--view-front"]`)).toBeVisible();
  const { player } = await engineState(page);
  expect([player.x, player.y, player.path], "der Klick hat die Spielfigur nicht bewegt").toEqual([300, 950, []]);
  expect(await dispatch(page, { type: "walkTo", point: [400, 900] }), "nach der Sequenz wieder Befehle").toEqual({ ok: true });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(actor(page, "player")).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-20: Sequenz läuft ohne Eingabe, Figur B läuft sichtbar und spricht, Befehle werden verworfen, Klick überspringt", async ({ page }) => {
  expect(await startCutscene(page)).toEqual({ ok: true });
  await expect(actor(page, B)).toHaveAttribute("data-animation", "walk");
  expect(await dispatch(page, { type: "walkTo", point: [400, 900] })).toMatchObject({ ok: false, error: { code: "command.busy" } });
  await expect.poll(async () => (await anchorOf(page, B)).x, { message: "Figur B bewegt sich nach links" }).toBeLessThan(PLACED.x - 50);

  await expect(bubble(page)).toBeVisible({ timeout: 5000 });
  await expect(bubble(page)).toHaveText("Fertig.");
  await expect(bubble(page)).toHaveAttribute("data-speech-actor", B);
  const box = (await bubble(page).boundingBox())!;
  const figure = (await actor(page, B).boundingBox())!;
  const center = figure.x + figure.width / 2;
  expect(box.x <= center && center <= box.x + box.width, "Blase über der gelaufenen Figur B").toBe(true);
  expect((await engineState(page)).flags, "Flag erst am Ende").not.toContain("sequenz-gesehen");

  await clickRoom(page, { x: 1600, y: 800 });
  await expectEndState(page);
});

test("FA-E-20: Klick, während Figur B noch läuft, stellt sofort den Endzustand her", async ({ page }) => {
  expect(await startCutscene(page)).toEqual({ ok: true });
  await expect(actor(page, B)).toHaveAttribute("data-animation", "walk");
  await clickRoom(page, { x: 1600, y: 800 });
  await expectEndState(page);
  await expect(actor(page, B)).toHaveAttribute("data-animation", "idle");
});

test("FA-E-20: Rechtsklick während der Sequenz öffnet kein Kontextmenü, sondern überspringt", async ({ page }) => {
  expect(await startCutscene(page)).toEqual({ ok: true });
  const figure = (await actor(page, B).boundingBox())!; // Figur B läuft: Maus statt click(), das auf Stillstand wartet
  await page.mouse.click(figure.x + figure.width / 2, figure.y + figure.height / 2, { button: "right" });
  await expect(page.getByTestId("context-menu")).toHaveCount(0);
  await expectEndState(page);
});

test("FA-E-20: playAnimation spielt die benannte Animation an der Figur und kehrt danach zu idle zurück", async ({ page }) => {
  const result = await page.evaluate(() =>
    (window as unknown as EngineWindow).__engine!.runEffects([{ type: "playAnimation", character: "figur-b", animation: "talk" }]),
  );
  expect(result).toEqual({ ok: true });
  await expect(actor(page, B)).toHaveAttribute("data-animation", "talk");
  await expect(actor(page, B)).toHaveAttribute("data-animation", "idle");
});

test("FA-E-20: Ausgang betritt einen Raum, dessen onEnter eine Sequenz startet, die Textblase erscheint im neuen Raum", async ({ page }) => {
  // Der Auslöser im onEnter des Nebenraums hängt an einem Flag, das nur dieser Test setzt (über eine kleine Sequenz).
  expect(await page.evaluate(() =>
    (window as unknown as EngineWindow).__engine!.runEffects([{ type: "startCutscene", cutscene: "nebenraum-vorbereiten" }]),
  )).toEqual({ ok: true });
  const exit = (await page.locator('svg[data-room="testraum"] g#hotspots [id="hotspot-ausgang"]').boundingBox())!;
  await page.mouse.click(exit.x + exit.width / 2, exit.y + exit.height / 2);
  await expect(page.locator('svg[data-room="nebenraum"]')).toBeVisible({ timeout: 15_000 });
  await expect(bubble(page)).toBeVisible();
  await expect(bubble(page)).toHaveText("Hier war ich noch nie.");
  await expect(bubble(page)).toHaveAttribute("data-speech-actor", "player");
  const head = (await page.locator('svg[data-room="nebenraum"] > g[data-actor="player"]').boundingBox())!;
  const box = (await bubble(page).boundingBox())!;
  expect(box.y + box.height, "Blase über der Spielfigur im Nebenraum").toBeLessThanOrEqual(head.y + 1);
  expect(await dispatch(page, { type: "walkTo", point: [800, 900] })).toMatchObject({ ok: false, error: { code: "command.busy" } });

  await clickRoom(page, { x: 1200, y: 950 });
  await expect.poll(async () => (await engineState(page)).flags).toContain("nebenraum-sequenz-gesehen");
  await expect(bubble(page)).toBeHidden();
  const state = await engineState(page);
  expect([state.room, state.player.x, state.player.y, state.player.path], "Klick hat übersprungen, nicht gelaufen").toEqual(["nebenraum", 400, 900, []]);
});

test("FA-E-20: Sequenzstart schließt das Inventar-Menü und legt den Gegenstand aus der Hand zurück, der Klick überspringt", async ({ page }) => {
  const kugel = page.locator('[data-inventory-item="kugel"]');
  const menu = page.getByTestId("context-menu");
  expect(await page.evaluate(() => (window as unknown as EngineWindow).__engine!.runEffects([{ type: "addItem", item: "kugel" }]))).toEqual({ ok: true });
  await kugel.click({ button: "right" });
  await expect(menu).toHaveAttribute("data-target", "kugel");
  expect(await startCutscene(page)).toEqual({ ok: true });
  await expect(menu, "Sequenzstart schließt das Inventar-Menü").toHaveCount(0);
  await clickRoom(page, { x: 1600, y: 800 });
  await expectEndState(page);

  await kugel.click({ button: "right" });
  await menu.getByRole("menuitem").filter({ hasText: "Benutzen mit …" }).click();
  await expect(kugel).toHaveAttribute("data-held", "true");
  expect(await startCutscene(page)).toEqual({ ok: true });
  await expect(kugel, "Sequenzstart legt zurück").not.toHaveAttribute("data-held");
  await kugel.click({ button: "right" });
  await expect(menu, "Rechtsklick ins Inventar in der Sequenz: kein Menü, sondern skip").toHaveCount(0);
  await expect(bubble(page)).toBeHidden();
  expect(await dispatch(page, { type: "walkTo", point: [400, 900] }), "Sequenz übersprungen, Befehle wieder frei").toEqual({ ok: true });
  expect((await engineState(page)).inventory).toEqual({ kugel: 1 });
});

// FA-E-02 mit FA-E-20: Figur B läuft von (1400, 980) nach (1000, 850), über die Spielfigur (950) und die Basislinie 900
// von layer-mid-block. Danach liegt sie im DOM vor beiden, egal ob die Sequenz durchläuft oder übersprungen wird.
const drawOrderOf = (page: Page) =>
  page.locator("svg[data-room] > g").evaluateAll((gs) => gs.map((g) => g.id || g.getAttribute("data-actor")));
// Die Hocker des Testraums (y 770 bis 790, FA-E-28) liegen vor der Kugel und kreuzen den Weg von Figur B nicht.
const PROPS = ["prop-2", "prop-0", "prop-1"];
const BEFORE = ["layer-background", "hotspots", "layer-mid-saeule", ...PROPS, "gegenstand-kugel", "layer-mid-block", "player", B, "layer-foreground"];
const AFTER = ["layer-background", "hotspots", "layer-mid-saeule", ...PROPS, "gegenstand-kugel", B, "layer-mid-block", "player", "layer-foreground"];

function startBaselineCutscene(page: Page): Promise<Result> {
  return page.evaluate(() =>
    (window as unknown as EngineWindow).__engine!.runEffects([{ type: "startCutscene", cutscene: "basislinie-sequenz" }]),
  );
}

test("FA-E-02, FA-E-20: Nebenfigur läuft in der Sequenz über eine Basislinie und wandert im DOM mit", async ({ page }) => {
  expect(await drawOrderOf(page)).toEqual(BEFORE);
  expect(await startBaselineCutscene(page)).toEqual({ ok: true });
  await expect.poll(async () => (await engineState(page)).flags, { timeout: 15_000 }).toContain("basislinie-sequenz-gesehen");
  expect(await drawOrderOf(page)).toEqual(AFTER);
  expect(distance(await anchorOf(page, B), { x: 1000, y: 850 }), "Figur B steht am Ziel").toBeLessThan(2);
});

test("FA-E-02, FA-E-20: skip, während die Nebenfigur noch vor der Basislinie läuft, setzt sie auch im DOM ans Ziel", async ({ page }) => {
  // Starten, zwei Frames laufen lassen, Reihenfolge lesen und überspringen in einem Schritt der Seite: Figur B
  // erreicht die Basislinie der Spielfigur (950) schon nach etwa 0,4 s, ein Umweg über Playwright wäre zu langsam.
  const before = await page.evaluate(async (key) => {
    const engine = (window as unknown as EngineWindow).__engine!;
    const started = engine.runEffects([{ type: "startCutscene", cutscene: "basislinie-sequenz" }]);
    for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r));
    const g = document.querySelector(`svg[data-room] > g[data-actor="${key}"]`)!;
    const order = [...document.querySelectorAll("svg[data-room] > g")].map((e) => e.id || e.getAttribute("data-actor"));
    const walking = g.getAttribute("data-animation");
    return { started, order, walking, skipped: engine.dispatch({ type: "skip" }) };
  }, B);
  expect(before).toEqual({ started: { ok: true }, order: BEFORE, walking: "walk", skipped: { ok: true } });
  await expect.poll(async () => (await engineState(page)).flags).toContain("basislinie-sequenz-gesehen");
  expect(await drawOrderOf(page)).toEqual(AFTER);
  expect(distance(await anchorOf(page, B), { x: 1000, y: 850 }), "Figur B steht am Ziel").toBeLessThan(2);
});
