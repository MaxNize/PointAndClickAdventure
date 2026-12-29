// Veränderlicher Spielzustand der Laufzeit (FA-E-07, Engine-Konzept: Zeitmodell). Nur der Kern ändert ihn, über
// Befehle und `tick`. Er erfüllt `WorldState`, damit Bedingungen und Szenenaufbau ihn direkt lesen.
import type { OpenBoard } from "../board/board.ts";
import type { OpenBook } from "../books/book.ts";
import type { ContentIndex } from "../content/load.ts";
import type { OpenDialog } from "../dialog/session.ts";
import type { OpenEpilog } from "../epilogs/epilog.ts";
import type { Facing, Point } from "../schema/index.ts";
import type { SpeechLine } from "../speech/speech.ts";
import type { ClockRun } from "../state/clocks.ts";
import type { OpenTiming } from "../timing/types.ts";
import type { Speaking } from "./activity.ts";

export type PlayerState = {
  /** Fußpunkt in viewBox-Einheiten des Raums */
  x: number;
  y: number;
  facing: Facing;
  /** Verbleibende Wegpunkte bis zum Ziel. Leer heißt: Die Figur steht. */
  path: Point[];
};

/** Nebenfigur, die sich seit dem Betreten des Raums bewegt oder gedreht hat (FA-E-20), mit ihrer Figur-ID. */
export type FigureState = PlayerState & {
  character: string;
  /** Stelle des Eintrags in `room.characters`, der beim Anlegen galt. Gilt später ein anderer, siehe `dropStalePoses` (FA-E-49). */
  place: number;
};

export type GameState = {
  room: string;
  player: PlayerState;
  flags: Set<string>;
  inventory: Map<string, number>;
  /** Wer gerade spricht (FA-E-12). Flüchtig, deshalb nicht in `StateSnapshot`. */
  speaking: Speaking;
  /** Laufender Sprechtext aus dem Effekt `say` (FA-E-18). Flüchtig, deshalb nicht in `StateSnapshot`. */
  speech?: SpeechLine | undefined;
  /** Offener Dialog (FA-E-19). Flüchtig, deshalb nicht in `StateSnapshot`. Gesetzt heißt: kein Ruhezustand (`save.busy`). */
  dialog?: OpenDialog | undefined;
  /** Offenes Buch (FA-E-78). Flüchtig, deshalb nicht in `StateSnapshot`. Gesetzt heißt: kein Ruhezustand, die Zeit läuft weiter. */
  book?: OpenBook | undefined;
  /** Offenes Brett (FA-E-68). Flüchtig, was darauf liegt, steht in Flags. Gesetzt heißt: kein Ruhezustand, die Zeit läuft weiter. */
  board?: OpenBoard | undefined;
  /** Laufender Epilog (FA-E-79). Flüchtig, deshalb nicht in `StateSnapshot`. Gesetzt heißt: kein Ruhezustand. */
  epilog?: OpenEpilog | undefined;
  /** Offenes Zeitspiel (FA-E-63, FA-E-64). Flüchtig, geschaffte Runden stehen in Flags. Gesetzt heißt: kein Ruhezustand. */
  timing?: OpenTiming | undefined;
  /** Schrittrunde, deren Wächter die Spielfigur entdeckt hat, solange die Folgen noch warten (FA-E-71). Flüchtig. */
  spotted?: string | undefined;
  /** true nach dem Effekt `endGame` (FA-E-22). Danach lehnt der Kern Befehle ab. Nicht im Spielstand, nicht in `StateSnapshot`. */
  ended: boolean;
  /**
   * Nebenfiguren nach `walkTo` oder `face`: Akteur (`figur-<figur-id>`) → Pose (FA-E-20). Ohne Eintrag steht die Figur an
   * ihrer Platzierung. Flüchtig für die Dauer des Raumaufenthalts, nicht in `StateSnapshot` und nicht im Spielstand.
   */
  figures: Map<string, FigureState>;
  /** Akteur → laufende Animation aus `playAnimation` (FA-E-20). Flüchtig. */
  animating: Map<string, string>;
  /** Laufende Zwischensequenzen, äußerste zuerst (FA-E-20). Flüchtig. */
  cutscenes: string[];
  /** Sanduhr → genauer Rest (FA-E-65). Flüchtig: Im Spielstand stehen nur ihre Flags, daraus rechnet der Kern ihn neu. */
  clocks: Map<string, ClockRun>;
};

/** Zustand als reines JSON, z. B. für den DEV-Testzugang und Vergleiche in Tests. */
export type StateSnapshot = {
  room: string;
  player: { x: number; y: number; facing: Facing; path: Point[] };
  /** sortiert */
  flags: string[];
  inventory: Record<string, number>;
};

/** Spielfigur am Spawn. Fehlt Raum oder Spawn, steht sie bei (0, 0). Das meldet der Content-Validator. */
export function initialGameState(content: ContentIndex, room: string, spawn: string): GameState {
  const at = content.rooms.get(room)?.def.spawns[spawn] ?? { x: 0, y: 0, facing: "front" as const };
  return { room, player: { x: at.x, y: at.y, facing: at.facing, path: [] }, flags: new Set(), inventory: new Map(), speaking: new Map(), ended: false,
    figures: new Map(), animating: new Map(), cutscenes: [], clocks: new Map() };
}

export function snapshotState(state: GameState): StateSnapshot {
  const { x, y, facing, path } = state.player;
  return {
    room: state.room,
    player: { x, y, facing, path: path.map(([px, py]) => [px, py]) },
    flags: [...state.flags].sort(),
    inventory: Object.fromEntries([...state.inventory].sort(([a], [b]) => a.localeCompare(b))),
  };
}
