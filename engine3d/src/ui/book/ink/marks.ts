// Ein Strich, ein Wort oder eine Fläche auf einer Buchseite, in Maßen der Doppelseite. `from` bis `to`: wann es erscheint (0 bis 1).
export type P = readonly [number, number];
type Timed = { from: number; to: number; /** Gehört zur Flüssigkeit im Gefäß: Ihr Spiegel steigt von unten nach oben und schwankt dabei. */ rise?: true };
export type LineMark = Timed & { kind: "line"; points: readonly P[]; width: number; color: string };
/** `color` fehlt: malt nichts, hier wird nur überschrieben, was vorher dastand. `across`: Die Feder geht von links nach rechts darüber. */
export type FillMark = Timed & { kind: "fill"; points: readonly P[]; color?: string; /** Randstärke derselben Farbe */ edge?: number; across?: true };
export type WordMark = Timed & { kind: "word"; text: string; font: string; size: number; color: string; x: number; y: number; /** Drehung um `about` */ turn: number; about: P };
export type Mark = LineMark | FillMark | WordMark;
export type Loose = Omit<LineMark, "from" | "to"> | Omit<FillMark, "from" | "to"> | Omit<WordMark, "from" | "to">;

const long = (points: readonly P[]) => points.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - points[i - 1]![0], y - points[i - 1]![1]) : 0), 0);
/** Aufwand der Feder: Weg des Strichs, bei Wörtern die Zahl der Zeichen, Flächen sind schnell gewaschen */
const effort = (m: Loose) => (m.kind === "word" ? m.text.length * m.size * 1.6 : m.kind === "fill" ? 120 : 24 + long(m.points));

/** Verteilt die Zeit von `from` bis `to` der Reihe nach auf die Striche. */
export function inOrder(marks: readonly Loose[], from: number, to: number): Mark[] {
  const all = marks.reduce((sum, m) => sum + effort(m), 0) || 1;
  let done = 0;
  return marks.map((m) => { const start = done; done += effort(m); return { ...m, from: from + ((to - from) * start) / all, to: from + ((to - from) * done) / all } as Mark; });
}
/** Zittern einer Hand mit Messer und Feder, überall gleich, damit Kreuzungen zusammenbleiben */
export const byHand = ([x, y]: P, much = 1.5): P => [x + much * (Math.sin(y * 0.093 + x * 0.021) + 0.5 * Math.sin(y * 0.31 + 1.7)), y + much * (Math.sin(x * 0.087 + 2.1) + 0.5 * Math.sin(x * 0.29 + y * 0.05))];
