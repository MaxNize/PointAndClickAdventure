// Kessel im Lehrsaal: Die Blasen gehen im Takt, den Vita in raetsel-r03-ruehren hört, der Sud bleibt im Topf, und alles auf dem
// Vorführtisch steht auf seiner Platte.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { TOP, SIZE } from "../vorfuehrtisch/top.ts";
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

test("FA-E-40: Vorführtisch: Gefäße mit Hotspot stehen auf der Platte, nicht darin und nicht daneben", () => {
  const { assets } = read("base.json") as { assets: { id: string; at: [number, number]; elevation?: number }[] };
  const [cx, cz] = assets.find((a) => a.id === "vorfuehrtisch")!.at, ids = ["klaerwasser", "bindeleim", "leuchtstein", "r02-schale", "r02-spaene", "r02-notizen", "r03-glas"];
  for (const a of assets.filter(({ id }) => ids.includes(id))) {
    assert.ok(a.elevation! - TOP >= 0.0005 && a.elevation! - TOP < 0.002, `${a.id} schwebt oder steckt in der Platte`);
    assert.ok(Math.abs(a.at[0] - cx) / 200 < SIZE[0] / 2 - 0.05 && Math.abs(a.at[1] - cz) / 200 < SIZE[1] / 2 - 0.05, `${a.id} steht über der Kante`);
  }
  assert.equal(assets.filter(({ id }) => ids.includes(id)).length, ids.length);
});
