// FA-DEV-22 Werte abstimmen, Teil ohne Speichern. Akzeptanzkriterium: „E2E-Test: Doppeltes `speed` ohne Speichern
// verdoppelt den Weg in 1 s, Abweichung höchstens 10 %.“ Dazu: Größe wirkt sofort und übersteht Neuladen, ungültige
// Eingaben und ungültige Einstellungen in der URL (auch `constructor`, `__proto__`) werden nicht übernommen, eine
// Umformatierung durch den Schreibweg wird angekündigt (Lesweg abgefangen). Speichern und Schreibfehler:
// testraum-werte.aendert-inhalt.spec.ts.
// Erwartungen kommen aus den Fixture-Dateien. Gelaufen wird waagerecht, damit die Tiefenskalierung gleich bleibt.
import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { engineState } from "./helpers/raum";
import { actorMotion, clickActor } from "./helpers/einsetzen";
import { guidesQuery, measurePivots, pivotCases } from "./helpers/testraum-hilfslinien";
import { engineErrors, fixtureCharacters, openTestraum, playerActor, STAGE } from "./helpers/testraum";
import {
  animationsFile, characterFile, distanceInOneSecond, readJson, setValue, stillAfter, valueRow, waitUntilStanding, werteParam,
  type AnimationsJson, type CharacterJson,
} from "./helpers/werte";

const ID = fixtureCharacters()[0]!;
const LEFT = { x: 300, y: 860 };
const RIGHT = { x: 1700, y: 860 };

test("FA-DEV-22: der Testinhalt hat eine Figur mit Laufanimation", () => {
  expect(fixtureCharacters().length).toBeGreaterThan(0);
  expect(readJson<AnimationsJson>(animationsFile(ID)).walk?.duration).toBeGreaterThan(0);
});

test("FA-DEV-22: doppeltes speed ohne Speichern verdoppelt den Weg in 1 s (± 10 %)", async ({ page }) => {
  const fileBefore = fs.readFileSync(characterFile(ID), "utf8");
  const { speed } = readJson<CharacterJson>(characterFile(ID));
  await openTestraum(page, `figur=${ID}&at=${LEFT.x},${LEFT.y},right`);
  const epoch = await page.getByTestId("dev-testraum").getAttribute("data-epoch");

  const single = await distanceInOneSecond(page, RIGHT);
  await setValue(page, "speed", String(speed * 2));
  await expect(valueRow(page, "speed")).toHaveAttribute("data-changed", "true");
  await expect.poll(() => werteParam(page)).toEqual({ [ID]: { speed: speed * 2 } });
  await page.evaluate(({ x, y }) => (window as unknown as { __engine: { dispatch(c: unknown): unknown } }).__engine.dispatch({ type: "walkTo", point: [x, y] }), LEFT);
  await waitUntilStanding(page);
  expect((await engineState(page)).player.y, "gleiche Tiefe wie beim ersten Lauf").toBeCloseTo(LEFT.y, 6);
  const double = await distanceInOneSecond(page, RIGHT);

  expect(single, "Weg in 1 s mit speed aus der Datei").toBeGreaterThan(0);
  const ratio = double / single;
  expect(ratio, `Verhältnis ${double.toFixed(1)} / ${single.toFixed(1)}`).toBeGreaterThanOrEqual(1.8);
  expect(ratio, `Verhältnis ${double.toFixed(1)} / ${single.toFixed(1)}`).toBeLessThanOrEqual(2.2);
  await expect(page.getByTestId("dev-testraum"), "gleiche Laufzeit").toHaveAttribute("data-epoch", epoch!);
  expect(fs.readFileSync(characterFile(ID), "utf8"), "ohne Speichern: Datei unverändert").toBe(fileBefore);
});

test("FA-DEV-22: height wirkt sofort, übersteht Neuladen, „Original“ stellt den Wert aus der Datei her", async ({ page }) => {
  const { height } = readJson<CharacterJson>(characterFile(ID));
  await openTestraum(page, `figur=${ID}`);
  const shown = async () => (await playerActor(page).boundingBox())!.height;
  const before = await shown();
  await setValue(page, "height", String(height * 1.5));
  await expect.poll(async () => (await shown()) / before).toBeCloseTo(1.5, 1);
  await expect(page.getByTestId("testraum-werte-ungespeichert")).toHaveAttribute("data-count", "1");
  await expect(valueRow(page, "height").locator("[data-original]")).toHaveAttribute("data-original", String(height));

  await page.reload();
  await expect(playerActor(page)).toBeVisible();
  await expect.poll(async () => (await shown()) / before).toBeCloseTo(1.5, 1);
  await expect(valueRow(page, "height")).toHaveAttribute("data-changed", "true");

  await valueRow(page, "height").getByRole("button", { name: "Original", exact: true }).click();
  await expect.poll(async () => (await shown()) / before).toBeCloseTo(1, 1);
  await expect.poll(() => werteParam(page)).toBeNull();
});

test("FA-DEV-22: duration je Animation aus animations.json, Schrittweite = speed × Skalierung × duration", async ({ page }) => {
  const animations = readJson<AnimationsJson>(animationsFile(ID));
  const { speed } = readJson<CharacterJson>(characterFile(ID));
  await openTestraum(page, `figur=${ID}`);
  const names = Object.keys(animations);
  expect(names.length).toBeGreaterThan(0);
  await expect(page.locator('[data-tool="werte"] [data-field^="duration:"]')).toHaveCount(names.length);
  const step = page.getByTestId("testraum-werte-schritt");
  const length = async () => Number(await step.getAttribute("data-length"));
  const before = await length();
  // Bei gleicher Tiefe: Schrittweite / (speed × duration) ist die Skalierung, für beide Werte gleich.
  await setValue(page, "duration:walk", String(animations.walk!.duration * 2));
  await expect.poll(length).toBeCloseTo(before * 2, 6);
  await setValue(page, "speed", String(speed / 2));
  await expect.poll(length).toBeCloseTo(before, 6);
  await expect.poll(() => werteParam(page)).toEqual({ [ID]: { speed: speed / 2, duration: { walk: animations.walk!.duration * 2 } } });
  await page.getByTestId("testraum-werte").getByRole("button", { name: "Alle auf Original" }).click();
  await expect.poll(() => werteParam(page)).toBeNull();
  await expect.poll(length).toBeCloseTo(before, 6);
});

test("FA-DEV-22: duration wirkt sofort auf der Bühne: idle mit langer Pause hält nach dem letzten Keyframe still", async ({ page }) => {
  const idle = readJson<AnimationsJson>(animationsFile(ID)).idle as unknown as Walk & { duration: number };
  // Ohne Pause im Original (letzter Keyframe = duration) bewegt sich die Figur ständig, mit 10-facher Dauer nicht mehr.
  expect(lastKeyframe(idle), "idle ohne Pause in der Fixture").toBe(idle.duration);
  await openTestraum(page, `figur=${ID}`);
  await expect(playerActor(page)).toHaveAttribute("data-animation", "idle");
  await playerActor(page).evaluate((el) => el.setAttribute("data-werte-alt", ""));
  await setValue(page, "duration:idle", String(idle.duration * 10));
  await expect(page.locator("[data-werte-alt]"), "Szene neu gebaut").toHaveCount(0);
  await expect(playerActor(page)).toHaveAttribute("data-animation", "idle");
  expect(await stillAfter(page, 500, (idle.duration + 1.5) * 1000), "bewegt, dann still").toBeGreaterThan(0);
});

test("FA-DEV-22: ungültige Eingaben und eine ungültige Einstellung in der URL werden nicht übernommen", async ({ page }) => {
  const { speed } = readJson<CharacterJson>(characterFile(ID));
  await openTestraum(page, `figur=${ID}&w.werte=${encodeURIComponent(JSON.stringify({ [ID]: { speed: -1 } }))}`);
  await expect(page.getByTestId("testraum-status")).toHaveAttribute("data-code", "testraum.werte-invalid");
  await expect.poll(() => werteParam(page)).toBeNull();
  await expect(valueRow(page, "speed").locator("input")).toHaveValue(String(speed));

  for (const bad of ["0", "-5", "abc", ""]) {
    const input = valueRow(page, "speed").locator("input");
    await input.fill(bad);
    await input.press("Enter");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByTestId("testraum-werte-ungueltig")).toBeVisible();
    await expect.poll(() => werteParam(page), bad).toBeNull();
  }
  for (const bad of ["0x10", "1e3", "100000"]) { // 100000: über der Obergrenze für speed (LIMITS in logik/werte.ts)
    const input = valueRow(page, "speed").locator("input");
    await input.fill(bad);
    await input.press("Enter");
    await expect(input, bad).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByTestId("testraum-werte").getByRole("button", { name: "Speichern" }), "gesperrt bei ungültiger Eingabe").toBeDisabled();
  }
  await valueRow(page, "speed").locator("input").press("Escape");
  await expect(valueRow(page, "speed")).toHaveAttribute("data-changed", "false");

  // duration kürzer als der letzte Keyframe der Laufanimation: Der Validator meldete animation.keyframes-invalid.
  const walk = readJson<AnimationsJson>(animationsFile(ID)).walk as unknown as Walk;
  expect(lastKeyframe(walk)).toBeGreaterThan(0);
  const duration = valueRow(page, "duration:walk").locator("input");
  await duration.fill(String(lastKeyframe(walk) / 2));
  await duration.press("Enter");
  await expect(duration).toHaveAttribute("aria-invalid", "true");
  await expect.poll(() => werteParam(page)).toBeNull();
});

type Walk = { views: Record<string, { tracks: { keyframes: { t: number }[] }[] }> };
const lastKeyframe = (a: Walk) => Math.max(...Object.values(a.views).flatMap((v) => v.tracks.map((t) => t.keyframes.at(-1)!.t)));

for (const [name, setting] of [
  ["Animation constructor", { [ID]: { duration: { constructor: 1 } } }],
  ["Schlüssel __proto__", "__proto__"],
] as const) {
  test(`FA-DEV-22: URL mit ${name}: nur testraum.werte-invalid, die Seite steht, die Einstellung fällt weg`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    // `__proto__` als Schlüssel lässt sich nicht per Objekt-Literal bauen, nur als JSON-Text.
    const json = setting === "__proto__" ? '{"__proto__":{"speed":600}}' : JSON.stringify(setting);
    await openTestraum(page, `figur=${ID}&w.werte=${encodeURIComponent(json)}`);
    await expect(page.getByTestId("testraum-status")).toHaveAttribute("data-code", "testraum.werte-invalid");
    await expect(playerActor(page)).toBeVisible();
    await expect(page.getByTestId("testraum-werte")).toBeVisible();
    await expect.poll(() => werteParam(page)).toBeNull();
    expect(await engineErrors(page)).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
}

test("FA-DEV-22: Warnung, wenn Speichern eine anders formatierte Datei ganz umformatieren würde", async ({ page }) => {
  // Die Fixtures sind mit 2 Leerzeichen formatiert wie der Schreibweg: keine Warnung.
  await openTestraum(page, `figur=${ID}`);
  await expect(page.getByTestId("testraum-werte-status")).toBeVisible();
  await expect(page.getByTestId("testraum-werte-format")).toHaveCount(0);
  // Kompakt wie die Figuren unter demo/: Der Lesweg (GET) liefert die Datei hier kompakt, geschrieben wird nichts.
  const compact = JSON.stringify(readJson(characterFile(ID)));
  let served = 0;
  await page.route(/\/__dev\/content\?path=.*character\.json/, (route) => {
    if (route.request().method() !== "GET") return route.abort();
    served += 1;
    return route.fulfill({ status: 200, contentType: "application/json", body: compact });
  });
  await page.reload();
  const warning = page.getByTestId("testraum-werte-format");
  await expect(warning).toHaveCount(1);
  await expect(warning).toHaveAttribute("data-file", `content/characters/${ID}/character.json`);
  await expect(warning).toContainText("Speichern formatiert");
  expect(served).toBeGreaterThan(0);
});

const actorOnStage = (page: Page, key: string) => page.locator(`svg[data-room="${STAGE}"] > g[data-actor="${key}"]`);
const heightOf = async (page: Page, key: string) => (await actorOnStage(page, key).boundingBox())!.height;

test("FA-DEV-22: gesetzte Figur anklicken: das Feld zeigt ihre Werte, ein geänderter Wert wirkt nur an ihr", async ({ page }) => {
  const others = fixtureCharacters().filter((id) => id !== ID);
  expect(others.length, "der Testinhalt hat eine zweite Figur").toBeGreaterThan(0);
  // Eine Figur, deren Werte sich von denen der Spielfigur unterscheiden, sonst bewiese die Anzeige nichts.
  const own = readJson<CharacterJson>(characterFile(ID));
  const other = others.find((id) => readJson<CharacterJson>(characterFile(id)).height !== own.height) ?? others[0]!;
  const def = readJson<CharacterJson>(characterFile(other));
  const key = `figur-${other}`;
  await openTestraum(page, `figur=${ID}&p=c:${other}@700,860,front`);
  await expect(page.getByTestId("testraum-werte")).toHaveAttribute("data-character", ID);
  await clickActor(page, key);
  const panel = page.getByTestId("testraum-werte");
  await expect(panel).toHaveAttribute("data-character", other);
  await expect(valueRow(page, "height").locator("[data-original]")).toHaveAttribute("data-original", String(def.height));
  await expect(valueRow(page, "speed").locator("[data-original]")).toHaveAttribute("data-original", String(def.speed));
  const animations = readJson<AnimationsJson>(animationsFile(other));
  await expect(panel.locator('[data-field^="duration:"]')).toHaveCount(Object.keys(animations).length);
  for (const [name, a] of Object.entries(animations))
    await expect(valueRow(page, `duration:${name}`).locator("[data-original]")).toHaveAttribute("data-original", String(a.duration));

  const before = { other: await heightOf(page, key), player: await heightOf(page, "player") };
  await setValue(page, "height", String(def.height * 1.5));
  await expect.poll(async () => (await heightOf(page, key)) / before.other).toBeCloseTo(1.5, 1);
  expect((await heightOf(page, "player")) / before.player, "Spielfigur unverändert").toBeCloseTo(1, 2);
  await expect.poll(() => werteParam(page)).toEqual({ [other]: { height: def.height * 1.5 } });
  expect(await engineErrors(page)).toEqual([]);
});

/** Marke gegen Drehpunkt im DOM in Bildschirmpixeln, Toleranz wie in testraum-hilfslinien.spec.ts. */
const PIVOT_TOLERANCE_PX = 0.5;

test("FA-DEV-22: Wert ändern baut die Szene neu: erzwungene Schleife läuft weiter, Drehpunkt-Marken an der Figur, 0 Fehler", async ({ page }) => {
  const c = pivotCases().find((x) => x.character === ID && x.facing === "right" && x.pivots.length > 0);
  expect(c, "Fall mit Drehpunkten in der Seitenansicht").toBeDefined();
  const animations = readJson<AnimationsJson>(animationsFile(ID)) as unknown as Record<string, { views: Record<string, unknown> }>;
  const name = Object.keys(animations).find((n) => n !== "idle" && animations[n]!.views[c!.view]);
  expect(name, "Animation außer idle in der Ansicht").toBeDefined();
  const { height } = readJson<CharacterJson>(characterFile(ID));
  const loop = `w.animation=${encodeURIComponent(JSON.stringify({ actor: "player", name }))}`;
  await openTestraum(page, `figur=${ID}&at=960,860,${c!.facing}&${loop}&${guidesQuery(["drehpunkte"])}`);
  await expect(playerActor(page)).toHaveAttribute("data-animation-forced", name!);
  await playerActor(page).evaluate((el) => el.setAttribute("data-werte-alt", ""));

  await setValue(page, "height", String(height * 1.2));
  await expect(page.locator("[data-werte-alt]"), "Szene neu gebaut").toHaveCount(0);
  await expect(playerActor(page)).toHaveAttribute("data-animation-forced", name!);
  expect(await actorMotion(page, "player"), "die Schleife läuft weiter").toEqual({ forced: name, animation: name, moving: true });
  const measured = await measurePivots(page, c!);
  expect(measured.map((m) => m.part)).toEqual(c!.pivots.map(([part]) => part));
  for (const m of measured) {
    expect(m.marker, `Marke ${m.part} sichtbar`).not.toBeNull();
    expect(Math.hypot(m.marker!.x - m.dom!.x, m.marker!.y - m.dom!.y), `Marke ${m.part} gegen DOM (px)`).toBeLessThanOrEqual(PIVOT_TOLERANCE_PX);
  }
  await expect(page.getByTestId("testraum-status")).not.toHaveAttribute("data-code", /.+/);
  expect(await engineErrors(page)).toEqual([]);
});
