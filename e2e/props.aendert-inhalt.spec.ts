// FA-E-28 mit Hot Reload (FA-DEV-08): Ändert sich `visibleIf` einer Prop-Platzierung in room.json, folgt die Anzeige
// der neuen Definition, in beide Richtungen. Der neu gebaute Raum bindet, bevor die Laufzeit den neuen Inhalt bekommt.
// Deshalb darf die Sichtbarkeit nicht aus `runtime.content` kommen. Die Spec überschreibt room.json des Testraums und
// läuft deshalb nach allen anderen Specs (*.aendert-inhalt.spec.ts). Im `finally` stellt sie den Originaltext wieder her.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { engineState, waitForEngine } from "./helpers/raum";

const FILE = "content/rooms/testraum/room.json";
const FULL_PATH = fileURLToPath(new URL(`fixtures/${FILE}`, import.meta.url));
/** Ein Flag, das im Testinhalt gesetzt werden kann (Kombination Trank mit Kugel), zu Beginn aber nicht gesetzt ist. */
const UNSET_FLAG = "kugel-blau";
// Wie in hot-reload.aendert-inhalt.spec.ts: Vites Dateiwächter verwirft Änderungen derselben Datei unter 50 ms Abstand.
const WATCH_GAP_MS = 100;

type Placement = { prop: string; visibleIf?: { flag: string } };
let original = "";
let lastWrite = 0;

async function save(text: string): Promise<void> {
  const wait = lastWrite + WATCH_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  fs.writeFileSync(FULL_PATH, text);
  lastWrite = Date.now();
}

/** Angezeigte Props (Umriss nicht leer), nach Schlüssel `prop-<index>`. */
const shownProps = (page: Page) =>
  page.locator('svg[data-room="testraum"] > g[data-prop]').evaluateAll((gs) =>
    gs.filter((g) => g.getBoundingClientRect().width > 0).map((g) => g.getAttribute("data-actor")!),
  );

test.beforeEach(async ({ page }) => {
  original = fs.readFileSync(FULL_PATH, "utf8");
  await page.goto("/");
  await expect(page.locator('svg[data-room="testraum"] > g[data-actor="player"]')).toBeAttached();
  await waitForEngine(page);
});

test("FA-E-28: nach Hot Reload folgt die Anzeige dem neuen visibleIf, Bedingung hinzu und Bedingung weg", async ({ page }) => {
  const room = JSON.parse(original) as { props: Placement[] };
  const always = room.props.findIndex((p) => p.visibleIf === undefined);
  const conditional = room.props.findIndex((p) => p.visibleIf !== undefined);
  expect(always).toBeGreaterThanOrEqual(0);
  expect(conditional).toBeGreaterThanOrEqual(0);
  expect((await engineState(page)).flags).not.toContain(UNSET_FLAG);
  expect((await engineState(page)).flags).not.toContain(room.props[conditional]!.visibleIf!.flag);
  expect(await shownProps(page)).toContain(`prop-${always}`);
  expect(await shownProps(page)).not.toContain(`prop-${conditional}`);

  // Bedingung hinzu: bisher immer sichtbar, jetzt mit nicht gesetztem Flag. Bedingung weg: bisher ausgeblendet.
  room.props[always] = { ...room.props[always]!, visibleIf: { flag: UNSET_FLAG } };
  const { visibleIf: _dropped, ...withoutCondition } = room.props[conditional]!;
  room.props[conditional] = withoutCondition;
  try {
    await save(`${JSON.stringify(room, null, 2)}\n`);
    await expect.poll(() => shownProps(page), { timeout: 5000 }).toContain(`prop-${conditional}`);
    expect(await shownProps(page), "Bedingung hinzugefügt, Flag nicht gesetzt").not.toContain(`prop-${always}`);
    expect(await shownProps(page), "Bedingung entfernt").toContain(`prop-${conditional}`);
    expect((await engineState(page)).flags, "kein Flag hat sich geändert").not.toContain(UNSET_FLAG);
  } finally {
    await save(original);
    await expect.poll(() => shownProps(page), { timeout: 5000 }).toContain(`prop-${always}`);
    await expect.poll(() => shownProps(page), { timeout: 5000 }).not.toContain(`prop-${conditional}`);
  }
});
