// FA-DEV-22 Werte abstimmen, Teil mit Speichern. Akzeptanzkriterium: „Nach dem Speichern enthält die Datei den Wert.
// Validator: 0 Fehler, geänderte Dateien außerhalb des Inhaltsordners: 0.“ Inhaltsordner im E2E-Lauf ist
// e2e/fixtures/content (CONTENT_DIR). Die Spec überschreibt character.json und animations.json einer Figur und läuft
// deshalb nach allen anderen Specs (*.aendert-inhalt.spec.ts). Dazu Schreibfehler (PUT abgefangen) und teilweises
// Schreiben: Auch sie stehen hier, damit eine nicht greifende Route nie eine parallele Spec stört. Jeder Test stellt im
// `finally` den Originaltext her und wartet, bis eine frisch geöffnete Seite die Originalwerte zeigt.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { fixtureCharacters, openTestraum } from "./helpers/testraum";
import { animationsFile, characterFile, readJson, readJsonWhenComplete, setValue, valueRow, werteParam, type AnimationsJson, type CharacterJson } from "./helpers/werte";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const CONTENT = "e2e/fixtures/content/";
const ID = fixtureCharacters()[0]!;
const FILES = [characterFile(ID), animationsFile(ID)];
const LOGICAL = [`content/characters/${ID}/character.json`, `content/characters/${ID}/animations.json`];

/** Zeilen von `git status --porcelain`, einzelne Dateien statt Ordner. */
const gitStatus = () =>
  execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: REPO, encoding: "utf8" }).split("\n").filter(Boolean);
const pathOf = (line: string) => line.slice(3).split(" -> ").pop()!.replace(/^"|"$/g, "");

/** Geänderte Dateien außerhalb des Inhaltsordners mit Hash ihres Inhalts: Auch eine schon geänderte, die sich erneut ändert, fällt auf. */
function outsideSnapshot(): string[] {
  return gitStatus()
    .map(pathOf)
    .filter((p) => !p.startsWith(CONTENT))
    .map((p) => {
      const file = `${REPO}/${p}`;
      const hash = fs.existsSync(file) && fs.statSync(file).isFile() ? createHash("sha256").update(fs.readFileSync(file)).digest("hex") : "-";
      return `${p} ${hash}`;
    });
}

/** Validator 0 Fehler und keine geänderte Datei außerhalb des Inhaltsordners, gemessen gegen `before`. */
function expectValidAndInside(before: string[]) {
  const v = spawnSync(process.execPath, ["tools/content/validate.mjs", CONTENT], { cwd: REPO, encoding: "utf8" });
  expect(v.stderr, "Validator-Funde").toBe("");
  expect(v.status, "Exit-Code des Validators").toBe(0);
  expect(v.stdout).toMatch(/ 0 Fehler/);
  const after = outsideSnapshot();
  const changed = [...after.filter((l) => !before.includes(l)), ...before.filter((l) => !after.includes(l))];
  expect(changed, "geänderte Dateien außerhalb").toEqual([]);
}

/** Originalwerte, wie das Panel sie aus der Datei zeigt (`data-original`). */
async function expectShownOriginals(page: Page, values: Record<string, number>, timeout = 10_000) {
  for (const [field, value] of Object.entries(values))
    await expect(valueRow(page, field).locator("[data-original]"), field).toHaveAttribute("data-original", String(value), { timeout });
}

/**
 * Erwarteter Dateitext: der alte Text, in dem `change` einzelne Zeilen ersetzt (`undefined` = unverändert). Geteilt wird
 * an `\n`, ein `\r` davor bleibt an der Zeile, das Dateiende ebenso.
 */
function replaceLines(text: string, change: (line: string, i: number, lines: string[]) => string | undefined): string {
  const lines = text.split("\n");
  return lines.map((line, i) => change(line, i, lines) ?? line).join("\n");
}

/** Zeile mit der ersten Zahl ersetzt, Einrückung, Komma und Zeilenende bleiben. */
const withNumber = (line: string, value: number) => line.replace(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, String(value));

/** Index der Zeile `"duration": …` der Animation `walk` (erste nach `"walk": {`). */
function walkDurationLine(lines: string[]): number {
  const walk = lines.findIndex((l) => /^\s*"walk":\s*\{/.test(l));
  const i = lines.findIndex((l, j) => j > walk && /^\s*"duration":/.test(l));
  if (walk < 0 || i < 0) throw new Error("e2e.fixture_unsuitable: walk.duration steht nicht auf eigener Zeile");
  return i;
}

type Originals = { character: CharacterJson; animations: AnimationsJson; walk: number; texts: string[] };

/**
 * Führt `body` aus und stellt danach beide Dateien der Figur wieder her. Sind sie schon verändert, bricht er laut ab.
 * Im `finally` wartet er, bis eine frisch geöffnete Seite die Originalwerte zeigt: Erst dann hat der Dev-Server den
 * Ausgangszustand, auch wenn `body` scheiterte (außer bei einer Zeitüberschreitung, siehe unten).
 */
async function withRestore(page: Page, body: (o: Originals) => Promise<void>) {
  const dirty = gitStatus().filter((l) => LOGICAL.some((f) => pathOf(l) === `e2e/fixtures/${f}`));
  if (dirty.length > 0) throw new Error(`e2e.fixture_dirty: ${dirty.join(", ")} ist noch verändert, „git checkout“ ausführen`);
  const texts = FILES.map((f) => fs.readFileSync(f, "utf8"));
  const o: Originals = { character: JSON.parse(texts[0]!), animations: JSON.parse(texts[1]!), walk: 0, texts };
  o.walk = o.animations.walk!.duration;
  try {
    await body(o);
  } finally {
    FILES.forEach((f, i) => fs.writeFileSync(f, texts[i]!));
    // Nach einer Zeitüberschreitung ist die Seite zu und Playwright nimmt keine Aufrufe mehr an: Dann bleibt es beim
    // Zurückschreiben, sonst verdeckte ein Folgefehler die eigentliche Ursache.
    if (!page.isClosed()) {
      await page.unrouteAll({ behavior: "ignoreErrors" });
      // Vites Dateiwächter verwirft Änderungen in schneller Folge (siehe hot-reload.aendert-inhalt.spec.ts): Zeigt die
      // Seite die Originalwerte nicht, schreibt jeder Versuch die Dateien erneut.
      await expect(async () => {
        FILES.forEach((f, i) => fs.writeFileSync(f, texts[i]!));
        await openTestraum(page, `figur=${ID}`);
        await expectShownOriginals(page, { height: o.character.height, speed: o.character.speed, "duration:walk": o.walk }, 3000);
      }, "Dev-Server zeigt wieder die Originalwerte").toPass({ timeout: 30_000 });
    }
  }
}

const saveButton = (page: Page) => page.getByTestId("testraum-werte").getByRole("button", { name: "Speichern" });

test("FA-DEV-22: Speichern schreibt height, speed und duration in die Dateien, nur diese Felder", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await withRestore(page, async ({ character, animations, walk, texts }) => {
    // Länger, nicht kürzer: Unter dem letzten Keyframe meldete der Validator animation.keyframes-invalid.
    const next = { height: character.height + 60, speed: character.speed * 2, walk: Math.round(walk * 125) / 100 };
    await openTestraum(page, `figur=${ID}`);
    await setValue(page, "height", String(next.height));
    // Ohne Enter: Der Wechsel ins nächste Feld bzw. der Klick auf „Speichern“ übernimmt die Eingabe.
    await valueRow(page, "speed").locator("input").fill(String(next.speed));
    await valueRow(page, "duration:walk").locator("input").fill(String(next.walk));
    expect(fs.readFileSync(FILES[0]!, "utf8"), "vor dem Speichern unverändert").toBe(texts[0]);

    const before = outsideSnapshot();
    await saveButton(page).click();
    await expect(page.getByTestId("testraum-werte-status")).toHaveAttribute("data-state", "saved");
    await expect.poll(() => readJsonWhenComplete<CharacterJson>(FILES[0]!)?.speed).toBe(next.speed);
    // Nur die geänderten Felder, Reihenfolge der Schlüssel wie vorher.
    expect(JSON.stringify(readJson(FILES[0]!))).toBe(JSON.stringify({ ...character, height: next.height, speed: next.speed }));
    expect(JSON.stringify(readJson(FILES[1]!))).toBe(JSON.stringify({ ...animations, walk: { ...animations.walk, duration: next.walk } }));
    // Format erhalten (Schreibweg, FA-DEV-26): Byte für Byte der alte Text, nur die Zeilen der geänderten Werte tragen
    // die neue Zahl. Damit bleiben alle anderen Zeilen, die Zeilenenden (CRLF im Windows-Checkout) und das Dateiende.
    const fieldOf = (line: string) => /^\s*"(height|speed)":/.exec(line)?.[1] as "height" | "speed" | undefined;
    expect(fs.readFileSync(FILES[0]!, "utf8"), "character.json: nur die Zeilen von height und speed").toBe(
      replaceLines(texts[0]!, (line) => {
        const field = fieldOf(line);
        return field && withNumber(line, next[field]);
      }),
    );
    expect(fs.readFileSync(FILES[1]!, "utf8"), "animations.json: nur die Zeile von walk.duration").toBe(
      replaceLines(texts[1]!, (line, i, lines) => (i === walkDurationLine(lines) ? withNumber(line, next.walk) : undefined)),
    );
    expectValidAndInside(before);

    // Hot Reload bringt die gespeicherten Werte als Original, die Überschreibungen fallen aus dem Setup.
    await expectShownOriginals(page, { height: next.height, speed: next.speed, "duration:walk": next.walk });
    await expect.poll(() => werteParam(page)).toBeNull();
    await expect(page.getByTestId("testraum-werte-ungespeichert")).toHaveAttribute("data-count", "0");
    expect(pageErrors).toEqual([]);
  });
});

test("FA-DEV-22: Speichern direkt nach dem Tippen, ohne Enter und ohne andere Änderung, speichert den getippten Wert", async ({ page }) => {
  await withRestore(page, async ({ character }) => {
    await openTestraum(page, `figur=${ID}`);
    await expect(page.getByTestId("testraum-werte-ungespeichert")).toHaveAttribute("data-count", "0");
    await valueRow(page, "speed").locator("input").fill(String(character.speed + 25));
    await saveButton(page).click();
    await expect(page.getByTestId("testraum-werte-status")).toHaveAttribute("data-state", "saved");
    await expect.poll(() => readJsonWhenComplete<CharacterJson>(FILES[0]!)?.speed).toBe(character.speed + 25);
    await expectShownOriginals(page, { speed: character.speed + 25 });
  });
});

test("FA-DEV-22: Schreibfehler erscheint mit Code, nichts geschrieben, die Überschreibung bleibt", async ({ page }) => {
  await withRestore(page, async ({ character }) => {
    await openTestraum(page, `figur=${ID}`);
    let puts = 0;
    await page.route(/\/__dev\/content/, (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      puts += 1;
      return route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ code: "dev.path-forbidden", message: "gesperrt" }) });
    });
    await setValue(page, "speed", String(character.speed * 2));
    await saveButton(page).click();
    await expect(page.getByTestId("testraum-werte-status")).toHaveAttribute("data-code", "dev.path-forbidden");
    await expect(page.getByTestId("testraum-status")).toHaveAttribute("data-code", "dev.path-forbidden");
    expect(puts, "die Route hat das Schreiben abgefangen").toBe(1);
    await expect.poll(() => werteParam(page)).toEqual({ [ID]: { speed: character.speed * 2 } });
    expect(readJson<CharacterJson>(FILES[0]!).speed).toBe(character.speed);
  });
});

test("FA-DEV-22: scheitert das Schreiben der zweiten Datei, nennt die Meldung die geschriebene und die nicht geschriebene", async ({ page }) => {
  await withRestore(page, async ({ character, walk }) => {
    await openTestraum(page, `figur=${ID}`);
    await page.route(/\/__dev\/content\?path=.*animations\.json/, (route) =>
      route.request().method() !== "PUT"
        ? route.fallback()
        : route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ code: "dev.write-failed", message: "Platte voll" }) }));
    await setValue(page, "speed", String(character.speed * 2));
    await setValue(page, "duration:walk", String(walk * 2));
    await saveButton(page).click();
    const status = page.getByTestId("testraum-werte-status");
    await expect(status).toHaveAttribute("data-code", "dev.write-failed");
    await expect(status).toContainText(`Geschrieben: ${LOGICAL[0]}`);
    await expect(status).toContainText(`Nicht geschrieben: ${LOGICAL[1]}`);
    await expect.poll(() => readJsonWhenComplete<CharacterJson>(FILES[0]!)?.speed).toBe(character.speed * 2);
    expect(readJson<AnimationsJson>(FILES[1]!).walk!.duration, "animations.json unverändert").toBe(walk);
    await expectShownOriginals(page, { speed: character.speed * 2 });
  });
});
