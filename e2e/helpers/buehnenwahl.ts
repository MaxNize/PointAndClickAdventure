// Helfer der E2E-Tests zum Werkzeug „Bühne wählen“ des Testraums (FA-DEV-24): Räume des Testinhalts, ihre Ausgänge,
// Bühne wählen, Akteure zählen, Hintergrund und Ausgänge auf der Bühne messen. Keine Spec-Datei.
import fs from "node:fs";
import type { Page } from "@playwright/test";
import type { RoomPoint } from "./raum";
import { fixturePath } from "./raumwechsel";
import { STAGE, waitForEpoch } from "./testraum";

type FixtureRoom = {
  walkable: { outer: [number, number][] };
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

/** Liegt `p` in der begehbaren Fläche des Raums (Punkt im Polygon `outer`, Rand zählt mit, Toleranz 1 Einheit)? */
export function insideWalkable(room: string, p: RoomPoint): boolean {
  const outer = fixtureRoom(room).walkable.outer;
  const xs = outer.map(([x]) => x);
  const ys = outer.map(([, y]) => y);
  // Die Räume des Testinhalts haben rechteckige Flächen: Das umschließende Rechteck genügt.
  return p.x >= Math.min(...xs) - 1 && p.x <= Math.max(...xs) + 1 && p.y >= Math.min(...ys) - 1 && p.y <= Math.max(...ys) + 1;
}
