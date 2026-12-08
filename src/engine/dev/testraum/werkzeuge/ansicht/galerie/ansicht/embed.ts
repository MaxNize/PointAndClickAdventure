// SVG einer Kachel der Asset-Galerie (FA-DEV-23), eingebettet wie in der Engine: `parseSvg`, Kopie in dieses Dokument,
// jede ID mit dem Präfix der Kachel (`prefixIds`), damit sich gleiche IDs verschiedener Assets nicht stören. Eine Figur
// zeigt nur die Ansicht der Kachel (`buildView` der Figuren-Vorschau), ein Raum seine Ebenen in der Reihenfolge des
// Spiels. Gebaut wird je Kachel einmal und erst wieder, wenn sich ihr SVG ändert (Hot Reload).
import { roomLayerOrder } from "../../../../../../core/scene/layers.ts";
import { parseSvg, prefixIds, SVG_NS, viewBoxOf } from "../../../../../../render/svgEmbed.ts";
import { buildView } from "../../../../../figuren-vorschau/viewSvg.ts";
import type { Tile } from "../logik/tiles.ts";

type Size = { width: number; height: number };
export type Embedded = { element: SVGSVGElement; size?: Size } | { code: string; message: string };

const instanceOf = (tile: Tile) => `galerie-${tile.key.replace(/:/g, "-")}`;
const sizeOf = (root: Element): Size | undefined => {
  const vb = viewBoxOf(root);
  return vb && { width: vb.width, height: vb.height };
};

/** Raum: Nicht-Gruppen (z. B. `defs`) zuerst, dann die Ebenen in Zeichenreihenfolge, wie `buildRoomSvg`. */
function orderRoom(svg: Element, tile: Tile): void {
  if (!tile.room) return;
  const groups = [...svg.children].filter((c) => c.localName === "g");
  for (const id of roomLayerOrder(groups.map((g) => g.getAttribute("id")), tile.room)) {
    const layer = groups.find((g) => g.getAttribute("id") === id);
    if (layer) svg.append(layer);
  }
}

function embedFile(tile: Tile, text: string): Embedded {
  const root = parseSvg(text);
  if (!root) return { code: "svg.parse", message: "kein gültiges SVG" };
  const element = document.importNode(root, true);
  if (tile.kind === "room") orderRoom(element, tile);
  prefixIds(element, instanceOf(tile));
  element.removeAttribute("width");
  element.removeAttribute("height");
  const size = sizeOf(root);
  return size ? { element, size } : { element };
}

function embedView(tile: Tile, text: string): Embedded {
  const built = buildView(text, tile.view!, instanceOf(tile));
  if (!("group" in built)) return built;
  const element = document.createElementNS(SVG_NS, "svg");
  if (built.viewBox) element.setAttribute("viewBox", built.viewBox);
  element.append(built.group);
  const size = sizeOf(element);
  return size ? { element, size } : { element };
}

function embed(tile: Tile): Embedded {
  if (tile.svg === undefined) return { code: `${tile.kind === "character-view" ? "character" : tile.kind}.svg-missing`, message: "SVG fehlt" };
  const result = tile.kind === "character-view" ? embedView(tile, tile.svg) : embedFile(tile, tile.svg);
  if ("element" in result) {
    result.element.setAttribute("aria-hidden", "true");
    result.element.setAttribute("focusable", "false");
  }
  return result;
}

const cache = new Map<string, { svg: string | undefined; room: unknown; result: Embedded }>();

/** Eingebettetes SVG der Kachel, aus dem Speicher, solange SVG und Raum gleich sind. */
export function embedTile(tile: Tile): Embedded {
  const hit = cache.get(tile.key);
  if (hit && hit.svg === tile.svg && hit.room === tile.room) return hit.result;
  const result = embed(tile);
  cache.set(tile.key, { svg: tile.svg, room: tile.room, result });
  return result;
}

/** Gibt gebaute SVGs frei, deren Kachel es im Inhalt nicht mehr gibt (Hot Reload, gelöschtes Asset). */
export function releaseTiles(keep: ReadonlySet<string>): void {
  for (const key of cache.keys()) if (!keep.has(key)) cache.delete(key);
}

/** Breite × Höhe der viewBox für die Beschriftung. */
export const sizeLabel = (size: Size | undefined) => (size ? `${size.width} × ${size.height}` : "ohne viewBox");
