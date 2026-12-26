// Klang aus einer Kameraszene, etwa der Eröffnung: Sie stellt die Dauerklänge des Raums nach ihrem Bild ein und ruft einzelne
// Geräusche. Welcher Baustein zu einem Schlüssel gehört und wie laut er ist, steht wie immer in sounds.json (docs, „Klang“).
import type { Spot, Voice } from "./mixer.ts";

/** Schlüssel, die nur eine Szene ruft oder aufdreht. Ein Dauerklang mit dieser Vorsilbe schweigt, solange ihn keine Szene führt. */
export const SCENE_KEY = "szene-";
export type Score = {
  /** Anteil eines Dauerklangs, 1 wie in sounds.json. Ohne Angabe gilt die Vorgabe. */ level(key: string): number | undefined;
  /** Man hört vom Ort der Kamera aus, sonst von der Mitte zwischen ihr und der Spielfigur */ atCamera?: boolean;
};
export type Note = { key: string; /** `key` nennt gleich den Baustein statt eines Schlüssels aus sounds.json: für die Oberfläche, die in jedem Raum gleich klingt. */ block?: true; at?: Spot; gain?: number; rate?: number; /** Sekunden */ delay?: number };

export function createSoundBoard() {
  type Call = { note: Note; voice?: Voice | undefined; off?: true };
  let scores: Score[] = [], calls: Call[] = [], voices: { voice: Voice; until: number }[] = [], quiet = false;
  const orders: string[] = [];
  return {
    /** Führt den Klang, bis die Rückgabe gerufen wird. Die jüngste Szene gilt. */
    lead(score: Score): () => void { scores.push(score); return () => { scores = scores.filter((s) => s !== score); }; },
    /** Die Rückgabe bricht genau dieses Geräusch ab, auch wenn es noch gar nicht begonnen hat. */
    play(note: Note): () => void { const call: Call = { note }; calls.push(call); return () => { call.off = true; call.voice?.stop(0.12); }; },
    /** Bestellt Bausteine für `block`: Berechnet werden sie im Hintergrund, vorher klingen sie nicht. */
    order(blocks: readonly string[]) { orders.push(...blocks); },
    /** Holt der Klang ab, einmal je Bild */
    ordered: () => orders.splice(0),
    /** Bricht ab, was Szenen gerufen haben: nach einem Sprung passt es nicht mehr zum Bild. */
    hush() { calls = []; quiet = true; },
    get atCamera() { return scores.at(-1)?.atCamera ?? false; },
    level: (key: string) => scores.at(-1)?.level(key) ?? (key.startsWith(SCENE_KEY) ? 0 : 1),
    /** Einmal je Bild vom Klang. `play` gibt keine Stimme zurück, wenn der Schlüssel im Raum fehlt oder noch nichts klingen darf. */
    flush(now = 0, play: (note: Note) => Voice | undefined) {
      if (quiet) for (const { voice, until } of voices) if (until > now) voice.stop(0.25);
      voices = quiet ? [] : voices.filter((v) => v.until > now);
      quiet = false;
      for (const call of calls.splice(0)) { const voice = call.off ? undefined : play(call.note); call.voice = voice; if (voice) voices.push({ voice, until: now + LONGEST }); }
    },
  };
}
/** Länger klingt kein Einzelgeräusch (s) */
const LONGEST = 8;
/** Eine Bühne je Seite, deshalb genau ein Brett. Ohne Klang sammelt sich nichts an, jedes Bild leert es. */
export const soundBoard = createSoundBoard();
