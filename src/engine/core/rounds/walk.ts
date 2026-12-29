// Regel `walk` der Schrittrunde (FA-E-72): Eine Figur geht einen festen Weg ab, je Schritt einen Punkt. An einer offenen Aufgabe
// bleibt sie stehen und arbeitet. Wer schon vorbei ist, den hält eine Aufgabe nicht mehr auf. Reine Funktionen ohne Laufzeit.
import type { Arrival, WalkRules, WalkStand, WalkStep } from "./types.ts";
import { opened, worked } from "./work.ts";

/** Vor dem ersten Schritt: am Ausgangsplatz, nichts offen */
export const WALK_START: WalkStand = { steps: 0, open: [], work: {}, done: [], bell: false };

/** Öffnet eine Aufgabe, auch hinter der Figur. Jede zählt je Lauf einmal: Eine erledigte bleibt zu. */
export const openWalk = (def: WalkRules, stand: WalkStand, task: string): WalkStand =>
  (stand.done.includes(task) ? stand : { ...stand, ...opened(def.tasks, stand, task) });

/** Die erste offene Aufgabe an dem Punkt, an dem die Figur steht */
const taskHere = ({ tasks }: WalkRules, { at, open }: WalkStand): string | undefined =>
  Object.keys(tasks).find((name) => tasks[name]!.at === at && open.includes(name));

/**
 * Zählt den Schritt und lässt die Glocke schlagen, wenn die Figur an seinem Ende noch nicht pünktlich da ist. Zu spät ohne Glocke
 * kommt sie nur, wenn der Inhalt `after` seit dem Spielstand vorgezogen hat: Dann schlägt sie bei der Ankunft.
 */
function counted({ bell: { after } }: WalkRules, stand: WalkStand): { stand: WalkStand; bell: boolean } {
  const steps = Math.min(stand.steps + 1, after);
  const bell = !stand.bell && stand.arrived !== "onTime" && steps === after;
  return { stand: { ...stand, steps, bell: stand.bell || bell }, bell };
}

function workStep(def: WalkRules, stand: WalkStand, task: string): WalkStep {
  const { done, ...rest } = worked(def.tasks, stand, task);
  const now = { ...stand, ...rest, done: [...stand.done, ...done.map((d) => d.task)] };
  return { ...counted(def, now), done };
}

/** Ein Punkt weiter. Vom Ausgangsplatz und von einem Punkt, den es nicht mehr gibt, geht es zum ersten. */
function goStep(def: WalkRules, stand: WalkStand): WalkStep {
  const { path, bell } = def, last = path.length - 1;
  const next = Math.min(path.findIndex((p) => p.id === stand.at) + 1, last), move = path[next]!.id;
  if (next < last) return { ...counted(def, { ...stand, at: move }), move, done: [] };
  // Schlug die Glocke schon, bleibt es dabei, auch wenn der Inhalt `after` seitdem nach hinten gelegt hat
  const arrived: Arrival = !stand.bell && stand.steps < bell.after ? "onTime" : "late";
  return { ...counted(def, { ...stand, at: move, arrived }), move, done: [], arrived };
}

/** Ein Schritt der Runde: arbeiten oder weitergehen. Nach der Ankunft geschieht nichts mehr. */
export function stepWalk(def: WalkRules, stand: WalkStand): WalkStep {
  if (stand.arrived) return { stand, done: [], bell: false };
  const task = taskHere(def, stand);
  return task === undefined ? goStep(def, stand) : workStep(def, stand, task);
}
