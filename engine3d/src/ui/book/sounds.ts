// Was man vom Rezeptbuch hört (FA-G-03, FA-G-01). Jede Bewegung hat einen Ablauf aus Geräuschen, ihre Zeiten zählen wie alles am Buch in
// Bildern: So bleiben Bild und Klang zusammen, auch wenn ein Bild hängt. Die Bausteine stehen in features/sound/blocks/buch.ts.
import { soundBoard } from "../../features/sound/board.ts";
import { CRAFT_FROM, RISES, ticksAt } from "./ink/read.ts";
import { INK } from "./motion.ts";

export type Cue = readonly [at: number, block: string, gain: number];
/** Sekunden nach dem Druck auf „Herstellen“, zu denen die Feder `written` erreicht */
export const reached = (written: number) => ((written - CRAFT_FROM) * INK.long) / INK.pace;

export const CUES = {
  first: [[0, "buch-steigt", 0.8], [0.72, "buch-schliesse", 0.7], [0.83, "buch-schliesse", 0.5], [0.95, "buch-deckel", 0.8], [1.12, "buch-blaetter", 0.6]],
  again: [[0, "buch-auf", 0.8]], shut: [[0, "buch-zu", 0.9]], turn: [[0.03, "buch-blatt", 0.8]],
  // Leise und nur dreimal: Eine Feder, die durchgehend kratzt, stört beim Lesen.
  write: [[0.05, "feder-schreibt", 0.5], [0.8, "feder-schreibt", 0.38], [1.45, "feder-schreibt", 0.3]],
  done: [[0, "trank-klar", 0.6]],
} as const satisfies Record<string, readonly Cue[]>;
/** Herstellen: ein Haken je Zutat, dann steigt der Trank, und wenn er steht, klingt das Glas. */
export const craftCues = (ingredients: number): Cue[] => [...ticksAt(ingredients).map((at): Cue => [reached(at), "feder-hakt", 0.6]), [reached(RISES[0]), "trank-steigt", 0.7], [reached(RISES[1]) - 0.08, "trank-klar", 0.7]];
export const BOOK_SOUNDS = [...new Set([...Object.values(CUES).flat(), ...craftCues(1)].map(([, block]) => block))];

type Line = { name: string; cues: readonly Cue[]; t: number; stops: (() => void)[] };
export function createBookSounds(board: Pick<typeof soundBoard, "play" | "order"> = soundBoard) {
  let lines: Line[] = [];
  const stop = (name?: string) => { for (const l of lines) if (name === undefined || l.name === name) for (const quiet of l.stops) quiet(); lines = lines.filter((l) => name !== undefined && l.name !== name); };
  return {
    /** Rechnet die Bausteine vor, sonst wäre das erste Aufschlagen stumm. */
    ready() { board.order(BOOK_SOUNDS); },
    /** Beginnt einen Ablauf. Derselbe von eben hört dabei auf. */
    start(name: string, cues: readonly Cue[]) { stop(name); lines.push({ name, cues, t: 0, stops: [] }); },
    /** Bricht ab: was noch käme und was gerade klingt. */
    stop,
    update(dt: number) {
      for (const l of lines) {
        for (const [at, key, gain] of l.cues) if (at >= l.t && at < l.t + dt) l.stops.push(board.play({ key, gain, block: true }));
        l.t += dt;
      }
      // Was ausklingt, bleibt noch eine Weile abbrechbar.
      lines = lines.filter((l) => l.t < l.cues.at(-1)![0] + 1.5);
    },
  };
}
