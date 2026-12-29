// Ersatz für fehlende Zeichnungen: Der Spielkern verlangt zu jedem Raum, jeder Figur und jedem Gegenstand ein SVG, die
// 3D-Fassung zeigt keines davon. Hier entstehen leere SVGs aus den JSON-Dateien, nur im Speicher, bevor der Kern prüft. Eine
// vorhandene Zeichnung bleibt immer stehen. Was der Kern verlangt, steht dort unter svg/{room,character,rules}.ts.
import { classifyPath } from "@engine/core/content/paths.ts";
import type { ContentFiles } from "@engine/core/content/load.ts";
import { BACKGROUND, HOTSPOTS } from "@engine/core/scene/layers.ts";
import { parseContent, type Animations } from "@engine/core/schema/index.ts";
import { VIEWS } from "@engine/core/svg/character.ts";
import { ANCHOR } from "@engine/core/svg/parts.ts";
import { ICON_VIEWBOX, ROOM_VIEWBOX } from "@engine/core/svg/rules.ts";

const svg = (viewBox: string, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${inner}</svg>`;
const group = (id: string, inner = "") => `<g id="${id}">${inner}</g>`;
const parts = (names: Iterable<string>) => [...new Set(names)].map((name) => `<g data-part="${name}"/>`).join("");
/** Gegenstand oder Requisite im Raum: Es zählt nur der Anker. */
const ANCHORED = svg("0 0 100 100", parts([ANCHOR]));
/** Leeres Fach: ein matter Ring aus Messing, bis das Modell gezeichnet ist oder solange es keins gibt */
const ICON = svg(ICON_VIEWBOX, `<circle cx="64" cy="64" r="26" fill="none" stroke="#d98a62" stroke-opacity="0.4" stroke-width="3"/>`);

/** Ist room.json ungültig, bleibt es bei den Pflichtebenen. Den Fehler meldet der Kern. */
function roomSvg(json: unknown): string {
  const parsed = parseContent("room", json, "room.json");
  if (!parsed.ok) return svg(ROOM_VIEWBOX, group(BACKGROUND));
  const { layers = {}, hotspots = {}, parts: toggled = {}, animations = [] } = parsed.value;
  const targets = Object.entries(hotspots).map(([id, { walkTo }]) => `<rect id="${id}" x="${walkTo.x - 50}" y="${walkTo.y - 100}" width="100" height="100"/>`);
  return svg(ROOM_VIEWBOX, [group(BACKGROUND, parts([...Object.keys(toggled), ...animations.map((a) => a.part)])), group(HOTSPOTS, targets.join("")), ...Object.keys(layers).map((id) => group(id))].join(""));
}

/** Je Ansicht die Teile, die Drehpunkte und Animationen nennen, dazu der Anker. */
function characterSvg(json: unknown, animations: Animations): string {
  const parsed = parseContent("character", json, "character.json"), tracks = Object.values(animations);
  return svg("0 0 400 800", VIEWS.map((view) => {
    const turning = parsed.ok ? Object.keys(parsed.value.pivots[view]) : [], moving = tracks.flatMap((a) => a.views[view]?.tracks.map((t) => t.part) ?? []);
    return group(`view-${view}`, parts([...turning, ...moving, ANCHOR]));
  }).join(""));
}

const CLIPS = "animations.json", EMPTY_VIEWS = Object.fromEntries(VIEWS.map((v) => [v, { tracks: [] }]));

/** Clips einer Figur, die es nur in 3D gibt, haben keine Spuren (`"views": {}`). Der Kern verlangt trotzdem jede Ansicht. */
function characterStandIns(file: string, files: ContentFiles): Record<string, unknown> {
  const clips = parseContent("animations", files[file.replace(/[^/]+$/, CLIPS)], CLIPS);
  if (!clips.ok) return { "character.svg": characterSvg(files[file], {}) };
  const complete = Object.entries(clips.value).map(([name, a]) => [name, { ...a, views: { ...EMPTY_VIEWS, ...a.views } }]);
  return { "character.svg": characterSvg(files[file], clips.value), [CLIPS]: Object.fromEntries(complete) };
}

/** Was neben einer JSON-Datei fehlt: Name der Datei → Ersatz. */
function standIns(file: string, files: ContentFiles, has: (name: string) => boolean): Record<string, unknown> {
  switch (classifyPath(file).kind) {
    case "room": return has("room.svg") ? {} : { "room.svg": roomSvg(files[file]) };
    case "item": return { ...(!has("world.svg") && { "world.svg": ANCHORED }), ...(!has("icon.svg") && { "icon.svg": ICON }) };
    case "prop": return has("prop.svg") ? {} : { "prop.svg": ANCHORED };
    case "character": return has("character.svg") ? {} : characterStandIns(file, files);
    default: return {};
  }
}

/** Hat das Spiel einen gezeichneten Raum? `files` wie gelesen, vor `withStandIns`. Danach hätte jeder Raum eine Zeichnung. */
export const hasDrawings = (files: ContentFiles): boolean => Object.keys(files).some((file) => classifyPath(file).kind === "roomSvg");

/** Der Inhalt mit Ersatz für jede fehlende Zeichnung. `files` bleibt, wie es ist. */
export function withStandIns(files: ContentFiles): ContentFiles {
  const out: ContentFiles = { ...files };
  for (const file of Object.keys(files)) {
    const beside = (name: string) => file.replace(/[^/]+$/, name);
    for (const [name, made] of Object.entries(standIns(file, files, (n) => beside(n) in files))) out[beside(name)] = made;
  }
  return out;
}
