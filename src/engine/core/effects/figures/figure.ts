// Figuren in Effekten (FA-E-20, Asset-Vertrag: Aktionen `walkTo`, `face`, `playAnimation`; Lösungsweg und Zustand).
// Ohne `character` wirkt ein Effekt auf die Spielfigur. Eine Nebenfigur muss sichtbar im aktuellen Raum platziert sein.
// Nach dem ersten `walkTo` oder `face` hat sie eine eigene Pose in `state.figures`, flüchtig für die Dauer des
// Raumaufenthalts: Nebenfiguren stehen nach dem Laden an ihrer Platzierung, dauerhafte Änderungen laufen über Flags.
import type { ContentIndex } from "../../content/load.ts";
import type { EngineEvents, EventBus, RuntimeError } from "../../runtime/events.ts";
import { advance } from "../../runtime/movement.ts";
import type { GameState, PlayerState } from "../../runtime/state.ts";
import { isAt, placementOf } from "../../scene/placement.ts";
import { facingFromMotion } from "../../scene/view.ts";

/** Schlüssel der Spielfigur, wie `PLAYER` in runtime.ts. Hier ohne Import, sonst Zyklus über den Effekt-Läufer. */
const PLAYER_KEY = "player";

/** Figur eines Effekts: Akteur wie `data-actor`, Figur-ID und die Pose, die der Effekt ändert. */
export type Figure = { actor: string; character: string; pose: PlayerState };

const missing = (message: string): { error: RuntimeError } => ({ error: { code: "effect.character-missing", message } });

/** Eintrag der Figur `id` im aktuellen Raum, der gerade gilt (FA-E-49), und seine Stelle in `room.characters`. */
function currentPlace(content: ContentIndex, state: GameState, id: string) {
  const room = content.rooms.get(state.room)?.def;
  const placed = room && placementOf(room, id, state);
  return placed && { placed, place: room.characters!.indexOf(placed) };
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
  const current = content.characters.has(id) ? currentPlace(content, state, id) : undefined;
  if (!current) return missing(`Figur „${id}“ steht nicht sichtbar im Raum „${state.room}“`);
  const actor = `figur-${id}`;
  let pose = state.figures.get(actor);
  if (!pose) {
    const { placed, place } = current;
    pose = { character: id, place, x: placed.x, y: placed.y, facing: placed.facing, path: [] };
    state.figures.set(actor, pose);
  }
  return { actor, character: id, pose };
}

/**
 * Gilt für eine Figur jetzt ein anderer Eintrag als der, von dem ihre Pose stammt, verwirft das eine ruhende Pose: Die
 * Figur steht am neuen Platz (FA-E-49). Wer gerade läuft, behält seinen Weg. Ist kein Eintrag sichtbar, bleibt alles.
 * Ein Ruheplatz gilt nur auf dem Platz selbst: Wer woanders steht, sitzt danach dort (FA-E-51).
 */
export function dropStalePoses(content: ContentIndex, state: GameState): void {
  for (const [actor, pose] of state.figures) {
    const current = currentPlace(content, state, pose.character);
    if (!current) continue;
    const { placed, place } = current;
    if (pose.path.length > 0) pose.place = place;
    else if (place !== pose.place || (placed.rest !== undefined && !isAt(pose, placed))) state.figures.delete(actor);
  }
}

/** Meldet die Pose eines Akteurs als `actorMoved`. */
export function reportPose(events: EventBus<EngineEvents>, actor: string, pose: PlayerState): void {
  const { x, y, facing, path } = pose;
  events.emit("actorMoved", { actor, x, y, facing, moving: path.length > 0 });
}

/**
 * Meldet einen Schritt auf dem Weg. Endet er und gilt für die Figur inzwischen ein Ruheplatz, verfällt ihre Pose, sonst
 * setzte sie sich nie (FA-E-51). Die Meldung nennt dann schon den Ruheplatz.
 */
export function reportStep(content: ContentIndex, state: GameState, events: EventBus<EngineEvents>, { actor, character, pose }: Figure): void {
  const placed = pose.path.length === 0 && actor !== PLAYER_KEY ? currentPlace(content, state, character)?.placed : undefined;
  if (placed?.rest === undefined) return reportPose(events, actor, pose);
  state.figures.delete(actor);
  reportPose(events, actor, { x: placed.x, y: placed.y, facing: placed.facing, path: [] });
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
    if (advance(figure, room, speed, dtMs)) reportStep(content, state, events, { actor, character: figure.character, pose: figure });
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
