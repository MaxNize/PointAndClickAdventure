// Helfer der E2E-Tests zum Werkzeug „Werte“ des Testraums (FA-DEV-22): Feld setzen, Fixture-Werte lesen und den Weg
// der Spielfigur in 1 s Spielzeit messen. Keine Spec-Datei, damit Playwright hier keine Tests sucht.
import fs from "node:fs";
import { expect, type Page } from "@playwright/test";
import { engineState } from "./raum";
import { fixturePath } from "./raumwechsel";

export type CharacterJson = { height: number; speed: number } & Record<string, unknown>;
export type AnimationsJson = Record<string, { duration: number } & Record<string, unknown>>;

export const characterFile = (id: string) => fixturePath(`content/characters/${id}/character.json`);
export const animationsFile = (id: string) => fixturePath(`content/characters/${id}/animations.json`);
export const readJson = <T>(file: string) => JSON.parse(fs.readFileSync(file, "utf8")) as T;

/**
 * Wie `readJson`, aber `undefined`, solange die Datei kein vollständiges JSON ist: Der Dev-Server schreibt sie nicht
 * atomar, ein Lesen mitten im Schreiben sieht sie leer oder halb. Für `expect.poll`, das bei einer Ausnahme abbricht.
 */
export function readJsonWhenComplete<T>(file: string): T | undefined {
  try {
    return readJson<T>(file);
  } catch (e) {
    if (e instanceof SyntaxError) return undefined;
    throw e;
  }
}

/** Feld des Panels, `field` wie `data-field`: `height`, `speed` oder `duration:<animation>`. */
export const valueRow = (page: Page, field: string) => page.locator(`[data-tool="werte"] [data-field="${field}"]`);

/** Tippt `value` in das Feld und übernimmt es mit Enter. Wartet, bis das Feld als geändert gilt. */
export async function setValue(page: Page, field: string, value: string): Promise<void> {
  const input = valueRow(page, field).locator("input");
  await input.fill(value);
  await input.press("Enter");
  await expect(input).toHaveAttribute("aria-invalid", "false");
}

/** Einstellung `w.werte` aus der URL, `null` ohne. */
export const werteParam = (page: Page) => {
  const raw = new URL(page.url()).searchParams.get("w.werte");
  return raw === null ? null : (JSON.parse(raw) as unknown);
};

/**
 * Schickt die Spielfigur nach `to` und misst den Weg in 1000 ms Spielzeit, sobald sie läuft. Die Zeit kommt aus den
 * Zeitstempeln von requestAnimationFrame, auf denen auch die Uhr der Laufzeit läuft (adapters/rafClock.ts), nicht aus
 * der Wanduhr des Tests. Zwischen zwei Frames wird linear eingerechnet. Läuft die Figur keine 1 s: Fehler.
 */
export async function distanceInOneSecond(page: Page, to: { x: number; y: number }): Promise<number> {
  return page.evaluate(({ x, y }) => {
    type Engine = { getState(): { player: { x: number; y: number; path: unknown[] } }; dispatch(c: unknown): { ok: boolean } };
    const engine = (window as unknown as { __engine: Engine }).__engine;
    const start = engine.getState().player;
    if (!engine.dispatch({ type: "walkTo", point: [x, y] }).ok) throw new Error("e2e.walk_refused");
    return new Promise<number>((resolve, reject) => {
      let first: { t: number; x: number; y: number } | undefined;
      let prev: { t: number; d: number } | undefined;
      const frame = (t: number) => {
        const p = engine.getState().player;
        if (!first && (p.x !== start.x || p.y !== start.y)) first = { t, x: p.x, y: p.y };
        if (first) {
          const d = Math.hypot(p.x - first.x, p.y - first.y);
          if (t - first.t >= 1000) return resolve(prev!.d + ((d - prev!.d) * (first.t + 1000 - prev!.t)) / (t - prev!.t));
          if (p.path.length === 0) return reject(new Error("e2e.walk_too_short: Figur stand vor Ablauf von 1 s"));
          prev = { t, d };
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }, to);
}

/**
 * Misst im Browser je Frame die `transform` der Teile in der sichtbaren Ansicht der Spielfigur. Liefert die Zeit in ms
 * (rAF-Zeitstempel), nach der sie sich erst bewegt und danach `stillMs` lang nicht geändert haben, `-1`, wenn das
 * innerhalb von `timeoutMs` nicht geschieht. Eine laufende Animation ohne Pause steht nie still, eine fehlende bewegt nichts.
 */
export function stillAfter(page: Page, stillMs: number, timeoutMs: number): Promise<number> {
  return page.locator('svg[data-room] > g[data-actor="player"]').evaluate(
    (outer, { stillMs, timeoutMs }) =>
      new Promise<number>((resolve) => {
        const parts = [...outer.querySelectorAll('[id^="player--view-"]:not([display="none"]) [data-part]')];
        const pose = () => parts.map((p) => p.getAttribute("transform")).join("|");
        let last = { pose: pose(), since: -1 };
        let start = -1;
        let moved = false;
        const frame = (t: number) => {
          if (start < 0) start = last.since = t;
          const now = pose();
          if (now !== last.pose) {
            last = { pose: now, since: t };
            moved = true;
          }
          if (moved && t - last.since >= stillMs) return resolve(t - start);
          if (t - start > timeoutMs) return resolve(-1);
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
    { stillMs, timeoutMs },
  );
}

/** Wartet, bis die Spielfigur steht. */
export async function waitUntilStanding(page: Page): Promise<void> {
  await expect.poll(async () => (await engineState(page)).player.path.length, { timeout: 15_000 }).toBe(0);
}
