// Licht in der Bibliothek: Das Buch auf dem Pult macht das Licht. Seine Seite wendet sich im Takt ihres Klangs, und das Gitter sitzt so
// tief in der Laibung, dass seine Stäbe vor der Lampe des Magazins stehen.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { type Material, type Mesh, Vector3 } from "three";
import { DOORWAY } from "../../assets-src/kit/doorway.ts";
import { leaf, TILT } from "../../assets-src/bibliothek-pult/book.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import { HATCH, ROOM } from "../../assets-src/bibliothek-huelle/measures.ts";
import { PAGE_FLIGHT } from "../features/sound/blocks/magazin.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { sampleKeys } from "./motions.ts";

const read = (path: string) => JSON.parse(readFileSync(`${ROOT}kapitel1/world3d/${path}.json`, "utf8"));
type Keys = Parameters<typeof sampleKeys>[0];
type Lamp = { position: number[]; target: number[]; shadow?: string; bake?: string };
const { motions, phases } = read("bibliothek/pult") as { motions: Record<string, { phase: string; keys: Keys }>; phases: Record<string, { rpm: number }> };
type Timed = { phase: string; at: number[] };
const { "seite-fliegt": sound, "fabula-blaettert": lands } = read("bibliothek/sounds").sounds as Record<string, Timed> as { "seite-fliegt": Timed; "fabula-blaettert": Timed };
const { abglanz, strahl } = read("bibliothek/lights").lights as Record<string, Lamp>;

test("FA-E-41: Die Seite hebt sich genau dann, wenn ihr Klang beginnt, und liegt sonst still", () => {
  const { keys, phase } = motions.seite!, rest = sampleKeys(keys, 0), sec = 60 / phases[phase]!.rpm;
  assert.equal(phase, sound.phase);
  const lifts: number[] = [];
  for (let i = 0, still = true; i < sec * 20; i++) {
    const t = i / (sec * 20), moves = Math.abs(sampleKeys(keys, t) - rest) > 0.5;
    if (moves && still) lifts.push(t);
    still = !moves;
  }
  assert.equal(lifts.length, sound.at.length);
  lifts.forEach((t, i) => assert.ok(Math.abs(t - sound.at[i]!) * sec < 0.35, `Seite ${i + 1}: Bild ${t.toFixed(3)}, Klang ${sound.at[i]}`));
});

test("FA-E-52: Das Papier raschelt, bevor die Seite liegt, und zu jedem Flug genau einmal", () => {
  const { keys } = motions.seite!, sec = 60 / phases.lesen!.rpm, end = keys.filter(([, , how]) => how === "out").map(([t]) => t);
  assert.deepEqual([lands.phase, lands.at.length, end.length], ["lesen", sound.at.length, sound.at.length]);
  lands.at.forEach((t, i) => {
    assert.ok(Math.abs((t - sound.at[i]!) * sec - 1.6) < 0.05, `Seite ${i + 1}: raschelt ${((t - sound.at[i]!) * sec).toFixed(2)} s nach dem Abheben`);
    assert.ok(Math.abs((end[i]! - sound.at[i]!) * sec - PAGE_FLIGHT) < 0.05, `Seite ${i + 1}: Bild und Klang sind verschieden lang`);
  });
});

test("FA-E-41: Liegt die Seite, folgt jeder Streifen genau der Wölbung des Buchs, rechts wie links", () => {
  const names = ["seite", "seite-2", "seite-3", "seite-4"], flipped = sound.at[0]! + (2.5 * phases.lesen!.rpm) / 60, slopes = (t: number) => { let sum = 0; return names.map((n) => (sum += sampleKeys(motions[n]!.keys, t))); };
  slopes(0).forEach((deg, i) => assert.ok(Math.abs(deg - TILT[i]!) < 0.1, `rechts ${i}: ${deg}`));
  slopes(flipped).forEach((deg, i) => assert.ok(Math.abs(180 - deg - TILT[i]!) < 0.1, `links ${i}: ${deg}`));
});

test("FA-E-41: In jedem Streifen der Seite steckt ein Blatt, das Schatten wirft, denn `bild` wirft keinen", () => {
  const casts: string[] = [];
  leaf(createKit("bibliothek-pult").kit).traverse((o) => { const mesh = o as Mesh; if (mesh.isMesh && mesh.userData.castShadow !== false) casts.push((mesh.material as Material).name); });
  assert.equal(casts.filter((name) => name !== "mat:bild").length, TILT.length, casts.join(", "));
});

test("FA-E-34: Der Strahl fällt durch die Luke, und der Abglanz kommt vom Buch und wirft bewegte Schatten", () => {
  const t = (strahl!.position[1]! - ROOM.h) / (strahl!.position[1]! - strahl!.target[1]!), at = (i: number) => strahl!.position[i]! + (strahl!.target[i]! - strahl!.position[i]!) * t;
  assert.ok(Math.hypot(at(0) - HATCH.x, at(2) - HATCH.z) < HATCH.half / 3, `Luke verfehlt: ${at(0)}, ${at(2)}`);
  const pult = (read("bibliothek/base").assets as { id: string; at: number[] }[]).find((a) => a.id === "bibliothek-pult")!, book = [pult.at[0]! / 200 + 0.395, pult.at[1]! / 200 - 0.05];
  assert.ok(Math.hypot(abglanz!.position[0]! - book[0]!, abglanz!.position[2]! - book[1]!) < 0.4);
  assert.deepEqual([abglanz!.shadow, abglanz!.bake], ["dynamic", "none"]);
});

test("FA-E-34: Die Stäbe des Gitters stehen vor der Lampe `gitter`, von der Mitte des Magazins aus gesehen", async () => {
  const { PLANE } = await import("../../assets-src/tuer-magazin/index.ts"), lamp = read("magazin/lights").lights.gitter as Lamp;
  assert.ok(-DOORWAY.wall - PLANE > lamp.position[0]! + 0.1, `Gitter ${-DOORWAY.wall - PLANE}, Lampe ${lamp.position[0]}`);
});

test("FA-E-34: Offen zeigt der Schein im Gitter von der Bibliothek weg, sonst wirkt es dort wie ein helles Brett", async () => {
  const { views } = await import("../../assets-src/tuer-magazin/view.ts"), normal = views(createKit("tuer-magazin").kit, 0.49, 2.29).back.attributes.normal!;
  const { doors } = JSON.parse(readFileSync(`${ROOT}/kapitel1/world3d/bibliothek/base.json`, "utf8")) as { doors: Record<string, { leaf: number }> }, open = (doors["hotspot-gitter"]!.leaf * Math.PI) / 180;
  for (let i = 0; i < normal.count; i++) {
    const x = normal.getX(i), z = normal.getZ(i), ahead = z * Math.cos(open) - x * Math.sin(open);
    assert.ok(z < -0.9, "Zu: Der Schein zeigt ins Magazin");
    assert.ok(ahead < -0.4, `Offen: Der Schein zeigt mit ${ahead.toFixed(2)} noch zur Bibliothek`);
  }
});

test("FA-E-41: In keinem Gespräch blickt die Kamera längs in den Schatten der Lukensprosse, sonst läge er als schwarzer Streifen über Fabula", () => {
  // Der Schatten der mittleren Sprosse (Richtung z) ist im Dunst eine Ebene durch die Lampe. Fabula steht darin, die Kamera muss daneben stehen.
  const lamp = new Vector3(...strahl!.position), across = new Vector3(...strahl!.target).sub(lamp).cross(new Vector3(0, 0, 1)).normalize();
  const cameras = Object.entries(read("bibliothek/cameras").cameras as Record<string, { position: number[] }>).filter(([name]) => name.startsWith("gespraech-r04"));
  assert.equal(cameras.length, 6);
  for (const [name, { position }] of cameras) { const off = Math.abs(new Vector3(...position).sub(lamp).dot(across)); assert.ok(off > 0.3, `${name}: ${off.toFixed(2)} m neben dem Schatten`); }
});
