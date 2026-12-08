// Helfer der E2E-Tests zur Asset-Galerie im Testraum (FA-DEV-23): erwartete Kacheln, unabhängig vom Code der Galerie
// aus den Dateien des Testinhalts berechnet, und die Kacheln auf der Seite. Keine Spec-Datei, damit Playwright hier
// keine Tests sucht.
import fs from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { waitForEngine } from "./raum";
import { fixturePath } from "./raumwechsel";

export const TILE_KINDS = ["icon", "world", "room", "character-view"] as const;
export type TileKind = (typeof TILE_KINDS)[number];

const VIEWS = ["side", "front", "back"];
const dirs = (dir: string) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => fs.statSync(path.join(dir, d)).isDirectory()) : []);

/** Gegenstands-IDs mit der Datei `name` (icon.svg, world.svg), flach oder im Typordner. */
function itemsWith(name: string): string[] {
  const dir = fixturePath("content/items");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true, encoding: "utf8" }) : [];
  return files.filter((f) => path.basename(f) === name).map((f) => path.basename(path.dirname(f)));
}

/** Typ (`type` aus item.json) je Gegenstands-ID, flach oder im Typordner. */
export function fixtureItemTypes(): Record<string, string> {
  const dir = fixturePath("content/items");
  const files = fs.readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => path.basename(f) === "item.json");
  return Object.fromEntries(
    files.map((f) => [path.basename(path.dirname(f)), JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).type as string]),
  );
}

const characterIds = () => {
  const dir = fixturePath("content/characters");
  return dirs(dir).filter((id) => fs.existsSync(path.join(dir, id, "character.json")));
};

/** Je Figur die drei Ansichten des Vertrags (`view-side`, `view-front`, `view-back`), als `<figur>:<ansicht>`. */
const characterViews = () => characterIds().flatMap((id) => VIEWS.map((v) => `${id}:${v}`));

/** Ansichten, deren Gruppe in character.svg fehlt (oder ohne character.svg): Ihre Kachel muss markiert sein. */
export function missingViews(): string[] {
  const dir = fixturePath("content/characters");
  return characterIds().flatMap((id) => {
    const file = path.join(dir, id, "character.svg");
    const svg = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    return VIEWS.filter((v) => !svg.includes(`id="view-${v}"`)).map((v) => `${id}:${v}`);
  });
}

/** Erwartete Kacheln je Art im Testinhalt, jede als `<id>` bzw. `<figur>:<ansicht>`, sortiert. */
export function fixtureTiles(): Record<TileKind, string[]> {
  const rooms = fixturePath("content/rooms");
  return {
    icon: itemsWith("icon.svg").sort(),
    world: itemsWith("world.svg").sort(),
    room: dirs(rooms).filter((id) => fs.existsSync(path.join(rooms, id, "room.json"))).sort(),
    "character-view": characterViews().sort(),
  };
}

export const gallery = (page: Page) => page.getByTestId("testraum-galerie");
/** Kacheln einer Art, ohne Art die aller vier Arten dieser Story (Prop-Kacheln aus FA-DEV-25 zählen nicht mit). */
export const tiles = (page: Page, kind?: TileKind) =>
  gallery(page).locator((kind ? [kind] : TILE_KINDS).map((k) => `[data-tile="${k}"]`).join(", "));

/** Kacheln einer Art auf der Seite, wie `fixtureTiles` geschrieben. */
export async function shownTiles(page: Page, kind: TileKind): Promise<string[]> {
  const ids = await tiles(page, kind).evaluateAll((els) =>
    els.map((el) => [el.getAttribute("data-id"), el.getAttribute("data-view")].filter(Boolean).join(":")),
  );
  return ids.sort();
}

/** Öffnet `/?dev=testraum&<query>` mit offener Galerie (die Bühne ist dann nicht eingehängt). */
export async function openGallery(page: Page, query = ""): Promise<void> {
  const galerie = `w.galerie=${encodeURIComponent(JSON.stringify({ open: true }))}`;
  await page.goto(`/?dev=testraum&${query ? `${query}&` : ""}${galerie}`);
  await expect(gallery(page)).toBeVisible();
  await waitForEngine(page);
}

/** Wert von `w.galerie` in der URL, `null` ohne. */
export const gallerySetting = (page: Page): unknown => {
  const raw = new URL(page.url()).searchParams.get("w.galerie");
  return raw === null ? null : JSON.parse(raw);
};
