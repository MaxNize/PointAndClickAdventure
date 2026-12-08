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

/** Je Figur jede Ansicht, die in animations.json für mindestens eine Animation steht, als `<figur>:<ansicht>`. */
function characterViews(): string[] {
  const dir = fixturePath("content/characters");
  return dirs(dir)
    .filter((id) => fs.existsSync(path.join(dir, id, "character.json")))
    .flatMap((id) => {
      const file = path.join(dir, id, "animations.json");
      const animations: Record<string, { views: Record<string, unknown> }> = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
      const used = new Set(Object.values(animations).flatMap((a) => Object.keys(a.views)));
      return VIEWS.filter((v) => used.has(v)).map((v) => `${id}:${v}`);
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
export const tiles = (page: Page, kind?: TileKind) => gallery(page).locator(kind ? `[data-tile="${kind}"]` : "[data-tile]");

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
