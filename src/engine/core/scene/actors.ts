// Sichtbare Akteure eines Raums (FA-E-03, FA-E-04): Spielfigur am Spawn, platzierte Figuren und Gegenstände, dazu die
// Props (FA-E-28). Props sind keine Interaktionsziele, sie stehen hier nur für Zeichenreihenfolge und Tiefe.
import type { ContentIndex, RoomEntry } from "../content/load.ts";
import type { ContentError, Facing } from "../schema/index.ts";
import { isVisible, type WorldState } from "../state/conditions.ts";
import { isPlacedItemShown } from "../state/placedItems.ts";
import { propKey } from "./props.ts";

export type Actor = {
  /** eindeutig im Raum, dient als ID-Präfix beim Einbetten */
  key: string;
  kind: "character" | "item" | "prop";
  /** Figur-, Gegenstands- bzw. Prop-ID */
  ref: string;
  x: number;
  y: number;
  facing: Facing;
  /** Basislinie für die Zeichenreihenfolge (Fußpunkt bzw. Platzierung y) */
  baseline: number;
  /** nur Props: waagerecht gespiegelt um den Anker (FA-E-28) */
  flip?: boolean;
};

export type SceneActors = { actors: Actor[]; errors: ContentError[] };

type Collect = { content: ContentIndex; room: RoomEntry; state: WorldState; out: SceneActors };

const missing = (c: Collect, code: string, message: string) => c.out.errors.push({ code, file: c.room.file, message });

/** Wo die Spielfigur steht: Name eines Spawns im Raum oder eine Pose, z. B. aus der Laufzeit nach einem Raumwechsel. */
export type PlayerAt = string | { x: number; y: number; facing: Facing };

function addPlayer(c: Collect, spawn: PlayerAt) {
  const player = c.content.game?.player;
  const at = typeof spawn === "string" ? c.room.def.spawns[spawn] : { x: spawn.x, y: spawn.y, facing: spawn.facing };
  if (!player || !at) return;
  if (!c.content.characters.has(player)) return missing(c, "content.ref-missing", `Spielfigur „${player}“ gibt es nicht`);
  c.out.actors.push({ key: "player", kind: "character", ref: player, ...at, baseline: at.y });
}

function addCharacters(c: Collect) {
  for (const p of c.room.def.characters ?? []) {
    if (!isVisible(p.visibleIf, c.state)) continue;
    if (!c.content.characters.has(p.character)) missing(c, "content.ref-missing", `Figur „${p.character}“ gibt es nicht`);
    else c.out.actors.push({ key: `figur-${p.character}`, kind: "character", ref: p.character, x: p.x, y: p.y, facing: p.facing, baseline: p.y });
  }
}

function addItems(c: Collect) {
  const roomId = c.room.def.id;
  for (const p of c.room.def.items ?? []) {
    if (!isPlacedItemShown(roomId, p, c.state)) continue;
    if (c.content.items.get(p.item)?.worldSvg === undefined) missing(c, "item.world-missing", `Gegenstand „${p.item}“ hat kein world.svg`);
    else c.out.actors.push({ key: `gegenstand-${p.item}`, kind: "item", ref: p.item, x: p.x, y: p.y, facing: "front", baseline: p.y });
  }
}

/**
 * Jede Platzierung mit Prop und prop.svg, auch die mit nicht erfüllter Bedingung: Die Darstellung blendet sie nach
 * `propVisibility` ein und aus. Fehler im Inhalt meldet der Validator (FA-E-25, FA-E-27), hier fehlt der Prop dann nur.
 */
function addProps(c: Collect) {
  c.room.def.props?.forEach((p, i) => {
    if (c.content.props.get(p.prop)?.svg === undefined) return;
    c.out.actors.push({ key: propKey(i), kind: "prop", ref: p.prop, x: p.x, y: p.y, facing: "front", baseline: p.y, flip: p.flip ?? false });
  });
}

export function sceneActors(content: ContentIndex, roomId: string, spawn: PlayerAt, state: WorldState): SceneActors {
  const room = content.rooms.get(roomId);
  const out: SceneActors = { actors: [], errors: [] };
  if (!room) return out;
  const c: Collect = { content, room, state, out };
  addPlayer(c, spawn);
  addCharacters(c);
  addItems(c);
  addProps(c);
  return out;
}
