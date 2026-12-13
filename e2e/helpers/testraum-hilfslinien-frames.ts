// Helfer der E2E-Tests zum Werkzeug „Hilfslinien“ (FA-DEV-21): einen beliebigen Akteur Frame für Frame abtasten, z. B.
// eine gesetzte Figur nach der Auswahl oder die Spielfigur mit erzwungener Schleife in der Pause. Alles in Raumeinheiten
// der Bühne und in jedem Frame im selben Moment gelesen. Keine Spec-Datei, damit Playwright hier keine Tests sucht.
import type { Page } from "@playwright/test";
import type { PivotsByView } from "./testraum-hilfslinien";
import { STAGE } from "./testraum";

export type ActorFrame = {
  /** Angezeigte Position (`data-value`) und Mitte des aktiven Ankers der Darstellung */
  shown: { x: number; y: number }; anchor: { x: number; y: number };
  /** Gezeigte Ansicht laut Feld */
  view: string;
  /** Sichtbare Drehpunkt-Marken, ihre Lage (aus `transform`) und der Drehpunkt im DOM, beide in Raumeinheiten */
  pivots: { part: string; marker: { x: number; y: number }; dom: { x: number; y: number } }[];
};

/**
 * `frames` Frames lang je `requestAnimationFrame` (nach den Callbacks von Uhr und Werkzeug angemeldet, also nach ihnen
 * im Frame): Werte des Felds und Lage der Marken gegen den DOM des Akteurs `key`. `pivots` aus character.json.
 */
export function sampleActor(page: Page, key: string, frames: number, pivots: PivotsByView): Promise<ActorFrame[]> {
  return page.evaluate(({ key, frames, pivots, stage }) => {
    const room = document.querySelector(`svg[data-room="${stage}"]`) as SVGSVGElement;
    const value = (field: string) => document.querySelector(`[data-testid="hilfslinien-${field}"]`)!.getAttribute("data-value")!;
    const toRoom = (el: Element, x: number, y: number) => {
      const p = new DOMPoint(x, y).matrixTransform(room.getScreenCTM()!.inverse().multiply((el as SVGGraphicsElement).getScreenCTM()!));
      return { x: p.x, y: p.y };
    };
    const actor = () => room.querySelector(`[data-actor="${key}"]`)!;
    const anchor = () => {
      const a = actor().querySelector("[data-active-anchor]") as SVGGraphicsElement;
      const b = a.getBBox();
      return toRoom(a, b.x + b.width / 2, b.y + b.height / 2);
    };
    const marker = (m: SVGGElement) => {
      const t = m.transform.baseVal.consolidate()!.matrix;
      return { x: t.e, y: t.f };
    };
    const pivotsNow = (view: string) => {
      const group = actor().querySelector(`[id="${key}--view-${view}"]`)!;
      const shown = [...document.querySelectorAll<SVGGElement>('.tr-overlays [data-guide="pivot"]')].filter((m) => m.getAttribute("display") !== "none");
      return shown.map((m) => {
        const part = m.getAttribute("data-part")!;
        const [, [x, y]] = (pivots[view] ?? []).find(([p]) => p === part)!;
        return { part, marker: marker(m), dom: toRoom(group.querySelector(`[data-part="${part}"]`)!.parentElement!, x, y) };
      });
    };
    const read = () => {
      const view = value("ansicht");
      return { shown: { x: Number(value("x")), y: Number(value("y")) }, anchor: anchor(), view, pivots: pivotsNow(view) };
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
  }, { key, frames, pivots, stage: STAGE });
}

/** Größter Abstand einer Marke von ihrem Drehpunkt im DOM über alle Frames, in Raumeinheiten. */
export const maxPivotLag = (frames: readonly ActorFrame[]): number =>
  Math.max(0, ...frames.flatMap((f) => f.pivots.map((p) => Math.hypot(p.marker.x - p.dom.x, p.marker.y - p.dom.y))));

/** Wie weit sich die Drehpunkte im DOM über die Frames bewegt haben (größte Spanne je Teil), in Raumeinheiten. */
export function pivotTravel(frames: readonly ActorFrame[]): number {
  const parts = new Set(frames.flatMap((f) => f.pivots.map((p) => p.part)));
  const spans = [...parts].map((part) => {
    const at = frames.flatMap((f) => f.pivots.filter((p) => p.part === part).map((p) => p.dom));
    return Math.hypot(Math.max(...at.map((p) => p.x)) - Math.min(...at.map((p) => p.x)), Math.max(...at.map((p) => p.y)) - Math.min(...at.map((p) => p.y)));
  });
  return Math.max(0, ...spans);
}
