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

export type Sample = {
  shown: { x: number; y: number }; state: { x: number; y: number }; moving: boolean; path: string;
  /** Sichtbare Drehpunkt-Marken und ihre größte Abweichung vom Drehpunkt im DOM in Bildschirmpixeln */
  pivots: { count: number; maxPx: number };
};

/** `pivots` aus character.json je Ansicht (side, front, back) der Spielfigur. */
export type PivotsByView = Record<string, [string, [number, number]][]>;

export function pivotsByView(character: string): PivotsByView {
  const def = JSON.parse(fs.readFileSync(fixturePath(`content/characters/${character}/character.json`), "utf8"));
  return Object.fromEntries(Object.entries(def.pivots).map(([view, p]) => [view, Object.entries(p as object)]));
}

/**
 * `frames` Frames lang je Frame im selben Moment: angezeigte Position (`data-value`) und Zustand der Laufzeit, ob die
 * Figur noch einen Weg hat, die gezeichnete Weglinie und jede sichtbare Drehpunkt-Marke gegen den Drehpunkt im DOM
 * (Pivot aus der Fixture-Datei durch die Bildschirmmatrix des Elternelements seines Teils in der gezeigten Ansicht).
 */
export async function sampleFrames(page: Page, frames: number, pivots: PivotsByView): Promise<Sample[]> {
  return page.evaluate(({ frames, pivots, stage }) => {
    type W = { __engine: { getState(): { player: { x: number; y: number; path: unknown[] } } } };
    const value = (field: string) => document.querySelector(`[data-testid="hilfslinien-${field}"]`)!.getAttribute("data-value")!;
    const center = (marker: Element) => {
      const r = marker.querySelector("circle")!.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    const onScreen = (group: Element, part: string, [x, y]: [number, number]) =>
      new DOMPoint(x, y).matrixTransform((group.querySelector(`[data-part="${part}"]`)!.parentElement as unknown as SVGGraphicsElement).getScreenCTM()!);
    const pivotDeviation = () => {
      const view = value("ansicht");
      const group = document.querySelector(`svg[data-room="${stage}"] g[data-actor="player"] [id="player--view-${view}"]`)!;
      const markers = [...document.querySelectorAll('.tr-overlays [data-guide="pivot"]')].filter((m) => m.getAttribute("display") !== "none");
      const deviations = markers.map((m) => {
        const point = (pivots[view] ?? []).find(([part]) => part === m.getAttribute("data-part"));
        if (!point) throw new Error(`Marke ${m.getAttribute("data-part")} ohne Drehpunkt in der Ansicht ${view}`);
        const c = center(m);
        const d = onScreen(group, point[0], point[1]);
        return Math.hypot(c.x - d.x, c.y - d.y);
      });
      return { count: markers.length, maxPx: Math.max(0, ...deviations) };
    };
    const read = () => {
      const { player } = (window as unknown as W).__engine.getState();
      const path = document.querySelector('.tr-overlays [data-guide="weg"]')?.getAttribute("points") ?? "";
      const shown = { x: Number(value("x")), y: Number(value("y")) };
      return { shown, state: { x: player.x, y: player.y }, moving: player.path.length > 0, path, pivots: pivotDeviation() };
    };
    return new Promise<ReturnType<typeof read>[]>((resolve, reject) => {
      const out: ReturnType<typeof read>[] = [];
      const frame = () => {
        try {
          out.push(read());
        } catch (e) {
          return reject(e);
        }
        if (out.length >= frames) resolve(out);
        else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }, { frames, pivots, stage: STAGE });
}

export type FootAndBox = {
  /** Mitte der Fußpunkt-Marke in Raumeinheiten und der Zustand der Spielfigur im selben Moment */
  foot: { x: number; y: number }; state: { x: number; y: number };
  /** Größter Abstand einer Kante des Rahmens von der gezeichneten Spielfigur, in Bildschirmpixeln */
  boxPx: number;
};

/** In einem Zug: Fußpunkt-Marke gegen Zustand, Rahmen gegen die Bildschirmbox der Spielfigur. */
export async function measureFootAndBox(page: Page): Promise<FootAndBox> {
  return page.evaluate((stage) => {
    type W = { __engine: { getState(): { player: { x: number; y: number } } } };
    const room = document.querySelector(`svg[data-room="${stage}"]`) as SVGSVGElement;
    const c = document.querySelector('.tr-overlays [data-guide="fuss"] circle')!.getBoundingClientRect();
    const foot = new DOMPoint(c.x + c.width / 2, c.y + c.height / 2).matrixTransform(room.getScreenCTM()!.inverse());
    const box = document.querySelector('.tr-overlays [data-guide="rahmen"]')!.getBoundingClientRect();
    const actor = room.querySelector('g[data-actor="player"]')!.getBoundingClientRect();
    const edges = [box.left - actor.left, box.top - actor.top, box.right - actor.right, box.bottom - actor.bottom];
    const { player } = (window as unknown as W).__engine.getState();
    return { foot: { x: foot.x, y: foot.y }, state: { x: player.x, y: player.y }, boxPx: Math.max(...edges.map(Math.abs)) };
  }, STAGE);
}

/** Wert einer Zeile des Felds, ungerundet aus `data-value`. */
export const shownValue = (page: Page, field: string) => page.getByTestId(`hilfslinien-${field}`).getAttribute("data-value");
