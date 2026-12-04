// FA-E-05 Hotspots: „Ein Rechtsklick auf jedes `hotspot-`-Element des Testraums öffnet das Kontextmenü genau dieses
// Hotspots.“ FA-E-06 Kontextmenü: „je Interaktionsziel im Testraum: Einträge = „Ansehen“ + definierte Verben +
// Gegenstands-Eintrag bei nichtleerem Inventar. Auswahl eines Eintrags führt dessen Effekte aus.“
// Die erwarteten Einträge liest der Test selbst aus room.json, die Beschriftungen stehen im Asset-Vertrag (Aktionen).
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { distance, engineState, waitForEngine } from "./helpers/raum";

const FIXTURES = fileURLToPath(new URL("fixtures/content/", import.meta.url));
const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(`${FIXTURES}${file}`, "utf8")) as T;

type Position = { x: number; y: number };
type Verbs = Record<string, unknown>;
type Room = {
  hotspots: Record<string, { name: string; walkTo: Position; verbs: Verbs }>;
  characters: { character: string; walkTo: Position; visibleIf?: unknown; verbs: Verbs }[];
  items: { item: string; walkTo: Position; verbs?: Verbs }[];
};
const room = readJson<Room>("rooms/testraum/room.json");

const LABELS: Record<string, string> = { look: "Ansehen", take: "Nehmen", use: "Benutzen", open: "Öffnen", talk: "Reden" };
/** „Ansehen“ immer, dann die definierten Verben in der Reihenfolge des Vertrags. */
const verbLabels = (verbs: Verbs) => Object.keys(LABELS).filter((v) => v === "look" || v in verbs).map((v) => LABELS[v]!);

type Target = { id: string; title: string; walkTo: Position; labels: string[]; itemLabel: string; locate: (page: Page) => Locator };
const actor = (key: string) => (page: Page) => page.locator(`svg[data-room] > g[data-actor="${key}"]`);
const hotspot = (id: string) => (page: Page) => page.locator(`svg[data-room] g#hotspots [id="${id}"]`);

const TARGETS: Target[] = [
  ...Object.entries(room.hotspots).map(([id, h]) => ({
    id, title: h.name, walkTo: h.walkTo, labels: verbLabels(h.verbs), itemLabel: "Gegenstand benutzen …",
    locate: hotspot(id),
  })),
  // Figuren mit `visibleIf` sind beim Start nicht im Raum (FA-E-04).
  ...room.characters.filter((c) => c.visibleIf === undefined).map((c) => ({
    id: c.character, title: readJson<{ name: string }>(`characters/${c.character}/character.json`).name, walkTo: c.walkTo,
    labels: verbLabels(c.verbs), itemLabel: "Geben …", locate: actor(`figur-${c.character}`),
  })),
  // Gegenstände ohne eigene `verbs`: Ansehen und Nehmen (Asset-Vertrag: Raum). Titel bis zum Schema für item.json: die ID.
  ...room.items.map((i) => ({
    id: i.item, title: i.item, walkTo: i.walkTo, labels: verbLabels(i.verbs ?? { take: [] }), itemLabel: "Gegenstand benutzen …",
    locate: actor(`gegenstand-${i.item}`),
  })),
];

type Result = { ok: boolean };
type EngineWindow = { __engine: { runEffects(effects: unknown): Result } };
const runEffects = (page: Page, effects: unknown) =>
  page.evaluate((list) => (window as unknown as EngineWindow).__engine.runEffects(list), effects);

const menu = (page: Page) => page.getByTestId("context-menu");
const entries = (page: Page) => menu(page).getByRole("menuitem");

/**
 * Klick mit der Maus auf die Mitte des Ziels. Was dort getroffen wird, entscheidet der Hit-Test im Browser.
 * `locator.click` lief bei Figur B in einen Timeout, vermutlich weil `idle` sie bewegt und Playwright auf ein ruhiges
 * Element wartet.
 */
async function clickTarget(page: Page, target: Target, button: "left" | "right") {
  const box = (await target.locate(page).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button });
}

async function openMenu(page: Page, target: Target) {
  await clickTarget(page, target, "right");
  await expect(menu(page)).toBeVisible();
}

/** Wartet, bis die Spielfigur steht, und liefert den Zustand. */
async function whenStill(page: Page) {
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  return engineState(page);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-05: Rechtsklick auf jedes hotspot-Element öffnet das Kontextmenü genau dieses Hotspots", async ({ page }) => {
  const ids = await page.locator('svg[data-room] [id^="hotspot-"]').evaluateAll((els) => els.map((e) => e.id));
  expect(ids.length).toBeGreaterThan(0);
  expect(ids.sort()).toEqual(Object.keys(room.hotspots).sort());
  for (const id of ids) {
    await page.locator(`svg[data-room] [id="${id}"]`).click({ button: "right" });
    await expect(menu(page), id).toHaveAttribute("data-target", id);
    await expect(menu(page).locator(".context-menu-title")).toHaveText(room.hotspots[id]!.name);
    await expect(menu(page)).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
  }
});

test("FA-E-06: Einträge je Interaktionsziel = Ansehen + definierte Verben, mit Inventar + Gegenstands-Eintrag", async ({ page }) => {
  expect(TARGETS.map((t) => t.id)).toEqual(expect.arrayContaining(["hotspot-kiste", "figur-b", "kugel"]));
  for (const target of TARGETS) {
    await openMenu(page, target);
    await expect(menu(page), target.id).toHaveAttribute("data-target", target.id);
    await expect(menu(page).locator(".context-menu-title")).toHaveText(target.title);
    await expect(entries(page)).toHaveText(target.labels);
    await page.keyboard.press("Escape");
  }
  expect(await runEffects(page, [{ type: "addItem", item: "e2e-wuerfel" }])).toEqual({ ok: true });
  for (const target of TARGETS) {
    await openMenu(page, target);
    await expect(entries(page), target.id).toHaveText([...target.labels, target.itemLabel]);
    await page.keyboard.press("Escape");
  }
});

test("FA-E-06: Auswahl „Öffnen“ an der Kiste: Spielfigur läuft zum walkTo-Punkt, dann laufen die Effekte (kiste-offen)", async ({ page }) => {
  const kiste = TARGETS.find((t) => t.id === "hotspot-kiste")!;
  await openMenu(page, kiste);
  await entries(page).filter({ hasText: "Öffnen" }).click();
  await expect(menu(page)).toHaveCount(0);
  expect((await engineState(page)).flags, "erst hinlaufen").not.toContain("kiste-offen");
  const end = await whenStill(page);
  expect(distance(end.player, kiste.walkTo)).toBeLessThanOrEqual(2);
  await expect.poll(async () => (await engineState(page)).flags).toContain("kiste-offen");
  await expect(page.locator('svg[data-room] [data-part="deckel-auf"]')).toBeVisible();
});

test("FA-E-06: Auswahl „Ansehen“ an Figur B schickt interact: Spielfigur läuft zu deren walkTo-Punkt", async ({ page }) => {
  const figur = TARGETS.find((t) => t.id === "figur-b")!;
  const before = await engineState(page);
  await openMenu(page, figur);
  await entries(page).filter({ hasText: "Ansehen" }).click();
  await expect(menu(page)).toHaveCount(0);
  const end = await whenStill(page);
  expect(distance(end.player, figur.walkTo)).toBeLessThanOrEqual(2);
  expect({ flags: end.flags, inventory: end.inventory }).toEqual({ flags: before.flags, inventory: before.inventory });
});

test("FA-E-06: Gegenstands-Eintrag schließt nur das Menü (Anwenden folgt mit FA-E-14)", async ({ page }) => {
  await runEffects(page, [{ type: "addItem", item: "e2e-wuerfel" }]);
  const before = await engineState(page);
  await openMenu(page, TARGETS.find((t) => t.id === "kugel")!);
  await entries(page).filter({ hasText: "Gegenstand benutzen …" }).click();
  await expect(menu(page)).toHaveCount(0);
  expect(await engineState(page)).toEqual(before);
});

test("FA-E-06: Menü schließt bei Klick daneben, ohne dass die Figur losläuft; Rechtsklick ins Leere zeigt kein Menü", async ({ page }) => {
  const prevented = await page.evaluate(() => {
    const seen: boolean[] = [];
    window.addEventListener("contextmenu", (e) => seen.push(e.defaultPrevented));
    (window as unknown as { __seen: boolean[] }).__seen = seen;
    return seen;
  });
  expect(prevented).toEqual([]);
  await openMenu(page, TARGETS.find((t) => t.id === "hotspot-kiste")!);
  const before = await engineState(page);
  await page.locator("svg[data-room]").click({ position: { x: 20, y: 20 } });
  await expect(menu(page)).toHaveCount(0);
  expect((await engineState(page)).player).toEqual(before.player);

  await page.locator("svg[data-room]").click({ button: "right", position: { x: 20, y: 20 } });
  await expect(menu(page)).toHaveCount(0);
  const seen = await page.evaluate(() => (window as unknown as { __seen: boolean[] }).__seen);
  expect(seen, "Browser-Menü unterdrückt").toEqual([true, true]);
});

test("FA-E-05: Linksklick auf ein Interaktionsziel lässt die Spielfigur zu dessen walkTo-Punkt laufen", async ({ page }) => {
  const kugel = TARGETS.find((t) => t.id === "kugel")!;
  await clickTarget(page, kugel, "left");
  const end = await whenStill(page);
  expect(distance(end.player, kugel.walkTo)).toBeLessThanOrEqual(2);
});
