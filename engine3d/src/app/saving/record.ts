// Hülle um den Spielstand des Kerns (docs/vertrag/spielstand.md, FA-E-58): zu welchem Spiel er gehört, wen man spielt und was man über ihn
// anzeigt. Das Zustandsformat des Kerns bleibt darin, wie es ist. Gelesen wird großzügig: Nur was zum Spielen nötig ist, muss stimmen.
import { z } from "zod";
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import { savedState } from "@engine/core/schema/state.ts";

/** Steigt nur, wenn ein älteres Spiel den Stand falsch verstünde. Ein neues Feld allein ist kein Grund dafür. */
export const FORMAT = 1;
/** Fassung des Zustands darin. Sie gehört dem Kern. */
const STATE_FORMAT = savedState.shape.schemaVersion.value;

const text = z.string().catch("");
/** Unbekannte Felder bleiben erhalten. Was nur der Anzeige dient, macht einen Stand nicht unbrauchbar, wenn es fehlt oder kaputt ist. */
const recordSchema = z.looseObject({
  format: z.literal(FORMAT),
  /** `id` aus tools/lib/games.mjs */
  game: z.string(),
  /** Zufällige Nummer des Durchgangs: neu mit jedem neuen Spiel, gleich nach jedem Fortsetzen. Ältere Stände haben keine. */
  run: text,
  /** Gewählte Spielfigur. Texte und Merker passen nur zu ihr. */
  figure: text,
  /** ISO-Zeit */
  savedAt: text,
  /** Codestand, der geschrieben hat (tools/lib/buildName.mjs), für Fehlerberichte */
  build: text,
  /** Gespielte Zeit (ms) auf der Uhr des Kerns */
  playedMs: z.number().min(0).catch(0),
  /** Davon gespielt, seit dieser Stand aus einem anderen Platz geladen wurde oder das Spiel neu begann. Fehlt in älteren Ständen. */
  sinceLoadMs: z.number().min(0).optional().catch(undefined),
  /** Für die Anzeige, z. B. „Prolog“ und „Zimmer“. Steht hier, weil es den Raum später vielleicht nicht mehr gibt. */
  label: z.looseObject({ chapter: text, place: text }).catch({ chapter: "", place: "" }),
  /** Der Stand ist der Anfang eines Kapitels, `onEnter` seines Raums steht noch aus. Kaputt lädt er nicht: Ohne die Angabe stünde man womöglich
   *  in einem leeren Raum fest. */
  opens: z.literal(true).optional(),
  state: savedState,
});

export type SaveRecord = z.infer<typeof recordSchema>;
export type RecordResult = { ok: true; record: SaveRecord } | { ok: false; error: RuntimeError };

const fail = (code: string, message: string): RecordResult => ({ ok: false, error: { code, message } });
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
/** Vergleicht beide Fassungen mit den heutigen. Fehlt eine, ist der Stand nicht alt, sondern beschädigt. */
function ageOf({ format, state }: Record<string, unknown>): "newer" | "older" | undefined {
  const steps = [[format, FORMAT], [isObject(state) ? state.schemaVersion : undefined, STATE_FORMAT]] as const;
  if (steps.some(([v, known]) => typeof v === "number" && v > known)) return "newer";
  return steps.some(([v, known]) => typeof v === "number" && v < known) ? "older" : undefined;
}

/** Text aus dem Speicher. Erst die Fassung, dann das Spiel, dann der Rest: So nennt die Meldung den wahren Grund. */
export function readRecord(source: string, game: string): RecordResult {
  let raw: unknown;
  try { raw = JSON.parse(source); } catch { raw = undefined; }
  if (!isObject(raw)) return fail("stand.unreadable", "Der Spielstand ist beschädigt.");
  const age = ageOf(raw);
  if (age === "newer") return fail("stand.newer", "Der Spielstand stammt aus einer neueren Fassung des Spiels.");
  // Wer eine Fassung erhöht, liest die alte hier weiter. Bis dahin ist sie nur unlesbar, nicht wertlos (`playedIn` in slots.ts).
  if (age === "older") return fail("stand.older", "Der Spielstand stammt aus einer älteren Fassung, die das Spiel nicht mehr lesen kann.");
  const { data } = recordSchema.safeParse(raw);
  if (!data) return fail("stand.unreadable", "Der Spielstand ist beschädigt.");
  return data.game === game ? { ok: true, record: data } : fail("stand.other-game", "Der Spielstand gehört zu einem anderen Spiel.");
}
