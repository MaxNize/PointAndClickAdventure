// Gespräche in Anwesen, Büro, Halle und an den Toren: Wer spricht, ist zu sehen, niemand steht davor. Gerechnet aus den Daten, ohne Grafik.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { placementOf } from "@engine/core/scene/placement.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { PLAYER_SPEAKER, shotName, talksOf, type Talk } from "../features/director/dialogShots.ts";
import { inWall } from "../features/director/follow.ts";
import { SEATED } from "./kapitel1Stage.ts";
import { loadGame } from "./loadGame.ts";
import { createRoomFrame, METERS_PER_UNIT as U } from "./roomFrame.ts";
import { standardView } from "./standardView.ts";

const { worlds, content } = loadGame(GAMES.kapitel2!), FACE = 1.43, HEAD = 0.2;
type Who = { id: string; x: number; z: number; face: number };
/** Was gilt, wenn das Gespräch beginnt */
const AWAY = ["k2.anwesen.gutta-auf", "k2.anwesen.gutta-fort"], DOOR = ["k2.w19.allein", "k2.w19.tuer-auf"], DURING: Record<string, readonly string[]> = {
  "s3w20-angebot": AWAY, "s3w20-geschenk": AWAY,
  "s4w19-beweise": ["k2.w19.allein"], "s4w19-meldung": ["k2.w19.allein"], "s4w19-gutta": DOOR, "s4w19-gutta-a": DOOR, "s4w19-gutta-b": DOOR,
  "s4w19-tor-fabula": ["k2.gemeldet.fabula"], "s4w19-tor-redire": ["k2.gemeldet.redire"], "s4w19-tor-fides": ["k2.gemeldet.fides"],
};
/** Woche und Ort: Wer in zwei Räumen vorkommt, steht nur in dem, in dem es gerade spielt */
const NIGHT = ["zeit.s4w13", "k2.w13.nacht", "k2.r09.gefunden", "k2.r09.tinktur"];
const whenOf = (dialog: string) => dialog.startsWith("r09-") ? NIGHT : dialog.startsWith("s3w20-") ? ["zeit.s3w20", "k2.anwesen.fahrt"] : ["zeit.s4w19", ...(dialog.startsWith("s4w19-tor-") ? ["k2.w19.tore"] : [])];
const stateOf = (dialog: string) => ({ flags: new Set(["kapitel2.begonnen", ...whenOf(dialog), ...(DURING[dialog] ?? [])]), inventory: new Map<string, number>() });
const TALKS = ["anwesen", "buero", "halle", "tore"].flatMap((room) => {
  const { def } = content.rooms.get(room)!, all = new Set(talksOf(def).map((t) => t.dialog).filter((d) => /^(s3w20|s4w19|r09)-/.test(d)));
  return [...all].map((dialog) => ({ room, talk: talksOf(def, stateOf(dialog)).find((t) => t.dialog === dialog)! }));
});

function peopleAt(room: string, { dialog, stand }: Talk): Who[] {
  const { def } = content.rooms.get(room)!, state = stateOf(dialog);
  const others = [...new Set((def.characters ?? []).map((c) => c.character))].flatMap((id) => {
    const at = placementOf(def, id, state);
    return at ? [{ id, x: at.x * U, z: at.y * U, face: FACE - (at.rest === undefined ? 0 : SEATED) }] : [];
  });
  return [{ id: PLAYER_SPEAKER, x: stand[0] * U, z: stand[1] * U, face: FACE }, ...others];
}
const speakersOf = (dialog: string) => new Set([PLAYER_SPEAKER, ...Object.values(content.dialogs.get(dialog)!.nodes).flatMap((n) => n.lines.map((l) => l.speaker))]);

/** Steht `p` der Kamera im Weg oder zu nah? */
function blocks(p: Who, from: Vector3, line: Vector3): boolean {
  const reach = Math.hypot(line.x, line.z), dx = p.x - from.x, dz = p.z - from.z, k = (dx * line.x + dz * line.z) / reach ** 2;
  return Math.hypot(dx, dz) < 0.6 || (k > 0 && k < 1 && Math.abs(dx * line.z - dz * line.x) / reach < HEAD && from.y + line.y * k < p.face + HEAD);
}

/** Was am Bild eines Sprechers nicht stimmt */
function faults(room: string, talk: Talk, speaker: string, view = worlds.get(room)!.cameras[shotName(talk.dialog, speaker)]): string[] {
  const people = peopleAt(room, talk), who = people.find((p) => p.id === speaker), world = worlds.get(room)!, frame = createRoomFrame(world.frame);
  if (!view || !who) return [view ? "steht nicht im Raum" : "ohne Ansicht"];
  const from = new Vector3(...view.position), face = new Vector3(who.x, who.face, who.z), camera = new PerspectiveCamera(view.fov, 16 / 9, 0.1, 60);
  camera.position.copy(from);
  camera.lookAt(new Vector3(...view.target));
  camera.updateMatrixWorld(true);
  const at = face.clone().project(camera), line = face.clone().sub(from);
  return [
    ...(Math.abs(at.x) > 0.6 || at.y < -0.1 || at.y > 0.5 ? [`Gesicht bei ${at.x.toFixed(2)}/${at.y.toFixed(2)}`] : []),
    ...people.filter((p) => p !== who && blocks(p, from, line)).map((p) => `${p.id} steht davor`),
    ...(inWall(frame, standardView(world), frame.toWorld([from.x / U, from.z / U], from.y)) ? ["in der Wand"] : []),
  ];
}

test("FA-E-83: In jedem Gespräch in Anwesen, Büro, Halle und an den Toren ist der Sprecher frei zu sehen", () => {
  assert.equal(TALKS.length, 17);
  assert.ok(TALKS.every(({ talk }) => talk), "ein Gespräch, das zu seiner Zeit niemand führt");
  assert.deepEqual(TALKS.flatMap(({ room, talk }) => [...speakersOf(talk.dialog)].flatMap((s) => faults(room, talk, s).map((f) => `${talk.dialog}, ${s}: ${f}`))), []);
});

test("FA-E-83: Eine Kamera hinter der Spielfigur fällt auf", () => {
  const { room, talk } = TALKS.find((t) => t.talk.dialog === "s4w19-meldung")!;
  assert.deepEqual(faults(room, talk, talk.partner, { position: [3.8, 1.45, 3.5], target: [3, 1, 1], fov: 30 }), ["player steht davor"]);
});
