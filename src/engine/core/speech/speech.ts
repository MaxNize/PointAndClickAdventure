// Sprechtext (FA-E-18, Asset-Vertrag: Aktionen und Spiel). Wer spricht, wie lange und wo die Textblase sitzt.
// Reine Funktionen auf Inhalt und Zustand, die Uhr des Sprechtexts steckt im Blocker in say.ts.
import type { ContentIndex } from "../content/load.ts";
import type { RuntimeError } from "../runtime/events.ts";
import { depthScale } from "../scene/depth.ts";
import type { Game, Point } from "../schema/index.ts";
import { isVisible, type WorldState } from "../state/conditions.ts";

/** Laufender Sprechtext. Steht in `GameState.speech` und ist der Inhalt des Ereignisses `say`. */
export type SpeechLine = {
  /** Schlüssel wie `data-actor`: `player` oder `figur-<figur-id>` */
  actor: string;
  /** Figur-ID */
  character: string;
  text: string;
  /** Anzeigedauer nach `text` aus game.json */
  durationMs: number;
  /** Farbe des Texts aus character.json (`textColor`) */
  textColor: string;
};

/** Startwerte aus dem Asset-Vertrag, falls game.json fehlt (dann meldet der Validator schon `content.game-missing`). */
const DEFAULT_TEXT: Game["text"] = { minMs: 1500, msPerChar: 70 };

/** Schlüssel der Spielfigur, wie `PLAYER` in runtime.ts und in scene/actors.ts. Hier ohne Import, sonst Zyklus. */
const PLAYER_KEY = "player";

/** Sprechdauer = max(`minMs`, Zeichenzahl × `msPerChar`). Zeichen zählen als Unicode-Zeichen, nicht als UTF-16-Einheiten. */
export function speechDurationMs(text: string, timing: Game["text"] = DEFAULT_TEXT): number {
  return Math.max(timing.minMs, [...text].length * timing.msPerChar);
}

export type Speaker = { actor: string; character: string };

const missing = (message: string): { error: RuntimeError } => ({ error: { code: "effect.speaker-missing", message } });

/**
 * Akteur zur Figur-ID aus `say.speaker`. Ohne `speaker` spricht die Spielfigur. Eine andere Figur muss im aktuellen
 * Raum platziert und nach `visibleIf` sichtbar sein, sonst `effect.speaker-missing`.
 */
export function resolveSpeaker(content: ContentIndex, state: WorldState & { room: string }, speaker?: string): Speaker | { error: RuntimeError } {
  const player = content.game?.player;
  const character = speaker ?? player;
  if (character === undefined) return missing("Sprechtext ohne Sprecher: game.json nennt keine Spielfigur");
  if (character === player) return { actor: PLAYER_KEY, character };
  if (!content.characters.has(character)) return missing(`Sprecher „${character}“ gibt es nicht`);
  const placed = content.rooms.get(state.room)?.def.characters?.find((p) => p.character === character);
  if (!placed || !isVisible(placed.visibleIf, state)) return missing(`Sprecher „${character}“ ist nicht im Raum „${state.room}“`);
  return { actor: `figur-${character}`, character };
}

/** Farbe der Sprechtexte einer Figur, Weiß, falls sie fehlt. */
export function textColorOf(content: ContentIndex, character: string): string {
  return content.characters.get(character)?.def.textColor ?? "#ffffff";
}

type PlayerPose = { room: string; player: { x: number; y: number }; figures?: ReadonlyMap<string, { x: number; y: number }> };

/**
 * Punkt mittig über dem Kopf des Sprechers in viewBox-Einheiten des Raums: Fußpunkt minus Figurenhöhe (`height`) mal
 * Tiefenskalierung. Die Darstellung setzt die Textblase darüber. Aus Daten des Kerns, damit die Blase nicht mit der
 * Animation `talk` wackelt. `undefined`, wenn Raum, Figur oder Platzierung fehlen.
 */
export function speechPoint(content: ContentIndex, state: PlayerPose, line: Speaker): Point | undefined {
  const room = content.rooms.get(state.room)?.def;
  const height = content.characters.get(line.character)?.def.height;
  if (!room || height === undefined) return undefined;
  // Eine Nebenfigur nach `walkTo` steht an ihrer flüchtigen Pose, sonst an ihrer Platzierung (FA-E-20).
  const placed = () => state.figures?.get(line.actor) ?? room.characters?.find((p) => p.character === line.character);
  const at = line.actor === PLAYER_KEY ? state.player : placed();
  if (!at) return undefined;
  return [at.x, at.y - height * depthScale(at.y, room.depth)];
}
