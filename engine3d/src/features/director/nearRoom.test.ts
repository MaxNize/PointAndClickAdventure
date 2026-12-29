// Die nahe Ansicht in der echten Regie (FA-E-41), am Prüfungstisch von Kapitel 1: nach dem Gespräch, beim Fehler, beim Laden und an der Tür. Ohne Modelle, ohne Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../../tools/lib/games.mjs";
import { loadGame } from "../../world/loadGame.ts";
import type { Room3D } from "../../world/schema.ts";
import { playWorld } from "../../world/testPassages.ts";
import { LIMITS, type Pose } from "./scenes/calm.ts";
import { calmOfFrames, direct } from "./scenes/testScenes.ts";

type Context = Parameters<typeof direct>[0];
const { content, worlds } = loadGame(GAMES.kapitel1), ROOM = "pruefungssaal", SAAL = worlds.get(ROOM)!, TABLE = SAAL.cameras.pruefungstisch!;
const EXAM = ["kapitel1.begonnen", "zeit.s1w19", "k1.r05.begonnen"], HARD = [...EXAM, "k1.r05.schwer", "k1.r05.umgedreht"], AT_TABLE = { x: 885, y: 630 };
const set = (...flags: string[]) => flags.map((flag) => ({ type: "setFlag", flag }));

/** Beginnt im Prüfungssaal, Vita steht bei `at`, wie nach dem Laden eines Spielstands */
function begin(t: Context, flags: readonly string[], at = AT_TABLE, saal: Room3D = SAAL, room = ROOM) {
  const game = { ...content.game!, startRoom: room, startSpawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! };
  const all = playWorld(t, { content: { ...content, game }, worlds: new Map([[ROOM, saal], ["korridor", worlds.get("korridor")!]]), assets: new Map(), players: [game.player] });
  for (const f of flags) all.runtime.setFlag(f);
  if (room === ROOM) Object.assign(all.runtime.state.player, at);
  all.actors.reset(room, { player: true }); all.actors.refresh();
  const play = direct(t, all), z = () => play.pose().position[2];
  return { ...play, z, near: () => Math.abs(z() - TABLE.position[2]) < 0.01 && Math.abs(play.camera.fov - TABLE.fov) < 0.01, wide: () => z() > 12.4 && Math.abs(play.camera.fov - SAAL.cameras.standard!.fov) < 0.01 };
}
/** Weiteste Bewegung der Kamera in einem Bild (m) */
const steady = (play: ReturnType<typeof begin>, sec: number) => { let far = 0, last = play.camera.position.clone(); play.wait(sec, () => { far = Math.max(far, play.camera.position.distanceTo(last)); last = play.camera.position.clone(); }); return far; };

test("FA-E-41: Nach der Wahl der schweren Aufgabe geht es vom Gespräch gleich an den Tisch, ohne Umweg über die weite Ansicht", (t) => {
  const play = begin(t, EXAM, { x: 800, y: 650 });
  play.wait(0.5);
  assert.ok(play.wide());
  play.begin({ type: "startDialog", dialog: "raetsel-r05-spiel" });
  for (let i = 0; i < 40 && !play.runtime.state.dialog?.options.length; i++) { play.wait(0.5); play.runtime.dispatch({ type: "skip", line: true }); }
  assert.deepEqual(play.runtime.dispatch({ type: "choose", option: "zeigen" }), { ok: true });
  play.wait(0.2);
  for (let i = 0; i < 20 && play.runtime.state.dialog; i++) { play.runtime.dispatch({ type: "skip", line: true }); play.wait(0.1); }
  let most = 0, jump = 0, last = play.camera.position.clone();
  play.wait(8, () => { most = Math.max(most, play.z()); jump = Math.max(jump, play.camera.position.distanceTo(last)); last = play.camera.position.clone(); });
  assert.ok(most < 7.3, `Die Kamera war bei z ${most.toFixed(1)} m`);
  assert.ok(jump < 0.1 && play.near(), `${jump} m in einem Bild, am Ende z ${play.z()}`);
});

test("FA-E-41: Verdirbt der Schwefel, fährt sie von selbst zurück, mit neuem wieder heran", (t) => {
  const play = begin(t, HARD);
  play.step();
  assert.ok(play.near(), "Nach dem Laden steht sie gleich nah");
  play.begin(...set("k1.r05.klumpen"));
  assert.ok(steady(play, 6) < 0.1 && play.wide(), `z ${play.z()}`);
  play.begin({ type: "clearFlag", flag: "k1.r05.klumpen" });
  assert.ok(steady(play, 6) < 0.1 && play.near(), `z ${play.z()}`);
});

test("FA-E-41: Aus der Nähe durch die Tür schneidet sie zuerst auf die Standardansicht, statt nur den Bildwinkel zu wechseln", (t) => {
  const play = begin(t, HARD);
  play.wait(0.5);
  assert.equal(play.camera.userData.shot, "pruefungstisch");
  play.begin({ type: "changeRoom", room: "korridor", spawn: Object.keys(content.rooms.get("korridor")!.def.spawns)[0]! });
  play.step();
  assert.ok(play.log[0]?.startsWith("start") && play.wide(), `${play.log[0]}, z ${play.z()}, ${play.camera.fov}°`);
});

test("FA-E-41: Lädt der Raum hinter der Tür noch, bleibt das Bild, wie es ist: Der Ort im neuen Raum zählt im alten nicht", (t) => {
  const [spawn, { x, y }] = Object.entries(content.rooms.get("korridor")!.def.spawns)[0]!, far = { x: 500, y: 760 };
  // Dieselben Zahlen lägen im Prüfungssaal am Tisch (`spawn`) oder weit weg davon (`far`).
  for (const [from, to] of [[AT_TABLE, far], [AT_TABLE, { x, y }], [far, { x, y }]] as const) {
    const play = begin(t, HARD, from);
    play.wait(0.5);
    play.ready.length = 0;
    play.begin({ type: "changeRoom", room: "korridor", spawn });
    Object.assign(play.runtime.state.player, to);
    play.wait(3, () => assert.ok(from === far ? play.camera.userData.shot === undefined : play.near(), `z ${play.z()}`));
    assert.deepEqual([play.runtime.state.room, play.stage.active.id, play.log], ["korridor", ROOM, []]);
    play.ready.push("korridor");
    play.step(); play.step();
    assert.ok(play.log[0]?.startsWith("start"), play.log[0]);
    play.dispose();
  }
});

test("FA-E-41: Hält mitten in der Fahrt etwas die Uhr an, etwa ein offenes Buch, bleibt sie danach ruhig und kommt an", (t) => {
  for (const held of [0.5, 2, 6]) {
    const play = begin(t, HARD), poses: Pose[] = [], film = (sec: number) => play.wait(sec, () => poses.push(play.pose()));
    play.wait(0.5);
    play.begin(...set("k1.r05.klumpen"));
    film(2);
    assert.ok(!play.near() && !play.wide(), "Sie ist unterwegs");
    const go = play.host.hold("buch");
    film(held); go(); film(6);
    const calm = calmOfFrames(poses);
    for (const kind of ["pull", "pan", "tilt", "twist"] as const) assert.ok(calm[kind] <= LIMITS[kind], `${held} s gehalten, ${kind} ${calm[kind]}`);
    assert.ok(play.wide(), `z ${play.z()}`);
    play.dispose();
  }
});

test("FA-E-41: Wer durch die Tür kommt, sieht erst den Raum. Dann fährt sie heran", (t) => {
  const saal = { ...SAAL, cameras: { standard: SAAL.cameras.standard!, pruefungstisch: { ...TABLE, near: { when: { flag: "k1.r05.schwer" } } } } }, play = begin(t, HARD, AT_TABLE, saal, "korridor");
  play.wait(0.3);
  play.begin({ type: "changeRoom", room: ROOM, spawn: Object.keys(content.rooms.get(ROOM)!.def.spawns)[0]! });
  for (let i = 0; i < 900 && !play.log.some((l) => l.startsWith("end")); i++) play.step();
  play.step();
  assert.ok(play.wide(), `z ${play.z()}`);
  assert.ok(steady(play, 6) < 0.1 && play.near(), `z ${play.z()}`);
});

test("FA-E-41: Nach beiden Ausgängen steht sie auf der weiten Ansicht, auch übersprungen", (t) => {
  for (const cutscene of ["r05-geschafft", "r05-abgelaufen"]) for (const skipped of [true, false]) {
    const play = begin(t, HARD);
    play.wait(0.3);
    play.begin({ type: "startCutscene", cutscene });
    play.wait(2);
    if (skipped) play.skip(); else for (let i = 0; i < 80 && play.runtime.state.cutscenes.length; i++) play.wait(1);
    assert.ok(play.runtime.state.flags.has("k1.r05.geloest"), cutscene);
    assert.ok(steady(play, 0.1) < (skipped ? Infinity : 0.1));
    play.wait(skipped ? 0 : 8);
    assert.ok(play.wide(), `${cutscene}, ${skipped ? "übersprungen" : "zu Ende"}: z ${play.z()}`);
    play.dispose();
  }
});
