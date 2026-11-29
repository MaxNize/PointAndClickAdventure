// FA-DEV-10 Koordinaten setzen: „E2E-Test, zwei Fälle: (1) Polygonpunkt im Raum-Overlay verschieben, speichern →
// `room.json` enthält die neue Koordinate. (2) Drehpunkt in der Figuren-Vorschau verschieben, speichern → `pivots` in
// `character.json` enthält ihn. Je Fall: Validator 0 Fehler, geänderte Dateien außerhalb von `content/`: 0.“
// Hier Fall 1. Inhaltsordner im E2E-Lauf ist e2e/fixtures/content (CONTENT_DIR), „außerhalb von content/“ heißt
// „außerhalb dieses Ordners“. Die Spec überschreibt room.json und läuft deshalb nach allen anderen Specs
// (*.aendert-inhalt.spec.ts, playwright.config.ts). Im `finally` stellt sie den Originaltext wieder her.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const CONTENT = "e2e/fixtures/content/";
const ROOM_FILE = fileURLToPath(new URL("fixtures/content/rooms/testraum/room.json", import.meta.url));
// Linke obere Ecke von [100, 700] nach außen ziehen: Die Fläche wächst, alle Punkte bleiben darin
// (sonst room.point-outside-walkable).
const TARGET: [number, number] = [60, 660];

type Room = { walkable: { outer: [number, number][] } };
const readRoom = () => JSON.parse(fs.readFileSync(ROOM_FILE, "utf8")) as Room;

/** Zeilen von `git status --porcelain`, einzelne Dateien statt Ordner. */
const gitStatus = () =>
  execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: REPO, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);

/** Pfad aus einer Porcelain-Zeile, bei Umbenennungen der neue. */
const pathOf = (line: string) => line.slice(3).split(" -> ").pop()!.replace(/^"|"$/g, "");

test("FA-DEV-10: Polygonpunkt im Raum-Overlay verschieben und speichern → room.json enthält die Koordinate", async ({ page }) => {
  const original = fs.readFileSync(ROOM_FILE, "utf8");
  // Steht das Ziel schon in der Datei, hat ein abgebrochener Lauf nicht aufgeräumt: laut scheitern.
  if (JSON.stringify(readRoom().walkable.outer[0]) === JSON.stringify(TARGET))
    throw new Error("e2e.fixture_dirty: room.json ist noch verändert, „git checkout“ ausführen");
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  try {
    await page.goto("/");
    await expect(page.locator('svg[data-room="testraum"]')).toBeVisible();
    await expect(page.getByTestId("room-overlay")).toHaveCount(0);

    await page.getByTestId("room-overlay-toggle").click();
    const overlay = page.getByTestId("room-overlay");
    const corner = overlay.locator('circle[data-ring="0"][data-index="0"]');
    await expect(corner).toHaveAttribute("cx", "100");

    // Bildschirmpunkte aus den viewBox-Einheiten über die CTM des Overlays.
    const [from, to] = await overlay.evaluate((svg, points) => {
      const m = (svg as SVGSVGElement).getScreenCTM()!;
      return points.map(([x, y]) => {
        const p = new DOMPoint(x, y).matrixTransform(m);
        return [p.x, p.y];
      });
    }, [[100, 700], TARGET]);
    await page.mouse.move(from![0]!, from![1]!);
    await page.mouse.down();
    await page.mouse.move(to![0]!, to![1]!, { steps: 5 });
    await page.mouse.up();
    await expect(corner).toHaveAttribute("cx", String(TARGET[0]));
    await expect(corner).toHaveAttribute("cy", String(TARGET[1]));

    const before = gitStatus();
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("room-overlay-status")).toHaveText(/^Gespeichert: content\/rooms\/testraum\/room\.json/);
    await expect.poll(() => readRoom().walkable.outer[0]).toEqual(TARGET);

    // Validator: 0 Fehler.
    const v = spawnSync(process.execPath, ["tools/content/validate.mjs", CONTENT], { cwd: REPO, encoding: "utf8" });
    expect(v.stderr, "Validator-Funde").toBe("");
    expect(v.status, "Exit-Code des Validators").toBe(0);
    expect(v.stdout).toMatch(/ 0 Fehler/);

    // Außerhalb des Inhaltsordners hat sich nichts geändert, gemessen gegen den Stand vor dem Speichern.
    const after = gitStatus();
    const changed = [...after.filter((l) => !before.includes(l)), ...before.filter((l) => !after.includes(l))];
    expect(changed.map(pathOf).filter((p) => !p.startsWith(CONTENT)), "geänderte Dateien außerhalb").toEqual([]);
    expect(pageErrors).toEqual([]);
  } finally {
    fs.writeFileSync(ROOM_FILE, original);
  }
});
