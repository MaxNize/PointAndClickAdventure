// Abspieler für den Lösungsweg (FA-DEV-16, NF-V-02, Asset-Vertrag: Lösungsweg). Spielt `walkthrough.json` eines
// Inhaltsordners ohne Browser gegen den Engine-Kern ab: Schritt → Befehl, danach Zeit in kleinen Ticks, bis die
// Laufzeit zur Ruhe kommt. Sammelt alle `error`-Ereignisse und meldet, an welchem Schritt es hängt.
// Aufruf: `node tools/content/demoPlay.mjs [ordner]` (Vorgabe `demo`), Exit-Code 1 bei Abbruch oder unerreichtem Ende.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadContent } from "../../src/engine/core/content/load.ts";
import { resolveStartRoom } from "../../src/engine/core/content/resolveRoom.ts";
import { createRuntime } from "../../src/engine/core/runtime/runtime.ts";
import { snapshotState } from "../../src/engine/core/runtime/state.ts";
import { readContent } from "./readContent.mjs";

export const WALKTHROUGH_FILE = "content/walkthrough.json";
/** Vorgaben: Tick in Millisekunden Spielzeit und Obergrenze je Schritt gegen Endlosschleifen. */
export const DEFAULTS = Object.freeze({ tickMs: 50, maxStepMs: 300_000 });

/**
 * `do` → Befehl des Kerns (runtime/commands.ts). Wie in ablauf.md: `interact`, `exit`, `useItem`, `combine`, `choose`,
 * `walkTo`. Erweiterung: `inspect` und `skip`, je 1:1 der gleichnamige Befehl. Fehlende Felder lehnt der Kern ab.
 */
const COMMANDS = {
  interact: (s) => ({ type: "interact", target: s.target, verb: s.verb }),
  exit: (s) => ({ type: "exit", target: s.target }),
  useItem: (s) => ({ type: "useItem", item: s.item, target: s.target }),
  combine: (s) => ({ type: "combine", a: s.a, b: s.b }),
  choose: (s) => ({ type: "choose", option: s.option }),
  walkTo: (s) => ({ type: "walkTo", point: [s.x, s.y] }),
  inspect: (s) => ({ type: "inspect", item: s.item }),
  skip: () => ({ type: "skip" }),
};

const fail = (code, message, step) => ({ code, message, step });
const show = (step) => JSON.stringify(step);
/** „Schritt 3 {…}“, 1-basiert wie in einem Editor. Index -1 ist das `onEnter` des Startraums vor dem ersten Schritt. */
const where = (i, step) => (i < 0 ? "Start (onEnter des Startraums)" : `Schritt ${i + 1} ${show(step)}`);

/** Befehl zum Schritt oder Fehler `walkthrough.step-invalid` (z. B. `craft`, das noch keinen Befehl hat). */
export function toCommand(step) {
  const kind = step?.do;
  if (typeof kind === "string" && Object.hasOwn(COMMANDS, kind)) return { ok: true, command: COMMANDS[kind](step) };
  const known = Object.keys(COMMANDS).join(", ");
  const why = kind === "craft" ? "„craft“ hat noch keinen Befehl im Kern (Rezepte ohne Schema)" : `unbekanntes „do“: ${show(kind)}`;
  return { ok: false, message: `${why}. Erlaubt: ${known}` };
}

/** Ruhe: Spiel beendet, Dialog wartet auf `choose` oder kein Skript läuft und die Spielfigur steht. */
export function atRest(rt) {
  const { state } = rt;
  return state.ended || (state.dialog?.options.length ?? 0) > 0 || (!rt.busy && state.player.path.length === 0);
}

/** Was die Ruhe verhindert, für die Meldung beim Hängen. */
function restBlocker(rt) {
  const { state } = rt;
  const why = [];
  if (state.cutscenes.length > 0) why.push(`Zwischensequenz „${state.cutscenes.at(-1)}“ läuft`);
  if (state.dialog) why.push(`Dialog „${state.dialog.dialog}“ steht im Knoten „${state.dialog.node}“ ohne Auswahl`);
  if (state.speech) why.push("Sprechtext läuft");
  if (state.player.path.length > 0) why.push(`Spielfigur läuft noch (bei ${Math.round(state.player.x)},${Math.round(state.player.y)})`);
  if (why.length === 0 && rt.busy) why.push("ein Effekt wartet (z. B. wait, walkTo einer Figur, playAnimation)");
  return why.join("; ");
}

/**
 * Tickt, bis die Laufzeit ruht. `untilBusy`: schon anhalten, sobald ein Skript läuft, damit ein folgender `skip`
 * etwas zu überspringen hat. Rückgabe: true bei Ruhe, false nach `maxStepMs` Spielzeit.
 */
export function settle(rt, { tickMs, maxStepMs }, untilBusy = false) {
  for (let t = 0; ; t += tickMs) {
    if (atRest(rt) || (untilBusy && rt.busy)) return true;
    if (t >= maxStepMs) return false;
    rt.tick(tickMs);
  }
}

/** Prüft die Hülle `{ schemaVersion: 1, steps: [...] }`. */
function checkShape(walkthrough) {
  if (walkthrough === undefined) return fail("walkthrough.missing", "walkthrough.json fehlt im Inhaltsordner", -1);
  if (walkthrough?.schemaVersion !== 1 || !Array.isArray(walkthrough.steps))
    return fail("walkthrough.invalid", `${WALKTHROUGH_FILE} braucht "schemaVersion": 1 und eine Liste "steps"`, -1);
  return undefined;
}

/** Laufzeit für den Startraum aus game.json, wie in der Darstellung (useRuntime.ts), oder ein Fehler. */
function startRuntime(files) {
  const { content, errors } = loadContent(files);
  const start = resolveStartRoom(content, errors);
  if (!content.game || !start.ok) {
    const reason = start.ok ? "game.json fehlt" : `${start.error.code}: ${start.error.message}`;
    return { failure: fail("walkthrough.content-invalid", `Startraum nicht ladbar, ${reason}`, -1) };
  }
  return { rt: createRuntime(content, { room: content.game.startRoom, spawn: content.game.startSpawn }, errors) };
}

/** Führt Schritt `i` aus. Rückgabe: Fehler oder undefined. */
function runStep(rt, steps, i, opts) {
  const step = steps[i];
  const mapped = toCommand(step);
  if (!mapped.ok) return fail("walkthrough.step-invalid", `${where(i, step)}: ${mapped.message}`, i);
  const result = rt.dispatch(mapped.command);
  if (!result.ok) return fail("walkthrough.step-invalid", `${where(i, step)} abgelehnt: ${result.error.code} ${result.error.message}`, i);
  return waitForRest(rt, steps, i, opts);
}

function waitForRest(rt, steps, i, opts) {
  if (settle(rt, opts, steps[i + 1]?.do === "skip")) return undefined;
  return fail("walkthrough.step-stuck", `${where(i, steps[i])} kommt nach ${opts.maxStepMs} ms Spielzeit nicht zur Ruhe: ${restBlocker(rt)}`, i);
}

/**
 * Spielt `walkthrough` gegen die Inhaltsdateien `files` (Schlüssel `content/…`, wie readContent.mjs) ab.
 * Rückgabe: `ended` (Spielende erreicht), `state` (Schnappschuss), `errors` (alle `error`-Ereignisse der Laufzeit in
 * Reihenfolge), `failure` (`{ code, message, step }` beim Abbruch, sonst undefined; `step` ist der 0-basierte Index,
 * -1 vor dem ersten Schritt).
 */
export function playWalkthrough(files, walkthrough, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const errors = [];
  const shape = checkShape(walkthrough);
  if (shape) return { ended: false, state: undefined, errors, failure: shape };
  const { rt, failure: startFailure } = startRuntime(files);
  if (startFailure) return { ended: false, state: undefined, errors, failure: startFailure };
  rt.events.on("error", (e) => errors.push(e));
  rt.start();
  const { steps } = walkthrough;
  let failure = waitForRest(rt, steps, -1, opts);
  for (let i = 0; !failure && i < steps.length; i++) failure = runStep(rt, steps, i, opts);
  if (!failure && !rt.state.ended)
    failure = fail("walkthrough.unsolvable", `Nach dem letzten Schritt ist das Spiel nicht beendet (kein endGame), Raum „${rt.state.room}“`, steps.length - 1);
  return { ended: rt.state.ended, state: snapshotState(rt.state), errors, failure };
}

/** Liest `dir` samt `walkthrough.json` und spielt den Lösungsweg ab. */
export function playContentDir(dir, options = {}) {
  const { files, errors } = readContent(dir);
  const broken = errors.find((e) => e.file === WALKTHROUGH_FILE);
  if (broken) return { ended: false, state: undefined, errors: [], failure: fail("walkthrough.invalid", broken.message, -1) };
  return playWalkthrough(files, files[WALKTHROUGH_FILE], options);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = path.resolve(process.argv[2] ?? "demo");
  const r = playContentDir(dir);
  for (const e of r.errors) console.error(`${e.code} ${e.message}`);
  if (r.failure) console.error(`${r.failure.code} ${r.failure.message}`);
  console.log(`walkthrough ${path.relative(process.cwd(), dir) || "."}: ${r.ended ? "Ende erreicht" : "Ende nicht erreicht"}, ${r.errors.length} Laufzeitfehler`);
  process.exit(r.failure ? 1 : 0);
}
