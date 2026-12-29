// Stand einer Schrittrunde (FA-E-71, FA-E-72, Asset-Vertrag: Schrittrunde). Er steckt in Flags, die nur der Kern setzt, alle mit
// `round.<runde>.` davor: `at.<figur>.<punkt oder aufgabe>`, `task.<aufgabe>`, `work.<aufgabe>.<n>`, beim Rundgang dazu `done.<aufgabe>`,
// `step.<n>`, `bell`, `over` und `late`, bei Wächtern `seen`. So bleibt das Format des Spielstands gleich.
import type { PostStand, WalkStand, WorkStand } from "../rounds/types.ts";
import type { PostRound, Round, WalkRound } from "../schema/round.ts";

type Flags = ReadonlySet<string>;
type Spot = Pick<WalkRound["path"][number], "id" | "x" | "y" | "facing" | "walkTo">;

export const roundPrefix = (round: string): string => `round.${round}.`;
export const roundAtFlag = (round: string, figure: string, spot: string): string => `${roundPrefix(round)}at.${figure}.${spot}`;
export const taskFlag = (round: string, task: string): string => `${roundPrefix(round)}task.${task}`;
export const seenFlag = (round: string): string => `${roundPrefix(round)}seen`;

/** Figuren der Runde */
export const figuresOf = (def: Round): string[] => (def.rule === "walk" ? [def.figure] : def.figures.map(({ figure }) => figure));
/** Punkte außerhalb des Ausgangsplatzes, an denen ihre Figuren stehen können: der Weg oder die Aufgaben */
export const spotsOf = (def: Round): Spot[] =>
  (def.rule === "walk" ? def.path : Object.entries(def.tasks).map(([id, { x, y, facing, walkTo }]) => ({ id, x, y, facing, walkTo })));

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const workFlags = ({ id }: Round, task: string, n: number) => upTo(n).map((i) => `${roundPrefix(id)}work.${task}.${i}`);
const stepFlags = ({ id }: Round, n: number) => upTo(n).map((i) => `${roundPrefix(id)}step.${i}`);
/** Nummer des letzten gesetzten Flags, 0 ohne eins */
const count = (list: readonly string[], flags: Flags) => list.reduce((last, flag, i) => (flags.has(flag) ? i + 1 : last), 0);

/** Offene Aufgaben und getane Arbeit, nur was der Inhalt noch kennt */
function workOf(def: Round, flags: Flags): WorkStand {
  const open = Object.keys(def.tasks).filter((task) => flags.has(taskFlag(def.id, task)));
  const done = (task: string) => count(workFlags(def, task, def.tasks[task]!.steps - 1), flags);
  return { open, work: Object.fromEntries(open.map((task) => [task, done(task)] as const).filter(([, n]) => n > 0)) };
}
const standsAt = (def: Round, figure: string, flags: Flags) => spotsOf(def).find(({ id }) => flags.has(roundAtFlag(def.id, figure, id)))?.id;

export function walkStandOf(def: WalkRound, flags: Flags): WalkStand {
  const has = (name: string) => flags.has(`${roundPrefix(def.id)}${name}`), at = standsAt(def, def.figure, flags);
  return {
    ...workOf(def, flags), ...(at !== undefined && { at }), steps: count(stepFlags(def, def.bell.after), flags), bell: has("bell"),
    done: Object.keys(def.tasks).filter((task) => has(`done.${task}`)), ...(has("over") && { arrived: has("late") ? "late" : "onTime" }),
  };
}

export function postStandOf(def: PostRound, flags: Flags): PostStand {
  const at = def.figures.map(({ figure }) => [figure, standsAt(def, figure, flags)] as const).filter((e): e is [string, string] => e[1] !== undefined);
  return { ...workOf(def, flags), at: Object.fromEntries(at), seen: flags.has(seenFlag(def.id)) };
}

const openFlags = (def: Round, { open, work }: WorkStand) =>
  open.flatMap((task) => [taskFlag(def.id, task), ...(Object.hasOwn(work, task) ? workFlags(def, task, work[task]!) : [])]);

/** Genau die Flags, die für diesen Stand gelten */
export function walkFlags(def: WalkRound, stand: WalkStand): string[] {
  const { at, steps, done, bell, arrived } = stand, names = [...done.map((task) => `done.${task}`), ...(bell ? ["bell"] : []), ...(arrived ? ["over"] : []), ...(arrived === "late" ? ["late"] : [])];
  return [...(at === undefined ? [] : [roundAtFlag(def.id, def.figure, at)]), ...openFlags(def, stand), ...stepFlags(def, steps), ...names.map((name) => `${roundPrefix(def.id)}${name}`)];
}
export const postFlags = (def: PostRound, stand: PostStand): string[] =>
  [...Object.entries(stand.at).map(([figure, task]) => roundAtFlag(def.id, figure, task)), ...openFlags(def, stand), ...(stand.seen ? [seenFlag(def.id)] : [])];

/** Alle Flags, die ein Schritt setzen kann. Offen wird eine Aufgabe nur mit `startTask`, `seen` setzt das Entdecken. */
export function steppedFlags(def: Round): string[] {
  const at = figuresOf(def).flatMap((figure) => spotsOf(def).map(({ id }) => roundAtFlag(def.id, figure, id)));
  const work = Object.entries(def.tasks).flatMap(([task, { steps }]) => workFlags(def, task, steps - 1));
  if (def.rule === "post") return [...at, ...work];
  return [...at, ...work, ...stepFlags(def, def.bell.after), ...[...Object.keys(def.tasks).map((task) => `done.${task}`), "bell", "over", "late"].map((name) => `${roundPrefix(def.id)}${name}`)];
}
/** Alle Flags der Runde */
export const roundFlags = (def: Round): string[] =>
  [...steppedFlags(def), ...Object.keys(def.tasks).map((task) => taskFlag(def.id, task)), ...(def.rule === "post" ? [seenFlag(def.id)] : [])];

/** Was sich ändert, damit von dieser Runde genau `want` gilt, auch Flags aus älterem Inhalt. Erst `on` setzen, dann `off` löschen: So gilt immer ein Platz. */
export function roundChanges(round: string, flags: Flags, want: readonly string[]): { on: string[]; off: string[] } {
  return { on: want.filter((f) => !flags.has(f)), off: [...flags].filter((f) => f.startsWith(roundPrefix(round)) && !want.includes(f)) };
}
