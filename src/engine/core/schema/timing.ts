// content/timings/<id>.json (Asset-Vertrag: Zeitspiel, FA-E-63, FA-E-64). Die Regeln dazu stehen in timing/{beat,call}.ts. Was über
// mehrere Felder oder Dateien geht (Fenster passt in den Platz, Ruf und Gespräch gibt es, erlaubte Effekte), prüft der Validator
// mit eigenen Codes.
import { z } from "zod";
import { id, schemaVersion, text } from "./common.ts";
import { effectList } from "./effect.ts";

/** So viele ms nach dem letzten Bild kann ein Klick höchstens liegen. Früher darf in einer neuen Runde kein Ruf zählen. */
const LATEST_MS = 300;
const MOST_MS = 60_000;
const count = z.number().int().min(1).max(9);
const ms = z.number().int().min(0).max(MOST_MS);
const span = ms.min(1);

const round = {
  /** Knoten im Gespräch `calm`, an dem die ruhige Fassung dieser Runde beginnt */
  calm: id,
  /** Vor dem ersten Versuch, nach dem Erfolg, nach jedem Überkochen */
  before: effectList.optional(),
  solved: effectList.optional(),
  boiled: effectList.optional(),
};

const base = {
  schemaVersion,
  id,
  /** Beim so vielten Fehler kocht es über */
  foam: count,
  /** Gespräch, das dasselbe ohne Zeitdruck erzählt */
  calm: id,
  /** Was nach dem Überkochen neu beginnt, ohne Angabe die Runde */
  restart: z.enum(["round", "all"]).optional(),
  /** Nach jedem Überkochen, vor der Liste der Runde */
  boiled: effectList,
  /** Am Ende, wenn das Spiel schon zu ist */
  solved: effectList,
};

const beatRound = z.strictObject({
  ...round,
  /** Dauer eines Platzes bei vollem Tempo */
  slotMs: span,
  slots: z.string().regex(/^(?=.*x)[x-]{1,16}$/, "1 bis 16 Zeichen aus „x“ (Schlag) und „-“ (Pause), mindestens ein „x“"),
  /** Durchgänge zum Zuhören. Mindestens einer, sonst träfe ein später Klick der alten Runde den ersten Platz der neuen. */
  listen: count,
  /** Durchgänge, die zählen */
  times: count,
});

const beat = z.strictObject({
  ...base,
  kind: z.literal("beat"),
  /** So weit darf ein Klick vor oder nach dem Schlag liegen */
  windowMs: span,
  /** Ab dem `after`-ten Überkochen, über alle Runden gezählt. `pace` 0,7 ist langsamer. */
  easy: z.strictObject({ after: count, pace: z.number().min(0.1).max(1), windowMs: span }),
  rounds: z.array(beatRound).min(1).max(9),
});

const callRound = z.strictObject({
  ...round,
  /** Name dessen, was die Figur falsch macht. Nur das Bild kennt ihn. */
  act: id,
  /** Was man sieht, für die schlichte Ansicht */
  seen: text.max(80).optional(),
  /** Der passende Ruf aus `calls` */
  call: id,
  /** So lange macht sie es zuerst richtig */
  leadMs: ms,
  /** Übergang, bis der Fehler zu sehen ist */
  showMs: ms,
}).refine((r) => r.leadMs + r.showMs >= LATEST_MS, {
  path: ["leadMs"],
  message: `leadMs und showMs ergeben zusammen mindestens ${LATEST_MS}, sonst zählt ein später Ruf der alten Runde`,
});

const call = z.strictObject({
  ...base,
  kind: z.literal("call"),
  /** Frist, ab der Fehler zu sehen ist */
  deadlineMs: span,
  /** So lange bleibt der Fehler nach einem falschen oder verpassten Ruf */
  stayMs: ms,
  /** Danach und nach jeder Unterbrechung ist so lange alles richtig. Dieselbe Untergrenze wie bei `leadMs`. */
  againMs: ms.min(LATEST_MS),
  easy: z.strictObject({ after: count, deadlineMs: span }),
  calls: z.array(z.strictObject({ id, text })).min(1).max(9),
  rounds: z.array(callRound).min(1).max(9),
});

export const timing = z.discriminatedUnion("kind", [beat, call]);

export type Timing = z.infer<typeof timing>;
export type BeatTiming = z.infer<typeof beat>;
export type CallTiming = z.infer<typeof call>;
