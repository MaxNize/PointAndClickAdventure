// Geometrie der Drehpunkte in der Figuren-Vorschau (FA-DEV-10). Ein Drehpunkt steht im Koordinatensystem des
// Elternelements seines Teils (Asset-Vertrag: Figur, Keyframe-Player). Bildschirmpunkte werden deshalb über die CTM
// dieses Elternelements zurückgerechnet, nicht über die der Ansicht: Trägt ein übergeordnetes Teil ein eigenes
// transform, stimmt nur so die Koordinate.
import type { Point } from "../../core/schema/common.ts";

export type PartInfo = { part: string; el: SVGGraphicsElement; parent: SVGGraphicsElement };

/** Teile einer Ansicht ohne Anker, je Name das erste, wie es auch der Keyframe-Player nimmt. */
export function partsOf(view: Element): PartInfo[] {
  const seen = new Set<string>();
  const out: PartInfo[] = [];
  for (const el of view.querySelectorAll<SVGGraphicsElement>("[data-part]")) {
    const part = el.getAttribute("data-part") ?? "";
    const parent = el.parentElement;
    if (part === "anchor" || seen.has(part) || !(parent instanceof SVGGraphicsElement)) continue;
    seen.add(part);
    out.push({ part, el, parent });
  }
  return out;
}

/** Matrix vom Koordinatensystem von `from` in das von `to`. Beide müssen sichtbar im Dokument hängen. */
export function relMatrix(to: SVGGraphicsElement, from: SVGGraphicsElement): DOMMatrix | undefined {
  const a = to.getScreenCTM();
  const b = from.getScreenCTM();
  return a && b ? a.inverse().multiply(b) : undefined;
}

export const matrixAttr = (m: DOMMatrix) => `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`;

const round = (p: DOMPoint): Point => [Math.round(p.x), Math.round(p.y)];

/** Bildschirmpunkt → Koordinaten im Elternelement des Teils, auf ganze Einheiten gerundet. */
export function clientToParent(info: PartInfo, clientX: number, clientY: number): Point | undefined {
  const m = info.parent.getScreenCTM();
  return m ? round(new DOMPoint(clientX, clientY).matrixTransform(m.inverse())) : undefined;
}

/** Mitte des Teils im Koordinatensystem seines Elternelements: Startpunkt für Teile ohne Drehpunkt. */
export function centerInParent(info: PartInfo): Point {
  const b = info.el.getBBox();
  const center = new DOMPoint(b.x + b.width / 2, b.y + b.height / 2);
  const m = relMatrix(info.parent, info.el);
  return round(m ? center.matrixTransform(m) : center);
}
