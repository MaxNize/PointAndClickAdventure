// Schattentinktur in Kapitel 2: Auf jedem Weg ist genau die Figur verborgen, die sie laut Text trägt, vom Auftragen bis zum Ende durch
// Licht oder Angst. Gespielt gegen den Kern, verborgen vom echten Baustein (src/features/figureShade), ohne Grafik.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime, PLAYER, type Runtime } from "@engine/core/runtime/runtime.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { placementOf } from "@engine/core/scene/placement.ts";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import figureShade from "../features/figureShade/index.ts";
import { coveredBy, type ShadeLevels } from "../materials/shadeState.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { readWays } from "../../tools/lib/ways.mjs";
import type { SceneEvents, WorldContext } from "./context.ts";
import { loadGame } from "./loadGame.ts";
import type { ComposedRoom } from "./room3d.ts";
import { checkShades } from "./shadeChecks.ts";
import type { StageRoom } from "./stage.ts";

const { content, worlds } = loadGame(GAMES.kapitel2!), WAYS = readWays(path.join(ROOT, "kapitel2/wege"));
const REGINA = "regina-aurum-zimmerpartnerin", FIDES = "fides-stannum-neuer-freund", NAMES: Record<string, string> = { [PLAYER]: "Vita", [`figur-${REGINA}`]: "Regina", [`figur-${FIDES}`]: "Fides" };
const ROOMS = ["krankenfluegel", "kellerfluegel", "wachgang", "halle"];
type Body = { root: { visible: boolean }; now: ShadeLevels | undefined; shade: { prepare(): void; show(l: ShadeLevels): void; rest(): void } };
const createBody = (): Body => { const body: Body = { root: { visible: true }, now: undefined, shade: { prepare() {}, show(l) { body.now = { ...l }; }, rest() { body.now = undefined; } } }; return body; };

/** Der Baustein mit allen vier Räumen an einer Laufzeit. `step` rechnet ein Bild. */
function dress(runtime: Runtime) {
  const { state } = runtime, events = createEventBus<SceneEvents>(), stage = { active: { id: state.room } }, bodies = Object.fromEntries(Object.keys(NAMES).map((key) => [key, createBody()]));
  const present = (key: string, room: string) => key === PLAYER ? state.room === room : state.room === room && placementOf(content.rooms.get(room)!.def, key.slice("figur-".length), state) !== undefined;
  const feature = figureShade({ stage, events, host: { runtime }, actor: (key: string, room = state.room) => { const body = bodies[key]!; body.root.visible = present(key, room); return body; } } as unknown as WorldContext);
  const parts = ROOMS.map((id) => { const group = { visible: false }; return { id, group, part: feature.room!({ id, group, world: worlds.get(id)! } as unknown as StageRoom) as { update(t: object): void } }; });
  return {
    bodies, events,
    step(dt: number) {
      if (stage.active.id !== state.room) { events.emit("transit", { phase: "threshold", from: stage.active.id, to: state.room, passage: { how: "schnitt" } }); stage.active = { id: state.room }; }
      for (const { id, group, part } of parts) { group.visible = id === state.room; part.update({ dt }); }
      feature.update!({ dt, time: 0 } as never);
    },
    hidden: () => Object.keys(NAMES).filter((key) => bodies[key]!.now && coveredBy(bodies[key]!.now!) === 1).map((key) => NAMES[key]!),
  };
}

/** Was eine Figur gerade tut: auftragen, verborgen, durch Licht oder aus Angst sichtbar werden */
const phaseOf = (now: ShadeLevels | undefined) => !now ? "sichtbar" : now.crumble > 0 ? "Angst" : now.lift > 0 ? "Licht" : "verborgen";
type Way = { from?: object; steps: { do: string }[] };

/** Spielt einen Weg und schreibt mit, wann jemand verschwindet und wodurch er wieder erscheint, je mit dem Raum. */
function log(way: Way, after?: (d: ReturnType<typeof dress>, runtime: Runtime) => void, each?: (runtime: Runtime, d: ReturnType<typeof dress>) => void): string[] {
  const runtime = createRuntime(content, { room: content.game!.startRoom, spawn: content.game!.startSpawn }), out: string[] = [];
  runtime.start(); settle(runtime, DEFAULTS);
  if (way.from) applySavedState(runtime, { schemaVersion: 1, flags: [], inventory: [], ...way.from } as never);
  const dressed = dress(runtime), was: Record<string, string> = {}, tick = runtime.tick.bind(runtime);
  runtime.tick = (ms) => {
    tick(ms); dressed.step(ms / 1000);
    for (const [key, name] of Object.entries(NAMES)) {
      const now = phaseOf(dressed.bodies[key]!.now), before = was[key] ?? "sichtbar";
      if (now !== before && (now !== "sichtbar" || before === "verborgen")) out.push(`${runtime.state.room}: ${name} ${now}`);
      was[key] = now;
    }
    each?.(runtime, dressed);
  };
  way.steps.forEach((step, i) => {
    const played = playStep(runtime, step, DEFAULTS) as { ok: boolean };
    assert.ok(played.ok && settle(runtime, DEFAULTS, way.steps[i + 1]?.do === "skip"), `Schritt ${i + 1} ${JSON.stringify(step)}`);
    after?.(dressed, runtime);
  });
  return out;
}
const wayOf = (name: string) => WAYS.find((w) => w.name === name)!.way as Way;
const USED = WAYS.filter(({ name }) => /^(kapitel|r0[2579])-/.test(name)), of = (lines: string[], who: string) => lines.filter((l) => l.includes(`: ${who} `)).map((l) => l.replace(/^.* /, ""));
const TAKES = ["verborgen", "Licht"], FEARS = ["verborgen", "Angst"];

test("FA-E-96: Auf jedem Weg durch Kapitel 2 verschwindet Vita genau so oft, wie sie die Tinktur aufträgt, und erscheint jedes Mal durch Licht wieder", () => {
  let all = 0;
  for (const { name } of USED) {
    let had = 0, taken = 0;
    const lines = log(wayOf(name), undefined, ({ state }) => { const has = state.inventory.get("schattentinktur") ?? 0; if (has < had) taken++; had = has; });
    assert.deepEqual(of(lines, "Vita"), Array.from({ length: taken }, () => TAKES).flat(), name); all += taken;
    const nische = lines.filter((l) => l.startsWith("kellerfluegel: Vita")).map((l) => l.replace("Vita", "Regina"));
    assert.deepEqual(lines.filter((l) => l.includes("Regina")), nische, `${name}: in der Nische beide zugleich`);
  }
  assert.ok(all >= 25, `nur ${all} Mal`);
});

test("FA-E-96: Fides erscheint aus Angst, wenn seine Hand zu sehen ist oder beim Splitter, sonst am Ende durch Licht", () => {
  const seen = Object.fromEntries(WAYS.filter(({ name }) => name.startsWith("r09-")).map(({ name }) => [name, of(log(wayOf(name)), "Fides")]));
  assert.deepEqual(seen, {
    "r09-ohne-volles-vertrauen": TAKES, "r09-volles-vertrauen": TAKES, "r09-splitter-ohne-tinktur": [], "r09-splitter": FEARS,
    "r09-verstummt-auf-der-letzten-stufe": [...FEARS, ...TAKES], "r09-verstummt-dann-von-vorn": [...FEARS, ...TAKES],
  });
});

test("FA-E-96: Nach dem Laden an jeder Stelle eines Wegs steht im ersten Bild, wer verborgen ist, und in einem anderen Raum niemand", () => {
  const found = new Set<string>();
  for (const { name } of USED) log(wayOf(name), (dressed, runtime) => {
    for (let i = 0; i < 180; i++) dressed.step(1 / 60);
    const loaded = dress(runtime); loaded.step(1 / 60);
    assert.deepEqual(Object.values(loaded.bodies).map((b) => b.now), Object.values(dressed.bodies).map((b) => b.now), name);
    if (loaded.hidden().length) found.add(`${runtime.state.room}: ${loaded.hidden().join(", ")}`);
  });
  assert.deepEqual([...found].sort(), ["halle: Vita", "halle: Vita, Fides", "krankenfluegel: Vita", "wachgang: Vita"]);
});

/** Was die Figur tut, solange dieser Satz zu lesen ist */
function during(name: string, text: string, who: string): string[] {
  const seen = new Set<string>();
  log(wayOf(name), undefined, ({ state }, { bodies }) => { if (state.speech?.text === text) seen.add(phaseOf(bodies[who]!.now)); });
  return [...seen];
}

test("FA-E-96: Wer ertappt wird, erscheint, solange der Satz dazu steht: Vita im Krankenflügel, Fides mit der Hand im Bild", () => {
  assert.equal(during("r02-dreimal-falsch", "Wer ist da? RAUS. Das ist ein Krankenflügel und KEIN Theater.", PLAYER)[0], "Licht");
  assert.equal(during("r09-verstummt-dann-von-vorn", "Seine Hand ist zu sehen. Sie zittert.", `figur-${FIDES}`)[0], "Angst");
  assert.deepEqual(during("r09-verstummt-dann-von-vorn", "Fides steht im Hellen. Er sagt nichts mehr.", `figur-${FIDES}`).filter((p) => p === "verborgen"), []);
  assert.deepEqual(during("r07-ohne-fehler", "Er kommt so nah vorbei, dass sein Ärmel meinen Arm streift.", `figur-${REGINA}`), ["verborgen"]);
  assert.deepEqual(during("r05-zwei-fackeln", "Der Bauer fand das Feuer?", PLAYER), ["verborgen"]);
});

test("FA-E-96: In Kapitel 2 und 3 widerspricht in den vier Räumen kein Eintrag einem anderen", () => {
  for (const game of [GAMES.kapitel2!, GAMES.kapitel3!]) {
    const { content: own, worlds: rooms } = loadGame(game);
    for (const id of ROOMS) if (own.rooms.has(id)) assert.deepEqual(checkShades({ room: rooms.get(id)!, origins: new Map() } as unknown as ComposedRoom, own.rooms.get(id)!.def), [], id);
  }
});
