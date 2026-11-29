// Eine Ansicht einer Figur als eigene SVG-Gruppe für die Figuren-Vorschau (FA-DEV-15). Jeder Eintrag bekommt seine
// eigene Kopie mit präfixten IDs, sonst kollidieren Verweise wie `url(#hose)` zwischen den Einträgen.
import type { View } from "../../core/scene/view.ts";
import type { ContentError } from "../../core/schema/index.ts";
import { parseSvg, prefixIds, SVG_NS, viewBoxOf } from "../../render/svgEmbed.ts";

export type BuiltView = { group: SVGGElement; view: Element; viewBox?: string };
type Failure = Omit<ContentError, "file">;

const VIEW_IDS = ["view-side", "view-front", "view-back"];

/**
 * Kopie der Figur mit nur der Ansicht `view`, dazu alles außerhalb der Ansichtsgruppen (z. B. `defs`). Sichtbarkeit
 * der Ansichtsgruppe setzt die Engine, Angaben in der Datei entfallen (Asset-Vertrag: Figur).
 */
export function buildView(svgText: string, view: View, instance: string): BuiltView | Failure {
  const root = parseSvg(svgText);
  if (!root) return { code: "svg.parse", message: "character.svg ist kein gültiges SVG" };
  const group = document.createElementNS(SVG_NS, "g");
  for (const child of [...root.children])
    if (!VIEW_IDS.includes(child.id) || child.id === `view-${view}`) group.append(document.importNode(child, true));
  prefixIds(group, instance);
  const viewEl = group.querySelector(`[id="${instance}--view-${view}"]`);
  if (!viewEl) return { code: "character.view-missing", message: `Ansichtsgruppe „view-${view}“ fehlt` };
  viewEl.removeAttribute("display");
  viewEl.removeAttribute("visibility");
  const vb = viewBoxOf(root);
  return { group, view: viewEl, viewBox: vb && `${vb.x} ${vb.y} ${vb.width} ${vb.height}` };
}
