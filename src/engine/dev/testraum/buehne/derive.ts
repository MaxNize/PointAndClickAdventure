// Abgeleiteter Inhalt des Testraums (FA-DEV-17, Architektur: Testraum). Aus dem geladenen Inhalt und dem Setup entsteht
// ein Inhalt mit genau einem Raum, der Bühne `_buehne`, und der gewählten Figur als Spielfigur. Das geht auch ohne
// game.json, ohne Räume und mit Figuren ohne animations.json. Gebaut wird direkt, ohne Zod: Die Werte prüft
// `decodeSetup`, die Bühne ist generiert oder ein schon geprüfter Raum. Werkzeuge hängen eigene Schritte an (`derive`).
import type { ContentIndex, RoomEntry } from "../../../core/content/load.ts";
import { closestWalkablePoint } from "../../../core/geometry/closestPoint.ts";
import type { CharacterPlacement, Game, ItemPlacement, Room } from "../../../core/schema/index.ts";
import { DEFAULT_DEPTH, type Placement, type Pose, type StageSource, type TestraumSetup } from "../setup/setup.ts";
import { stageFromRoom } from "./stageRoom.ts";
import { STAGE_ID, STAGE_SPAWN, studioRoom } from "./studio.ts";

/** Schritt eines Werkzeugs auf dem abgeleiteten Inhalt, z. B. geänderte Werte ohne Speichern (FA-DEV-22). */
export type DeriveStep = (content: ContentIndex, setup: TestraumSetup) => ContentIndex;

/** Ersatz für game.json, wenn der Inhalt keine hat: Standardtexte und Textdauer wie im Testinhalt. */
export const DEFAULT_GAME: Game = {
  schemaVersion: 1,
  title: "Testraum",
  startRoom: STAGE_ID,
  startSpawn: STAGE_SPAWN,
  player: "",
  defaults: { look: "Nichts Besonderes.", useItem: "Das funktioniert so nicht.", give: "Das möchte ich nicht.", combine: "Das passt nicht zusammen." },
  text: { minMs: 1500, msPerChar: 70 },
};

/** Raum der Bühne. Fehlt der gewählte Raum im Inhalt (z. B. nach Hot Reload), steht das Studio da. */
export function stageEntry(base: ContentIndex, source: StageSource): RoomEntry {
  const room = source.kind === "room" ? base.rooms.get(source.id) : undefined;
  if (room) return stageFromRoom(room);
  return studioRoom(source.kind === "studio" ? source.depth : DEFAULT_DEPTH);
}

/** Holt eine Pose in die begehbare Fläche. Liegt sie darin, bleibt sie gleich. */
function inside(walkable: Room["walkable"], pose: Pose): Pose {
  const [x, y] = closestWalkablePoint(walkable, [pose.x, pose.y]);
  return { x, y, facing: pose.facing };
}

const shows = (base: ContentIndex, player: string) => (p: Placement) =>
  p.kind === "character" ? p.ref !== player && base.characters.has(p.ref) : base.items.get(p.ref)?.worldSvg !== undefined;

/** Gesetzte Assets, die sich zeigen lassen: vorhanden, nicht die Spielfigur, Gegenstand mit world.svg, je `ref` einmal. */
export function shownPlacements(base: ContentIndex, setup: TestraumSetup, player: string): Placement[] {
  const seen = new Set<string>();
  return setup.placed.filter((p) => {
    const key = `${p.kind}:${p.ref}`;
    const first = !seen.has(key);
    seen.add(key);
    return first && shows(base, player)(p);
  });
}

/** Gesetzte Assets wie die Spielfigur in die begehbare Fläche geholt, `walkTo` ist der Platz selbst. */
function withPlacements(def: Room, placed: readonly Placement[]): Room {
  const shown = placed.map((p) => ({ ...p, ...inside(def.walkable, p) }));
  const characters: CharacterPlacement[] = shown
    .filter((p) => p.kind === "character")
    .map((p) => ({ character: p.ref, x: p.x, y: p.y, facing: p.facing, walkTo: { x: p.x, y: p.y }, verbs: { look: [] } }));
  const items: ItemPlacement[] = shown.filter((p) => p.kind === "item").map((p) => ({ item: p.ref, x: p.x, y: p.y, walkTo: { x: p.x, y: p.y } }));
  return { ...def, characters, items };
}

export function deriveContent(base: ContentIndex, setup: TestraumSetup, steps: readonly DeriveStep[] = []): ContentIndex {
  const stage = stageEntry(base, setup.stage);
  const player = base.characters.has(setup.player) ? setup.player : "";
  const start = inside(stage.def.walkable, setup.playerAt ?? stage.def.spawns[STAGE_SPAWN]!);
  const def = withPlacements({ ...stage.def, spawns: { ...stage.def.spawns, [STAGE_SPAWN]: start } }, shownPlacements(base, setup, player));
  const content: ContentIndex = {
    ...base,
    game: { ...(base.game ?? DEFAULT_GAME), startRoom: STAGE_ID, startSpawn: STAGE_SPAWN, player },
    rooms: new Map([[STAGE_ID, { ...stage, def }]]),
  };
  return steps.reduce((c, step) => step(c, setup), content);
}
