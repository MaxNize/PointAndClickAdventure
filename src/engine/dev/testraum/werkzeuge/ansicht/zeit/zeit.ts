// Zeitsteuerung des Testraums (FA-DEV-20, Architektur: Testraum): Einstellung prüfen und die Uhr, die Pause, Tempo und
// Einzelschritt umsetzt. Je Frame entsteht genau eine Spielzeit. Sie geht an den Kern (`tick`: Bewegung, Sprechdauer,
// Effekte) und an die Animation (GSAP, gsapZeit.ts), damit beide gemeinsam anhalten, skalieren und schrittweise laufen.
// Ohne DOM und ohne GSAP, in Node testbar (zeit.test.mjs).
import type { Clock } from "../../../../../core/runtime/clock.ts";
import type { RuntimeError } from "../../../../../core/runtime/events.ts";

/** Schlüssel in `setup.tools` und URL-Abschnitt `w.zeit` */
export const TOOL_ID = "zeit";
/** Ein Frame bei 60 Bildern je Sekunde, Länge eines Einzelschritts in Spielzeit */
export const FRAME_MS = 1000 / 60;
export const TEMPO_MIN = 0.1;
export const TEMPO_MAX = 2;
export const TEMPO_PRESETS: readonly number[] = [0.1, 0.25, 0.5, 1, 2];

export type TimeSetting = { paused: boolean; tempo: number };
export const DEFAULT_TIME: TimeSetting = { paused: false, tempo: 1 };
export type ParsedTime = { setting: TimeSetting; error?: RuntimeError };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const validTempo = (t: unknown): t is number => typeof t === "number" && t >= TEMPO_MIN && t <= TEMPO_MAX;

function parse(value: unknown): ParsedTime {
  if (value === undefined) return { setting: DEFAULT_TIME };
  if (isRecord(value)) {
    const { paused = false, tempo = 1, ...rest } = value;
    if (typeof paused === "boolean" && validTempo(tempo) && Object.keys(rest).length === 0) return { setting: { paused, tempo } };
  }
  const message = `Zeitsteuerung: w.zeit=${JSON.stringify(value)} ist ungültig, erwartet {"paused": true|false, "tempo": ${TEMPO_MIN} bis ${TEMPO_MAX}}. Es gilt die Vorgabe.`;
  return { setting: DEFAULT_TIME, error: { code: "testraum.zeit-invalid", message } };
}

let last: { value: unknown; parsed: ParsedTime } | undefined;

/**
 * Einstellung aus `setup.tools.zeit`, sie kommt als JSON aus der URL. Ungültig: Vorgabe und `testraum.zeit-invalid`.
 * Die Uhr liest sie je Frame, deshalb merkt sich die Funktion das letzte Ergebnis je Wert (gleiche Referenz).
 */
export function readTimeSetting(value: unknown): ParsedTime {
  if (!last || last.value !== value) last = { value, parsed: parse(value) };
  return last.parsed;
}

/** Wert für `setTool("zeit", …)`: `undefined` bei der Vorgabe, damit die URL ohne Zeitsteuerung sauber bleibt. */
export const toToolValue = (s: TimeSetting): TimeSetting | undefined =>
  s.paused === DEFAULT_TIME.paused && s.tempo === DEFAULT_TIME.tempo ? undefined : { paused: s.paused, tempo: s.tempo };

/** Tempo in die Grenzen 0,1 bis 2, auf zwei Nachkommastellen (Schieberegler). Unlesbar: 1. */
export function clampTempo(t: number): number {
  if (!Number.isFinite(t)) return DEFAULT_TIME.tempo;
  return Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round(t * 100) / 100));
}

/**
 * Spielzeit eines Frames: läuft die Zeit, Tempo mal Echtzeit, in der Pause nichts (`undefined`: kein Frame), außer bei
 * einem Einzelschritt genau ein Frame, unabhängig vom Tempo.
 */
export function gameMs(setting: TimeSetting, realMs: number, step: boolean): number | undefined {
  if (!setting.paused) return realMs * setting.tempo;
  return step ? FRAME_MS : undefined;
}

/** Animation an der Uhr: Solange die Uhr läuft, bekommt sie dieselbe Spielzeit wie der Kern, `release` gibt sie zurück. */
export type AnimationDriver = { advance(ms: number): void; release(): void };

export type TimeControl = {
  /** Einzelschritt anfordern. Wirkt nur in der Pause: Der nächste Frame der Uhr liefert genau einen Frame Spielzeit. */
  step(): void;
  /**
   * Legt sich um die Uhr. `setting()` liest die Einstellung je Frame. `acquire()` holt beim Start die Animation an die
   * Uhr, das Stoppen gibt sie zurück. Wirft der Frame des Kerns, bekommt die Animation ihre Zeit trotzdem.
   */
  wrap(clock: Clock, setting: () => TimeSetting, acquire: () => AnimationDriver): Clock;
};

export function createTimeControl(): TimeControl {
  let pending = 0;
  /** Spielzeit des nächsten Frames. Angeforderte Schritte zählen nur in der Pause, sonst verfallen sie. */
  const next = (setting: TimeSetting, realMs: number): number | undefined => {
    if (!setting.paused) {
      pending = 0;
      return gameMs(setting, realMs, false);
    }
    const step = pending > 0;
    if (step) pending -= 1;
    return gameMs(setting, realMs, step);
  };
  return {
    step: () => void (pending += 1),
    wrap: (clock, setting, acquire) => ({
      start(onFrame) {
        const animation = acquire();
        const stop = clock.start((realMs) => {
          const ms = next(setting(), realMs);
          if (ms === undefined) return;
          try {
            onFrame(ms);
          } finally {
            animation.advance(ms);
          }
        });
        return () => {
          stop();
          animation.release();
        };
      },
    }),
  };
}

/** Die eine Zeitsteuerung der Seite: Feld (Knöpfe, Tasten) und Uhr teilen sich die angeforderten Einzelschritte. */
export const timeControl = createTimeControl();
