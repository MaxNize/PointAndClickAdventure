// Wann das Bild wechselt. Reine Rechnung ohne Uhr: Der Ladebildschirm fragt mit der vergangenen Zeit, der Test auch.

/** So lange steht jeder Raum (s). Unter der ersten Zahl sieht man genau einen Raum, das gilt für die meisten Ladezeiten. */
export const PACE = { first: 15, next: 13, /** Licht zieht sich auf die Linie zurück, dann öffnet der nächste Raum */ close: 1.9 } as const;
/** Ab diesem Ladestand kommt kein neuer Raum mehr: Er wäre gleich wieder weg. */
export const LAST_CALL = 0.88;

export type Beat = { /** laufende Nummer des Raums, ohne Ende */ turn: number; /** Das Licht geht gerade auf die Linie zurück */ closing: boolean };

/** Wechsel, die bis zur Zeit `t` fällig waren */
const due = (t: number): number => (t < PACE.first ? 0 : 1 + Math.floor((t - PACE.first) / PACE.next));

/** Nächster Stand. Ein begonnener Wechsel läuft zu Ende, auch wenn das Laden dabei fertig wird. */
export function beatAt(before: Beat, t: number, progress: number, rooms: number): Beat {
  if (rooms < 2) return before;
  const turn = due(t);
  if (turn > before.turn) return before.closing || progress < LAST_CALL ? { turn, closing: false } : before;
  const soon = due(t + PACE.close) > before.turn;
  return soon && progress < LAST_CALL ? { turn: before.turn, closing: true } : before;
}
