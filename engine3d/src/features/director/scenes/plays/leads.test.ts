// Führt eine Szene eine Figur, während der Spielkern dieselbe Figur gehen lässt (`walkTo` im Ablauf), gilt der Weg der Szene (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import type { Play } from "../../../../world/sceneSchema.ts";
import { METERS_PER_UNIT as U } from "../../../../world/roomFrame.ts";
import { HOF, playScenes, point, run, wait } from "../testScenes.ts";

const SPEED = 0.7, STEP = 1 / 60;
/** Startplatz der Spielfigur im Testspiel, m */
const FROM = 4.5, Z = 3.5;

test("FA-E-41: Der Kern geht der Szene voraus, die Figur bleibt auf ihrem Weg und springt nie", (t) => {
  const plays: Play[] = [{ do: "figure", who: "player", points: [[FROM, Z], [FROM + 3, Z]], speed: SPEED, go: [[0.5, 4.5]] }];
  const cutscene = [{ type: "walkTo", x: (FROM + 3) / U, y: Z / U }, wait(4000)];
  const game = playScenes(t, { hof: { s: { on: "cutscene", shots: [{ path: [point(0, [3.4, 1.7, 8])] }], plays } }, cutscenes: { s: cutscene } });
  const { frame } = game.stage.plan(HOF), body = game.actors.view("player", HOF)!.root, x = () => frame.toPlan(body.position)[0] * U;
  game.begin(run("s"));
  assert.deepEqual([x(), frame.toPlan(body.position)[1] * U].map((v) => +v.toFixed(3)), [FROM, Z]);
  let last = x(), ahead = 0;
  for (let sec = 0; game.runtime.state.cutscenes.length; sec += STEP) {
    game.step(STEP);
    const now = x(), way = FROM + SPEED * Math.min(Math.max(0, sec - 0.5), 4);
    assert.ok(now >= last - 0.001, `geht bei ${sec.toFixed(2)} s zurück: ${last.toFixed(3)} auf ${now.toFixed(3)}`);
    assert.ok(Math.abs(now - way) < 0.2, `steht bei ${sec.toFixed(2)} s auf ${now.toFixed(2)} statt ${way.toFixed(2)}`);
    ahead = Math.max(ahead, game.runtime.state.player.x * U - now);
    last = now;
  }
  assert.ok(ahead > 0.6, "der Kern war wirklich voraus");
  game.wait(1);
  assert.ok(Math.abs(x() - game.runtime.state.player.x * U) < 0.01, "danach steht sie, wo der Kern sie hat");
  game.runtime.dispatch({ type: "walkTo", point: [FROM / U, Z / U] });
  game.wait(6);
  assert.ok(Math.abs(x() - FROM) < 0.02, "und geht wieder mit dem Kern");
});
