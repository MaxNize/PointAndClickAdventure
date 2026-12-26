// Kessel im Lehrsaal: Die Blasen gehen im Takt, den Vita in raetsel-r03-ruehren hört, der Sud bleibt im Topf, und alles auf dem
// Vorführtisch steht auf seiner Platte.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { type BufferGeometry, PerspectiveCamera, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { TOP, SIZE } from "../vorfuehrtisch/top.ts";
import { skin, SKIN } from "./haut.ts";
import { BUBBLES, SKIRT } from "./index.ts";
import { LEVEL, RIM } from "./pot.ts";

const read = (file: string) => JSON.parse(fs.readFileSync(new URL(`../../kapitel1/world3d/lehrsaal/${file}`, import.meta.url), "utf8"));
type Key = [number, number, string?];
const { motions, phases } = read("vorfuehrung.json") as { motions: Record<string, { keys: Key[] }>; phases: Record<string, { rpm: number }> };
const height = (keys: Key[], t: number): number => { const i = Math.max(1, keys.findIndex(([at]) => at >= t)), [a, u] = keys[i - 1]!, [b, v] = keys[i]!; return u + ((v - u) * (t - a)) / (b - a); };

test("FA-E-40: Kessel: Blubb, blubb, Pause. Zwei Blasen steigen nacheinander, danach ist der Sud ruhig", () => {
  const top = (n: number) => { const { keys } = motions[`kesselblase-${n}`]!; return keys.toSorted((a, b) => b[1] - a[1])[0]![0]; };
  assert.ok(top(2) - top(1) > 0.15, "Die zweite Blase kommt erkennbar nach der ersten");
  for (let t = 0.75; t < 1; t += 0.01) for (const [i, [, , r]] of BUBBLES.entries()) assert.ok(height(motions[`kesselblase-${i + 1}`]!.keys, t) + r * 0.86 < 0.004, `Blase ${i + 1} stört die Pause bei ${t.toFixed(2)}`);
  for (const i of BUBBLES.keys()) assert.ok(Math.max(...motions[`kesselblase-${i + 1}`]!.keys.map(([, y]) => y)) < SKIRT - 0.01, `Blase ${i + 1} löst sich vom Sud, man sieht darunter`);
  assert.equal(60 / phases["kessel-brodeln"]!.rpm, 4, "Ein Takt dauert vier Sekunden");
});

test("FA-E-40: Kessel: Der Sud steht unter dem Rand, und keine Blase ragt durch die Wand", () => {
  const { liquids } = read("effekte.json") as { liquids: Record<string, { fill: number }> }, level = 0.466 + liquids["kessel"]!.fill * (0.99 - 0.466);
  assert.ok(Math.abs(level - LEVEL) < 0.006, `Oberfläche bei ${level.toFixed(3)} statt ${LEVEL}`);
  assert.ok(level < RIM.y - 0.03);
  for (const [x, z, r] of BUBBLES) assert.ok(Math.hypot(x, z) + r * 1.6 < 0.3, `Blase bei ${x}, ${z} stößt an`);
});

test("FA-E-40: Kessel: Die Haut deckt den Sud lückenlos, und in keiner Kamera spiegelt sich die Sonne darin als Fläche", () => {
  const { brew, streaks } = skin(createKit("kessel-dreibein").kit), up = (g: BufferGeometry, name: string, i: number) => new Vector3().fromBufferAttribute(g.getAttribute(name), i);
  const area = [brew, streaks].map((g) => { let sum = 0; for (let i = 0; i < g.index!.count; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => up(g, "position", g.index!.getX(i + k))) as [Vector3, Vector3, Vector3], n = b.sub(a).cross(c.sub(a)); assert.ok(n.y >= 0, "Ein Dreieck zeigt nach unten"); sum += n.y / 2; } return sum / (Math.PI * SKIN.r ** 2); });
  assert.ok(Math.abs(area[0]! + area[1]! - 1) < 0.01 && area[1]! > 0.08 && area[1]! < 0.4, `Haut ${area[0]!.toFixed(2)}, Schlieren ${area[1]!.toFixed(2)} der Fläche`);
  type Spot = { position: number[]; target: number[]; fov: number };
  const { lights } = read("lights.json") as { lights: Record<string, { position: number[]; target: number[] }> }, sun = new Vector3(...lights["sonne"]!.position).sub(new Vector3(...lights["sonne"]!.target)).normalize();
  const world = read("base.json") as { cameras: Record<string, Spot>; assets: { id: string; at: [number, number]; rotationY?: number }[] }, pot = world.assets.find((a) => a.id === "kessel-dreibein")!, scenes = (read("szenen.json") as { scenes: Record<string, { shots: { path: Spot[] | string }[] }> }).scenes;
  assert.equal(pot.rotationY ?? 0, 0, "Der Kessel ist gedreht, dann stimmt die Richtung der Normalen nicht");
  const cameras = [world, read("cameras.json"), read("woche2.json")].flatMap((f) => Object.entries((f as typeof world).cameras)).concat(Object.entries(scenes).flatMap(([name, s]) => s.shots.flatMap(({ path }) => (typeof path === "string" ? [] : path.map((p): [string, Spot] => [name, p])))));
  assert.ok(cameras.length > 40);
  const middle = new Vector3(pot.at[0] / 200, SKIN.y, pot.at[1] / 200);
  const eye = new PerspectiveCamera(34, 16 / 9, 0.1, 60), watching = cameras.filter(([, { position, target, fov }]) => {
    eye.fov = fov; eye.position.set(...(position as [number, number, number])); eye.lookAt(...(target as [number, number, number])); eye.updateProjectionMatrix(); eye.updateMatrixWorld(true);
    const at = middle.clone().project(eye);
    return at.z < 1 && Math.abs(at.x) < 1.1 && Math.abs(at.y) < 1.1;
  });
  assert.ok(watching.length > 15 && watching.some(([name]) => name === "standard"));
  for (const [name, { position }] of watching) {
    let hit = 0;
    const count = brew.getAttribute("position").count;
    for (let i = 0; i < count; i++) { const p = up(brew, "position", i).setY(0).add(middle), half = new Vector3(...position).sub(p).normalize().add(sun).normalize(); if (half.angleTo(up(brew, "normal", i)) < 0.26) hit++; }
    assert.ok(hit / count < 0.03, `${name}: ${((hit / count) * 100).toFixed(0)} % des Suds spiegeln die Sonne`);
  }
});

test("FA-E-40: Vorführtisch: Gefäße mit Hotspot stehen auf der Platte, nicht darin und nicht daneben", () => {
  const { assets } = read("base.json") as { assets: { id: string; at: [number, number]; elevation?: number }[] };
  const [cx, cz] = assets.find((a) => a.id === "vorfuehrtisch")!.at, ids = ["klaerwasser", "bindeleim", "leuchtstein", "r02-schale", "r02-spaene", "r02-notizen", "r03-glas"];
  for (const a of assets.filter(({ id }) => ids.includes(id))) {
    assert.ok(a.elevation! - TOP >= 0.0005 && a.elevation! - TOP < 0.002, `${a.id} schwebt oder steckt in der Platte`);
    assert.ok(Math.abs(a.at[0] - cx) / 200 < SIZE[0] / 2 - 0.05 && Math.abs(a.at[1] - cz) / 200 < SIZE[1] / 2 - 0.05, `${a.id} steht über der Kante`);
  }
  assert.equal(assets.filter(({ id }) => ids.includes(id)).length, ids.length);
});
