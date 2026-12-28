// Wann das Bild wechselt und wie es nach dem Laden geht. Reine Rechnung ohne Uhr: Der Ladebildschirm fragt mit der vergangenen Zeit, der Test auch.

/** So lange steht jeder Raum (s), gezählt ab seinem ersten Bild. Unter der ersten Zahl sieht man genau einen Raum, das gilt für die meisten Ladezeiten. */
export const PACE = { first: 15, next: 13, /** Licht zieht sich auf die Linie zurück, dann öffnet der nächste Raum */ close: 1.9, /** So lange vorher wird der nächste Raum geholt, nicht früher: Sonst nähme er dem Laden der Welt die Leitung */ fetch: 7 } as const;
/** Ab diesem Ladestand kommt kein neuer Raum mehr: Er wäre gleich wieder weg. */
export const LAST_CALL = 0.88;
/** So hell wird ein Raum von selbst. Den Rest bringt erst der Ladestand, sonst säße man bei langer Ladezeit im Dunkeln. */
export const DAWN = 0.62;
/** Nach dem Laden (ms): Der Raum steht einmal ganz im Licht, es zieht sich auf die Linie zurück, und während der Raum ausblendet, geht dahinter der Horizont auf. In `hold` fällt der Halt beim ersten Einbinden der Leinwand (`data-open`, loading.css). */
export const LEAVE = { hold: 1200, close: 1700, fade: 3200 } as const;
/** So schnell geht das Licht des Raums, wenn man nicht auf ihn wartet: Man beginnt mitten im Übergang, oder die Seite lädt neu (ms). */
export const AWAY_MS = 400;

/** Helligkeit des Raums, 0 bis 1, sobald sein Bild da ist. Sie sinkt nie, solange der Ladestand nicht sinkt. */
export const lightAt = (arrived: boolean, progress: number): number => (arrived ? Math.max(DAWN, progress) : 0);

export type Beat = { /** laufende Nummer des Raums, ohne Ende */ turn: number; /** Das Licht geht gerade auf die Linie zurück */ closing: boolean; /** Der nächste Raum wird schon geholt */ next: boolean };

/** Wechsel, die bis zur Zeit `t` fällig waren */
const due = (t: number): number => (t < PACE.first ? 0 : 1 + Math.floor((t - PACE.first) / PACE.next));

/** Nächster Stand. Ein begonnener Wechsel läuft zu Ende, auch wenn das Laden dabei fertig wird. */
export function beatAt(before: Beat, t: number, progress: number, rooms: number): Beat {
  if (rooms < 2) return before;
  const turn = due(t), open = progress < LAST_CALL, soon = (sec: number) => open && due(t + sec) > before.turn;
  if (turn > before.turn) return before.closing || open ? { turn, closing: false, next: false } : before;
  const closing = before.closing || soon(PACE.close), next = before.next || soon(PACE.fetch);
  return closing === before.closing && next === before.next ? before : { turn: before.turn, closing, next };
}

export type Stage = "room" | "closing" | "fading" | "over";
type Lengths = Readonly<Record<keyof typeof LEAVE, number>>;
/** Was nach diesem Abschnitt kommt und wie lange er selbst dauert (ms). Steht das Bild einmal, verschiebt sich alles Weitere, und kein Abschnitt fällt aus. */
export function nextOf(stage: Stage, { hold, close, fade }: Lengths = LEAVE): { next: Stage; ms: number } | undefined {
  if (stage === "room") return { next: "closing", ms: hold };
  if (stage === "closing") return { next: "fading", ms: close };
  return stage === "fading" ? { next: "over", ms: fade } : undefined;
}
