// FA-DEV-11 Lösungsweg aufzeichnen: „Aufzeichnung ohne Browser abspielen: abweichende Zustandsfelder gegenüber dem
// aufgezeichneten Endzustand: 0.“ Hier im echten Browser-Takt: Klicks in den Raum (der zweite unterbricht den ersten
// Weg), ein Befehl über den DEV-Testzugang, Checkpoint und „Lösungsweg speichern“ im Rekorder. Danach spielt der
// Abspieler die gespeicherte Datei ohne Browser ab. Die Spec legt e2e/fixtures/content/walkthrough.json an und läuft
// deshalb nach allen anderen Specs (*.aendert-inhalt.spec.ts). Im `finally` löscht sie die Datei wieder.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { playWalkthrough } from "../tools/content/demoPlay.mjs";
import { readContent } from "../tools/content/readContent.mjs";
import { clickRoom, waitForEngine, type EngineState } from "./helpers/raum";

const CONTENT_DIR = fileURLToPath(new URL("fixtures/content", import.meta.url));
const WALKTHROUGH = fileURLToPath(new URL("fixtures/content/walkthrough.json", import.meta.url));

type Step = { do: string; checkpoint?: string; [field: string]: unknown };
type Recording = { walkthrough: { schemaVersion: 1; steps: Step[] }; state: EngineState; atRest: boolean; untracked: string[] };
type RecorderWindow = { __engine: { getRecording(): Recording; dispatch(c: unknown): { ok: boolean } } };

const recording = (page: Page) => page.evaluate(() => (window as unknown as RecorderWindow).__engine.getRecording());

test("FA-DEV-11: im Browser aufgezeichnet und gespeichert, ohne Browser abgespielt: 0 abweichende Zustandsfelder", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  if (fs.existsSync(WALKTHROUGH)) throw new Error(`e2e.fixture_dirty: ${WALKTHROUGH} gibt es schon, Datei löschen`);
  try {
    await page.goto("/");
    await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
    await waitForEngine(page);

    await clickRoom(page, { x: 1500, y: 800 });
    await page.waitForTimeout(300); // Die Figur läuft noch, der nächste Klick lenkt sie um.
    await clickRoom(page, { x: 900, y: 1000 });
    await expect.poll(async () => (await recording(page)).atRest, { timeout: 15_000 }).toBe(true);
    expect(await page.evaluate(() => (window as unknown as RecorderWindow).__engine.dispatch({ type: "interact", target: "hotspot-kiste", verb: "open" }))).toEqual({ ok: true });
    await expect.poll(async () => (await recording(page)).atRest, { timeout: 15_000 }).toBe(true);

    await page.getByTestId("recorder-toggle").click();
    await page.getByTestId("recorder-checkpoint-id").fill("kiste-offen");
    await page.getByTestId("recorder-checkpoint").click();
    await page.getByTestId("recorder-save").click();
    await expect(page.getByTestId("recorder-status")).toHaveText(/^Gespeichert: content\/walkthrough\.json \(3 Schritte\)/);

    const rec = await recording(page);
    const saved = JSON.parse(fs.readFileSync(WALKTHROUGH, "utf8")) as Recording["walkthrough"];
    expect(saved).toEqual(rec.walkthrough);
    expect(saved.steps.map((s) => s.do)).toEqual(["walkTo", "walkTo", "interact"]);
    expect(saved.steps.at(-1)!.checkpoint).toBe("kiste-offen");
    expect(rec.untracked).toEqual([]);

    const replay = playWalkthrough(readContent(CONTENT_DIR).files, saved);
    expect(replay.failure?.code, replay.failure?.message).toBe("walkthrough.unsolvable"); // Testinhalt ohne endGame
    expect(replay.state).toEqual(rec.state);
    expect(pageErrors).toEqual([]);
  } finally {
    fs.rmSync(WALKTHROUGH, { force: true });
  }
});
