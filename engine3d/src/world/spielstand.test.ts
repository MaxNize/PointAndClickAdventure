// Speichern und Fortsetzen an jeder Stelle aller Wege, ohne Browser: Lösungswege der drei Spiele und alle Wege von Kapitel 1. Der Stand geht
// durch dieselben Schritte wie im Spiel: Hülle, Text, Lesen, Anpassen, Beginn.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { createRuntime, type Runtime } from "@engine/core/runtime/runtime.ts";
import { snapshotState } from "@engine/core/runtime/state.ts";
import { atRest, toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { readWays } from "../../tools/lib/ways.mjs";
import { placeOfStart, setBeginning } from "../app/beginning.ts";
import { fitState } from "../app/saving/fit.ts";
import { readRecord } from "../app/saving/record.ts";
import { recordOf } from "../app/saving/testing.ts";
import type { Layer } from "./layer.ts";
import { loadGame } from "./loadGame.ts";

type Step = { do: string };
type Way = { from?: Partial<SavedState>; steps: Step[] };
type NamedWay = { name: string; way: Way };
type Seen = { points: number; wrong: string[]; moved: Set<string> };

/** Nebenfiguren, die nach dem Fortsetzen an ihrem Platz stehen statt dort, wohin eine Szene sie geführt hat. Die Liste darf nur kürzer werden. */
const MOVED = ["demo galerie hubert", "hauptspiel vorplatz cura-lana-adoptivmutter"];

const waysOf = (id: keyof typeof GAMES): NamedWay[] => {
  const own = path.join(ROOT, id, "wege");
  return [{ name: "walkthrough", way: JSON.parse(fs.readFileSync(path.join(ROOT, GAMES[id].content, "walkthrough.json"), "utf8")) as Way }, ...(fs.existsSync(own) ? readWays(own) as NamedWay[] : [])];
};
const resting = (r: Runtime) => !r.state.ended && atRest(r.busy, r.state, r.approaching);

function resume(content: ContentIndex, layer: Layer | undefined, state: SavedState): Runtime | string {
  const read = readRecord(JSON.stringify(recordOf(state)), "demo");
  if (!read.ok) return read.error.code;
  const fitted = fitState(content, read.record.state);
  if (!fitted.ok) return fitted.error.code;
  if (JSON.stringify(fitted.state) !== JSON.stringify(state)) return "angepasst, obwohl der Inhalt derselbe ist";
  const saved = fitted.state, runtime = createRuntime(content, placeOfStart(content, { saved }));
  setBeginning(runtime, { flags: [], items: [], saved }, layer);
  return runtime;
}

/** Stand ohne die Zehntel einer Sanduhr: Laden schenkt das angebrochene (FA-E-65), danach können die zwei Spiele um eines auseinanderliegen */
const stateOf = ({ state }: Runtime) => { const saved = snapshotState(state); return JSON.stringify({ ...saved, flags: saved.flags.filter((f) => !/^clock\..+\.\d+$/.test(f)) }); };

/** Ein Schritt im laufenden Spiel und im fortgesetzten. Danach müssen beide gleich sein. */
function step(live: Runtime, twin: Runtime | undefined, steps: readonly Step[], i: number): string | undefined {
  const fast = steps[i + 1]?.do === "skip";
  const run = (r: Runtime) => { const { ok } = playStep(r, steps[i], DEFAULTS); settle(r, DEFAULTS, fast); return ok; };
  if (!run(live)) return "Schritt abgelehnt";
  if (!twin) return undefined;
  return run(twin) && stateOf(twin) === stateOf(live) ? undefined : "nach dem Schritt ein anderer Zustand";
}

/** Nebenfiguren, die woanders stehen als an ihrem Platz */
const strayed = ({ state, content }: Runtime) => [...state.figures].filter(([, f]) => { const home = content.rooms.get(state.room)?.def.characters?.[f.place]; return home && Math.hypot(home.x - f.x, home.y - f.y) > 1; }).map(([name]) => name);

function play(id: keyof typeof GAMES, { name, way }: NamedWay, { content, layer }: ReturnType<typeof loadGame>, seen: Seen) {
  const live = createRuntime(content, placeOfStart(content, {}));
  live.start();
  settle(live, DEFAULTS);
  if (way.from) setBeginning(live, { flags: [], items: [], saved: { schemaVersion: 1, flags: [], inventory: [], ...way.from } as SavedState }, layer);
  for (let i = 0; i < way.steps.length && !live.state.ended; i++) {
    let twin: Runtime | undefined;
    const at = `${id}/${name}, vor Schritt ${i + 1}`;
    if (resting(live)) {
      const again = resume(content, layer, toSavedState(live.state));
      seen.points++;
      for (const figure of strayed(live)) seen.moved.add(`${id} ${live.state.room} ${figure.replace(/^figur-/, "")}`);
      if (typeof again === "string") seen.wrong.push(`${at}: ${again}`); else twin = again;
    }
    const wrong = step(live, twin, way.steps, i);
    if (wrong) seen.wrong.push(`${at}: ${wrong}`);
  }
}

test("NF-V-03, FA-E-57: An jeder Ruhestelle aller Wege geht es nach dem Fortsetzen genauso weiter", () => {
  const seen: Seen = { points: 0, wrong: [], moved: new Set() };
  for (const id of ["demo", "hauptspiel", "kapitel1"] as const) { const game = loadGame(GAMES[id]); for (const way of waysOf(id)) play(id, way, game, seen); }
  assert.deepEqual(seen.wrong, []);
  assert.ok(seen.points >= 970, `nur ${seen.points} Stellen geprüft`);
  assert.deepEqual([...seen.moved].sort(), MOVED);
});
