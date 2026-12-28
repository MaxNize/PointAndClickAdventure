// Prüfungen für Raumwechsel ohne Tür und für offene Räume. Die Meldungen stehen wörtlich da, denn wer Räume baut, liest nur sie.
import assert from "node:assert/strict";
import test from "node:test";
import { Matrix4, Ray, Vector3, type Mesh } from "three";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { dustBox } from "../app/lightShafts.ts";
import { mirrorPlace } from "../features/light/roomMirror.ts";
import { roomPoint } from "../input/roomPoint.ts";
import { checkDoors } from "./doorChecks.ts";
import { formatIssue } from "./issues.ts";
import { buildGreyOutline } from "./greyOutline.ts";
import { noCanvas } from "./noCanvas.ts";
import { checkPassages } from "./passageChecks.ts";
import { roomChanges } from "./roomChanges.ts";
import { createRoomFrame } from "./roomFrame.ts";
import { clearHeight } from "./roomShape.ts";
import { checkRoom } from "./roomChecks.ts";
import { compose, content, contentErrors, HOF, STUBE } from "./testPassages.ts";
import * as demo from "./testWorld.ts";

const BASE = (id: string) => `world3d/${id}/base.json`;
const defs = new Map([...content.rooms].map(([id, r]) => [id, r.def]));
function check(edit?: Parameters<typeof compose>[0]): string[] {
  const { worlds, issues } = compose(edit);
  return [...issues, ...checkDoors(worlds, defs), ...checkPassages(worlds, content)].map(formatIssue);
}

test("FA-E-31: das Testspiel und die Demo sind gültig", () => {
  assert.deepEqual(contentErrors, []);
  assert.deepEqual(check(), []);
  for (const [id, room] of compose().worlds) assert.deepEqual(checkRoom({ room, origins: new Map() }, defs.get(id)!).filter((i) => i.level === "error"), []);
  assert.deepEqual(checkPassages(demo.worlds, demo.content), []);
});

test("FA-E-31: weder Tür noch Eintrag: der Ausgang und die Sequenz fallen beide auf, mit Fundstelle", () => {
  const hint = 'aber es gibt weder eine Tür dorthin noch diesen Eintrag. Erwartet { "how": "blende", "ms": 800 } oder { "how": "schnitt" } (room3d.passage-missing)';
  assert.deepEqual(check((hof, stube) => { delete hof.passages; delete stube.passages; }), [
    `${BASE(HOF)} › passages.${STUBE}: rooms/${HOF}/room.json hotspots.hotspot-gefaehrt führt nach „${STUBE}“, ${hint}`,
    `${BASE(STUBE)} › passages.${HOF}: cutscenes/probe-rueckweg.json führt nach „${HOF}“, ${hint}`,
  ]);
});

test("FA-E-31: ein Eintrag für einen Raum, den es nicht gibt, für sich selbst oder mit falscher Dauer", () => {
  assert.deepEqual(check((hof) => { hof.passages!["probe-stub"] = { how: "schnitt" }; }), [`${BASE(HOF)} › passages.probe-stub: den Raum gibt es in content3d nicht. Der Schlüssel ist der Raum, in den es geht. Meintest du „${STUBE}“? (room3d.passage-unknown)`]);
  assert.deepEqual(check((hof) => { hof.passages![HOF] = { how: "schnitt" }; }), [`${BASE(HOF)} › passages.${HOF}: ist der Raum selbst. Der Schlüssel ist der Raum, in den es geht (room3d.passage-unknown)`]);
  for (const wrong of [{ how: "blende" }, { how: "schnitt", ms: 200 }]) assert.match(check((hof) => { hof.passages![STUBE] = wrong; })[0]!, /passages\.probe-stube: „blende“ braucht „ms“, „schnitt“ hat keine Dauer \(room3d\.invalid\)$/);
  assert.match(check((hof) => { hof.passages![STUBE] = { how: "tür" }; })[0]!, /erwartet eins von „blende“, „schnitt“, gefunden "tür"/);
});

test("FA-E-31: eine nur halb eingetragene Tür bleibt ein Fehler der Tür", () => {
  const half = check((hof, stube) => { delete hof.passages; delete stube.passages; hof.doors = { "hotspot-gefaehrt": { asset: "probe-gefaehrt", leaf: -100 } }; });
  assert.deepEqual(half.map((t) => /\((.*)\)$/.exec(t)![1]), ["room3d.door-single", "room3d.passage-missing"]);
  assert.match(half[1]!, /^world3d\/probe-stube/);
});

test("FA-E-31: Raumwechsel in Dialogen und Sequenzen zählen ab dem Raum, in dem die Figur dann steht", () => {
  const go = (room: string) => ({ type: "changeRoom", room, spawn: "x" }), room = (use: object[]) => ({ def: { hotspots: { h: { verbs: { use } } } } });
  const made = {
    rooms: new Map([["a", room([{ type: "if", cond: { flag: "x" }, then: [{ type: "startDialog", dialog: "d" }], else: [{ type: "startCutscene", cutscene: "s" }] }])], ["b", room([])], ["c", room([{ type: "startDialog", dialog: "d" }])], ["e", room([])]]),
    cutscenes: new Map([["s", { steps: [go("b"), { type: "wait", ms: 1 }, go("c")] }]]),
    // Nach dem Wechsel an der ersten Option ist der Dialog zu, ihr `next` zählt nicht. Der Dialog läuft im Kreis.
    dialogs: new Map([["d", { start: "eins", nodes: { eins: { options: [{ effects: [go("b")], next: "drei" }, { next: "zwei" }] }, zwei: { options: [{ next: "eins" }], effects: [go("e")] }, drei: { effects: [go("nie")] } } }]]),
    items: new Map(),
  } as unknown as ContentIndex;
  assert.deepEqual(roomChanges(made).map(({ from, to, where }) => `${from} ${to} ${where}`).sort(), [
    "a b dialogs/d.json", "a e dialogs/d.json", "b c cutscenes/s.json", "c b dialogs/d.json", "c e dialogs/d.json",
  ]);
});

test("FA-E-31: Eine Sequenz, die zwei Stellen rufen, endet für beide im selben Raum, auch wenn sie sich im Kreis aufrufen", () => {
  const go = (room: string) => ({ type: "changeRoom", room, spawn: "x" }), play = (cutscene: string) => ({ type: "startCutscene", cutscene }), room = (...uses: object[][]) => ({ def: { hotspots: Object.fromEntries(uses.map((use, i) => [`h${i}`, { verbs: { use } }])) } });
  const made = {
    rooms: new Map([["a", room([play("s")], [play("s"), go("c")], [play("eins")], [play("zwei"), go("d")])], ["b", room()], ["c", room()], ["d", room()], ["e", room()]]),
    // „eins“ und „zwei“ rufen sich gegenseitig auf. Erst der zweite Durchlauf weiß, dass „zwei“ auch in e enden kann.
    cutscenes: new Map([["s", { steps: [go("b")] }], ["eins", { steps: [{ type: "if", cond: { flag: "x" }, then: [play("zwei")], else: [go("e")] }] }], ["zwei", { steps: [play("eins")] }]]),
    dialogs: new Map(), items: new Map(),
  } as unknown as ContentIndex;
  assert.deepEqual(roomChanges(made).map(({ from, to }) => `${from} ${to}`).sort(), ["a b", "a d", "a e", "b c", "e d"]);
});

test("FA-E-31: offener Raum: keine Decke und nur die genannte Wand, geschlossen wie bisher", (t) => {
  noCanvas(t);
  const faces = (edit?: Parameters<typeof compose>[0]) => {
    const { worlds } = compose(edit), found = { walls: 0, ceiling: false }, a = new Vector3(), n = new Vector3();
    buildGreyOutline(worlds.get(HOF)!).traverse((o) => {
      const g = (o as Mesh).geometry;
      if (g) for (let i = 0; i < g.attributes.position!.count; i += 3) {
        a.fromBufferAttribute(g.attributes.position as never, i); n.fromBufferAttribute(g.attributes.normal as never, i);
        if (Math.abs(n.y) < 0.1) found.walls++; else if (n.y < 0 && a.y > 4) found.ceiling = true;
      }
    });
    return found;
  };
  assert.deepEqual(faces(), { walls: 2, ceiling: false });
  assert.deepEqual(faces((hof) => { hof.frame.open!.walls = []; }), { walls: 0, ceiling: false });
  assert.deepEqual(faces((hof) => { delete hof.frame.open; }), { walls: 8, ceiling: true });
});

test("FA-E-31: eine Wand neben dem Umriss oder ohne Länge ist ein Fehler", () => {
  const wall = (from: [number, number], to: [number, number]) => check((hof) => { hof.frame.open!.walls = [{ from, to }]; });
  const wrong = [`${BASE(HOF)} › frame.open.walls[0]: „from“ und „to“ sind zwei Punkte auf derselben Kante von „frame.outline“ (room3d.open-wall)`];
  for (const [from, to] of [[[0, 0], [2400, 1200]], [[0, 100], [2400, 100]], [[500, 0], [500, 0]]] as const) assert.deepEqual(wall([...from], [...to]), wrong);
  assert.deepEqual(wall([2400, 0], [2400, 1200]), []);
});

test("FA-E-31: Klicks, Lichtbahnen und Spiegelung kommen ohne Decke und Wände aus", () => {
  const { frame } = compose().worlds.get(HOF)!, room = createRoomFrame(frame), eye = new Vector3(6, 7, 5);
  const click = (to: Vector3, height: number) => roomPoint(new Ray(eye, to.sub(eye).normalize()), room, height)?.point.map((v) => Math.round(v) + 0);
  assert.deepEqual(click(new Vector3(6, 0, 2), clearHeight(frame)), [1200, 400], "auch von über der Wandhöhe");
  assert.equal(click(new Vector3(6, 0, 2), frame.height), undefined, "in einem Raum mit Decke läge die Kamera darüber");
  assert.deepEqual(click(new Vector3(6, 9, 0), clearHeight(frame)), [1200, 0], "der Himmel fällt auf den Rand");
  const { low, high } = mirrorPlace(frame, new Matrix4(), [6, 1.7, 3]);
  assert.deepEqual([low.x < -900, low.y, low.z, high.x > 900, high.y > 900, high.z > 900], [true, 0, 0, true, true, true], "nur Boden und Rückwand sind nah");
  assert.ok([...dustBox({ frame } as never).max.toArray()].every(Number.isFinite));
});

test("FA-E-69: Ein Raumwechsel in „arrived“ eines Handlungszählers zählt ab dem Raum der Handlung, die ihn anstößt", () => {
  const go = (room: string) => ({ type: "changeRoom", room, spawn: "x" }), advance = { type: "advance", counter: "runde" };
  const room = (...use: object[]) => ({ def: { hotspots: { h: { verbs: { use } } } } });
  const made = {
    rooms: new Map([["a", room(advance, go("c"))], ["b", room()], ["c", room()], ["d", room({ type: "startCutscene", cutscene: "s" })]]),
    cutscenes: new Map([["s", { steps: [advance] }]]), dialogs: new Map(), items: new Map(),
    counters: new Map([["runde", { def: { id: "runde", stations: 3, arrived: [{ type: "resetCounter", counter: "runde" }, go("b")] } }]]),
  } as unknown as ContentIndex;
  // Vor der letzten Station bleibt sie im Raum, danach steht sie in b.
  assert.deepEqual(roomChanges(made).map(({ from, to, where }) => `${from} ${to} ${where}`).sort(), [
    "a b counters/runde.json", "a c rooms/a/room.json hotspots.h.verbs.use", "b c rooms/a/room.json hotspots.h.verbs.use", "d b counters/runde.json",
  ]);
});
