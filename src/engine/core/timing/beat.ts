// Regeln eines Taktspiels (FA-E-63): Ein Muster aus Schlägen und Pausen läuft in gleich langen Plätzen, erst zum Zuhören,
// dann zählt es. Ohne Uhr und ohne Laufzeit, Zeiten in ms ab Rundenbeginn. Wann jemand gedrückt hat, sagt der Aufrufer.

/** `slots`: ein Zeichen je Platz, `x` ist ein Schlag. `listen`: Durchgänge zum Zuhören, `times`: Durchgänge, die zählen */
export type BeatRound = { readonly slotMs: number; readonly slots: string; readonly listen: number; readonly times: number };
/** `windowMs`: So weit darf ein Klick vor oder nach dem Schlag liegen. `pace`: Tempo, 0,7 ist langsamer */
export type BeatRules = { readonly windowMs: number; readonly pace: number };
/** `ignored`: Der Klick oder Ruf zählt gar nicht, weder als Treffer noch als Fehler */
export type Verdict = "hit" | "miss" | "ignored";

/** Eine Auslassung zählt erst so viel später (ms), damit ein Klick, der in einem langen Bild fiel, noch ankommt. */
export const LATE_MS = 100;
/** Zwei Klicks in dieser Zeit (ms) sind einer. */
const DOUBLE_MS = 150;

/** Dauer eines Durchgangs */
export const passMs = ({ slotMs, slots }: BeatRound, pace: number): number => (slots.length * slotMs) / pace;

export type Beat = { readonly at: number; /** `false` beim Zuhören */ readonly counts: boolean };
/** Alle Schläge einer Runde, das Zuhören eingeschlossen */
export function planBeats(round: BeatRound, pace: number): { readonly beats: readonly Beat[]; readonly endMs: number } {
  const { slots, listen, times } = round, slot = round.slotMs / pace, all = [...slots.repeat(listen + times)];
  const beats = all.flatMap((c, i) => (c === "x" ? [{ at: i * slot, counts: i >= listen * slots.length }] : []));
  return { beats, endMs: all.length * slot };
}

export type BeatJudge = {
  /** Klick zum Zeitpunkt `atMs`. `miss` ist genau ein neuer Fehler. Vor Rundenbeginn (unter 0) zählt keiner. */
  press(atMs: number): Verdict;
  /** Die Zeit bis hierhin ist vorbei. Zurück kommt, wie viele Schläge neu ausgelassen wurden. Endlose Zeit zählt nicht. */
  pass(nowMs: number): number;
  /** Alle Durchgänge sind vorbei und alles ist gewertet. */
  readonly done: boolean;
};

type Slot = { readonly at: number; readonly beat: boolean; readonly counts: boolean; hit?: boolean; /** Hat schon einen Fehler gekostet */ fault?: boolean };

export function createBeatJudge(round: BeatRound, { windowMs, pace }: BeatRules): BeatJudge {
  const { endMs } = planBeats(round, pace), slotMs = round.slotMs / pace, from = round.listen * round.slots.length;
  const slots = [...round.slots.repeat(round.listen + round.times)].map((c, i): Slot => ({ at: i * slotMs, beat: c === "x", counts: i >= from }));
  const due = slots.filter((s) => s.beat && s.counts);
  let last = -Infinity, done = false;
  /** Höchstens ein Fehler je Platz */
  const missed = (s: Slot): Verdict => { if (s.fault) return "ignored"; s.fault = true; return "miss"; };
  /** Zu früh geklickt und dann richtig: Der Fehler bleibt einer, getroffen ist trotzdem. */
  const met = (s: Slot): Verdict => { if (s.hit) return "ignored"; s.hit = true; return "hit"; };
  return {
    get done() { return done; },
    press(atMs) {
      // Ein Klick gehört dem nächsten Platz. Knapp unter 0 wäre das schon Platz 0 der neuen Runde, gemeint war die alte.
      const s = atMs < 0 ? undefined : slots[Math.round(atMs / slotMs)];
      if (done || !s || atMs - last < DOUBLE_MS) return "ignored";
      last = atMs;
      const near = s.beat && Math.abs(atMs - s.at) <= windowMs;
      if (!s.counts) return near ? "hit" : "ignored"; // Mitmachen beim Zuhören
      return near ? met(s) : missed(s);
    },
    pass(nowMs) {
      if (nowMs === Infinity) return 0;
      const gone = due.filter((s) => !s.hit && !s.fault && nowMs > s.at + windowMs + LATE_MS);
      for (const s of gone) s.fault = true;
      done ||= nowMs >= endMs && due.every((s) => s.hit || s.fault);
      return gone.length;
    },
  };
}

/** Nach einer Unterbrechung bei `nowMs`: einmal zuhören, dann der angefangene Durchgang von vorn und alle übrigen. */
export function recueBeats(round: BeatRound, pace: number, nowMs: number): BeatRound {
  const gone = Math.floor(nowMs / passMs(round, pace)) - round.listen;
  return { ...round, listen: 1, times: round.times - Math.min(round.times - 1, Math.max(0, gone)) };
}

/** `faults`: Fehler seit dem letzten Überkochen, `boiled`: wie oft es schon übergekocht ist */
export type Foam = { readonly faults: number; readonly boiled: number };
/** Ein Fehler mehr. Beim `limit`-ten kocht es über, danach beginnt die Zählung von vorn. Gilt für alle Zeitspiele. */
export const addFault = ({ faults, boiled }: Foam, limit: number): Foam =>
  (faults + 1 >= limit ? { faults: 0, boiled: boiled + 1 } : { faults: faults + 1, boiled });
