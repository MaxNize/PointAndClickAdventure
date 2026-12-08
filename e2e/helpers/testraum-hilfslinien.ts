// Helfer der E2E-Tests zum Werkzeug „Hilfslinien“ des Testraums (FA-DEV-21): Fälle aus den Fixture-Dateien berechnen,
// Drehpunkt-Marken gegen die Lage im DOM messen und angezeigte Werte gegen `window.__engine.getState()` abtasten.
// Keine Spec-Datei, damit Playwright hier keine Tests sucht.
import fs from "node:fs";
import type { Page } from "@playwright/test";
import { fixturePath } from "./raumwechsel";
import { fixtureCharacters, STAGE } from "./testraum";

export const FACINGS = ["right", "left", "front", "back"] as const;
export type Facing = (typeof FACINGS)[number];
const VIEW_OF: Record<Facing, string> = { right: "side", left: "side", front: "front", back: "back" };

export type Case = { character: string; facing: Facing; view: string; pivots: [string, [number, number]][] };

/** Je Fixture-Figur und Blickrichtung die `pivots` der gezeigten Ansicht aus character.json. */
export function pivotCases(): Case[] {
  return fixtureCharacters().flatMap((character) => {
    const def = JSON.parse(fs.readFileSync(fixturePath(`content/characters/${character}/character.json`), "utf8"));
    return FACINGS.map((facing) => ({ character, facing, view: VIEW_OF[facing], pivots: Object.entries(def.pivots[VIEW_OF[facing]] ?? {}) as Case["pivots"] }));
  });
}

/** `speed` und `height` aus character.json. */
export function characterDef(character: string): { speed: number; height: number } {
  return JSON.parse(fs.readFileSync(fixturePath(`content/characters/${character}/character.json`), "utf8"));
}

/** Query für die Einstellung `w.hilfslinien`. */
export const guidesQuery = (guides: readonly string[]) => `w.hilfslinien=${encodeURIComponent(JSON.stringify(guides))}`;

export type PivotMeasure = { part: string; marker: { x: number; y: number } | null; dom: { x: number; y: number } | null };

/**
 * In einem Zug: Mitte jeder sichtbaren Marke auf dem Bildschirm und der Drehpunkt aus der Fixture-Datei durch die
 * Bildschirmmatrix des Elternelements seines Teils in der gezeigten Ansicht der Spielfigur (Asset-Vertrag: Figur).
 */
export async function measurePivots(page: Page, c: Case): Promise<PivotMeasure[]> {
  return page.evaluate(({ stage, c }) => {
    const actor = document.querySelector(`svg[data-room="${stage}"] g[data-actor="player"]`)!;
    const group = actor.querySelector(`[id="player--view-${c.view}"]`)!;
    const markers = [...document.querySelectorAll('.tr-overlays [data-guide="pivot"]')];
    const center = (marker: Element | undefined) => {
      const r = marker?.querySelector("circle")?.getBoundingClientRect();
      return r && r.width > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    };
    const onScreen = (part: string, x: number, y: number) => {
      const parent = group.querySelector(`[data-part="${part}"]`)?.parentElement as SVGGraphicsElement | null | undefined;
      const p = parent?.getScreenCTM() && new DOMPoint(x, y).matrixTransform(parent.getScreenCTM()!);
      return p ? { x: p.x, y: p.y } : null;
    };
    return c.pivots.map(([part, [x, y]], i) => ({
      part: markers[i]?.getAttribute("data-part") ?? "",
      marker: center(markers[i]),
      dom: onScreen(part, x, y),
    }));
  }, { stage: STAGE, c });
}

export type Sample = { shown: { x: number; y: number }; state: { x: number; y: number }; moving: boolean; path: string };

/**
 * `frames` Frames lang je Frame angezeigte Position (`data-value`) und Zustand der Laufzeit, jeweils im selben Moment
 * gelesen. Dazu, ob die Figur noch einen Weg hat, und die gezeichnete Weglinie.
 */
export async function sampleFrames(page: Page, frames: number): Promise<Sample[]> {
  return page.evaluate((frames) => {
    type W = { __engine: { getState(): { player: { x: number; y: number; path: unknown[] } } } };
    const value = (field: string) => Number(document.querySelector(`[data-testid="hilfslinien-${field}"]`)!.getAttribute("data-value"));
    const read = () => {
      const { player } = (window as unknown as W).__engine.getState();
      const path = document.querySelector('.tr-overlays [data-guide="weg"]')?.getAttribute("points") ?? "";
      return { shown: { x: value("x"), y: value("y") }, state: { x: player.x, y: player.y }, moving: player.path.length > 0, path };
    };
    return new Promise<ReturnType<typeof read>[]>((resolve) => {
      const out: ReturnType<typeof read>[] = [];
      const frame = () => {
        out.push(read());
        if (out.length >= frames) resolve(out);
        else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }, frames);
}

/** Wert einer Zeile des Felds, ungerundet aus `data-value`. */
export const shownValue = (page: Page, field: string) => page.getByTestId(`hilfslinien-${field}`).getAttribute("data-value");
