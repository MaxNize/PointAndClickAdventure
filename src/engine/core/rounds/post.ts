// Regel `post` der Schrittrunde (FA-E-71): Wächter stehen an ihrem Posten. Für eine offene Aufgabe geht der nächste freie hin,
// arbeitet und kehrt heim. Nur ein besetzter Posten entdeckt die Spielfigur. Reine Funktionen ohne Laufzeit.
import { EPSILON, distanceToSegment, type Point } from "../geometry/polygon.ts";
import type { PostDistance, PostMove, PostRules, PostStand, PostStep, WorkStand } from "./types.ts";
import { opened, own, worked } from "./work.ts";

/** Alle am Posten, nichts offen, niemand entdeckt */
export const POST_START: PostStand = { at: {}, open: [], work: {}, seen: false };

/** Öffnet eine Aufgabe, beliebig oft. Bewegt niemanden. */
export const openPost = (def: PostRules, stand: PostStand, task: string): PostStand =>
  ({ ...stand, ...opened(def.tasks, stand, task) });

/** Aufgabe, an der eine Figur steht. Gibt es die Aufgabe nicht mehr, steht die Figur am Posten. */
const taskOf = ({ tasks }: PostRules, { at }: PostStand, figure: string): string | undefined => {
  const task = own(at, figure);
  return task !== undefined && Object.hasOwn(tasks, task) ? task : undefined;
};

/** Der nächste freie Wächter, bei gleich weitem Weg der erste. Ohne Weg geht keiner. */
function nearest(free: readonly string[], task: string, distance: PostDistance): string | undefined {
  const ways = free.map((figure) => distance(figure, task)), least = Math.min(...ways);
  return Number.isFinite(least) ? free[ways.findIndex((way) => way - least < EPSILON)] : undefined;
}

/** Verteilt offene Aufgaben an die Freien, jede an höchstens einen. Wer keinen bekommt, wartet offen. */
function assign(tasks: readonly string[], figures: readonly string[], distance: PostDistance): { figure: string; to: string }[] {
  const free = [...figures], moves: { figure: string; to: string }[] = [];
  for (const to of tasks) {
    const figure = nearest(free, to, distance);
    if (figure === undefined) continue;
    free.splice(free.indexOf(figure), 1);
    moves.push({ figure, to });
  }
  return moves;
}

/** Ein Schritt aller Wächter zugleich: arbeiten, heimgehen oder vom Posten zu einer Aufgabe gehen */
export function stepPost(def: PostRules, stand: PostStand, distance: PostDistance): PostStep {
  const places = def.figures.map(({ figure }) => ({ figure, task: taskOf(def, stand, figure) }));
  const at: Record<string, string> = {}, moves: PostMove[] = [], done: { task: string }[] = [];
  let work: WorkStand = { open: stand.open, work: stand.work };
  for (const { figure, task } of places) {
    if (task === undefined) continue;
    if (!work.open.includes(task)) { moves.push({ figure }); continue; }
    const { done: ready, ...rest } = worked(def.tasks, work, task);
    work = rest;
    at[figure] = task;
    done.push(...ready);
  }
  const waiting = Object.keys(def.tasks).filter((task) => work.open.includes(task) && !places.some((p) => p.task === task));
  const free = places.filter((p) => p.task === undefined).map((p) => p.figure);
  for (const move of assign(waiting, free, distance)) { at[move.figure] = move.to; moves.push(move); }
  return { stand: { ...stand, ...work, at }, moves, done };
}

/**
 * Entdeckt ein Wächter die Spielfigur auf ihrem letzten Wegstück `from` nach `to`? Steht sie, sind beide gleich.
 * `present` sagt, ob eine Figur an ihrem Posten zu sehen ist.
 */
export function spots(def: PostRules, stand: PostStand, present: (figure: string) => boolean, from: Point, to: Point): boolean {
  if (stand.seen) return false;
  return def.figures.some(({ figure, zone: { x, y, radius } }) => taskOf(def, stand, figure) === undefined
    && present(figure) && distanceToSegment([x, y], from, to) <= radius + EPSILON);
}
