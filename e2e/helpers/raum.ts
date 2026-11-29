// Gemeinsame Helfer der E2E-Tests im Raum: Anker messen (FA-E-03, FA-E-04, FA-E-07), Raumpunkte klicken und den
// DEV-Testzugang `window.__engine` lesen (FA-E-07). Keine Spec-Datei, damit Playwright hier keine Tests sucht.
import type { Page } from "@playwright/test";

export type RoomPoint = { x: number; y: number };

/** Ausschnitt des Zustands aus `window.__engine.getState()` (src/engine/core/runtime/state.ts). */
export type EngineState = {
  room: string;
  player: { x: number; y: number; facing: string; path: [number, number][] };
  flags: string[];
  inventory: Record<string, number>;
};

type EngineWindow = { __engine?: { getState(): EngineState } };

/** Mitte des aktiven Ankers eines Akteurs in Raumeinheiten (viewBox des Raums). */
export async function anchorOf(page: Page, actor: string): Promise<RoomPoint> {
  return page.locator(`svg[data-room] > g[data-actor="${actor}"] [data-active-anchor]`).evaluate((a) => {
    const room = a.closest("svg[data-room]") as SVGSVGElement;
    const r = a.getBoundingClientRect();
    const p = new DOMPoint(r.x + r.width / 2, r.y + r.height / 2).matrixTransform(room.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  });
}

export const distance = (a: RoomPoint, b: RoomPoint) => Math.hypot(a.x - b.x, a.y - b.y);

/** Linksklick auf einen Punkt in Raumeinheiten. */
export async function clickRoom(page: Page, at: RoomPoint): Promise<void> {
  const screen = await page.locator("svg[data-room]").evaluate((svg, p) => {
    const s = new DOMPoint(p.x, p.y).matrixTransform((svg as SVGSVGElement).getScreenCTM()!);
    return { x: s.x, y: s.y };
  }, at);
  await page.mouse.click(screen.x, screen.y);
}

/** Wartet, bis der DEV-Testzugang geladen ist (er kommt per dynamischem Import). */
export async function waitForEngine(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as unknown as EngineWindow).__engine !== undefined);
}

export async function engineState(page: Page): Promise<EngineState> {
  return page.evaluate(() => (window as unknown as EngineWindow).__engine!.getState());
}
