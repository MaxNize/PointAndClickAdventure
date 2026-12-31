// Der Aufbau der Effekte läuft in Schritten (FA-E-31): Am Stück hielt er das Bild bis zu 400 ms an. Gezählt wird statt gemessen, Zeiten schwanken mit der Last.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AmbientLight, BoxGeometry, DepthTexture, Group, Mesh, type Object3D } from "three/webgpu";
import { texture } from "three/tsl";
import { createLibrary } from "../../materials/library.ts";
import type { DissolveStuff } from "../../world/dissolveSchema.ts";
import { createDissolves } from "../../world/dissolves.ts";
import type { Room3D } from "../../world/schema.ts";
import { createSeats } from "../../world/seats.ts";
import { preparing, puffs, share, volume } from "./noise.ts";
import { creatingRoomDust } from "./roomDust.ts";
import { createShading } from "./shading.ts";
import { setup } from "./testRoom.ts";

const stepsOf = <T>(work: Generator<string, T>): { names: string[]; made: T } => { const names: string[] = []; for (;;) { const s = work.next(); if (s.done) return { names, made: s.value }; names.push(s.value); } };

test("FA-E-31: Wolken und Rauschen entstehen in vielen kleinen Schritten. Der nächste Nutzer bekommt dieselbe Textur ohne Rechnung, ein Abbruch hinterlässt nichts", () => {
  for (const [make, least] of [[puffs, 64], [volume, 16]] as const) {
    const broken = preparing<{ dispose(): void }>(make);
    broken.next(); broken.return(undefined as never);
    const first = stepsOf(preparing<{ dispose(): void }>(make)), second = stepsOf(preparing<{ dispose(): void }>(make));
    assert.ok(first.names.length >= least, `${first.names.length} Schritte`);
    assert.equal(second.names.length, 0);
    const third = share<{ dispose(): void }>(make);
    assert.ok(second.made.value === first.made.value && third.value === first.made.value);
    for (const { release } of [first.made, second.made, third]) release();
  }
});

const STUFF: DissolveStuff = { color: "#9a9186", dark: "#3b3630", cracks: { scale: 42, ahead: 0.4 }, edge: { width: 0.05, ragged: 0.07, plates: 0.25 }, dust: { perM2: 40, size: [0.002, 0.007], fall: 1.1, wind: [0, 0] }, cloud: 0.3 };
/** Zwei Kisten zum Auflösen über einem Boden aus zwei Netzen, der tiefere zuerst */
function shelf() {
  const group = new Group(), library = createLibrary(), boxes = [0, 2].map((x) => { const root = new Group(), mesh = new Mesh(new BoxGeometry(1, 1, 1), library.get("holz")); mesh.position.set(x, 1.5, 0); root.add(mesh); group.add(root); return root; });
  for (const y of [0, 0.4]) { const floor = new Mesh(new BoxGeometry(9, 0.2, 9, 60, 1, 60), library.get("holz")); floor.position.y = y; group.add(floor); }
  const dissolves = Object.fromEntries(boxes.map((_, i) => [`k${i}`, { asset: `k${i}`, to: "staub", from: "oben", sec: 4 }]));
  const made = createDissolves({ id: "probe", parts: {}, dissolves, signals: {} } as unknown as Room3D, new Map([["staub", STUFF]]), { calm: () => false, base: group, node: () => undefined, asset: (id: string) => boxes[Number(id.slice(1))], material: (name: never) => library.dissolving(name), changed() {} } as never);
  const seat = createSeats().take("probe", "free"), held = new Set<Object3D>(), lights = [new AmbientLight(0xffffff, 1)];
  const stage = { lights: () => lights, prepare: (o: Object3D) => { held.add(o); seat.prepare(o); }, seat: () => ({ forget: (o: Object3D) => { held.delete(o); seat.forget(o); } }) };
  const dust = () => creatingRoomDust({ stage: stage as never, room: { id: "probe", group, dissolves: made } as never, shading: createShading(texture(new DepthTexture(4, 4))), amount: 1 });
  return { dust, held, flakes: () => group.children.filter((o) => o.name === "flocken").length };
}

test("FA-E-31: Staub entsteht je Körper in eigenen Schritten. Wird er an irgendeiner Stelle abgebrochen, hängt nichts mehr im Raum", () => {
  const whole = shelf(), { names, made } = stepsOf(whole.dust()), count = (name: string) => names.filter((n) => n === name).length;
  assert.deepEqual([count("Flächen für den Staub"), count("Flocken"), count("Staub")], [2, 2, 2]);
  assert.ok(count("Wolken") >= 64, "die Textur der Wolken gehört dazu");
  assert.equal(whole.flakes(), 2);
  made!.dispose();
  assert.deepEqual([whole.flakes(), whole.held.size], [0, 0]);
  for (const at of [1, 3, 4, names.length]) {
    const s = shelf(), work = s.dust();
    for (let i = 0; i < at; i++) work.next();
    work.return(undefined);
    assert.deepEqual([s.flakes(), s.held.size], [0, 0], `Abbruch nach Schritt ${at}`);
  }
  const after = stepsOf(preparing(puffs));
  assert.ok(after.names.length > 0, "niemand hält die Textur mehr");
  after.made.release();
});

test("FA-E-31: Jeder Effekt ist ein Schritt, sein Rauschen kommt davor", () => {
  const s = setup("maschinenraum", "steam", []), held = stepsOf(s.again());
  assert.ok(held.names.length > 0 && held.names.every((n) => n.startsWith("Effekt ")), "der Raum hält die Wolken schon");
  s.effects.dispose(); held.made.dispose();
  const { names, made } = stepsOf(s.again());
  assert.ok(names[0] === "Wolken" && names.filter((n) => n === "Wolken").length >= 64, names.join());
  made.dispose();
});
