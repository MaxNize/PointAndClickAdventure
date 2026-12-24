// Szenen der Regie mit der echten Laufzeit, ohne Browser: ganzer Ablauf in Schritten von 1/30 s. Die Kamera steht nie in
// Wand, Möbel oder Figur und dreht höchstens 150° je Sekunde. Übersprungen steht sie sofort wieder auf der Folgekamera.
import assert from "node:assert/strict";
import test from "node:test";
import type { Vector3 } from "three";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { figureBox, insideBox, PLAN, planBox } from "../../world/planWorld.ts";
import { createRoomFrame, METERS_PER_UNIT } from "../../world/roomFrame.ts";
import { standardView } from "../../world/standardView.ts";
import { asVita, newRuntime, worlds } from "../../world/testWorld.ts";
import { standardGoal } from "../../world/viewCamera.ts";
import { createFinaleCamera, FINALE } from "./finale.ts";
import { createDesk, type Desk, type Frame } from "./desk.ts";
import { inWall } from "./follow.ts";
import type { SceneCamera, SceneContext } from "./scene.ts";
import { createTheatreCamera } from "./theatre.ts";

const STEP = 1 / 30;
/** `name`: für mehrere Wege durch dieselbe Sequenz, `items` im Gepäck, `skips`: Sekunden, `cuts`: Zahl der Schnitte nach dem ersten Bild, `end`: Schlussbild statt der Folgekamera */
type Setup = { name?: string; /** Inhalt mit einer anderen Spielfigur */ as?: ContentIndex; room: string; cutscene: string; at: [number, number]; items?: string[]; skips?: number[]; cuts: number; end?: { position: readonly [number, number, number]; target: readonly [number, number, number] }; make(ctx: SceneContext, desk: Desk): SceneCamera };
const SCENES: Setup[] = [{ room: "buehne", cutscene: "theaterstueck", at: [1690, 994], cuts: 2, make: createTheatreCamera },
  ...([["großes Finale", ["funkenpulver"]], ["kleines Finale", []], ["großes Finale mit Vita", ["funkenpulver"], asVita], ["kleines Finale mit Vita", [], asVita]] as const).map(([name, items, as]) => ({ ...(as && { as }), name, cuts: 2, room: "foyer", cutscene: "finale", at: [740, 1300] as [number, number], items: [...items], skips: [0.5, 6, 12, 24], end: FINALE.end, make: createFinaleCamera }))];

function play({ room, cutscene, at, make, items = [], as }: Setup, each: (f: Frame, t: number) => void = () => {}, skipAt = Infinity) {
  const runtime = newRuntime(room, as), { state } = runtime, world = worlds.get(room)!, frame = createRoomFrame(world.frame), view = standardView(world), { def } = runtime.content.rooms.get(room)!;
  [state.player.x, state.player.y] = at;
  const follow = () => standardGoal(frame, view, [state.player.x, state.player.y]);
  const spot = (key: string) => { const p = key === "player" ? state.player : state.figures.get(key) ?? def.characters!.find((c) => `figur-${c.character}` === key)!; return { root: { position: frame.toWorld([p.x, p.y]) } }; };
  const ctx = { host: { runtime }, stage: { active: { def, world, frame, view, node: () => undefined } }, actor: spot } as unknown as SceneContext;
  const desk = createDesk(follow), scene = make(ctx, desk);
  runtime.runEffects([...items.map((item) => ({ type: "addItem" as const, item })), { type: "startCutscene", cutscene }]);
  let t = 0, end = Infinity;
  for (; t < end && t < 120; t += STEP) {
    if (t >= skipAt) while (state.cutscenes.length) runtime.dispatch({ type: "skip" });
    runtime.tick(STEP * 1000);
    scene.update(STEP);
    each(desk.update(STEP), t);
    if (end === Infinity && !state.cutscenes.length) end = t + (skipAt < Infinity ? STEP : 4);
  }
  return { frame, view, desk, state, runtime, figures: () => [...(def.characters ?? []).map((c) => `figur-${c.character}`), "player"].map((k) => spot(k).root.position), follow, last: desk.update(0) };
}

for (const setup of SCENES) {
  const label = setup.name ?? setup.cutscene;
  /** Wo die Kamera am Ende steht */
  const home = ({ frame, follow }: ReturnType<typeof play>) => { const e = setup.end, at = (p: readonly [number, number, number]) => frame.toWorld([p[0] / METERS_PER_UNIT, p[2] / METERS_PER_UNIT], p[1]); return e ? { position: at(e.position), target: at(e.target) } : follow(); };
  test(`FA-E-37: ${label}: ganzer Ablauf ohne Wand, Möbel und Figuren im Weg, Blick höchstens 150 °/s`, () => {
    const world = worlds.get(setup.room)!, frame = createRoomFrame(world.frame), view = standardView(world), shots: [Frame, number][] = [];
    const run = play(setup, (f, t) => shots.push([f, t]));
    const { state, last, desk } = run, goal = home(run);
    let cuts = 0, before: Vector3 | undefined, stood: Vector3 | undefined;
    for (const [f, t] of shots) {
      const [x, y] = frame.toPlan(f.position), where = `${t.toFixed(1)} s, Kamera ${x.toFixed(0)}/${y.toFixed(0)}, ${f.position.y.toFixed(2)} m`;
      assert.ok(!inWall(frame, view, f.position), `in der Wand: ${where}`);
      for (const [what, box] of Object.entries(PLAN[setup.room]!.objekte)) assert.ok(!insideBox(planBox(box), [x, y, f.position.y * 100], 12), `in „${what}“: ${where}`);
      assert.ok(!insideBox(figureBox(setup.at, 40, 185), [x, y, f.position.y * 100], 20), `an Lio: ${where}`);
      const look = f.target.clone().sub(f.position).normalize(), angle = before ? (look.angleTo(before) * 180) / Math.PI : 0, cut = stood !== undefined && (stood.distanceTo(f.position) > 1 || angle > 45), turn = t > STEP && !cut ? angle / STEP : 0;
      if (cut) cuts++;
      assert.ok(turn <= 150, `${turn.toFixed(0)} °/s: ${where}`);
      before = look;
      stood = f.position;
    }
    assert.equal(cuts, setup.cuts, "jeder Schnitt ist gewollt, ein Sprung sonst fiele hier auf");
    assert.equal(state.cutscenes.length, 0);
    assert.equal(desk.owner, setup.end && setup.cutscene);
    assert.ok(last.position.distanceTo(goal.position) < 1e-6 && last.target.distanceTo(goal.target) < 1e-6);
  });

  test(`FA-E-37: ${label}: übersprungen schneidet die Kamera sofort ans Ende, der Spielstand ist derselbe`, () => {
    const whole = play(setup);
    for (const at of setup.skips ?? [0.5, 9, 25]) {
      const run = play(setup, undefined, at), { desk, state, last } = run;
      assert.equal(desk.owner, setup.end && setup.cutscene);
      assert.ok(last.position.distanceTo(home(run).position) < 1e-6, `nach ${at} s`);
      assert.deepEqual([...state.flags].sort(), [...whole.state.flags].sort());
      assert.deepEqual(state.figures, whole.state.figures);
    }
  });
}

test("FA-E-37: theaterstueck: ins Parkett, langsam näher, zum Applaus hinter Stuhlreihe und Lio", () => {
  const far: number[] = []; let widest = 0;
  play(SCENES[0]!, (f, t) => { const d = f.position.distanceTo(f.focus ?? f.position); far.push(d); if (t > 40) widest = Math.max(widest, d); });
  const at = (s: number) => far[Math.round(s / STEP)]!;
  assert.ok(at(8) < 5 && at(20) < at(12) - 0.2 && at(32) < 2.7, `${at(8).toFixed(1)} → ${at(20).toFixed(1)} → ${at(32).toFixed(1)} m`);
  assert.ok(widest > 6, `Applaus ${widest.toFixed(1)} m`);
});
