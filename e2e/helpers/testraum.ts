// Helfer der E2E-Tests zum Testraum (FA-DEV-17) und seinen Werkzeugen (FA-DEV-18 bis FA-DEV-24): Testraum öffnen,
// Spielfigur und Bühne ablesen, laufen lassen und auf eine neue Laufzeit (Epoche) warten. Keine Spec-Datei, damit
// Playwright hier keine Tests sucht. Raumpunkte, Anker und Zustand: helpers/raum.ts (gilt auch für die Bühne).
import fs from "node:fs";
import { expect, type Page } from "@playwright/test";
import { engineState, waitForEngine, type RoomPoint } from "./raum";
import { fixturePath } from "./raumwechsel";

type ErrorWindow = { __engine?: { errors(): { code: string; message: string }[] } };

/** ID der Bühne im DOM (`svg[data-room]`) und im Zustand (`room`). */
export const STAGE = "_buehne";

/** IDs aller Figuren des Testinhalts (Ordner mit character.json), sortiert. */
export function fixtureCharacters(): string[] {
  const dir = fixturePath("content/characters");
  return fs.readdirSync(dir).filter((id) => fs.existsSync(`${dir}/${id}/character.json`)).sort();
}

/** Öffnet `/?dev=testraum&<query>` und wartet auf Seite, Bühne und DEV-Testzugang. */
export async function openTestraum(page: Page, query = ""): Promise<void> {
  await page.goto(`/?dev=testraum${query ? `&${query}` : ""}`);
  await expect(page.getByTestId("dev-testraum")).toBeVisible();
  await expect(page.locator(`svg[data-room="${STAGE}"]`)).toBeVisible();
  await waitForEngine(page);
}

/** Die Spielfigur auf der Bühne. `data-character` nennt die Figur. */
export const playerActor = (page: Page) => page.locator(`svg[data-room="${STAGE}"] > g[data-actor="player"]`);

/** Wartet, bis die Laufzeit `epoch` steht. Mit ihr wechseln Bühne und `window.__engine` im selben Commit. */
export async function waitForEpoch(page: Page, epoch: number): Promise<void> {
  await expect(page.getByTestId("dev-testraum")).toHaveAttribute("data-epoch", String(epoch));
  await waitForEngine(page);
}

/**
 * Linksklick nahe `at` (Raumeinheiten) auf ganzen Bildschirmpixeln, wie ihn der Browser meldet. Die Bühne ist kleiner
 * als das Fenster, ein Pixel misst dort mehr als 2 Einheiten. Deshalb gilt als Ziel der Raumpunkt des geklickten Pixels.
 */
export async function clickStage(page: Page, at: RoomPoint): Promise<RoomPoint> {
  const svg = page.locator(`svg[data-room="${STAGE}"]`);
  const { screen, target } = await svg.evaluate((el, p) => {
    const ctm = (el as SVGSVGElement).getScreenCTM()!;
    const s = new DOMPoint(p.x, p.y).matrixTransform(ctm);
    const pixel = { x: Math.round(s.x), y: Math.round(s.y) };
    const back = new DOMPoint(pixel.x, pixel.y).matrixTransform(ctm.inverse());
    return { screen: pixel, target: { x: back.x, y: back.y } };
  }, at);
  await page.mouse.click(screen.x, screen.y);
  return target;
}

/** Größe eines Bildschirmpixels auf der Bühne in Raumeinheiten, aus der gemessenen Breite der gezeigten viewBox. */
export async function unitsPerPixel(page: Page): Promise<number> {
  return page.locator(`svg[data-room="${STAGE}"]`).evaluate((el) => 1 / (el as SVGSVGElement).getScreenCTM()!.a);
}

/** Klick wie `clickStage`, wartet, bis die Spielfigur steht. Liefert das Ziel in Raumeinheiten. */
export async function walkTo(page: Page, at: RoomPoint): Promise<RoomPoint> {
  const target = await clickStage(page, at);
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
  return target;
}

/** Was Figur und Bühne ausmacht: gewählte Figur, gezeigte Figur, Bühne, Tiefe, Pose der Spielfigur. */
export async function stageValues(page: Page) {
  const root = page.locator(".tr-stage");
  const { player } = await engineState(page);
  return {
    figur: await page.getByTestId("testraum-figur").inputValue(),
    character: await playerActor(page).getAttribute("data-character"),
    stage: await root.getAttribute("data-stage"),
    depth: await root.getAttribute("data-depth"),
    pose: { x: player.x, y: player.y, facing: player.facing },
  };
}

/** Alle `error`-Ereignisse der aktuellen Laufzeit (DEV-Testzugang). */
export const engineErrors = (page: Page) => page.evaluate(() => (window as unknown as ErrorWindow).__engine!.errors());
