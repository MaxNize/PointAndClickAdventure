// Übergaben, Abend und Ende des Prologs: Ablauf im Kern und die Kameras der Gespräche.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { CharacterPlacement } from "@engine/core/schema/index.ts";
import { toCommand, type WalkthroughStep } from "@engine/core/walkthrough/steps.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import moodFile from "../../hauptspiel/world3d/effekte/stimmungen.json" with { type: "json" };
import { GAMES } from "../../tools/lib/games.mjs";
import { nodeShotName, PLAYER_SPEAKER, shotName, talksOf } from "../features/director/dialogShots.ts";
import { loadGame } from "./loadGame.ts";
import type { RoomCamera } from "./schema.ts";
import { applyFov } from "./viewCamera.ts";

const { content, files, worlds } = loadGame(GAMES.hauptspiel!), WAY = (files["content/walkthrough.json"] as { steps: WalkthroughStep[] }).steps;
const GUTTA = "cognitio-gutta-professor", M = 0.005;
/** Wie im Spiel gilt die erste Figur, die ein Gespräch nennt. */
const talks = [...content.rooms].flatMap(([room, { def }]) => talksOf(def).filter((t, i, list) => list.findIndex((o) => o.dialog === t.dialog) === i).map((talk) => ({ ...talk, room })));

/** Spielt den Lösungsweg bis zum ersten Schritt, für den `until` gilt, einschließlich dieses Schritts. */
function play(until: (s: WalkthroughStep) => boolean, extra: readonly WalkthroughStep[] = []) {
  const { startRoom: room, startSpawn: spawn } = content.game!, runtime = createRuntime(content, { room, spawn }), said: string[] = [];
  runtime.events.on("say", (e) => said.push(e.text));
  runtime.start();
  const step = (s: WalkthroughStep) => { const c = toCommand(s); assert.ok(c.ok && runtime.dispatch(c.command).ok, JSON.stringify(s)); assert.ok(settle(runtime, { ...DEFAULTS, tickMs: 500 })); };
  assert.ok(settle(runtime, { ...DEFAULTS, tickMs: 500 }));
  for (const s of WAY.slice(0, WAY.findIndex(until) + 1)) step(s);
  said.length = 0;
  extra.forEach(step);
  return { state: runtime.state, said };
}
const gives = (s: WalkthroughStep) => s.do === "useItem" && s.item === "pruefungsstueck";

test("FA-E-40: nach der Abgabe hat Vita den Splitter, es ist Abend, und das Spiel geht weiter", () => {
  const { state } = play(gives);
  assert.deepEqual([state.ended, state.room], [false, "pruefungssaal"]);
  for (const flag of ["pruefung.bestanden", "splitter.aufnahmepruefung", "tag.abend"]) assert.ok(state.flags.has(flag), flag);
});

test("FA-E-40: am Abend führt der Weg nur noch ins Zimmer, dort endet der Prolog mit Regina", () => {
  const door = (target: string) => ({ do: "exit", target }) as WalkthroughStep;
  const back = play(gives, [door("hotspot-tuer-korridor"), door("hotspot-tuer-pruefungssaal")]);
  assert.equal(back.state.room, "korridor");
  const home = play(gives, [door("hotspot-tuer-korridor"), door("hotspot-tuer-zimmer"), door("hotspot-tuer-korridor")]);
  assert.deepEqual([home.state.room, home.state.ended], ["zimmer", false]);
  const end = play(() => false, [...WAY]);
  assert.ok(end.state.ended);
  assert.equal(end.said.at(-1), "Mein Bruder war der Beste seines Jahrgangs. Mit Splittern schaffst du alles!");
});

test("FA-E-40: jedes Gespräch im Prolog hat eine Ansicht je Sprecher, und jede Ansicht gehört zu einem Gespräch", () => {
  assert.deepEqual(new Set(talks.map((t) => t.dialog)), new Set(content.dialogs.keys()));
  const wanted = new Set<string>();
  for (const { dialog, partner, room } of talks) {
    const { cameras } = worlds.get(room)!, def = content.dialogs.get(dialog)!, speakers = new Set([PLAYER_SPEAKER, partner, ...Object.values(def.nodes).flatMap((n) => n.lines.map((l) => l.speaker))]);
    for (const s of speakers) { assert.ok(cameras[shotName(dialog, s)], `${room}: ${shotName(dialog, s)}`); wanted.add(`${room} ${shotName(dialog, s)}`); }
    for (const node of Object.keys(def.nodes)) wanted.add(`${room} ${nodeShotName(dialog, node)}`);
  }
  for (const [room, { cameras }] of worlds) for (const name of Object.keys(cameras)) if (name.startsWith("gespraech-")) assert.ok(wanted.has(`${room} ${name}`), `${room}: ${name} gehört zu keinem Gespräch`);
});

/** Alle Kästen eines Raums, die einer Kamera im Weg sein können, raumlokale Meter. Teppich und Gedrehtes zählen nicht. */
const boxesOf = (room: string) => worlds.get(room)!.assets.flatMap((a) => (a.rotationY ? [] : a.grey ?? []).map((g) => ({ id: a.id, mid: [a.at![0] * M + g.at[0], (a.elevation ?? 0) + g.at[1], a.at![1] * M + g.at[2]], half: g.box.map((v) => v / 2) })));
const shotsOf = ({ dialog, partner, room }: (typeof talks)[number]) => {
  const { cameras } = worlds.get(room)!, nodes = Object.keys(content.dialogs.get(dialog)!.nodes);
  return [[PLAYER_SPEAKER, shotName(dialog, PLAYER_SPEAKER)], [partner, shotName(dialog, partner)], ...nodes.map((n) => ["beide", nodeShotName(dialog, n)])]
    .flatMap(([shows, name]) => (cameras[name!] ? [{ shows: shows!, name: name!, camera: cameras[name!]! }] : []));
};

type At = readonly number[];
const nearWall = (room: string, [x, y, z]: At) => {
  const { outline, height } = worlds.get(room)!.frame, off = (v: number, k: 0 | 1) => { const all = outline!.map((p) => p[k] * M); return Math.min(v - Math.min(...all), Math.max(...all) - v); };
  return Math.min(off(x!, 0), off(z!, 1), height - y!) < 0.15;
};
const nearFigure = ({ room, stand }: (typeof talks)[number], [x, , z]: At) =>
  [stand, ...(content.rooms.get(room)!.def.characters ?? []).map((c: CharacterPlacement) => [c.x, c.y])].some(([px, py]) => Math.hypot(x! - px! * M, z! - py! * M) < 0.55);

test("FA-E-40: keine Gesprächskamera im Prolog steckt in Wand, Möbel oder Figur", () => {
  const blocked = talks.flatMap((talk) => shotsOf(talk).flatMap(({ name, camera: { position: p } }) => [
    ...(nearWall(talk.room, p) ? [`${name}: Wand`] : []), ...(nearFigure(talk, p) ? [`${name}: Figur`] : []),
    ...boxesOf(talk.room).filter((b) => b.mid.every((m, i) => Math.abs(p[i]! - m) < b.half[i]! + 0.12)).map((b) => `${name}: ${b.id}`),
  ]));
  assert.deepEqual(blocked, []);
});

function project({ position, target, fov }: RoomCamera, point: Vector3) {
  const camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 60);
  applyFov(camera, fov);
  camera.position.set(...position);
  camera.lookAt(new Vector3(...target));
  camera.updateMatrixWorld(true);
  return point.clone().project(camera);
}

test("FA-E-40: im Prolog ist das Gesicht des Sprechers im Bild, Vita steht im Gegenschuss auf derselben Seite", () => {
  const out: string[] = [];
  for (const talk of talks) {
    const vita = new Vector3(talk.stand[0] * M, 1.45, talk.stand[1] * M), other = new Vector3(talk.at[0] * M, talk.partner === GUTTA ? 1.62 : 1.4, talk.at[1] * M), sides = new Set<number>();
    for (const { shows, name, camera } of shotsOf(talk)) {
      const face = project(camera, shows === PLAYER_SPEAKER ? vita : other);
      if (Math.abs(face.x) > 0.8 || Math.abs(face.y) > 0.85 || face.z > 1) out.push(`${name}: ${face.x.toFixed(2)}, ${face.y.toFixed(2)}`);
      const [px, , pz] = camera.position;
      sides.add(Math.sign((other.x - vita.x) * (pz - vita.z) - (other.z - vita.z) * (px - vita.x)));
    }
    assert.equal(sides.size, 1, `${talk.dialog}: Achsensprung`);
  }
  assert.deepEqual(out, []);
});

test("FA-E-40: jede Stimmung, die der Prolog auslöst, steht in seiner eigenen Liste", () => {
  const moods = new Set(Object.keys(moodFile.moods));
  const used = [...worlds.values()].flatMap((w) => Object.values(w.signals).flatMap((s) => s.drives.flatMap((d) => (d.do === "mood" ? [d.mood] : []))));
  assert.ok(used.length >= 8);
  assert.deepEqual(used.filter((m) => !moods.has(m)), []);
});
