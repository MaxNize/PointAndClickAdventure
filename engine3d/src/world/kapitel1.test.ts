// Der graue Lehrsaal des vorläufigen Spiels `kapitel1`: Jedes Ziel ist aus der Standardkamera zu treffen, hell und bei geschlossenen Läden,
// Wege und Kameras halten Abstand zu Kästen und Figuren, und wer die Tür öffnet, sieht auf den Ofen.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, Vector3 } from "three/webgpu";
import { playWalkthrough } from "../../../tools/content/demoPlay.mjs";
import { nodeShotName, shotName, talksOf } from "../features/director/dialogShots.ts";
import { checkDoors } from "./doorChecks.ts";
import { doorBetween } from "./doors.ts";
import { badShot, blockedFloor, content, crowded, DARK, errors, files, issues, leavesPicture, LIGHT, play, roomOf, speakersOf, targetsOf, worlds } from "./kapitel1Stage.ts";
import { standardGoal } from "./viewCamera.ts";

const ROOMS = ["lehrgang", "lehrsaal"], SAAL = "lehrsaal";

test("FA-E-40: Kapitel 1 ist gültig: Kern, Räume, Tür an derselben Stelle, der Lösungsweg erreicht das Ende", () => {
  assert.deepEqual([errors, issues], [[], []]);
  assert.deepEqual(ROOMS.filter((id) => !worlds.has(id)), []);
  assert.deepEqual(checkDoors(worlds, new Map([...content.rooms].map(([id, r]) => [id, r.def]))), []);
  const { failure, errors: broken } = playWalkthrough(files as never, files["content/walkthrough.json"] as never);
  assert.deepEqual([failure ?? null, broken], [null, []]);
});

test("FA-E-40: Im Lehrsaal trifft ein Klick aus der Standardkamera jedes der 13 Ziele und jede Figur, hell und dunkel", (t) => {
  // Im Lehrgang folgt die Kamera, das prüft lehrgang.test.ts.
  const game = play(t), id = SAAL;
  for (const [when, flags] of [["hell", LIGHT], ["dunkel", DARK]] as const) {
    game.enter(id, flags);
    game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
    const targets = targetsOf(id, game.state);
    assert.equal(targets.length, 13 + 3);
    assert.deepEqual(targets.flatMap((h) => { const hit = game.aim(h); return hit === h ? [] : [`${h}: ${hit}`]; }), [], `${id} ${when}`);
  }
});

test("FA-E-40: Vita bleibt an jedem Ziel ganz im Bild, bei der Einfahrt mit dem Kopf", (t) => {
  const game = play(t), out: string[] = [];
  for (const [id, spawn] of [["lehrgang", "von-lehrsaal"], [SAAL, "von-lehrgang"]] as const) {
    game.enter(id);
    out.push(...leavesPicture(game, id, spawn));
  }
  assert.deepEqual(out, []);
});

test("FA-E-40: Laufflächen und Figuren bleiben von den Kästen weg, und jedes Laufziel liegt 5 cm im Weg", () => {
  const near = ROOMS.flatMap(blockedFloor);
  assert.deepEqual(near, []);
});

test("FA-E-31: Wer die Tür zum Lehrsaal öffnet, sieht auf das Feuer im Ofen, nicht auf eine leere Wand", (t) => {
  const game = play(t);
  game.enter(SAAL, []);
  const door = doorBetween(worlds, "lehrgang", SAAL)!, eye = door.position.clone().addScaledVector(door.into, Math.sign(door.into.x) * -0.6).setY(1.6), oven = game.bodyOf("hotspot-athanor");
  assert.ok(oven, "ohne Ofen ist die Wand gegenüber leer");
  oven.updateWorldMatrix(true, true);
  const fire = new Box3().setFromObject(oven), at = fire.getCenter(new Vector3()).setX(fire.max.x).setY(0.8), ahead = at.clone().sub(eye);
  assert.ok((ahead.angleTo(new Vector3(-1, 0, 0)) * 180) / Math.PI < 8, "der Ofen liegt nicht gegenüber der Tür");
  assert.ok(ahead.length() > 9, `nur ${ahead.length().toFixed(1)} m weit`);
  const blocked = game.blockedAt(eye, at);
  assert.ok(blocked === undefined || blocked > ahead.length() - 0.15, `nach ${blocked?.toFixed(1)} m verdeckt`);
});

const TALKS = ROOMS.flatMap((id) => talksOf(roomOf(id)).map((talk) => ({ id, talk })));

test("FA-E-37: Jedes Gespräch hat je Sprecher eine Ansicht, und jede Gesprächsansicht zeigt jemanden", () => {
  // Ein Gespräch ohne Gegenüber (`raetsel-…`) führt Vita mit sich selbst, es bleibt beim Bild des Raums.
  const talks = [...content.dialogs.keys()].filter((id) => !id.startsWith("raetsel-"));
  assert.deepEqual([...new Set([...content.rooms.values()].flatMap((r) => talksOf(r.def)).map((talk) => talk.dialog))].sort(), talks.sort());
  const wanted = new Set(TALKS.flatMap(({ talk: { dialog } }) => speakersOf(dialog).map((s) => shotName(dialog, s)))), nodes = new Set(TALKS.flatMap(({ talk: { dialog } }) => Object.keys(content.dialogs.get(dialog)!.nodes).map((n) => nodeShotName(dialog, n))));
  const there = ROOMS.flatMap((id) => Object.keys(worlds.get(id)!.cameras)).filter((name) => name.startsWith("gespraech-"));
  assert.deepEqual([...wanted].filter((name) => !there.includes(name)), []);
  assert.deepEqual(there.filter((name) => !wanted.has(name) && !nodes.has(name)), []);
});

test("FA-E-37: Keine Ansicht steht in Wand, Kasten oder Figur, und jedes Gesicht im Gespräch ist frei und auf derselben Seite", (t) => {
  const game = play(t);
  const out = ROOMS.flatMap((id) => {
    game.enter(id);
    return [...crowded(game, id), ...TALKS.filter((k) => k.id === id).flatMap(({ talk }) => speakersOf(talk.dialog).flatMap((speaker) => badShot(game, id, talk, speaker)))];
  });
  assert.deepEqual([...new Set(out)], []);
});
