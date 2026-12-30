// Schritte des Lösungswegs (Asset-Vertrag: Lösungsweg) und ihre Befehle im Kern (runtime/commands.ts). `toCommand`
// übersetzt einen Schritt für die Abspieler (`playStep` in settle.ts, FA-DEV-16), `toStep` einen Befehl zurück für
// den Rekorder (FA-DEV-11). Beide Richtungen liegen hier, damit sie zusammen bleiben und auch im Browser laufen.
import type { Command } from "../runtime/commands.ts";
import type { Runtime } from "../runtime/runtime.ts";

export const WALKTHROUGH_FILE = "content/walkthrough.json";

/** Ein Schritt, z. B. `{ do: "interact", target: "hotspot-kiste", verb: "open" }`, optional mit `checkpoint`. */
export type WalkthroughStep = { do: string; checkpoint?: string; [field: string]: unknown };
export type Walkthrough = { schemaVersion: 1; steps: WalkthroughStep[] };

type StepFields = Record<string, unknown>;

/**
 * `do` → Befehl. Wie in ablauf.md: `interact`, `exit`, `useItem`, `combine`, `choose`, `walkTo`, `craft`, dazu
 * `inspect`, `read`, `skip` und am Brett (FA-E-68) `place`, `turnPiece`, `confirmBoard`, `closeBoard`, im Zeitspiel `calmTiming` (FA-E-85) und `leaveTiming` (FA-E-66), je 1:1 der gleichnamige Befehl. Fehlende Felder lehnt der Kern ab.
 */
const COMMANDS: Record<string, (s: StepFields) => unknown> = {
  interact: (s) => ({ type: "interact", target: s.target, verb: s.verb }),
  exit: (s) => ({ type: "exit", target: s.target }),
  useItem: (s) => ({ type: "useItem", item: s.item, target: s.target }),
  combine: (s) => ({ type: "combine", a: s.a, b: s.b }),
  choose: (s) => ({ type: "choose", option: s.option }),
  walkTo: (s) => ({ type: "walkTo", point: [s.x, s.y] }),
  inspect: (s) => ({ type: "inspect", item: s.item }),
  read: (s) => ({ type: "read", item: s.item }),
  craft: (s) => ({ type: "craft", recipe: s.recipe }),
  place: (s) => ({ type: "place", piece: s.piece, place: s.place }),
  turnPiece: (s) => ({ type: "turnPiece", piece: s.piece, by: s.by }),
  confirmBoard: () => ({ type: "confirmBoard" }),
  closeBoard: () => ({ type: "closeBoard" }),
  calmTiming: () => ({ type: "calmTiming" }),
  leaveTiming: () => ({ type: "leaveTiming" }),
  skip: () => ({ type: "skip" }),
};

/**
 * Befehl → Schritt, die Umkehrung von `COMMANDS`. Befehlstypen ohne Eintrag (z. B. `save`, `load`) haben keinen
 * Schritt: Der Rekorder zeichnet sie nicht auf. `turnPage` und `closeBook` gehören dazu, der Abspieler schließt ein Buch selbst (settle.ts).
 * Ein Brett schließt er nie: Weglegen ist ein Schritt. `hit`, `call`, `flame`, `drop` und `recueTiming` stecken im Schritt `timing` (recordTiming.ts). Neue Spielbefehle bekommen hier und in `COMMANDS` einen Eintrag.
 */
const STEPS: { [K in Command["type"]]?: (c: Extract<Command, { type: K }>) => WalkthroughStep } = {
  interact: (c) => ({ do: "interact", target: c.target, verb: c.verb }),
  exit: (c) => ({ do: "exit", target: c.target }),
  useItem: (c) => ({ do: "useItem", item: c.item, target: c.target }),
  combine: (c) => ({ do: "combine", a: c.a, b: c.b }),
  choose: (c) => ({ do: "choose", option: c.option }),
  walkTo: (c) => ({ do: "walkTo", x: c.point[0], y: c.point[1] }),
  inspect: (c) => ({ do: "inspect", item: c.item }),
  read: (c) => ({ do: "read", item: c.item }),
  craft: (c) => ({ do: "craft", recipe: c.recipe }),
  place: (c) => ({ do: "place", piece: c.piece, place: c.place }),
  turnPiece: (c) => ({ do: "turnPiece", piece: c.piece, by: c.by }),
  confirmBoard: () => ({ do: "confirmBoard" }),
  closeBoard: () => ({ do: "closeBoard" }),
  calmTiming: () => ({ do: "calmTiming" }),
  leaveTiming: () => ({ do: "leaveTiming" }),
  skip: () => ({ do: "skip" }),
};

const show = (v: unknown) => JSON.stringify(v);

export type ToCommandResult = { ok: true; command: unknown } | { ok: false; message: string };

const WAIT = "wait";
/** Längste Wartezeit eines Schritts: eine Stunde Spielzeit */
export const MAX_WAIT_MS = 3_600_000;

export type WaitResult = { ok: true; ms: number } | { ok: false; message: string };

/** Wartezeit eines Schritts `wait` (FA-E-65), bei jedem anderen `do` undefined. Er ist kein Befehl: Es vergeht nur Spielzeit. */
export function waitOf(step: unknown): WaitResult | undefined {
  const { do: kind, ms } = (step ?? {}) as StepFields;
  if (kind !== WAIT) return undefined;
  if (typeof ms === "number" && Number.isInteger(ms) && ms >= 1 && ms <= MAX_WAIT_MS) return { ok: true, ms };
  return { ok: false, message: `„ms“ ist ${show(ms)}, erlaubt ist eine ganze Zahl von 1 bis ${MAX_WAIT_MS}` };
}

/** `boil`: So oft kocht Runde n (Stelle ab 0) über, bevor sie gelingt. `rounds`: anhalten, sobald so viele Runden geschafft sind, sonst bis zum Ende */
export type TimingPlan = { boil: readonly number[]; rounds?: number };
export type TimingResult = { ok: true; plan: TimingPlan } | { ok: false; message: string };
const TIMING = "timing";
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 99;

/** Plan eines Schritts `timing` (FA-E-63, FA-E-64, FA-E-66), bei jedem anderen `do` undefined. Auch er ist kein Befehl: playTiming.ts spielt das offene Zeitspiel. */
export function timingOf(step: unknown): TimingResult | undefined {
  const { do: kind, boil = [], rounds } = (step ?? {}) as StepFields;
  if (kind !== TIMING) return undefined;
  if (!Array.isArray(boil) || !boil.every(isCount)) return { ok: false, message: `„boil“ ist ${show(boil)}, erlaubt ist eine Liste ganzer Zahlen von 0 bis 99, je Runde eine` };
  if (rounds !== undefined && !isCount(rounds)) return { ok: false, message: `„rounds“ ist ${show(rounds)}, erlaubt ist eine ganze Zahl von 0 bis 99` };
  return { ok: true, plan: { boil, ...(rounds !== undefined && { rounds }) } };
}

/** Befehl zum Schritt. Ein unbekanntes `do` liefert eine Meldung, ebenso `wait` und `timing`: Dafür gibt es `waitOf` und `timingOf`. */
export function toCommand(step: unknown): ToCommandResult {
  const kind = (step as StepFields | undefined)?.do;
  const map = typeof kind === "string" && Object.hasOwn(COMMANDS, kind) ? COMMANDS[kind] : undefined;
  if (map) return { ok: true, command: map(step as StepFields) };
  if (kind === WAIT) return { ok: false, message: "„wait“ ist kein Befehl, es vergeht nur Spielzeit" };
  if (kind === TIMING) return { ok: false, message: "„timing“ ist kein Befehl, der Abspieler spielt das Zeitspiel selbst" };
  const known = [...Object.keys(COMMANDS), WAIT, TIMING].join(", ");
  return { ok: false, message: `unbekanntes „do“: ${show(kind)}. Erlaubt: ${known}` };
}

/** Schritt zum Befehl oder `undefined`, wenn der Befehlstyp keinen Schritt hat (z. B. `save`). */
export function toStep(command: Command): WalkthroughStep | undefined {
  const map = STEPS[command.type] as ((c: Command) => WalkthroughStep) | undefined;
  return map?.(command);
}

/**
 * Ruhe: Spiel beendet, Dialog wartet auf `choose`, ein offenes Brett (FA-E-68) oder Zeitspiel (FA-E-63) wartet auf den Spieler oder kein Skript läuft und die Spielfigur steht.
 * Im Zeitspiel liefe die Zeit sonst weiter, bis es überkocht.
 */
export function atRest(rt: Pick<Runtime, "state" | "busy">): boolean {
  const { state } = rt;
  const isWaiting = (state.dialog?.options.length ?? 0) > 0 || (state.board !== undefined && !state.board.running) || state.timing?.phase === "play";
  return state.ended || isWaiting || (!rt.busy && state.player.path.length === 0);
}
