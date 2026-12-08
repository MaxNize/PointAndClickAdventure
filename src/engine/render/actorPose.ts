// Position, Skalierung und Ansicht eines eingebetteten Akteurs (FA-E-07, FA-E-10, FA-E-11, Spiegelung FA-E-28). Läuft beim Aufbau und
// bei jeder Bewegung und setzt nur Attribute, ohne React-Re-Render pro Frame (Engine-Konzept: Zeitmodell).
import { depthScale } from "../core/scene/depth.ts";
import { viewOfFacing, type View } from "../core/scene/view.ts";
import type { Facing, Room } from "../core/schema/index.ts";

/** Wo ein Akteur steht und wohin er schaut, in viewBox-Einheiten des Raums. */
export type Pose = { x: number; y: number; facing: Facing };

export type PoseTarget = {
  /** äußere Gruppe mit `data-actor`, trägt das Transform */
  outer: SVGGElement;
  /** eingebettete, präfixte Kopie der Datei */
  body: SVGGElement;
  key: string;
  kind: "character" | "item" | "prop";
  depth: Room["depth"];
  /** Raumeinheiten je Einheit der viewBox bei Skalierung 1 */
  unit: number;
  /** nur Props: waagerecht gespiegelt um den Anker (FA-E-28) */
  flip?: boolean | undefined;
  /** Nach jedem Wechsel der Ansicht, mit Name und Gruppe der neuen Ansicht (Figurenanimation, FA-E-12). */
  onView?: (view: View, group: Element) => void;
};

const ACTIVE = "data-active-anchor";
const VIEWS = ["side", "front", "back"] as const;

/** Ansichtsgruppe zur Blickrichtung in der präfixten Kopie. Gegenstände und Props haben keine Ansichten. */
function viewElement(t: PoseTarget, facing: Facing): Element | null {
  if (t.kind !== "character") return t.body;
  return t.body.querySelector(`:scope > [id="${t.key}--view-${viewOfFacing(facing).view}"]`);
}

/** Zeigt nur `view` und setzt den aktiven Anker auf deren Anker. */
function showView(t: PoseTarget, view: Element): void {
  if (t.kind !== "character") return;
  for (const name of VIEWS) {
    const v = t.body.querySelector(`:scope > [id="${t.key}--view-${name}"]`);
    if (v === view) v.removeAttribute("display");
    else v?.setAttribute("display", "none");
  }
  t.body.querySelector(`[${ACTIVE}]`)?.removeAttribute(ACTIVE);
  view.querySelector('[data-part="anchor"]')?.setAttribute(ACTIVE, "");
}

/** Mitte des aktiven Ankers in Koordinaten von `body`. Die Ansicht muss sichtbar sein, sonst ist die Box leer. */
function anchorOffset(body: SVGGElement): DOMPoint {
  const a = body.querySelector<SVGGraphicsElement>(`[${ACTIVE}]`)!;
  const box = a.getBBox();
  const m = body.getCTM()!.inverse().multiply(a.getCTM()!);
  return new DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(m);
}

/**
 * Setzer für die Pose eines Akteurs. Erst aufrufen, wenn der Akteur im Dokument hängt. Wechselt die Blickrichtung
 * die Ansicht, wird umgeschaltet und der Anker der neuen Ansicht gemessen (einmal je Ansicht).
 */
export function actorPlacer(t: PoseTarget): (pose: Pose) => void {
  const offsets = new Map<Element, DOMPoint>();
  let shown: Element | undefined;
  return (pose) => {
    const view = viewElement(t, pose.facing) ?? shown;
    if (!view) return;
    const changed = view !== shown;
    if (changed) showView(t, view);
    shown = view;
    const p = offsets.get(view) ?? anchorOffset(t.body);
    offsets.set(view, p);
    // Erst nach dem Messen, damit der Anker in der Ruhepose gemessen wird.
    if (changed) t.onView?.(viewOfFacing(pose.facing).view, view);
    const scale = depthScale(pose.y, t.depth) * t.unit;
    // Gespiegelt durch die Ansicht (Figur nach links) oder durch `flip` der Platzierung (Prop, FA-E-28).
    const sx = viewOfFacing(pose.facing).flipped !== (t.flip === true) ? -scale : scale;
    t.outer.setAttribute("transform", `translate(${pose.x} ${pose.y}) scale(${sx} ${scale}) translate(${-p.x} ${-p.y})`);
  };
}
