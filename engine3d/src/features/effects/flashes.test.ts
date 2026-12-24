import assert from "node:assert/strict";
import test from "node:test";
import { Vector3, type Light, type PointLight } from "three/webgpu";
import type { Stage } from "../../world/stage.ts";
import { createFlashes } from "./flashes.ts";

test("FA-E-36: Entstehen die Effekte neu, bleiben ihre Blitzlichter dieselben. Neue Lampen übersetzten jedes Material neu", () => {
  const lights = new Map<string, readonly Light[]>();
  let changes = 0;
  const flashes = createFlashes({ lights: (g: string) => lights.get(g) ?? [], setLights: (g: string, l: readonly Light[]) => { changes++; lights.set(g, l); } } as unknown as Stage);
  const build = () => [flashes.add("werkstatt", undefined), flashes.add("buehne", undefined)];
  const first = build();
  flashes.update();
  const before = changes;
  first[0]!.position.copy(new Vector3(1, 2, 3));
  first[0]!.intensity = 9;
  flashes.reuse();
  assert.deepEqual(build().map((l, i) => l === first[i]), [true, true]);
  assert.equal(first[0]!.intensity, 0);
  flashes.update();
  assert.equal(changes, before);
  flashes.reuse();
  assert.throws(() => flashes.add("buehne", undefined), /flash\.order/);
});

test("FA-E-36: Ein Blitz je Raum: Leuchten mehrere Effekte zugleich, gilt der hellste, auch auf den Figuren", () => {
  const lights = new Map<string, readonly Light[]>();
  const flashes = createFlashes({ lights: (g: string) => lights.get(g) ?? [], setLights: (g: string, l: readonly Light[]) => { lights.set(g, l); } } as unknown as Stage);
  const near = flashes.add("werkstatt", undefined), far = flashes.add("werkstatt", { type: "point", color: "#ff0000", intensity: 8, range: 3 }), other = flashes.add("foyer", undefined);
  near.position.set(1, 0, 0); far.position.set(0, 2, 0);
  const lamp = (g: string) => { const all = lights.get(g)!.filter((l) => l.name === "blitz"); assert.equal(all.length, 1, g); return all[0] as PointLight; };
  near.intensity = 4; far.intensity = 7; other.intensity = 1;
  flashes.update();
  assert.deepEqual([lamp("werkstatt").intensity, lamp("werkstatt").distance, lamp("werkstatt").color.getHex(), ...lamp("werkstatt").position], [7, 3, 0xff0000, 0, 2, 0]);
  assert.deepEqual([lamp("foyer").intensity, lamp("shared").intensity], [1, 7]);
  far.intensity = 0;
  flashes.update();
  assert.deepEqual([lamp("werkstatt").intensity, ...lamp("werkstatt").position], [4, 1, 0, 0]);
  near.intensity = other.intensity = 0;
  flashes.update();
  assert.deepEqual(["werkstatt", "foyer", "shared"].map((g) => lamp(g).intensity), [0, 0, 0]);
  flashes.dispose();
  assert.deepEqual([...lights.values()].flat(), [], "Was hier dazukam, geht auch wieder");
});
