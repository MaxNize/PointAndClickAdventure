// Je Regel für die Lampen eines Raums eine fehlerhafte `lights.json`.
import assert from "node:assert/strict";
import test from "node:test";
import { DepthTexture } from "three/webgpu";
import { texture } from "three/tsl";
import type { ComposedRoom } from "../../world/room3d.ts";
import type { Emitter, Light, Look } from "../../world/schema.ts";
import { rooms, worlds } from "../../world/testWorld.ts";
import { EFFECTS } from "../effects/registry.ts";
import { createShading } from "../effects/shading.ts";
import { lightIssues } from "./lightIssues.ts";
import { FLASHING, lightRooms } from "./rooms.ts";

type File = { look?: Look; lights: Record<string, Light> };
const { look } = worlds.get("werkstatt")! as { look: Look };
const nowhere: Light = { type: "point", color: "#ffffff", intensity: 1, bake: "none" }, lamp: Light = { ...nowhere, position: [1, 2, 3] };
const spot: Light = { ...lamp, type: "spot", target: [0, 0, 0], shadow: "static" };
/** `beside`: Lampen aus einer anderen Datei des Raums, `emitters`: seine Effekte */
const roomOf = ({ look, lights }: File, beside: Record<string, Light> = {}, emitters: Record<string, Emitter> = {}): ComposedRoom => ({
  room: { ...worlds.get("werkstatt")!, look, lights: { ...lights, ...beside }, emitters, gives: { splitter: {} } } as unknown as ComposedRoom["room"],
  origins: new Map([[lights, "lights"], [beside, "kamin"]].flatMap(([some, file]) => Object.keys(some as object).map((n) => [`lights.${n}`, `world3d/probe/${file as string}.json`] as const))),
});
const found = (...file: Parameters<typeof roomOf>) => lightIssues("probe", roomOf(...file));

test("FA-E-34: die eingecheckten Räume sind fehlerfrei", () => {
  for (const [id, room] of rooms) assert.deepEqual(lightIssues(id, room), []);
});

test("FA-E-34: jede falsche Angabe hat ihren Code und nennt die Datei", () => {
  const broken: Record<string, File> = {
    "light.look-missing": { lights: {} },
    "light.position-missing": { look, lights: { spot, kerze: nowhere } },
    "light.dim-unknown": { look: { ...look, dim: { by: "mond", to: 0.5 } }, lights: { spot } },
    "light.with-unknown": { look, lights: { mond: { ...nowhere, with: "sonne", layer: "nacht" } } },
    "light.seat-unknown": { look, lights: { spot: { ...lamp, type: "spot", target: [0, 0, 0], layer: "spot", seat: "saal" } } },
    "light.shadow-unseated": { look, lights: { spot, lampe: { ...spot, bake: "full" } } },
    "light.slots-full": { look, lights: { eins: spot, zwei: spot, drei: spot } },
    "light.shadow-missing": { look, lights: { lampe: lamp } },
    "light.glass-unseated": { look, lights: { spot, zweit: { ...spot, glass: "anchor:glas" } } },
  };
  for (const [code, file] of Object.entries(broken)) {
    const issues = found(file);
    assert.deepEqual(issues.map((i) => i.code).filter((c, i, all) => all.indexOf(c) === i), [code], JSON.stringify(issues));
    for (const i of issues) assert.deepEqual([i.level, i.file, i.message.includes("light.")], ["error", "world3d/probe/lights.json", false]);
  }
  assert.deepEqual(found({ look, lights: { spot } }), []);
});

test("FA-E-34: Buntes Glas gibt es nur an einem Kegel, der das Hauptlicht ist, und sein Bild steht in einem Asset des Raums", () => {
  const glass = { ...spot, glass: "anchor:glas" }, codes = (lights: Record<string, Light>, nodes?: Map<string, string[]>) => lightIssues("probe", roomOf({ look, lights }), nodes).map((i) => [i.level, i.code, i.path]);
  assert.deepEqual(codes({ spot: glass }), []);
  assert.deepEqual(codes({ sonne: { ...glass, type: "sun" } }), [["error", "light.glass-unseated", undefined]], "eine Sonne als Hauptlicht");
  assert.deepEqual(codes({ spot, lampe: { ...lamp, glass: "anchor:glas" } }), [["error", "light.glass-unseated", undefined]], "eine Lampe ohne Schatten");
  assert.deepEqual(codes({ spot, saum: { ...lamp, glass: "anchor:glas", figures: true } }), [["error", "light.glass-unseated", undefined]], "eine Figurenlampe");
  const assets = worlds.get("werkstatt")!.assets.map((a) => a.id), built = (nodes: string[], ids = assets) => new Map(ids.map((id, i) => [id, i ? [] : nodes]));
  assert.deepEqual(codes({ spot: glass }, built(["anchor:glas"])), []);
  assert.deepEqual(codes({ spot: glass }, built(["anchor:glass"])), [["error", "light.glass-unknown", "lights.spot.glass"]]);
  assert.match(lightIssues("probe", roomOf({ look, lights: { spot: glass } }), built(["anchor:glass"]))[0]!.message, /„anchor:glass“/, "nennt den ähnlichsten Knoten");
  assert.deepEqual(codes({ spot: glass }, built([], assets.slice(1))), [["open", "light.glass-unknown", "lights.spot.glass"]], "ein Asset fehlt noch, dort kann er stehen");
  assert.deepEqual(codes({ spot: glass }, new Map([["fremd", ["anchor:glas"]]])), [], "noch nichts gebaut, oder nur Assets anderer Räume");
});

test("FA-E-34: Schatten nur an einer Figurenlampe ist noch kein Hauptlicht", () => {
  assert.ok(found({ look, lights: { saum: { ...spot, figures: true } } }).some((i) => i.code === "light.shadow-missing"));
});

test("FA-E-34: eine Lampe in einer anderen Raumdatei fehlt im Spiel, die Prüfung nennt sie. Nur der Blitz eines Effekts darf dort stehen", () => {
  const file: File = { look, lights: { spot } }, glut = { glut: lamp }, emitter = (effect: Emitter["effect"]) => ({ glut: { node: "emit:glut", effect } as Emitter });
  assert.deepEqual(lightRooms([["probe", roomOf(file, glut)]])[0]!.lights.map((l) => l.name), ["spot"], "das Spiel liest sie nicht");
  for (const emitters of [{}, emitter("embers")]) {
    assert.deepEqual(found(file, glut, emitters).map((i) => [i.level, i.code, i.file, i.path]), [["error", "light.file-wrong", "world3d/probe/kamin.json", "lights.glut"]]);
  }
  assert.deepEqual(found(file, glut, emitter("sparks")), []);
});

test("FA-E-34: Verweise zählen nur, wenn die Lampe in lights.json steht, wie im Spiel", () => {
  const file: File = { look: { ...look, dim: { by: "glut", to: 0.5 } }, lights: { spot } };
  assert.ok(found(file, { glut: lamp }, { glut: { node: "emit:glut", effect: "sparks" } as Emitter }).some((i) => i.code === "light.dim-unknown"));
  assert.throws(() => lightRooms([["probe", roomOf(file, { glut: lamp })]]), /light\.dim-unknown/);
});

test("FA-E-34: FLASHING nennt genau die Effekte mit eigener Lampe", () => {
  const shading = createShading(texture(new DepthTexture(4, 4))), emitters = [...worlds.values()].flatMap((w) => Object.values(w.emitters));
  const lit = Object.entries(EFFECTS).filter(([name, make]) => {
    const emitter = emitters.find((e) => e.effect === name) ?? ({ node: "emit:probe", effect: name } as Emitter);
    const effect = make({ name: "probe", emitter, shading, amount: 1, seed: 1, room: { min: [0, 0, 0], max: [6, 4, 5] }, below: () => 0 });
    effect.dispose();
    return effect.flash ?? effect.lamp;
  });
  assert.deepEqual(lit.map(([name]) => name).sort(), [...FLASHING].sort());
});

test("FA-E-34: ein Fehler ohne Code ist ein Fehler im Programm und bricht ab", () => {
  assert.throws(() => found({ look: {} as Look, lights: { spot } }), /sky|undefined/);
});

test("FA-E-34: Eine getragene Lampe braucht ihre Übergabe und kann nicht das Hauptlicht sein", () => {
  const held: Light = { ...lamp, carried: "splitter" }, codes = (lights: Record<string, Light>) => found({ look, lights }).map(({ code, message }) => [code, message] as const);
  assert.deepEqual(codes({ haupt: spot, schein: held }), []);
  for (const carried of ["spliter", { give: "spliter", ahead: 0.6 }]) {
    const [code, message] = codes({ haupt: spot, schein: { ...held, carried } })[0]!;
    assert.equal(code, "light.carried-unknown");
    assert.match(message, /„spliter“.*„splitter“/);
  }
  assert.deepEqual(codes({ strahl: { ...spot, bake: "none", carried: "splitter" }, haupt: spot }).map(([c]) => c), ["light.shadow-missing"]);
});
