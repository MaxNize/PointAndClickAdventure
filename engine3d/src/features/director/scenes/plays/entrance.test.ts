// Wer in einer Szene gleich nach dem Raumwechsel steht, steht dort ab dem ersten Bild still: durch die Tür, nach Schnitt und nach Blende (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import type { Vector3 } from "three/webgpu";
import { wrapAngle } from "../../../../world/follow.ts";
import type { Play } from "../../../../world/sceneSchema.ts";
import { HOF, PARTNER, playScenes, point, run, STUBE, wait, withDoor } from "../testScenes.ts";

const VIEWS = { "gespraech-x-vita": { position: [3, 1.6, 8], target: [6, 1.2, 3], fov: 30 } }, KEY = `figur-${PARTNER}`;
/** Platz der Partnerin im Kern und der Spielfigur an ihrem Ankunftspunkt, Meter */
const HOME = [6, 3.5] as const, SPAWN = [3.5, 3] as const;
type Edit = NonNullable<Parameters<typeof playScenes>[1]["edit"]>;
const passage = (way: object): Edit => (hof, stube) => { for (const file of [hof, stube]) for (const id of Object.keys(file.passages!)) file.passages![id] = way; };
const WAYS: Record<string, Edit> = { Tür: withDoor, "Tür mit Schnitt": (hof, stube) => { withDoor(hof, stube); stube.doors!["hotspot-klingel"] = { ...stube.doors!["hotspot-klingel"], how: "schnitt" }; }, Schnitt: passage({ how: "schnitt" }), Blende: passage({ how: "blende", ms: 800 }) };

for (const [way, edit] of Object.entries(WAYS)) for (const off of [0.1, 0.3, 0.5]) test(`FA-E-41: ${way}: Eine Szene beginnt ${off} m neben dem Platz einer Figur, sie steht vom ersten Bild an still`, (t) => {
  const start = (who: string, [x, z]: readonly [number, number]): Play => ({ do: "figure", who, points: [[x + off, z], [x + off, z + 1]], speed: 1, go: [[3, 4]], clips: [["winken", 0, 3]] });
  const plays = [start(PARTNER, HOME), ...(way === "Tür" ? [] : [start("player", SPAWN)])], game = playScenes(t, { hof: { s: { on: "cutscene", shots: [{ path: [point(0, [3.4, 1.7, 8])] }], plays } }, cutscenes: { s: [wait(6)] }, views: VIEWS, edit });
  game.go(STUBE, "angekommen");
  game.wait(8);
  assert.deepEqual(game.visible(), [STUBE]);
  const told: string[] = [], view = game.actors.view(KEY, HOF)!, { setActivity } = view;
  view.setActivity = (a) => { told.push(a); setActivity(a); };
  game.begin({ type: "changeRoom", room: HOF, spawn: "zurueck" }, run("s"));
  const bodies = plays.map((p) => game.actors.view("who" in p && p.who === "player" ? "player" : KEY, HOF)!.root), first: { at: Vector3; yaw: number }[] = [];
  let shown = 0;
  while (game.marks().length === 0 && shown < 60) {
    game.step();
    if (!game.visible().includes(HOF) || (way !== "Tür" && game.stage.active.id !== HOF)) continue;
    if (!game.travel.active) shown++;
    bodies.forEach(({ position, rotation }, i) => {
      const { at, yaw } = (first[i] ??= { at: position.clone(), yaw: rotation.y });
      assert.ok(position.distanceTo(at) < 0.002 && Math.abs(wrapAngle(rotation.y - yaw)) < 0.002, `${i}: ${position.distanceTo(at).toFixed(3)} m, ${wrapAngle(rotation.y - yaw).toFixed(2)} rad in Bild ${shown} nach der Fahrt`);
    });
  }
  const { frame } = game.stage.plan(HOF);
  plays.forEach((p, i) => assert.ok(p.do === "figure" && bodies[i]!.position.distanceTo(frame.toWorld([p.points[0]![0] / 0.005, p.points[0]![1] / 0.005])) < 0.002, `${i} steht am Anfang`));
  assert.equal(told.at(-1), "winken", "der Clip der Szene läuft weiter");
});
