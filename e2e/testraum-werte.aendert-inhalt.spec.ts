// FA-DEV-22 Werte abstimmen, Teil mit Speichern. Akzeptanzkriterium: „Nach dem Speichern enthält die Datei den Wert.
// Validator: 0 Fehler, geänderte Dateien außerhalb des Inhaltsordners: 0.“ Inhaltsordner im E2E-Lauf ist
// e2e/fixtures/content (CONTENT_DIR). Die Spec überschreibt character.json und animations.json einer Figur und läuft
// deshalb nach allen anderen Specs (*.aendert-inhalt.spec.ts). Im `finally` kommt der Originaltext zurück, danach wartet
// sie, bis die Seite wieder die Originalwerte zeigt. Erwartungen kommen aus den Fixture-Dateien.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { fixtureCharacters, openTestraum } from "./helpers/testraum";
import { animationsFile, characterFile, readJson, setValue, valueRow, werteParam, type AnimationsJson, type CharacterJson } from "./helpers/werte";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const CONTENT = "e2e/fixtures/content/";
const ID = fixtureCharacters()[0]!;

/** Zeilen von `git status --porcelain`, einzelne Dateien statt Ordner. */
const gitStatus = () =>
  execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: REPO, encoding: "utf8" }).split("\n").filter(Boolean);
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

/** Originalwerte, wie das Panel sie aus der Datei zeigt (`data-original`). */
async function expectShownOriginals(page: Page, values: Record<string, number>) {
  for (const [field, value] of Object.entries(values))
    await expect(valueRow(page, field).locator("[data-original]"), field).toHaveAttribute("data-original", String(value), { timeout: 10_000 });
}

test("FA-DEV-22: Speichern schreibt height, speed und duration in die Dateien, nur diese Felder", async ({ page }) => {
  const files = [characterFile(ID), animationsFile(ID)];
  const originals = files.map((f) => fs.readFileSync(f, "utf8"));
  const character = JSON.parse(originals[0]!) as CharacterJson;
  const animations = JSON.parse(originals[1]!) as AnimationsJson;
  const walk = animations.walk!.duration;
  // Länger, nicht kürzer: Unter dem letzten Keyframe meldete der Validator animation.keyframes-invalid.
  const next = { height: character.height + 60, speed: character.speed * 2, walk: Math.round(walk * 125) / 100 };
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));

  try {
    await openTestraum(page, `figur=${ID}`);
    await setValue(page, "height", String(next.height));
    await setValue(page, "speed", String(next.speed));
    await setValue(page, "duration:walk", String(next.walk));
    await expect(page.getByTestId("testraum-werte-ungespeichert")).toHaveAttribute("data-count", "3");
    expect(fs.readFileSync(files[0]!, "utf8"), "vor dem Speichern unverändert").toBe(originals[0]);

    const before = gitStatus();
    await page.getByTestId("testraum-werte").getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByTestId("testraum-werte-status")).toHaveAttribute("data-state", "saved");
    await expect.poll(() => readJson<CharacterJson>(files[0]!).speed).toBe(next.speed);
    // Nur die geänderten Felder, Reihenfolge der Schlüssel wie vorher.
    expect(JSON.stringify(readJson(files[0]!))).toBe(JSON.stringify({ ...character, height: next.height, speed: next.speed }));
    expect(JSON.stringify(readJson(files[1]!))).toBe(JSON.stringify({ ...animations, walk: { ...animations.walk, duration: next.walk } }));
    expectValidAndInside(before);

    // Hot Reload bringt die gespeicherten Werte als Original, die Überschreibungen fallen aus dem Setup.
    await expectShownOriginals(page, { height: next.height, speed: next.speed, "duration:walk": next.walk });
    await expect.poll(() => werteParam(page)).toBeNull();
    await expect(page.getByTestId("testraum-werte-ungespeichert")).toHaveAttribute("data-count", "0");
    expect(pageErrors).toEqual([]);
  } finally {
    files.forEach((f, i) => fs.writeFileSync(f, originals[i]!));
  }
  await expectShownOriginals(page, { height: character.height, speed: character.speed, "duration:walk": walk });
});
