// Speichern und Fortsetzen an jeder Stelle aller Wege, ohne Browser: Lösungswege der drei Spiele und alle Wege von Kapitel 1. Der Stand geht
// durch dieselben Schritte wie im Spiel: Hülle, Text, Lesen, Anpassen, Beginn.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createRuntime, type Runtime } from "@engine/core/runtime/runtime.ts";
import { toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { readWays } from "../../tools/lib/ways.mjs";
import { placeOfStart, setBeginning } from "../app/beginning.ts";
import { loadGame } from "./loadGame.ts";
import { resting, resume, step, type Step } from "./resumeTesting.ts";

type Way = { from?: Partial<SavedState>; steps: Step[] };
type NamedWay = { name: string; way: Way };
type Seen = { points: number; wrong: string[]; moved: Set<string> };

/** Nebenfiguren, die nach dem Fortsetzen an ihrem Platz stehen statt dort, wohin eine Szene sie geführt hat. Die Liste darf nur kürzer werden. */
const MOVED = ["demo galerie hubert", "hauptspiel vorplatz cura-lana-adoptivmutter"];

const waysOf = (id: keyof typeof GAMES): NamedWay[] => {
  const own = path.join(ROOT, id, "wege");
  return [{ name: "walkthrough", way: JSON.parse(fs.readFileSync(path.join(ROOT, GAMES[id].content, "walkthrough.json"), "utf8")) as Way }, ...(fs.existsSync(own) ? readWays(own) as NamedWay[] : [])];
};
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
