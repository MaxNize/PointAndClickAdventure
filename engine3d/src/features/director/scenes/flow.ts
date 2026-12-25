// Was der Kern in einer Sequenz oder einem Gespräch der Reihe nach tut, und wann, ohne ihn laufen zu lassen (FA-E-41). Die Prüfung
// der Szenen fragt hier, wann eine Marke erreicht ist und wie lange die Szene mindestens dauert. Jeder Zweig ist ein eigener Ablauf.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import { speechDurationMs } from "@engine/core/speech/speech.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import type { Mark, Scene, Trigger } from "../../../world/sceneSchema.ts";

export type FlowContent = Pick<ContentIndex, "rooms" | "dialogs" | "cutscenes" | "characters" | "game">;
export type FlowEvent = { t: number; kind: "say" | "set" | "clear" | "add" | "remove" | "run" | "room"; name: string };
export type Flow = {
  /** Kürzeste Dauer (s): Sätze in Gesprächen lassen sich sofort wegklicken und zählen 0 */ t: number;
  events: readonly FlowEvent[];
  /** Ein Weg oder eine Auswahl: Wie lange es dauert, weiß niemand vorher. */ open: boolean;
  /** Ein Gespräch führt im Kreis, Sätze können sich wiederholen. */ loops: boolean;
  /** `endGame`, danach kommt nichts */ over: boolean;
};
/** Mehr Zweige sieht sich die Prüfung nicht an. */
const MOST = 64;
const INSTANT = { setFlag: "set", clearFlag: "clear", addItem: "add", removeItem: "remove", pickUp: "add" } as const;

type Walk = { content: FlowContent; talk: boolean; inside: readonly string[] };
const later = (f: Flow, sec: number): Flow => ({ ...f, t: f.t + sec });
const note = (f: Flow, kind: FlowEvent["kind"], name: string): Flow => ({ ...f, events: [...f.events, { t: f.t, kind, name }] });

function run(list: readonly Effect[], from: Flow, walk: Walk): Flow[] {
  return list.reduce<Flow[]>((flows, e) => flows.flatMap((f) => (f.over ? [f] : step(e, f, walk))).slice(0, MOST), [from]);
}

const STEPS: { [T in Effect["type"]]?: (e: Extract<Effect, { type: T }>, f: Flow, walk: Walk) => Flow[] } = {
  say: (e, f, { talk, content }) => [later(note(f, "say", speaker(e.speaker, content)), talk ? 0 : speechDurationMs(e.text, content.game?.text) / 1000)],
  wait: (e, f) => [later(f, e.ms / 1000)],
  playAnimation: (e, f, { content }) => [later(f, content.characters.get(e.character ?? content.game?.player ?? "")?.animations?.[e.animation]?.duration ?? 0)],
  walkTo: (_e, f) => [{ ...f, open: true }],
  endGame: (_e, f) => [{ ...f, over: true }],
  if: (e, f, walk) => [...run(e.then, f, walk), ...run(e.else ?? [], f, walk)],
  changeRoom: (e, f, walk) => enter(`room ${e.room}`, note(f, "room", e.room), walk, (next) => run(walk.content.rooms.get(e.room)?.def.onEnter ?? [], note(f, "room", e.room), next)),
  startCutscene: (e, f, walk) => enter(`cutscene ${e.cutscene}`, f, walk, (next) => run(walk.content.cutscenes.get(e.cutscene)?.steps ?? [], note(f, "run", e.cutscene), next)),
  startDialog: (e, f, walk) => enter(`dialog ${e.dialog}`, f, walk, (next) => node(e.dialog, walk.content.dialogs.get(e.dialog)?.start, note(f, "run", e.dialog), { ...next, talk: true }, [])),
};

/** `player` steht in der Szene für die Spielfigur, gleich wie der Inhalt sie nennt. */
const speaker = (id: string | undefined, { game }: FlowContent) => (id === undefined || id === game?.player ? "player" : id);

function step(e: Effect, f: Flow, walk: Walk): Flow[] {
  if (e.type in INSTANT) return [note(f, INSTANT[e.type as keyof typeof INSTANT], "flag" in e ? e.flag : (e as { item: string }).item)];
  return (STEPS[e.type] as ((e: Effect, f: Flow, walk: Walk) => Flow[]) | undefined)?.(e, f, walk) ?? [f];
}

/** Ruft sich etwas selbst auf, endet die Suche dort. */
const enter = (name: string, f: Flow, walk: Walk, visit: (next: Walk) => Flow[]): Flow[] =>
  (walk.inside.includes(name) ? [{ ...f, open: true, loops: true }] : visit({ ...walk, inside: [...walk.inside, name] }));

function node(dialog: string, id: string | undefined, f: Flow, walk: Walk, seen: readonly string[]): Flow[] {
  const def = id === undefined ? undefined : walk.content.dialogs.get(dialog)?.nodes[id];
  if (!def) return [f];
  if (seen.includes(id!)) return [{ ...f, open: true, loops: true }];
  const said = def.lines.reduce((flow, { speaker: who }) => note(flow, "say", speaker(who, walk.content)), f);
  return run(def.effects ?? [], said, walk).flatMap((after) => (after.over || !def.options?.length ? [after]
    : def.options.flatMap((o) => run(o.effects ?? [], { ...after, open: true }, walk).flatMap((chosen) => (chosen.over ? [chosen] : node(dialog, o.next, chosen, walk, [...seen, id!])))))).slice(0, MOST);
}

/** Alle Abläufe der Sequenz oder des Gesprächs `id` */
export function flowsOf(content: FlowContent, on: Scene["on"], id: string): Flow[] {
  const start: Flow = { t: 0, events: [], open: false, loops: false, over: false }, walk: Walk = { content, talk: false, inside: [`${on} ${id}`] };
  return on === "cutscene" ? run(content.cutscenes.get(id)?.steps ?? [], start, walk) : node(id, content.dialogs.get(id)?.start, start, { ...walk, talk: true }, []);
}

function triggered(when: Trigger, { events }: Flow): number | undefined {
  if ("says" in when) return events.filter((e) => e.kind === "say" && e.name === when.says)[(when.nth ?? 1) - 1]?.t;
  if ("runs" in when) return events.find((e) => e.kind === "run" && e.name === when.runs)?.t;
  const flags = new Set<string>(), inventory = new Map<string, number>(), holds = () => evalCondition(when, { flags, inventory });
  if (holds()) return 0;
  return events.find(({ kind, name }) => {
    if (kind === "set") flags.add(name);
    if (kind === "clear") flags.delete(name);
    if (kind === "add") inventory.set(name, 1);
    if (kind === "remove") inventory.delete(name);
    return holds();
  })?.t;
}

/** Sekunden ab Beginn der Szene, zu denen eine Marke erreicht ist. `at` sagt, wann ein Auslöser kommt. Ohne Marke ist es der Beginn. */
export function timeOf(marks: Readonly<Record<string, Mark>>, name: string | undefined, at: (when: Trigger, mark: string) => number | undefined): number | undefined {
  if (name === undefined) return 0;
  const mark = marks[name];
  if (mark === undefined || typeof mark === "number") return mark;
  const from = "mark" in mark ? timeOf(marks, mark.mark, at) : at(mark.when, name);
  return from === undefined ? undefined : from + (mark.after ?? 0);
}
/** Dasselbe in einem Ablauf. `undefined`: Dort kommt die Marke nicht vor. */
export const markTime = ({ marks = {} }: Pick<Scene, "marks">, name: string | undefined, flow: Flow) => timeOf(marks, name, (when) => triggered(when, flow));
/** Beginn jeder Einstellung. `time` liefert die Zeit einer Marke. */
export function shotStarts({ shots }: Pick<Scene, "shots">, time: (mark: string | undefined) => number | undefined): (number | undefined)[] {
  let last: number | undefined = 0;
  return shots.map(({ mark, after = 0 }) => { const from: number | undefined = mark === undefined ? last : time(mark); return (last = from === undefined ? undefined : from + after); });
}
