// Lösungsweg-Rekorder (FA-DEV-11, Asset-Vertrag: Lösungsweg). Zeichnet die angenommenen Befehle einer Laufzeit als
// Schritte von `walkthrough.json` auf. Der Abspieler (tools/content/demoPlay.mjs) spielt sie ohne Browser ab und kommt
// zum selben Endzustand. Nur der Entwicklungs-Build hängt ihn an (src/engine/dev/testHandle.ts, FA-DEV-06).
//
// Determinismus: Der Abspieler gibt jeden Befehl erst, wenn die Laufzeit ruht. Im Spiel kommt ein Befehl auch, während
// die Spielfigur noch läuft. Dann gilt:
// - Plant der Befehl einen neuen Weg (oder endet das Spiel), wird der laufende Schritt zu `walkTo` auf die Position in
//   diesem Moment. Die Aktion eines Anlaufwegs (`interact`, `exit`, `useItem`) lief ja nie.
// - Verwirft der Befehl nur die Aktion und die Figur läuft weiter (z. B. `inspect`, auch ein gescheiterter Befehl), wird
//   der Schritt zu `walkTo` auf die Position, an der die Figur zum Stehen kommt. Ebenso, wenn sie vor dem Ziel stehen
//   bleibt. Ein `walkTo`, das sein Ziel erreicht, bleibt, wie es war.
// - Ein anderer Befehl ohne eigenen Weg (z. B. `combine`) liefe beim Abspielen erst nach der Ankunft, im Spiel lief er
//   unterwegs, und seine Effekte (`face`, `walkTo`, Dialog) treffen die laufende Figur. Das lässt sich nicht
//   nachspielen: Der Schritt steht im Lösungsweg, der Fall in `untracked`. Ausnahmen: `SAFE_WHILE_WALKING`.
// - `skip` ohne laufendes Skript und `skip` mit `line` (nur ein Sprechtext) ändern nichts, sie werden nicht aufgezeichnet.
// Abgelehnte Befehle (`ok: false`) zeichnet er nicht auf. Befehlstypen ohne Schritt auch nicht (`toStep`): `save` ändert
// den Zustand nicht, alle anderen (z. B. `load`), `setFlag`/`runEffects` an der Laufzeit vorbei, Starts an einer Stelle
// im Inhalt (`runtime.starts`, `?cutscene=`, `?dialog=`) und neuer Inhalt (`replaceContent`, Hot Reload) landen in
// `untracked`. Dann führt der Lösungsweg nicht mehr zum aufgezeichneten Zustand.
import type { ContentIndex } from "../content/load.ts";
import { command, type Command, type CommandResult } from "../runtime/commands.ts";
import { PLAYER, type Runtime } from "../runtime/runtime.ts";
import { snapshotState, type StateSnapshot } from "../runtime/state.ts";
import { id, type Point } from "../schema/common.ts";
import { atRest, toStep, type Walkthrough, type WalkthroughStep } from "./steps.ts";

/** Befehlstypen ohne Schritt, die den Spielzustand nicht ändern. Sie fehlen im Lösungsweg, ohne ihn zu verfälschen. */
export const STATE_NEUTRAL: readonly string[] = ["save"];
/**
 * Befehle, die beim Laufen nichts an der Figur ändern: `inspect` sagt nur die Beschreibung, `skip` gilt einem Skript von
 * unterwegs. `craft` steht vor dem laufenden Schritt, dessen Aktion den Gegenstand schon abfragen kann.
 */
export const SAFE_WHILE_WALKING: readonly string[] = ["inspect", "craft", "skip"];

export type Recording = {
  /** Aufgezeichnete Schritte seit dem Spielstart, als Kopie */
  walkthrough: Walkthrough;
  /** Zustand jetzt. Ruht die Laufzeit (`atRest`) und ist `untracked` leer, endet das Abspielen in genau diesem Zustand. */
  state: StateSnapshot;
  /** Wie im Abspieler (Spiel beendet, Dialog wartet auf `choose` oder kein Skript läuft), dazu: Die Spielfigur steht. */
  atRest: boolean;
  /**
   * Was der Lösungsweg nicht nachspielt, z. B. „setFlag“, „Befehl „load““, „Befehl „combine“ während des Laufens“ oder
   * „Inhalt neu geladen“. Leer heißt: Der Lösungsweg ist vollständig.
   */
  untracked: string[];
};

export type Recorder = {
  recording(): Recording;
  /** Setzt `checkpoint` am letzten Schritt (Asset-Vertrag: Lösungsweg). Fehler: `walkthrough.checkpoint-invalid`, `walkthrough.checkpoint-duplicate`. */
  checkpoint(checkpoint: string): CommandResult;
};

/**
 * Ein Schritt, dessen Weg noch läuft. `action`: Seine Aktion (Anlaufweg) ist vorgemerkt. `cancelled`: Ein späterer
 * Befehl hat sie verworfen. `goal`: Endpunkt des geplanten Wegs.
 */
type Inflight = { index: number; action: boolean; cancelled: boolean; goal: Point };

const recorders = new WeakMap<Runtime, Recorder>();
/** Inhalt als Text zum Vergleichen. Alle Einträge sind JSON, die Maps werden zu Listen. */
const contentKey = (content: ContentIndex) => JSON.stringify(content, (_, v: unknown) => (v instanceof Map ? [...v] : v));
const fail = (code: string, message: string): CommandResult => ({ ok: false, error: { code, message } });

/**
 * Hängt den Rekorder an `runtime`, genau einmal je Laufzeit: Ein zweiter Aufruf liefert denselben Rekorder (Fast
 * Refresh installiert den DEV-Testzugang neu, FA-DEV-08). Ab hier laufen `dispatch`, `setFlag`, `runEffects` und
 * `replaceContent` der Laufzeit über den Rekorder. Aufrufen, bevor der erste Befehl kommt.
 */
export function recordWalkthrough(runtime: Runtime): Recorder {
  const existing = recorders.get(runtime);
  if (existing) return existing;
  const recorder = createRecorder(runtime);
  recorders.set(runtime, recorder);
  return recorder;
}

function createRecorder(runtime: Runtime): Recorder {
  const { state } = runtime;
  const steps: WalkthroughStep[] = [];
  const untracked: string[] = [];
  let inflight: Inflight | undefined;
  let dispatching = false;

  /** Ersetzt Schritt `index` durch `walkTo` auf `[x, y]`, ein Checkpoint bleibt. */
  const walkTo = (index: number, [x, y]: Point) => {
    const { checkpoint } = steps[index] ?? {};
    steps[index] = { do: "walkTo", x, y, ...(checkpoint === undefined ? {} : { checkpoint }) };
  };
  /**
   * Steht die Figur, ist der laufende Schritt fertig. Eine verworfene Aktion oder ein Halt vor dem Ziel wird zum
   * Laufen bis hierher. Sonst bleibt der Schritt: Seine Aktion lief, oder `walkTo` kam an.
   */
  const arrive = () => {
    if (!inflight || state.player.path.length > 0) return;
    const { x, y } = state.player;
    if (inflight.cancelled || x !== inflight.goal[0] || y !== inflight.goal[1]) walkTo(inflight.index, [x, y]);
    inflight = undefined;
  };
  // Die Laufzeit meldet die Ankunft im selben Tick, vor der vorgemerkten Aktion (runtime.ts: tick). Während `dispatch`
  // entscheidet der Vergleich danach, z. B. wenn die Figur für ein neues Ziel sofort dort steht und sich nur dreht.
  runtime.events.on("actorMoved", (e) => {
    if (e.actor === PLAYER && !e.moving && !dispatching) arrive();
  });

  /** Merkt, was der Lösungsweg nicht nachspielt (siehe Kopf der Datei). */
  const noteUntracked = (type: string, hasStep: boolean, replanned: boolean, walking: boolean) => {
    if (!hasStep && !STATE_NEUTRAL.includes(type)) untracked.push(`Befehl „${type}“`);
    if (hasStep && walking && !replanned && !SAFE_WHILE_WALKING.includes(type)) untracked.push(`Befehl „${type}“ während des Laufens`);
  };

  /** `skip`, das am Zustand nichts ändert (siehe Kopf der Datei). */
  const isIdleSkip = (cmd: Command, busyBefore: boolean) => cmd.type === "skip" && (!busyBefore || cmd.line === true);

  const place = (step: WalkthroughStep) => (step.do === "craft" && inflight ? steps.splice(inflight.index++, 0, step) : steps.push(step));
  /** Angenommener Befehl → Schritt. `cmd` fehlt, wenn das Schema des Kerns den Befehl nicht kennt (z. B. `save` eines neueren Kerns). */
  const record = (type: string, cmd: Command | undefined, busyBefore: boolean, replanned: boolean, walking: boolean) => {
    if (cmd && isIdleSkip(cmd, busyBefore)) return;
    const step = cmd && toStep(cmd);
    noteUntracked(type, step !== undefined, replanned, walking);
    if (!step) return;
    place(step);
    // Läuft die Figur wegen dieses Befehls: `walkTo` oder ein Anlaufweg. Ein Weg aus den Effekten des Befehls (Aktion
    // schon gelaufen, z. B. `walkTo` der Spielfigur in einer Sequenz) gehört nicht dazu, der Schritt bleibt.
    const goal = state.player.path.at(-1);
    if (replanned && goal && (type === "walkTo" || runtime.approaching))
      inflight = { index: steps.length - 1, action: runtime.approaching, cancelled: false, goal: [goal[0], goal[1]] };
  };

  /** Ein Befehl kam, während der laufende Schritt noch lief: neuer Weg ab `at` oder nur die Aktion verworfen. */
  const interrupt = (replanned: boolean, at: Point, approachingBefore: boolean) => {
    if (!inflight) return;
    if (replanned) {
      walkTo(inflight.index, at);
      inflight = undefined;
    } else if (inflight.action && approachingBefore && !runtime.approaching) inflight = { ...inflight, action: false, cancelled: true };
  };

  const dispatch = runtime.dispatch;
  runtime.dispatch = (input) => {
    arrive(); // z. B. nach `endGame` aus einem Effekt, das den Weg ohne Ankunft leert
    const parsed = command.safeParse(input);
    const busyBefore = runtime.busy;
    const approachingBefore = runtime.approaching;
    const pathBefore = state.player.path;
    const at: Point = [state.player.x, state.player.y]; // vor den Effekten des Befehls, z. B. changeRoom
    dispatching = true;
    let result: CommandResult;
    try {
      result = dispatch(input);
    } finally {
      dispatching = false;
    }
    // `planWalk` setzt einen neuen Weg (neues Array), `advance` verkürzt den alten nur. So zeigt der Vergleich, ob der
    // Befehl die Figur umgelenkt oder angehalten hat.
    const replanned = state.player.path !== pathBefore;
    // Die Figur lief wegen eines aufgezeichneten Schritts, als der Befehl kam.
    const walking = inflight !== undefined && pathBefore.length > 0;
    if (walking) interrupt(replanned, at, approachingBefore);
    if (result.ok) record(String((input as { type?: unknown } | null)?.type), parsed.data, busyBefore, replanned, walking);
    return result;
  };
  const { setFlag, runEffects, replaceContent } = runtime;
  const noting = <A extends unknown[]>(label: string, run: (...args: A) => void) => (...args: A) => (untracked.push(label), run(...args));
  runtime.setFlag = noting("setFlag", setFlag);
  runtime.runEffects = noting("runEffects", runEffects);
  // Starts an einer Stelle im Inhalt (FA-DEV-13, FA-DEV-14), auch die vor dem Anhängen: Der Lösungsweg beginnt beim Spielstart.
  untracked.push(...runtime.starts);
  runtime.events.on("startedAt", (e) => untracked.push(e.start));
  // Hot Reload (FA-DEV-08): Der Lösungsweg liefe gegen anderen Inhalt. Gleicher Inhalt zählt nicht, z. B. das erste
  // Rendern. walkthrough.json selbst löst keinen Hot Reload aus, sie ist nicht im Glob des Browser-Adapters (#294).
  runtime.replaceContent = (next, nextErrors) => {
    if (next !== runtime.content && contentKey(next) !== contentKey(runtime.content)) untracked.push("Inhalt neu geladen");
    replaceContent(next, nextErrors);
  };

  return {
    recording() {
      arrive();
      return {
        walkthrough: { schemaVersion: 1, steps: steps.map((s) => ({ ...s })) },
        state: snapshotState(state),
        // Ein offener Dialog gilt im Abspieler als Ruhe, auch wenn die Figur noch läuft. Zum Speichern muss sie stehen.
        atRest: atRest(runtime) && state.player.path.length === 0,
        untracked: [...untracked],
      };
    },
    checkpoint(checkpoint) {
      const last = steps.at(-1);
      if (!last) return fail("walkthrough.checkpoint-invalid", "Checkpoint braucht einen aufgezeichneten Schritt");
      if (!id.safeParse(checkpoint).success)
        return fail("walkthrough.checkpoint-invalid", `Checkpoint „${checkpoint}“: Kleinbuchstaben, Ziffern, Bindestrich`);
      if (steps.some((s) => s.checkpoint === checkpoint))
        return fail("walkthrough.checkpoint-duplicate", `Checkpoint „${checkpoint}“ gibt es schon`);
      last.checkpoint = checkpoint;
      return { ok: true };
    },
  };
}
