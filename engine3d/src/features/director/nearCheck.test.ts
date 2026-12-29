// Prüfung der nahen Ansichten (FA-E-41): der Prüfungstisch besteht sie, und jeder Fehler wird gemeldet.
import assert from "node:assert/strict";
import test from "node:test";
import type { Condition, Room } from "@engine/core/schema/index.ts";
import { content, roomOf, worlds } from "../../world/kapitel1Stage.ts";
import { formatIssue } from "../../world/issues.ts";
import type { Room3D, RoomCamera } from "../../world/schema.ts";
import { checkNear, meets } from "./nearCheck.ts";
import { checkFlags } from "./scenes/checkFlags.ts";

const ROOM = worlds.get("pruefungssaal")!, DEF = roomOf("pruefungssaal"), TABLE = ROOM.cameras.pruefungstisch!, NEAR = TABLE.near!;
/** Funde, wenn der Raum die Ansichten `cameras` statt der seinen bekommt */
const found = (cameras: Record<string, RoomCamera>, more: Partial<Room3D> = {}, def: Room = DEF) =>
  checkNear({ room: { ...ROOM, ...more, cameras: { standard: ROOM.cameras.standard!, ...cameras } }, origins: new Map() }, def).map(formatIssue);
const only = (issues: readonly string[], code: string, text: RegExp) => { assert.equal(issues.length, 1, issues.join("\n")); assert.match(issues[0]!, text); assert.ok(issues[0]!.endsWith(`(${code})`), issues[0]); };

test("FA-E-41: Jede nahe Ansicht von Kapitel 1 besteht die Prüfung, die am Prüfungstisch gibt es", () => {
  for (const [id, room] of worlds) assert.deepEqual(checkNear({ room, origins: new Map() }, roomOf(id)).map(formatIssue), []);
  assert.ok(TABLE.near);
});

test("FA-E-41: near steht nur an einer eigenen, ruhenden Ansicht (room3d.near-view)", () => {
  for (const name of ["einfahrt", "gespraech-a-b"]) only(found({ [name]: TABLE }), "room3d.near-view", /feste Aufgabe/);
  only(found({ standard: { ...ROOM.cameras.standard!, near: NEAR } }), "room3d.near-view", /„standard“/);
  only(found({ tisch: { ...TABLE, follow: { center: 0, deadZone: 0, factor: 0 } } }), "room3d.near-view", /follow/);
  only(found({ tisch: TABLE }, { annex: { bild: { camera: "tisch" } } as never }), "room3d.near-view", /Anbau/);
});

test("FA-E-41: Eine Fahrt, die in 6 s nicht ruhig zu schaffen ist, fällt auf, auch wenn nur der Bildwinkel zu weit geht (room3d.near-jerky)", () => {
  const anywhere = { when: NEAR.when };
  only(found({ tisch: { ...TABLE, position: [8.2, 1.4, 3.6], target: [5.2, 1, 2.6], near: anywhere } }), "room3d.near-jerky", /Fahrt hin bräuchte/);
  only(found({ tisch: { ...ROOM.cameras.standard!, follow: undefined, fov: 7, near: anywhere } as RoomCamera }), "room3d.near-jerky", /„fov“/);
});

test("FA-E-41: Auch die Fahrt von einer nahen Ansicht direkt zur anderen muss ruhig sein, in beide Richtungen (room3d.near-jerky)", () => {
  const easy: Condition = { flag: "k1.r05.leicht" }, hard: Condition = { not: easy }, { position: [x, y, z], target: [u, v, w], fov, focus } = ROOM.cameras.standard!;
  /** Von der Standardansicht aus `side` m zur Seite */
  const aside = (side: number, when: Condition): RoomCamera => ({ position: [x + side, y, z], target: [u + side, v, w], fov, focus, near: { when } });
  const pair = (side: number) => found({ links: aside(-side, easy), rechts: aside(side, hard) });
  assert.deepEqual(pair(2), []);
  only(pair(6), "room3d.near-jerky", /cameras\.rechts\.near.*Fahrt von „links“ hierher bräuchte/);
});

test("FA-E-41: near.when kennt nur den Spielstand, eine Marke oder laufende Szene ist ein Fehler (room3d.invalid)", () => {
  for (const flag of ["szene.r05-sanduhr.voll", "szene.r05-sanduhr"]) for (const when of [{ flag }, { all: [NEAR.when, { not: { flag } }] }] as Condition[])
    only(found({ tisch: { ...TABLE, near: { ...NEAR, when } } }), "room3d.invalid", /cameras\.tisch\.near\.when.*gilt hier nie/);
});

test("FA-E-41: Jedes Ziel aus at gibt es, es liegt im Bild, ist frei und mindestens 24 Bildpunkte groß (room3d.hotspot-unknown, room3d.near-target)", () => {
  const at = (...names: string[]) => ({ tisch: { ...TABLE, near: { ...NEAR, at: names } } });
  only(found(at("hotspot-schwefl")), "room3d.hotspot-unknown", /Meintest du „hotspot-schwefel“/);
  only(found(at("hotspot-vorrat")), "room3d.near-target", /nicht ganz im Bild/);
  only(found({ tisch: { ...TABLE, position: ROOM.cameras.standard!.position, fov: 27, near: { ...NEAR, at: ["hotspot-schmutz"] } } }), "room3d.near-target", /nur \d+ × \d+ Bildpunkte/);
  const wall = { id: "kiste", at: [1030, 700] as [number, number], grey: [{ box: [2, 3, 0.2], at: [0, 1.5, 0], material: "holz" }] } as unknown as Room3D["assets"][number];
  only(found(at("hotspot-brenner"), { assets: [...ROOM.assets, wall] }), "room3d.near-target", /„kiste“ verdeckt/);
  only(found(at("hotspot-brenner"), { assets: [] }), "room3d.near-target", /keinen Kasten/);
});

test("FA-E-41: Zwei nahe Ansichten dürfen nie zugleich gelten (room3d.near-overlap)", () => {
  const easy: Condition = { all: [{ flag: "k1.r05.leicht" }, { not: { flag: "k1.r05.schwer" } }] }, twin = (near: RoomCamera["near"]) => found({ tisch: TABLE, zweite: { ...TABLE, near } });
  only(twin(NEAR), "room3d.near-overlap", /zugleich mit „tisch“/);
  only(twin({ when: NEAR.when }), "room3d.near-overlap", /zugleich mit „tisch“/);
  assert.deepEqual(twin({ ...NEAR, when: easy }), []);
  assert.ok(!meets({ flag: "a" }, { not: { flag: "a" } }) && meets({ flag: "a" }, { hasItem: "a" }));
});

test("FA-E-41: Ein Flag in near.when, das nichts setzt, ist offen (room3d.flag-never)", () => {
  const room = { ...ROOM, cameras: { tisch: { ...TABLE, near: { when: { flag: "k1.r05.schwehr" } } } } } as Room3D;
  const issues = checkFlags(new Map([["pruefungssaal", { room, origins: new Map() }]]), content).filter((i) => i.path === "cameras.tisch.near.when");
  assert.equal(issues.length, 1);
  assert.match(formatIssue(issues[0]!), /„k1\.r05\.schwehr“ setzt im Inhalt nichts.*room3d\.flag-never/);
});
