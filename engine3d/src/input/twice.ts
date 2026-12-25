// Überspringen mit zwei Klicks: Der erste zeigt 2 s lang den Hinweis, erst ein zweiter in dieser Zeit überspringt. So machen es die
// Eröffnung (hauptspiel/opening/steer.ts) und Szenen ohne Knöpfe (skip.ts). Ein Klick zu viel kostet damit keinen großen Moment.
export const SKIP_TEXT = "Noch einmal klicken: Überspringen";
export const HINT_SEC = 2;

export function createTwice() {
  let left = 0;
  return {
    /** true: Es war der zweite Klick. */
    press(): boolean { const second = left > 0; if (!second) left = HINT_SEC; return second; },
    /** Deckkraft des Hinweises, die letzte halbe Sekunde blendet er aus */
    get share() { return Math.min(1, left * 2) * 0.9; },
    update(dt: number) { left = Math.max(0, left - dt); },
    reset() { left = 0; },
  };
}
