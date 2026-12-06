// Inventar-Icon eines Gegenstands (FA-G-10, Asset-Vertrag: Gegenstand, `icon.svg` mit viewBox 0 0 128 128). Das SVG
// wird inline eingebettet. Jede ID bekommt das Präfix `inventar-<gegenstand-id>--`, damit sie weder mit dem Raum noch
// mit dem Gegenstand im Raum (`gegenstand-<id>--`) kollidiert (Engine-Konzept: SVG einbetten und ID-Namensraum).
import { parseSvg, prefixIds } from "../svgEmbed.ts";

/** Präfix der IDs im Icon von `item`. */
export const iconInstance = (item: string) => `inventar-${item}`;

/**
 * Eingebettetes Icon oder `undefined`, wenn `icon.svg` fehlt oder kaputt ist (das meldet der Validator). `instance`
 * ist das ID-Präfix, eine zweite Kopie im DOM (z. B. die Gegenstands-Auswahl, FA-E-14) braucht ein eigenes.
 */
export function buildItemIcon(svgText: string | undefined, item: string, instance = iconInstance(item)): SVGSVGElement | undefined {
  const root = svgText === undefined ? undefined : parseSvg(svgText);
  if (!root) return undefined;
  const icon = document.importNode(root, true);
  prefixIds(icon, instance);
  icon.removeAttribute("width");
  icon.removeAttribute("height");
  icon.setAttribute("data-icon", item);
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("focusable", "false");
  return icon;
}
