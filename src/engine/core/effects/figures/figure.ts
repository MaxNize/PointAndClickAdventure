// Figuren in Effekten (FA-E-20, Asset-Vertrag: Aktionen `walkTo`, `face`, `playAnimation`; Lösungsweg und Zustand).
// Ohne `character` wirkt ein Effekt auf die Spielfigur. Eine Nebenfigur muss sichtbar im aktuellen Raum platziert sein.
// Nach dem ersten `walkTo` oder `face` hat sie eine eigene Pose in `state.figures`, flüchtig für die Dauer des
// Raumaufenthalts: Nebenfiguren stehen nach dem Laden an ihrer Platzierung, dauerhafte Änderungen laufen über Flags.
import type { ContentIndex } from "../../content/load.ts";
import type { EngineEvents, EventBus, RuntimeError } from "../../runtime/events.ts";
import { advance } from "../../runtime/movement.ts";
import type { GameState, PlayerState } from "../../runtime/state.ts";
import { facingFromMotion } from "../../scene/view.ts";
import { isVisible } from "../../state/conditions.ts";

/** Schlüssel der Spielfigur, wie `PLAYER` in runtime.ts. Hier ohne Import, sonst Zyklus über den Effekt-Läufer. */
const PLAYER_KEY = "player";

/** Figur eines Effekts: Akteur wie `data-actor`, Figur-ID und die Pose, die der Effekt ändert. */
export type Figure = { actor: string; character: string; pose: PlayerState };

const missing = (message: string): { error: RuntimeError } => ({ error: { code: "effect.character-missing", message } });

/** Platzierung der Figur `id` im aktuellen Raum, wenn es die Figur gibt und sie nach `visibleIf` sichtbar ist. */
function visiblePlacement(content: ContentIndex, state: GameState, id: string) {
  const placed = content.rooms.get(state.room)?.def.characters?.find((p) => p.character === id);
  return content.characters.has(id) && placed && isVisible(placed.visibleIf, state) ? placed : undefined;
}

/**
 * Figur zu `character` (Figur-ID), ohne Angabe die Spielfigur. Eine Nebenfigur bekommt beim ersten Zugriff eine Pose
 * an ihrer Platzierung in `state.figures`. Gibt es die Figur nicht oder steht sie nicht sichtbar im aktuellen Raum:
 * `effect.character-missing`.
 */
export function resolveFigure(content: ContentIndex, state: GameState, character?: string): Figure | { error: RuntimeError } {
  const player = content.game?.player;
  const id = character ?? player;
  if (id === undefined) return missing("Effekt ohne Figur: game.json nennt keine Spielfigur");
  if (id === player) return { actor: PLAYER_KEY, character: id, pose: state.player };
  const placed = visiblePlacement(content, state, id);
  if (!placed) return missing(`Figur „${id}“ steht nicht sichtbar im Raum „${state.room}“`);
  const actor = `figur-${id}`;
  let pose = state.figures.get(actor);
  if (!pose) {
    pose = { character: id, x: placed.x, y: placed.y, facing: placed.facing, path: [] };
    state.figures.set(actor, pose);
  }
  return { actor, character: id, pose };
}

/** Meldet die Pose eines Akteurs als `actorMoved`. */
export function reportPose(events: EventBus<EngineEvents>, actor: string, pose: PlayerState): void {
  const { x, y, facing, path } = pose;
  events.emit("actorMoved", { actor, x, y, facing, moving: path.length > 0 });
}

/**
 * Bewegt alle Nebenfiguren mit Weg um `dtMs`, wie `tick` die Spielfigur: Geschwindigkeit aus character.json mal
 * Tiefenskalierung, Blickrichtung je Teilstück. Meldet jede Bewegung als `actorMoved`.
 */
export function moveFigures(content: ContentIndex, state: GameState, dtMs: number, events: EventBus<EngineEvents>): void {
  const room = content.rooms.get(state.room)?.def;
  if (!room) return;
  for (const [actor, figure] of state.figures) {
    const speed = content.characters.get(figure.character)?.def.speed ?? 0;
    if (advance(figure, room, speed, dtMs)) reportPose(events, actor, figure);
  }
}

/**
 * Endergebnis eines Wegs sofort (Vorspulen, FA-E-20): dieselbe Rechnung wie `advance` Teilstück für Teilstück, also
 * dasselbe Ziel und dieselbe Blickrichtung wie nach vollständigem Ablauf.
 */
export function finishWalk(pose: PlayerState): void {
  for (const [x, y] of pose.path) {
    pose.facing = facingFromMotion(x - pose.x, y - pose.y, pose.facing);
    pose.x = x;
    pose.y = y;
  }
  pose.path = [];
}
