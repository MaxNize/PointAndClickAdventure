// Abgleich des Werkzeugs „Hilfslinien“ mit Laufzeit und Bühne (FA-DEV-21, Architektur: Testraum), ohne React je Frame.
// `sync` setzt nur DOM-Attribute und läuft (1) nach jedem Render: Laden auch in der Pause, `restage`, Hot Reload, andere
// Auswahl, neue Werte über `update`; (2) synchron bei `actorMoved` und `actorActivityChanged` im Tick der Laufzeit, damit
// die angezeigte Pose nie einen Frame hinterherläuft; (3) je Frame für das, was GSAP bewegt (Drehpunkte, Rahmen,
// `data-animation`) und für den Weg, der sich bei `dispatch` ohne `actorMoved` ändert.
import { useCallback, useLayoutEffect, useRef } from "react";
import type { Point } from "../../../../../../core/schema/index.ts";
import type { TestraumContext } from "../../../../shell/tool.ts";
import { applyMatrix } from "../werte.ts";

type Sync = (ctx: TestraumContext) => void;

/** Ruft `sync` mit dem aktuellen Kontext, nach jedem Render, bei Ereignissen der Laufzeit und je Frame. */
export function useLive(ctx: TestraumContext, sync: Sync): void {
  const latest = useRef({ ctx, sync, failed: "" });
  latest.current.ctx = ctx;
  latest.current.sync = sync;
  const run = useCallback(() => {
    const l = latest.current;
    try {
      l.sync(l.ctx);
      l.failed = "";
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (message !== l.failed) l.ctx.report({ code: "testraum.tool-failed", message: `hilfslinien: ${message}` });
      l.failed = message;
    }
  }, []);
  useLayoutEffect(run);
  const { events } = ctx.runtime;
  useLayoutEffect(() => {
    // Synchron für die Werte aus dem Zustand. Die Bühne setzt die Figur erst in ihrem eigenen Zuhörer, der nach diesem
    // angemeldet ist (die Ebene ist Kind der Bühne): Drehpunkte und Rahmen misst deshalb ein Mikrotask danach, vor dem Bild.
    const onChange = () => {
      run();
      queueMicrotask(run);
    };
    const offs = [events.on("actorMoved", onChange), events.on("actorActivityChanged", onChange)];
    return () => offs.forEach((off) => off());
  }, [events, run]);
  useLayoutEffect(() => {
    let handle = 0;
    const frame = () => {
      run();
      handle = requestAnimationFrame(frame);
    };
    handle = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(handle);
  }, [run]);
}

/** Gruppe des Akteurs `key` (`data-actor`) in der Bühne. */
export const actorElement = (ctx: TestraumContext, key: string): SVGGElement | null =>
  ctx.scene?.element.querySelector<SVGGElement>(`[data-actor="${CSS.escape(key)}"]`) ?? null;

/** Bildschirm → Raumeinheiten der Bühne. */
const toRoom = (ctx: TestraumContext): DOMMatrix | undefined => ctx.scene?.element.getScreenCTM()?.inverse();

/**
 * Lage der Drehpunkte auf der Bühne in Raumeinheiten. Ein Drehpunkt steht im Koordinatensystem des Elternelements seines
 * Teils (Asset-Vertrag: Figur), deshalb zählen alle Transforms bis dorthin: Pose, Tiefe, Spiegelung, Transforms aus der
 * Datei und laufende Animationen der Elternteile. Fehlt das Teil, gilt die Ansichtsgruppe. `undefined`: nicht messbar.
 */
export function pivotPoints(ctx: TestraumContext, key: string, view: string, pivots: readonly [string, Point][]): (Point | undefined)[] {
  const inverse = toRoom(ctx);
  const group = actorElement(ctx, key)?.querySelector(`[id="${CSS.escape(`${key}--view-${view}`)}"]`);
  return pivots.map(([part, point]) => {
    const parent = group?.querySelector(`[data-part="${CSS.escape(part)}"]`)?.parentElement ?? group;
    const ctm = (parent as SVGGraphicsElement | null | undefined)?.getScreenCTM?.();
    return inverse && ctm ? applyMatrix(inverse.multiply(ctm), point) : undefined;
  });
}

/** Rahmen des Akteurs (achsparallel, wie gezeichnet) in Raumeinheiten, `undefined` ohne Akteur oder ohne Fläche. */
export function actorBox(ctx: TestraumContext, key: string): { x: number; y: number; width: number; height: number } | undefined {
  const inverse = toRoom(ctx);
  const r = actorElement(ctx, key)?.getBoundingClientRect();
  if (!inverse || !r || r.width === 0) return undefined;
  const a = new DOMPoint(r.left, r.top).matrixTransform(inverse);
  const b = new DOMPoint(r.right, r.bottom).matrixTransform(inverse);
  return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
}

/** Setzt ein Attribut nur bei Änderung. `undefined` entfernt es. */
export function setAttr(el: Element, name: string, value: string | undefined): void {
  if (value === undefined) el.removeAttribute(name);
  else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
