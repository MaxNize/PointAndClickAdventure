// Helfer der E2E-Tests zum Werkzeug „Assets einsetzen“ des Testraums (FA-DEV-18): Gegenstände des Testinhalts,
// Akteure auf der Bühne zählen, einen Akteur treffen und ziehen. Keine Spec-Datei, damit Playwright hier keine Tests
// sucht. Allgemeine Helfer des Testraums: helpers/testraum.ts.
import fs from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import type { RoomPoint } from "./raum";
import { fixturePath } from "./raumwechsel";
import { fixtureCharacters, STAGE } from "./testraum";

export type FixtureItem = { id: string; worldSvg: boolean };

/** Alle Gegenstände des Testinhalts, auch in Typordnern (`items/<typ>/<id>/item.json`), nach ID. */
export function fixtureItems(): FixtureItem[] {
  const found: FixtureItem[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const sub = path.join(dir, entry.name);
      if (fs.existsSync(path.join(sub, "item.json"))) found.push({ id: entry.name, worldSvg: fs.existsSync(path.join(sub, "world.svg")) });
      else walk(sub);
    }
  };
  walk(fixturePath("content/items"));
  return found.sort((a, b) => a.id.localeCompare(b.id));
}

/** Figuren des Testinhalts mit character.svg: Nur sie stellt „Alle aufstellen“ auf. */
export const fixtureCharactersWithSvg = (): string[] =>
  fixtureCharacters().filter((id) => fs.existsSync(fixturePath(`content/characters/${id}/character.svg`)));

/** Feld des Werkzeugs in der Seitenleiste. */
export const einsetzenPanel = (page: Page) => page.locator('section[data-tool="einsetzen"]');

/** Zeile eines Assets in der Liste, `key` wie `data-actor` (`figur-<id>`, `gegenstand-<id>`). */
export const assetLine = (page: Page, key: string) => einsetzenPanel(page).locator(`li[data-key="${key}"]`);

/** Akteure auf der Bühne: Figuren und Gegenstände. Props und andere Elemente zählen nicht. */
export const stageActors = (page: Page) => page.locator(`svg[data-room="${STAGE}"] > :is([data-character], [data-item])`);

/** Akteure außer der Spielfigur. */
export const extraActors = (page: Page) => page.locator(`svg[data-room="${STAGE}"] > :is([data-character], [data-item]):not([data-actor="player"])`);

/** Ein ganzer Bildschirmpixel, unter dem der Akteur `key` liegt (Treffer wie im Browser, `elementFromPoint`). */
export async function actorPixel(page: Page, key: string): Promise<{ x: number; y: number }> {
  const pixel = await page.locator(`svg[data-room="${STAGE}"] > g[data-actor="${key}"]`).evaluate((g, k) => {
    const r = g.getBoundingClientRect();
    for (let fy = 0.5; fy < 1; fy += 0.05) {
      for (const fx of [0.5, 0.4, 0.6, 0.3, 0.7]) {
        const p = { x: Math.round(r.x + r.width * fx), y: Math.round(r.y + r.height * fy) };
        if (document.elementFromPoint(p.x, p.y)?.closest("[data-actor]")?.getAttribute("data-actor") === k) return p;
      }
    }
    return undefined;
  }, key);
  expect(pixel, `kein Pixel trifft ${key}`).toBeDefined();
  return pixel!;
}

/** Bildschirmpixel nahe `at` (Raumeinheiten) und der Raumpunkt genau dieses Pixels. */
export async function stagePixel(page: Page, at: RoomPoint): Promise<{ screen: RoomPoint; room: RoomPoint }> {
  return page.locator(`svg[data-room="${STAGE}"]`).evaluate((el, p) => {
    const ctm = (el as SVGSVGElement).getScreenCTM()!;
    const s = new DOMPoint(p.x, p.y).matrixTransform(ctm);
    const screen = { x: Math.round(s.x), y: Math.round(s.y) };
    const back = new DOMPoint(screen.x, screen.y).matrixTransform(ctm.inverse());
    return { screen, room: { x: back.x, y: back.y } };
  }, at);
}

/** Zieht den Akteur `key` nach `to` und lässt ihn dort los. Liefert den Ablegepunkt: Raumpunkt des Pixels beim Loslassen. */
export async function dragActor(page: Page, key: string, to: RoomPoint): Promise<RoomPoint> {
  const from = await actorPixel(page, key);
  const { screen, room } = await stagePixel(page, to);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(screen.x, screen.y, { steps: 8 });
  await page.mouse.up();
  return room;
}

/** Klick auf den Akteur `key` auf der Bühne. */
export async function clickActor(page: Page, key: string, clickCount = 1): Promise<void> {
  const at = await actorPixel(page, key);
  await page.mouse.click(at.x, at.y, { clickCount });
}

/** Platzierung des gewählten Akteurs aus dem Schnipsel für room.json. */
export async function snippetOf(page: Page): Promise<Record<string, unknown>> {
  return JSON.parse(await einsetzenPanel(page).getByTestId("einsetzen-schnipsel").inputValue()) as Record<string, unknown>;
}

/** Props auf der Bühne (`data-prop`). Sie zählen nicht als Akteure des Werkzeugs. */
export const stageProps = (page: Page) => page.locator(`svg[data-room="${STAGE}"] > g[data-prop]`);

export type ActorMotion = { forced: string | null; animation: string | null; moving: boolean };

/**
 * Beobachtet den Akteur `key` im Browser bis zu `ms` Millisekunden: erzwungene Schleife (`data-animation-forced`),
 * laufende Animation und ob sich ein Teil der sichtbaren Ansicht von Frame zu Frame bewegt (transform, opacity).
 */
export function actorMotion(page: Page, key: string, ms = 1500): Promise<ActorMotion> {
  return page.locator(`svg[data-room="${STAGE}"] > g[data-actor="${key}"]`).evaluate(
    (outer, { key, ms }) =>
      new Promise<ActorMotion>((resolve) => {
        const pose = () =>
          [...outer.querySelectorAll(`[id^="${key}--view-"]:not([display="none"]) [data-part]`)]
            .filter((p) => p.getAttribute("data-part") !== "anchor")
            .map((p) => `${p.getAttribute("transform")};${p.getAttribute("opacity")}`)
            .join("|");
        const done = (moving: boolean) =>
          resolve({ forced: outer.getAttribute("data-animation-forced"), animation: outer.getAttribute("data-animation"), moving });
        const start = performance.now();
        const first = pose();
        const frame = () => {
          if (pose() !== first) return done(true);
          if (performance.now() - start > ms) return done(false);
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
    { key, ms },
  );
}
