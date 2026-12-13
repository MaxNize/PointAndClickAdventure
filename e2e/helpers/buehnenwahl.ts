// Helfer der E2E-Tests zum Werkzeug „Bühne wählen“ des Testraums (FA-DEV-24): Räume des Testinhalts, ihre Ausgänge,
// Bühne wählen, Akteure zählen, Hintergrund und Ausgänge auf der Bühne messen. Keine Spec-Datei.
import fs from "node:fs";
import type { Page } from "@playwright/test";
import type { RoomPoint } from "./raum";
import { fixturePath } from "./raumwechsel";
import { STAGE, waitForEpoch } from "./testraum";

type FixtureRoom = {
  walkable: { outer: [number, number][]; holes?: [number, number][][] };
  depth: { far: { y: number; scale: number }; near: { y: number; scale: number } };
  hotspots?: Record<string, { exit?: unknown }>;
  parts?: Record<string, unknown>;
  animations?: { part: string }[];
};

/** IDs aller Räume des Testinhalts (Ordner mit room.json), sortiert. */
export function fixtureRooms(): string[] {
  const dir = fixturePath("content/rooms");
  return fs.readdirSync(dir).filter((id) => fs.existsSync(`${dir}/${id}/room.json`)).sort();
}

export const fixtureRoom = (id: string): FixtureRoom => JSON.parse(fs.readFileSync(fixturePath(`content/rooms/${id}/room.json`), "utf8"));

export const fixtureRoomSvg = (id: string): string => fs.readFileSync(fixturePath(`content/rooms/${id}/room.svg`), "utf8");

/** Hotspots mit `exit` aus room.json. */
export const exitHotspots = (id: string): string[] =>
  Object.entries(fixtureRoom(id).hotspots ?? {}).filter(([, h]) => h.exit !== undefined).map(([hotspot]) => hotspot);

/** Teile mit Raumanimation, die ohne Flags sichtbar sind (kein Eintrag in `parts`): Ihre Animation läuft sofort. */
export const animatedParts = (id: string): string[] => {
  const { parts = {}, animations = [] } = fixtureRoom(id);
  return [...new Set(animations.map((a) => a.part))].filter((p) => !(p in parts));
};

/** Wählt die Bühne im Panel (`_studio` oder Raum-ID) und wartet auf die neue Laufzeit `epoch`. */
export async function chooseStage(page: Page, value: string, epoch: number): Promise<void> {
  await page.getByTestId("testraum-buehne").selectOption(value);
  await waitForEpoch(page, epoch);
}

/** Akteure auf der Bühne: Spielfigur, gesetzte Figuren und Gegenstände. */
export const stageActors = (page: Page) =>
  page.locator(`svg[data-room="${STAGE}"] [data-character], svg[data-room="${STAGE}"] [data-item]`);

/** Erstes Element in `layer-background` auf der Bühne und im Raum-SVG des Testinhalts, als Markup ohne Leerraum. */
export async function firstBackground(page: Page, room: string): Promise<{ shown: string; file: string }> {
  return page.evaluate(
    ({ stage, svg }) => {
      // Beide als XML: Das Raum-SVG hängt im HTML-Dokument, outerHTML schriebe dort `<rect></rect>` statt `<rect/>`.
      const xml = new XMLSerializer();
      const markup = (el: Element | null | undefined) =>
        el ? xml.serializeToString(el).replace(/\s+/g, " ").replace(/ xmlns="[^"]*"/g, "") : "";
      const shown = document.querySelector(`svg[data-room="${stage}"] > g#layer-background`)?.firstElementChild;
      const file = new DOMParser().parseFromString(svg, "image/svg+xml").querySelector("#layer-background")?.firstElementChild;
      return { shown: markup(shown), file: markup(file) };
    },
    { stage: STAGE, svg: fixtureRoomSvg(room) },
  );
}

/** Mitte eines Hotspot-Rechtecks auf der Bühne in Raumeinheiten (das Raum-SVG bleibt, nur die Definition fehlt). */
export async function hotspotCenter(page: Page, hotspot: string): Promise<RoomPoint> {
  return page.locator(`svg[data-room="${STAGE}"] #${hotspot}`).evaluate((el) => {
    const b = (el as SVGGraphicsElement).getBBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
}

/** ID des obersten Elements mit ID am Raumpunkt `at`, gemessen am Bildschirmpixel wie `clickStage` (elementFromPoint). */
export async function idAt(page: Page, at: RoomPoint): Promise<string | undefined> {
  return page.locator(`svg[data-room="${STAGE}"]`).evaluate((svg, p) => {
    const s = new DOMPoint(p.x, p.y).matrixTransform((svg as SVGSVGElement).getScreenCTM()!);
    return document.elementFromPoint(Math.round(s.x), Math.round(s.y))?.closest("[id]")?.id;
  }, at);
}

// Geometrie der begehbaren Fläche, unabhängig vom Kern nachgerechnet: Außenrand `outer` ohne die Löcher `holes`.
type Ring = [number, number][];
const edges = (ring: Ring) => ring.map((a, i) => [a, ring[(i + 1) % ring.length]!] as const);

function closestOnEdge(p: RoomPoint, [a, b]: readonly [[number, number], [number, number]]): RoomPoint {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / len2));
  return { x: a[0] + t * dx, y: a[1] + t * dy };
}

/** Strahltest gerade-ungerade. */
const inRing = (p: RoomPoint, ring: Ring) =>
  edges(ring).filter(([a, b]) => a[1] > p.y !== b[1] > p.y && a[0] + ((p.y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]) > p.x).length % 2 === 1;

const rings = (room: string): Ring[] => [fixtureRoom(room).walkable.outer, ...(fixtureRoom(room).walkable.holes ?? [])];

/** Nächster Punkt auf einem Rand der Fläche (Außenrand oder Loch). */
export function closestEdgePoint(room: string, p: RoomPoint): RoomPoint {
  const candidates = rings(room).flatMap(edges).map((e) => closestOnEdge(p, e));
  return candidates.reduce((best, c) => (Math.hypot(c.x - p.x, c.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? c : best));
}

/** Liegt `p` in der begehbaren Fläche (im Außenrand, in keinem Loch)? Der Rand zählt mit, Toleranz 1 Einheit. */
export function insideWalkable(room: string, p: RoomPoint): boolean {
  const [outer, ...holes] = rings(room);
  const edge = closestEdgePoint(room, p);
  if (Math.hypot(edge.x - p.x, edge.y - p.y) <= 1) return true;
  return inRing(p, outer!) && !holes.some((h) => inRing(p, h));
}
