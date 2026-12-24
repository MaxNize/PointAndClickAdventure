// FA-DEV-10 Koordinaten setzen: „E2E-Test, zwei Fälle: (1) Polygonpunkt im Raum-Overlay verschieben, speichern →
// `room.json` enthält die neue Koordinate. (2) Drehpunkt in der Figuren-Vorschau verschieben, speichern → `pivots` in
// `character.json` enthält ihn. Je Fall: Validator 0 Fehler, geänderte Dateien außerhalb von `content/`: 0.“
// Inhaltsordner im E2E-Lauf ist e2e/fixtures/content (CONTENT_DIR), „außerhalb von content/“ heißt „außerhalb dieses
// Ordners“. Die Spec überschreibt Dateien darin und läuft deshalb nach allen anderen Specs (*.aendert-inhalt.spec.ts,
// playwright.config.ts). Im `finally` stellt jeder Test den Originaltext wieder her.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readJson, readJsonWhenComplete } from "./helpers/werte";

type Pt = [number, number];
const REPO = fileURLToPath(new URL("..", import.meta.url));
const CONTENT = "e2e/fixtures/content/";
const ROOM_FILE = fileURLToPath(new URL("fixtures/content/rooms/testraum/room.json", import.meta.url));
const CHARACTER_FILE = fileURLToPath(new URL("fixtures/content/characters/figur-a/character.json", import.meta.url));

/** Zeilen von `git status --porcelain`, einzelne Dateien statt Ordner. */
const gitStatus = () =>
  execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: REPO, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);

/** Pfad aus einer Porcelain-Zeile, bei Umbenennungen der neue. */
const pathOf = (line: string) => line.slice(3).split(" -> ").pop()!.replace(/^"|"$/g, "");

/** Validator 0 Fehler und keine geänderte Datei außerhalb des Inhaltsordners, gemessen gegen `before`. */
function expectValidAndInside(before: string[]) {
  const v = spawnSync(process.execPath, ["tools/content/validate.mjs", CONTENT], { cwd: REPO, encoding: "utf8" });
  expect(v.stderr, "Validator-Funde").toBe("");
  expect(v.status, "Exit-Code des Validators").toBe(0);
  expect(v.stdout).toMatch(/ 0 Fehler/);
  const after = gitStatus();
  const changed = [...after.filter((l) => !before.includes(l)), ...before.filter((l) => !after.includes(l))];
  expect(changed.map(pathOf).filter((p) => !p.startsWith(CONTENT)), "geänderte Dateien außerhalb").toEqual([]);
}

/** Bildschirmpunkte zu Punkten im Koordinatensystem von `svg` (dessen viewBox). */
const toScreen = (svg: Locator, points: Pt[]) =>
  svg.evaluate((el, pts) => {
    const m = (el as SVGSVGElement).getScreenCTM()!;
    return pts.map(([x, y]) => {
      const p = new DOMPoint(x, y).matrixTransform(m);
      return [p.x, p.y] as [number, number];
    });
  }, points);

async function drag(page: Page, from: Pt, to: Pt) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 5 });
  await page.mouse.up();
}

/** Führt `body` aus und stellt `file` danach wieder her. Steht `dirty` schon in der Datei, scheitert er laut. */
async function withRestore(file: string, dirty: (text: string) => boolean, body: () => Promise<void>) {
  const original = fs.readFileSync(file, "utf8");
  if (dirty(original)) throw new Error(`e2e.fixture_dirty: ${file} ist noch verändert, „git checkout“ ausführen`);
  try {
    await body();
  } finally {
    fs.writeFileSync(file, original);
  }
}

// Fall 1: linke obere Ecke von [100, 700] nach außen ziehen. Die Fläche wächst, alle Punkte bleiben darin
// (sonst room.point-outside-walkable).
const CORNER: Pt = [60, 660];
type Room = { walkable: { outer: Pt[] } };

test("FA-DEV-10: Polygonpunkt im Raum-Overlay verschieben und speichern → room.json enthält die Koordinate", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  const dirty = (t: string) => JSON.stringify((JSON.parse(t) as Room).walkable.outer[0]) === JSON.stringify(CORNER);
  await withRestore(ROOM_FILE, dirty, async () => {
    await page.goto("/");
    await expect(page.locator('svg[data-room="testraum"]')).toBeVisible();
    await expect(page.getByTestId("room-overlay")).toHaveCount(0);

    await page.getByTestId("room-overlay-toggle").click();
    const overlay = page.getByTestId("room-overlay");
    const corner = overlay.locator('circle[data-ring="0"][data-index="0"]');
    await expect(corner).toHaveAttribute("cx", "100");
    const [from, to] = await toScreen(overlay, [[100, 700], CORNER]);
    await drag(page, from!, to!);
    await expect(corner).toHaveAttribute("cx", String(CORNER[0]));
    await expect(corner).toHaveAttribute("cy", String(CORNER[1]));

    const before = gitStatus();
    // Im Panel suchen: Unten rechts steht auch der Knopf „Speichern“ für den Spielstand (FA-E-21).
    await page.getByTestId("room-overlay-panel").getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("room-overlay-status")).toHaveText(/^Gespeichert: content\/rooms\/testraum\/room\.json/);
    await expect.poll(() => readJsonWhenComplete<Room>(ROOM_FILE)?.walkable.outer[0]).toEqual(CORNER);
    expectValidAndInside(before);
    expect(pageErrors).toEqual([]);
  });
});

// Fall 2: Drehpunkt von `kopf` (steckt in `koerper`) in der Seitenansicht von figur-a ziehen. `koerper` bekommt im
// DOM der Bühne ein zusätzliches transform: Der Drehpunkt steht im Koordinatensystem des Elternelements, die
// Rückrechnung muss diese Verschiebung abziehen.
const PARENT_SHIFT: Pt = [10, 20];
const GRIP_TARGET: Pt = [120, 140];
const PIVOT: Pt = [GRIP_TARGET[0] - PARENT_SHIFT[0], GRIP_TARGET[1] - PARENT_SHIFT[1]];
type Character = { pivots: Record<string, Record<string, Pt>> };

test("FA-DEV-10: Drehpunkt in der Figuren-Vorschau verschieben und speichern → pivots in character.json enthält ihn", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  const dirty = (t: string) => JSON.stringify((JSON.parse(t) as Character).pivots.side!.kopf) === JSON.stringify(PIVOT);
  await withRestore(CHARACTER_FILE, dirty, async () => {
    await page.goto("/?dev=figuren");
    const editor = page.locator('[data-pivot-editor="figur-a"]');
    await editor.getByRole("button", { name: "Drehpunkte setzen" }).click();
    const stage = editor.locator('[data-pivot-view="side"] svg');
    const grip = stage.locator('circle[data-pivot-part="kopf"]');
    await expect(grip).toHaveAttribute("cx", "100");
    await expect(grip).toHaveAttribute("cy", "115");
    await stage.locator('[data-part="koerper"]').evaluate((el, [x, y]) => el.setAttribute("transform", `translate(${x} ${y})`), PARENT_SHIFT);

    const box = (await grip.boundingBox())!;
    const [to] = await toScreen(stage, [GRIP_TARGET]);
    await drag(page, [box.x + box.width / 2, box.y + box.height / 2], to!);
    await expect(grip).toHaveAttribute("data-pivot-state", "changed");
    await expect(grip).toHaveAttribute("cx", String(PIVOT[0]));
    await expect(grip).toHaveAttribute("cy", String(PIVOT[1]));
    // Der Griff liegt nach dem Ziehen unter dem Mauszeiger, also mit der Verschiebung des Elternelements.
    const after = (await grip.boundingBox())!;
    expect(Math.abs(after.x + after.width / 2 - to![0])).toBeLessThanOrEqual(1.5);
    expect(Math.abs(after.y + after.height / 2 - to![1])).toBeLessThanOrEqual(1.5);

    const before = gitStatus();
    await editor.getByRole("button", { name: "Drehpunkte speichern" }).click();
    await expect.poll(() => readJsonWhenComplete<Character>(CHARACTER_FILE)?.pivots.side!.kopf).toEqual(PIVOT);
    await expect(editor.locator("[data-pivot-status]")).toHaveText(/^Gespeichert: content\/characters\/figur-a\/character\.json/);
    // Hot Reload: Die Vorschau übernimmt den gespeicherten Drehpunkt ohne Neuladen, der Entwurf ist leer.
    await expect(grip).toHaveAttribute("data-pivot-state", "set");
    await expect(grip).toHaveAttribute("cx", String(PIVOT[0]));
    const saved = readJson<Character>(CHARACTER_FILE).pivots;
    expect(saved.front!.kopf, "andere Ansichten unverändert").toEqual([100, 115]);
    expect(saved.side!["bein-links"], "andere Teile unverändert").toEqual([88, 267]);
    expectValidAndInside(before);
    expect(pageErrors).toEqual([]);
  });
});
