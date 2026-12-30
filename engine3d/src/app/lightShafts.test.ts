import assert from "node:assert/strict";
import test from "node:test";
import { Group } from "three/webgpu";
import { mainLight } from "../features/light/index.ts";
import { createPaletteSwitch, withPalette } from "../features/light/palette.ts";
import { litRooms, setLitRooms } from "../features/light/rooms.ts";
import { createControls } from "../render/controls.ts";
import type { ShaftSource } from "../render/shafts.ts";
import type { Stage } from "../world/stage.ts";
import { composePalettes, PALETTE_FILE } from "../world/palettes.ts";
import { worlds } from "../world/testWorld.ts";
import { createLightShafts, dustBox } from "./lightShafts.ts";

const room = (id: string, levels: Record<string, number> = {}) => ({ id, world: worlds.get(id)!, group: new Group(), drives: { lightLevel: (name: string) => levels[name] ?? 1 } });

test("FA-E-38: Dunst steht nur im Raum: Der Kasten reicht von Wand zu Wand, vom Boden zur Decke und nicht bis zur Kamera", () => {
  const { min, max } = dustBox(worlds.get("werkstatt")!);
  assert.deepEqual([min.x, min.z, +max.x.toFixed(3), +max.z.toFixed(3)], [0, 0, 9.6, 5.4]);
  assert.equal(max.y, worlds.get("werkstatt")!.frame.height);
  assert.ok(worlds.get("werkstatt")!.cameras.standard!.position[2] > max.z);
});

test("FA-E-38: Lichtbahnen folgen dem aktiven Raum mit seinem Hauptlicht, blenden an der Tür um und fehlen ohne Hauptlicht", () => {
  const controls = createControls(), set: (ShaftSource | undefined)[] = [], stage = { active: room("galerie") };
  const update = createLightShafts(stage as unknown as Stage, { controls, setShafts: (s) => void set.push(s) });
  update(0);
  assert.deepEqual([set, controls.godrayStrength.value], [[undefined], 0]);
  stage.active = room("werkstatt");
  update(0.1);
  assert.equal(set.at(-1)!.lamp, mainLight("werkstatt"));
  assert.equal(controls.godrayStrength.value, 0, "Nichts springt an");
  update(0.25);
  const half = controls.godrayStrength.value;
  update(0.25);
  const full = controls.godrayStrength.value;
  assert.ok(half > 0 && Math.abs(full - 2 * half) < 1e-6);
  stage.active = room("galerie");
  update(0.25);
  assert.deepEqual([set.length, +(controls.godrayStrength.value / full).toFixed(3)], [2, 0.5], "Erst ausblenden, dann wechseln");
  update(0.3);
  assert.deepEqual([set.at(-1), controls.godrayStrength.value], [undefined, 0]);
});

test("FA-E-38: Die Bahn der Werkstatt führt durchs Fenster auf den Lichtfleck: Rückwand, Glas und Boden liegen auf einer Geraden der Sonne", () => {
  let source: ShaftSource | undefined;
  createLightShafts({ active: room("werkstatt") } as unknown as Stage, { controls: createControls(), setShafts: (s) => { source = s; } })(0);
  const { at, width } = source!.opening!, { lamp } = source!, way = lamp.target.position.clone().sub(lamp.position), floor = at.clone().addScaledVector(way, -at.y / way.y);
  assert.ok(at.x - width / 2 > source!.min.x && at.x + width / 2 < source!.max.x && at.y < source!.max.y);
  assert.ok(floor.z > 2 && floor.z < source!.max.z && floor.x > at.x, `Boden bei ${floor.toArray().map((v) => v.toFixed(2))}`);
});

test("FA-E-38: Beginnt das Spiel in der Werkstatt, stehen die Bahnen sofort", () => {
  const controls = createControls();
  createLightShafts({ active: room("werkstatt") } as unknown as Stage, { controls, setShafts() {} })(0);
  assert.ok(controls.godrayStrength.value > 0.5);
});

test("FA-E-38: In der Rotunde wird aus der Bahn der Abendsonne die des Mondes, ohne Licht steht keine", () => {
  const at = (levels: Record<string, number>) => { const controls = createControls(); createLightShafts({ active: room("foyer", levels) } as unknown as Stage, { controls, setShafts() {} })(0); return controls; };
  const day = at({ mond: 0, tornacht: 0 }), night = at({ opaion: 0 }), none = at({ opaion: 0, mond: 0 });
  assert.ok(day.godrayColor.value.r > day.godrayColor.value.b * 2, "abends warm");
  assert.ok(night.godrayColor.value.b > night.godrayColor.value.r * 2, "nachts blau");
  assert.ok(day.godrayStrength.value > 0 && night.godrayStrength.value > 0);
  assert.equal(none.godrayStrength.value, 0);
});

test("FA-E-38: Auf der Bühne gehört die Bahn dem Saallicht, im Stück dem Verfolger, dazwischen niemandem", () => {
  const at = (levels: Record<string, number>) => { const controls = createControls(); createLightShafts({ active: room("buehne", levels) } as unknown as Stage, { controls, setShafts() {} })(0); return controls; };
  const hall = at({ spot: 0 }), play = at({ buehnenlicht: 0 }), between = at({ buehnenlicht: 0, spot: 0.2 });
  assert.ok(hall.godrayStrength.value > 0 && play.godrayStrength.value > 0);
  assert.equal(between.godrayStrength.value, 0);
  assert.notDeepEqual(hall.godrayColor.value.toArray(), play.godrayColor.value.toArray(), "jede Lampe hat ihre Farbe");
});

test("FA-E-34, FA-E-38: Löst keine andere Lampe das Hauptlicht ab, geht der Dunst mit ihm aus", () => {
  const at = (level: number) => { const controls = createControls(); createLightShafts({ active: room("werkstatt", { sonne: level }) } as unknown as Stage, { controls, setShafts() {} })(0); return controls.godrayStrength.value; };
  assert.ok(at(1) > 0);
  assert.deepEqual([at(0.5) / at(1), at(0)], [0.5, 0]);
});

test("FA-E-55: Der Dunst folgt der Farbwelt, ohne dass jemand den Raum wechselt", (t) => {
  const before = litRooms(), rooms = before.map((r) => withPalette(r, "a")), state = { flags: new Set<string>(), inventory: new Map<string, number>() };
  setLitRooms(rooms); t.after(() => setLitRooms(before));
  const plain = (dunst: [string, number]) => ({ sonne: ["#ffffff", 1], himmel: ["#ffffff", 1], nacht: ["#ffffff", 1], schatten: ["#ffffff", 1], dunst, lampe: 1, glas: 1 });
  const palette = createPaletteSwitch(composePalettes({ [PALETTE_FILE]: { schemaVersion: 1, palettes: { a: plain(["#ffffff", 1]), b: plain(["#ffffff", 0.5]) }, rules: [{ palette: "a" }, { palette: "b", when: { flag: "spaeter" } }] } }), rooms, () => state);
  palette.update();
  const controls = createControls(), update = createLightShafts({ active: room("werkstatt") } as unknown as Stage, { controls, setShafts() {} });
  update(0);
  const now = controls.godrayColor.value.toArray();
  state.flags.add("spaeter"); palette.update(); update(0.1);
  assert.ok(Math.max(...now) > 0);
  assert.deepEqual(controls.godrayColor.value.toArray(), now.map((v) => v * 0.5));
});
