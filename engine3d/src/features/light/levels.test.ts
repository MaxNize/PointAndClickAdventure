import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, SpotLight } from "three/webgpu";
import { createLevels, lampLevel, layerWeights, sharedLight } from "./levels.ts";
import { WERKSTATT } from "./testRooms.ts";
import { figureLamps, roomLamps } from "./seats.ts";
import { joinLamps } from "./shared.ts";
import { roomLight, type LightSpec } from "./values.ts";

const spec = (name: string, more: Partial<LightSpec> = {}): LightSpec => ({ name, type: "spot", position: [0, 2, 0], color: 0xffffff, intensity: 10, ...more });
const VALUES = { ...WERKSTATT, lights: [spec("decke", { shadow: true }), spec("glut", { layer: "glut", bake: "full" }), spec("glut-stark", { layer: "glut", bake: "full" }), spec("mond", { layer: "nacht" })], dim: { by: "mond", to: 0.35 } };
const drivesWith = (levels: Record<string, number>) => ({ lightLevel: (name: string) => levels[name] ?? 1 });

test("FA-E-34: Schichten folgen ihren Lampen, nachts gehen Ruhe und Raumlampen auf 35 %", () => {
  const day = drivesWith({ glut: 0.6, "glut-stark": 0, mond: 0 }), night = drivesWith({ glut: 0.6, "glut-stark": 0, mond: 1 });
  assert.deepEqual([...layerWeights(VALUES, day)], [["ruhe", 1], ["glut", 0.6], ["nacht", 0]]);
  assert.deepEqual([...layerWeights(VALUES, night)], [["ruhe", 0.35], ["glut", 0.6], ["nacht", 1]]);
  assert.equal(lampLevel(VALUES, day, VALUES.lights[0]!), 1); assert.equal(lampLevel(VALUES, night, VALUES.lights[0]!), 0.35);
});

test("FA-E-34: Pegel stellen nur Zahlen, höchstens dreißigmal je Sekunde, nur in sichtbaren Räumen und nur bei einer Änderung", () => {
  const levels = { glut: 1, "glut-stark": 0, mond: 0 }, light = new SpotLight(0xffffff, 10), sets: [string, number][] = [];
  light.name = "decke";
  let seen = true;
  const made = createLevels(VALUES, drivesWith(levels), { lights: [light], mixer: { set: (l, w) => { sets.push([l, w]); } }, layers: ["grund", "ruhe", "glut", "nacht"], shown: () => seen });
  made.update(0, true);
  assert.deepEqual(sets.splice(0), [["ruhe", 1], ["glut", 1], ["nacht", 0]]);
  for (let i = 0; i < 60; i++) made.update(1 / 60);
  assert.equal(sets.length, 0, "nichts ändert sich, nichts wird gemischt");
  for (let i = 0; i < 60; i++) { levels.mond = i / 59; made.update(1 / 60); }
  assert.ok(sets.length > 40 && sets.length <= 62, `${sets.length} Werte für zwei Schichten in einer Sekunde`);
  assert.ok(Math.abs(light.intensity - 3.5) < 0.1);
  seen = false; levels.glut = 0; sets.length = 0; made.update(1);
  assert.equal(sets.length, 0, "nebenan ist niemand");
});

test("FA-E-34: Kennt eine ältere Lichtdatei eine Schicht noch nicht, bleibt das Spiel stehen, wie es ist", () => {
  const sets: string[] = [];
  createLevels(VALUES, drivesWith({}), { lights: [], mixer: { set: (l) => { sets.push(l); } }, layers: ["grund", "ruhe"], shown: () => true }).update(0, true);
  assert.deepEqual(sets, ["ruhe"]);
});

test("FA-E-34: Zwei Lampen aus derselben Öffnung teilen sich einen Platz: Farbe und Stärke addieren sich", () => {
  const look = { ambient: { sky: "#ffffff", ground: "#ffffff", intensity: 1 }, environment: { from: [0, 0, 0] as [number, number, number], intensity: 1 }, picture: { exposure: 1, bloom: 0, godrays: 1, haze: "#ffffff", vignette: 0, occlusion: 1 } };
  const sonne = { type: "sun" as const, position: [1, 9, 1] as [number, number, number], target: [0, 0, 0] as [number, number, number], color: "#ff0000", intensity: 20, shadow: "static" as const, layer: "tag" }, mond = { type: "sun" as const, with: "sonne", color: "#0000ff", intensity: 10, layer: "nacht" };
  const values = roomLight("r", { look, lights: joinLamps("r", { sonne, mond }) }), host = values.lights[0]!, color = new Color();
  assert.deepEqual([values.lights[1]!.position, values.lights[1]!.target], [host.position, host.target], "steht für die Lichtdatei am selben Ort");
  assert.deepEqual([roomLamps(values, true), figureLamps(values, true), roomLamps(values, false)].map((l) => l.map((s) => s.name)), [["sonne"], ["sonne"], ["sonne"]], "der Mond braucht keinen Platz");
  assert.equal(sharedLight(values, drivesWith({ mond: 0 }), host, color), 20); assert.deepEqual(color.toArray(), [1, 0, 0]);
  assert.equal(sharedLight(values, drivesWith({ sonne: 0 }), host, color), 10); assert.deepEqual(color.toArray(), [0, 0, 1]);
  assert.equal(sharedLight(values, drivesWith({ sonne: 0.5 }), host, color), 20); assert.deepEqual(color.toArray(), [0.5, 0, 0.5]);
  assert.equal(sharedLight(values, drivesWith({ sonne: 0, mond: 0 }), host, color), 0);
  // Figuren: Der Mond scheint auch auf sie, außer er gilt nur dem Raum.
  const inside = roomLight("r", { look, lights: joinLamps("r", { sonne, mond: { ...mond, roomOnly: true } }) }), night = drivesWith({ sonne: 0 });
  assert.deepEqual([sharedLight(values, night, host, color, undefined, true), sharedLight(inside, night, inside.lights[0]!, color, undefined, true)], [10, 0]);
  assert.throws(() => joinLamps("r", { sonne, mond: { ...mond, with: "stern" } }), /light\.with-unknown: Lampe „mond“ in „r“/);
});

test("FA-E-34: Die Lampe aus `look.dim` meldet, wie weit es Nacht ist", () => {
  const seen: number[] = [];
  createLevels(VALUES, drivesWith({ mond: 0.4 }), { lights: [], shown: () => true, night: (v) => seen.push(v) }).update(0, true);
  assert.deepEqual(seen, [0.4]);
});

test("FA-E-34: Der Verfolger löst das Saallicht auf demselben Platz ab: Erst ist die eine Lampe aus, dann wandert der Platz, dann geht die andere an", () => {
  const values = { ...WERKSTATT, lights: [spec("saal", { shadow: true, layer: "saal" }), spec("spot", { layer: "spot", intensity: 40, seat: "saal" } as Partial<LightSpec>)] }, levels: Record<string, number> = { saal: 1, spot: 0 }, light = new SpotLight(0xffffff, 10), moves: string[] = [];
  light.name = "saal";
  const made = createLevels(values, drivesWith(levels), { lights: [light], shown: () => true, seat: (host, before, now) => { moves.push(`${host}: ${before} > ${now.name}`); assert.equal(lampLevel(values, drivesWith(levels), values.lights.find((l) => l.name === before)!), 0, "die alte Lampe ist aus, wenn der Platz wandert"); } });
  const at = (level: number) => { levels.spot = level; made.update(0, true); return light.intensity; };
  assert.equal(at(0), 10); assert.ok(at(0.1) > 4.9 && at(0.1) < 5.1); assert.equal(at(0.2), 0); assert.deepEqual(moves, []);
  assert.ok(at(0.6) > 19 && at(0.6) < 21); assert.equal(at(1), 40); assert.deepEqual(moves, ["saal: saal > spot"]);
  assert.equal(at(0.2), 0); assert.equal(at(0), 10); assert.deepEqual(moves, ["saal: saal > spot", "saal: spot > saal"]);
  assert.deepEqual(roomLamps(values, true).map((l) => l.name), ["saal"], "keine zweite Schattenkarte");
  const shared = { type: "spot" as const, position: [0, 3, 0] as [number, number, number], target: [0, 0, 0] as [number, number, number], color: "#ffffff", intensity: 1, layer: "a" }, saal = { ...shared, shadow: "static" as const };
  assert.ok(joinLamps("r", { saal, spot: { ...shared, seat: "saal" } }));
  assert.throws(() => joinLamps("r", { saal, spot: { ...shared, seat: "stern" } }), /light\.seat-unknown: Lampe „spot“ in „r“/);
  assert.throws(() => joinLamps("r", { saal, spot: { ...shared, seat: "saal" }, zwei: { ...shared, seat: "saal" } }), /light\.seat-unknown/, "nur eine Lampe löst eine andere ab");
});
