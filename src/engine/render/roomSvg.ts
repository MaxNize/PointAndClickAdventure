// Baut das Raum-<svg> für die Darstellung (FA-E-01, FA-E-02). Die Ebenen des Raum-SVG werden unverändert übernommen
// und mit den Akteuren in die Zeichenreihenfolge aus dem Kern gebracht (Engine-Konzept: Zeichenreihenfolge).
import type { ContentIndex, RoomEntry } from "../core/content/load.ts";
import type { Actor } from "../core/scene/actors.ts";
import { drawOrder } from "../core/scene/drawOrder.ts";
import { BACKGROUND, HOTSPOTS, roomLayerOrder } from "../core/scene/layers.ts";
import type { ContentError } from "../core/schema/index.ts";
import { ROOM_VIEWBOX } from "../core/svg/rules.ts";
import type { ActorAnimator } from "./actorAnimation.ts";
import { buildActor } from "./actorSvg.ts";
import type { Pose } from "./actorPose.ts";
import { roomAnimations, startInRoom, type RoomAnimations } from "./roomAnimation.ts";
import { roomParts, type RoomParts } from "./roomParts.ts";
import { parseSvg, SVG_NS } from "./svgEmbed.ts";

/**
 * `layout` aufrufen, sobald `element` im Dokument hängt: setzt die Akteure auf ihre Position.
 * `parts` blendet die Raumteile ein und aus (FA-E-23), `roomAnimations` spielt die Raumanimationen (FA-E-24).
 */
export type BuiltRoom = {
  element: SVGSVGElement;
  errors: ContentError[];
  layout: () => void;
  place?: PlaceActor;
  parts?: RoomParts;
  /** Raumanimationen auf den Teilen des Raum-SVG, nicht der Figuren (FA-E-24) */
  roomAnimations?: RoomAnimations;
  /** Figurenanimation je Akteur (Schlüssel wie `data-actor`), nur Figuren (FA-E-12) */
  animators?: ReadonlyMap<string, ActorAnimator>;
};

/** Setzt einen Akteur (Schlüssel wie `data-actor`) auf eine neue Pose, z. B. bei jeder Bewegung (FA-E-07). */
export type PlaceActor = (actor: string, pose: Pose) => void;

/** Hotspots sind klickbar, Mittelebenen und Vordergrund lassen Klicks durch (Zeichenreihenfolge, FA-E-05). */
const pointerEvents = (layer: string) => (layer === HOTSPOTS ? "all" : layer === BACKGROUND ? undefined : "none");

// Fehler im Raum-SVG (Parsen, viewBox, Ebenen, Hotspots) meldet der Validator. Hier wird nur gezeichnet.
export function buildRoomSvg(entry: RoomEntry, content: ContentIndex, actors: readonly Actor[]): BuiltRoom {
  const element = document.createElementNS(SVG_NS, "svg");
  element.setAttribute("viewBox", ROOM_VIEWBOX);
  element.setAttribute("data-room", entry.def.id);
  const root = parseSvg(entry.svg);
  if (!root) return { element, errors: [], layout: () => {} };

  const errors: ContentError[] = [];
  const children = [...root.children];
  const groups = children.filter((c) => c.localName === "g");
  const order = roomLayerOrder(groups.map((g) => g.getAttribute("id")), entry.def);

  // Nicht-Gruppen (z. B. <defs>) zuerst, dann Ebenen und Akteure in Zeichenreihenfolge.
  for (const c of children) if (c.localName !== "g") element.append(document.importNode(c, true));
  const layouts: Array<() => void> = [];
  const places = new Map<string, (pose: Pose) => void>();
  const animators = new Map<string, ActorAnimator>();
  const layers: Element[] = [];
  for (const item of drawOrder(order, entry.def, actors)) {
    if ("actor" in item) {
      const built = buildActor(item.actor, content, entry.def);
      errors.push(...built.errors);
      if (built.element) element.append(built.element);
      layouts.push(built.layout);
      if (built.place) places.set(item.actor.key, built.place);
      if (built.animator) animators.set(item.actor.key, built.animator);
      continue;
    }
    const layer = document.importNode(groups.find((g) => g.getAttribute("id") === item.layer)!, true);
    const events = pointerEvents(item.layer);
    if (events) layer.setAttribute("pointer-events", events);
    element.append(layer);
    layers.push(layer);
  }
  const place: PlaceActor = (actor, pose) => places.get(actor)?.(pose);
  const layout = () => layouts.forEach((l) => l());
  const parts = roomParts(layers, entry.def);
  return { element, errors, layout, place, parts, roomAnimations: roomAnimations(entry.def, startInRoom(element)), animators };
}
