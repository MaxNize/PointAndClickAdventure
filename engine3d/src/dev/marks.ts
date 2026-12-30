// Marken der Szenenauswahl (docs/handbuch/02-spielen-und-pruefen.md, FA-DEV-30). Sie entstehen beim Abspielen der Lösungswege, niemand
// pflegt sie von Hand: überall, wo das Spiel ruht und seit der letzten Marke Raum oder Zeit gewechselt haben oder eine Szene lief.
import type { ContentIndex } from "@engine/core/content/load.ts";
import { createRuntime, type Runtime } from "@engine/core/runtime/runtime.ts";
import { checkSavedState } from "@engine/core/save/checkState.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { atRest, toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { DEFAULTS, playStep, settle } from "@engine/core/walkthrough/settle.ts";
import { placeOfStart, setBeginning } from "../app/beginning.ts";
import { nextStart, type Chapter } from "../world/chapters.ts";

/** `walkthrough.json` oder ein Weg aus `<spiel>/wege` (tools/lib/ways.mjs) */
export type Way = { from?: Partial<SavedState>; steps: readonly { do: string }[]; /** Überschrift in der Szenenauswahl. Ohne sie liefert ein Weg keine Marken. */ marks?: string };
/** `id`: Name des Wegs, leer beim Lösungsweg */
export type NamedWay = { id: string; title: string; way: Way; /** Ein späteres Kapitel: Es beginnt mit dem Endstand des Wegs davor (docs/vertrag/kapitelwechsel.md). */ follows?: boolean };
export type Mark = {
  /** Für `?szene=`: der Weg und die Szene, die gerade lief, sonst der Raum */ id: string;
  /** Überschrift des Wegs */ group: string;
  /** Zum Lesen, z. B. „Semester 1, Woche 2 · Lehrsaal · nach r02-beginn“ */ label: string;
  /** So viele Schritte des Wegs liegen dahinter. */ step: number;
  state: SavedState;
};

const TIME = /^zeit\.|^tag\./;
const timesOf = (flags: readonly string[]) => flags.filter((f) => TIME.test(f));

/** Semester und Woche aus `zeit.s1w20-morgen`, der Abend aus `tag.abend`. Was sich nicht lesen lässt, steht da wie im Inhalt. */
export function timeLabel(flags: readonly string[]): string {
  const names = timesOf(flags).filter((f) => f !== "tag.abend").map((flag) => {
    const [, semester, week, more] = /^zeit\.s(\d+)w(\d+)(?:-(.+))?$/.exec(flag) ?? [];
    return semester ? `Semester ${semester}, Woche ${week}${more ? ` (${more})` : ""}` : flag;
  });
  return [...names, ...(flags.includes("tag.abend") ? ["abends"] : [])].join(", ");
}

const resting = (rt: Runtime) => !rt.state.ended && atRest(rt.busy, rt.state, rt.approaching);

/** Bringt die Laufzeit an den Anfang des Wegs, wie `playWay`. */
function begin(content: ContentIndex, { from }: Way): Runtime | undefined {
  const { game } = content;
  if (!game) return undefined;
  const rt = createRuntime(content, { room: game.startRoom, spawn: game.startSpawn });
  rt.start();
  if (!settle(rt, DEFAULTS)) return undefined;
  if (!from) return rt;
  const state = { schemaVersion: 1, flags: [], inventory: [], ...from } as SavedState;
  if (checkSavedState(content, state)) return undefined;
  applySavedState(rt, state);
  return rt;
}

/** Bringt die Laufzeit an den Anfang des nächsten Kapitels, wie das Spiel nach dem Übergang: `onEnter` läuft noch. */
function beginAfter(content: ContentIndex, chapters: readonly Chapter[], end: SavedState | undefined): Runtime | undefined {
  const next = end && nextStart(content, chapters, end);
  if (!next?.ok) return undefined;
  const rt = createRuntime(content, placeOfStart(content, { saved: next.state }));
  setBeginning(rt, { flags: [], items: [], saved: next.state }, undefined);
  rt.start();
  return settle(rt, DEFAULTS) ? rt : undefined;
}

function runStep(rt: Runtime, steps: Way["steps"], i: number): boolean {
  return playStep(rt, steps[i], DEFAULTS).ok && settle(rt, DEFAULTS, steps[i + 1]?.do === "skip");
}

/** Spielt einen Weg. Kommt er nicht weiter, gelten die Marken bis dorthin: Den Fehler melden die Tests der Wege. */
function marksOfWay(content: ContentIndex, { id, title, way }: NamedWay, rt: Runtime | undefined): Mark[] {
  const marks: Mark[] = [];
  if (!rt) return marks;
  let last = "", scene: string | undefined;
  rt.events.on("cutsceneStarted", ({ cutscene }) => { scene = cutscene; });
  const look = (step: number) => {
    if (!resting(rt)) return;
    const state = toSavedState(rt.state), now = JSON.stringify([state.room, timesOf(state.flags)]);
    if (now === last && !scene) return;
    const place = content.rooms.get(state.room)?.def.name ?? state.room;
    marks.push({ id: [id, scene ?? state.room].filter(Boolean).join("."), group: title, label: [timeLabel(state.flags), place, scene && `nach ${scene}`].filter(Boolean).join(" · "), step, state });
    last = now;
    scene = undefined;
  };
  look(0);
  for (let i = 0; i < way.steps.length && runStep(rt, way.steps, i); i++) look(i + 1);
  return marks;
}

/** Alle Marken in der Reihenfolge der Wege. Kommt eine Bezeichnung öfter vor, zählt sie weiter: `lehrsaal`, `lehrsaal-2`. */
export function marksOf(content: ContentIndex, ways: readonly NamedWay[], chapters: readonly Chapter[] = []): Mark[] {
  const seen = new Map<string, number>();
  let before: Runtime | undefined;
  return ways.flatMap((named) => {
    before = named.follows ? beginAfter(content, chapters, before?.state.ended ? toSavedState(before.state) : undefined) : begin(content, named.way);
    return marksOfWay(content, named, before);
  }).map((mark) => {
    const n = (seen.get(mark.id) ?? 0) + 1;
    seen.set(mark.id, n);
    return n > 1 ? { ...mark, id: `${mark.id}-${n}` } : mark;
  });
}
