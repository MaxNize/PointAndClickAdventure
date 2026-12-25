// Überspringen mit zwei Klicks: Der erste zeigt 2 s lang den Hinweis, erst ein zweiter in dieser Zeit überspringt. So machen es die
// Eröffnung (hauptspiel/opening/steer.ts) und Szenen ohne Knöpfe (skip.ts). Ein Klick zu viel kostet damit keinen großen Moment,
// ein Doppelklick auch nicht: Kurz nach dem ersten zählt keiner.
export const SKIP_TEXT = "Noch einmal klicken: Überspringen";
export const HINT_SEC = 2;
/** So lange (s) nach dem ersten Klick gilt der nächste noch als Doppelklick. */
export const GAP_SEC = 0.4;

export function createTwice() {
  let left = 0, since = 0;
  return {
    /** true: Es war der zweite Klick, der überspringt. */
    press(): boolean {
      if (left > 0) return since >= GAP_SEC;
      left = HINT_SEC; since = 0;
      return false;
    },
    /** Deckkraft des Hinweises, die letzte halbe Sekunde blendet er aus */
    get share() { return Math.min(1, left * 2) * 0.9; },
    update(dt: number) { left = Math.max(0, left - dt); since += dt; },
    reset() { left = 0; },
  };
}
