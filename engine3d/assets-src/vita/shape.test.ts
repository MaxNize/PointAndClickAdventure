import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { figureSchema } from "../../src/world/characterRig.ts";
import { FIGURE_LIMITS, limitFor } from "../kit/figur/limits.ts";
import { readSource } from "./source.ts";
import { FINGERS } from "../kit/import/poseStage.ts";
import { demoClips } from "./clips.ts";
import { BALL, FLASK, NECK } from "./flask.ts";
import { holdOf, reachOf } from "../kit/figur/grip.ts";
import { growHair } from "./hair.ts";
import { shapeHands } from "../kit/figur/hand.ts";
import { DENSITY } from "./detail.ts";
import { partsOf, shapeVita, trianglesOf } from "./shape.ts";
import { regrip } from "./regrip.ts";
import { sewSkirt } from "./skirt.ts";
import { split } from "../kit/figur/relief.ts";
import { sculpted } from "./sculpt.ts";
import { strayed } from "../kit/figur/tint.ts";

const source = await readSource(), old = source.parts.get("haar")!, hair = growHair(old);
const span = (a: Float32Array, k: number) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < a.length; i += 3) { lo = Math.min(lo, a[i]!); hi = Math.max(hi, a[i]!); } return [lo, hi] as const; };

test("FA-E-35: Vitas neues Haar behält Breite, Tiefe und Länge des Bobs (12 mm)", () => {
  for (const k of [0, 2]) span(hair.position, k).forEach((v, i) => assert.ok(Math.abs(v - span(old.position, k)[i]!) < 0.012, `Achse ${k}: ${v} statt ${span(old.position, k)[i]}`));
  assert.ok(Math.abs(span(hair.position, 1)[0] - span(old.position, 1)[0]) < 0.012);
});

test("FA-E-35: Haar bringt Faserrichtung, zweite UV und ganze Gewichte mit", () => {
  const count = hair.position.length / 3;
  assert.equal(hair.along!.length, count * 4); assert.equal(hair.second!.length, count * 2);
  for (let i = 0; i < count; i += 7) {
    assert.ok(Math.abs(Math.hypot(...hair.along!.subarray(i * 4, i * 4 + 3)) - 1) < 1e-3);
    assert.ok(Math.abs(hair.weight.subarray(i * 4, i * 4 + 4).reduce((s, w) => s + w, 0) - 1) < 1e-3);
  }
});

test("FA-E-35: Falten bleiben unter 9 mm und lassen Gesicht und Hände unberührt", () => {
  const parts = sculpted(source), fine = split(source.parts.get("bluse")!), blouse = parts.get("bluse")!;
  let most = 0;
  for (let i = 0; i < fine.position.length; i += 3) most = Math.max(most, Math.hypot(...[0, 1, 2].map((k) => fine.position[i + k]! - blouse.position[i + k]!)));
  assert.ok(most > 0.003 && most < 0.009, `${(most * 1000).toFixed(1)} mm`);
  for (const name of ["gesicht", "haut"] as const) assert.equal(parts.get(name), source.parts.get(name));
});

test("FA-E-35: Die Finger liegen am Kolben an und ragen nicht hinein, am Hals wie am Bauch", () => {
  for (const { pose, wish } of [NECK, BALL]) {
    const thing = FLASK(pose), hold = holdOf(thing, wish);
    for (const f of FINGERS) {
      const gaps = reachOf(f, hold[f]).map(({ at, r }) => (thing(at) - r) * 1000);
      assert.ok(Math.min(...gaps) > -0.6, `${f} steckt ${-Math.min(...gaps)} mm im Glas`);
      if ((wish.touch[f] ?? 0) >= 1) assert.ok(Math.min(...gaps.slice(4)) < 1, `${f} bleibt ${Math.min(...gaps.slice(4))} mm davor`);
    }
  }
});

test("FA-E-35: Jeder Clip hält den Kolben mit denselben zwei Griffen, im Stand ruhen die Finger", () => {
  const before = demoClips(source), clips = regrip(source, before);
  assert.deepEqual(clips.map((c) => [c.name, c.duration]), before.map((c) => [c.name, c.duration]));
  for (const c of clips) assert.equal(c.tracks.filter((t) => /_r_\d\.quaternion$/.test(t.name)).length, 15, c.name);
  assert.equal(clips.find((c) => c.name === "idle")!.tracks.find((t) => t.name === "index_r_1.quaternion")!.times.length, 2);
});

test("FA-E-35: Gewichte der Hände sind ganz, jede Hand gehört nur ihrer Seite", () => {
  const { position, joint, weight } = shapeHands(source, source.parts.get("haut")!), names = source.bones.map((b) => b.name);
  for (let v = 0; v < position.length / 3; v += 5) for (let k = 0; k < 4; k++) {
    if (k === 0) assert.ok(Math.abs(weight.subarray(v * 4, v * 4 + 4).reduce((s, w) => s + w, 0) - 1) < 1e-3);
    if (weight[v * 4 + k]! > 0) assert.match(names[joint[v * 4 + k]!]!, position[v * 3]! > 0 ? /_r/ : /_l/);
  }
});

test("FA-E-35: Am Rock drängt sich das Gewebe nirgends (alte Naht vorn)", () => {
  const skirt = sewSkirt(source.parts.get("rock")!, source.parts.get("rock-hell")!), worst = ({ position, uv, index }: (typeof skirt)["rock"]) => {
    let most = 0;
    for (let t = 0; t < index.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
      const i = index[t + a]!, j = index[t + b]!, way = Math.hypot(...[0, 1, 2].map((k) => position[i * 3 + k]! - position[j * 3 + k]!));
      if (way > 0.002) most = Math.max(most, Math.hypot(uv[i * 2]! - uv[j * 2]!, uv[i * 2 + 1]! - uv[j * 2 + 1]!) / way);
    }
    return most;
  };
  assert.ok(worst(skirt.rock) < 4, `${worst(skirt.rock)}`);
  assert.ok(worst(source.parts.get("rock")!) > 10, "Die Messung sieht den Fehler der Vorlage");
});

test("FA-E-35: Die neue Beinform lässt Sohle und Rocklänge, wo sie waren, und legt den Fuß nicht tiefer", () => {
  const parts = sculpted(source);
  for (const name of ["leder-dunkel", "stiefel", "strumpf"] as const) {
    const [low, high] = span(parts.get(name)!.position, 1), [was, top] = span(source.parts.get(name)!.position, 1);
    assert.ok(low > was - 0.001 && Math.abs(high - top) < 0.004, `${name}: ${low} bis ${high} statt ${was} bis ${top}`);
  }
});

const NORMAL = await shapeVita(source, "normal");
test("FA-E-35, FA-E-44: Vita bleibt unter der Grenze ihrer Rolle, alles eingerechnet", async () => {
  const count = trianglesOf(NORMAL);
  const { role } = figureSchema.parse(JSON.parse(fs.readFileSync(new URL("../../world3d/figuren/vita.json", import.meta.url), "utf8")));
  for (const detail of ["normal", "fein"] as const) assert.equal(DENSITY[detail].triangles, limitFor(role, detail), "Bau und Angaben nennen dieselbe Rolle");
  assert.ok(count <= DENSITY.normal.triangles, `${count} Dreiecke`);
});

test("FA-E-44: Über der Grenze bricht auch Vitas Bau ab (figure.triangles)", async () => {
  const limits = FIGURE_LIMITS.spielfigur as { normal: number }, most = limits.normal;
  try { limits.normal = 100_000; await assert.rejects(shapeVita(source, "normal"), /figure\.triangles: [\d.]+ Dreiecke, als Spielfigur sind 100\.000 erlaubt \(Vita, normal\)/); } finally { limits.normal = most; }
});

test("FA-E-35: Die feine Fassung hat dieselben Teile und denselben Umriss, nur mehr Dreiecke", () => {
  const normal = partsOf(source, DENSITY.normal), fine = partsOf(source, DENSITY.fein);
  assert.deepEqual([...normal.keys()], [...fine.keys()]);
  for (const [name, part] of normal) {
    const other = fine.get(name)!; assert.ok(other.index.length >= part.index.length, name);
    // Der verdeckte Ansatz der unteren Rocklagen fehlt in der normalen Fassung, deshalb zählt in der Höhe nur die Unterkante
    for (const k of [0, 1, 2]) span(part.position, k).forEach((v, i) => { if (k !== 1 || i === 0) assert.ok(Math.abs(v - span(other.position, k)[i]!) < 0.003, `${name}, Achse ${k}: ${v} statt ${span(other.position, k)[i]}`); });
  }
});

test("FA-E-35: Vitas gemalte Pupillen und Irisränder bleiben beim Vereinfachen sauber", () => {
  const { part, index, keep } = NORMAL.nets.flatMap(({ slims }) => slims).find((s) => s.part.name === "auge")!;
  assert.ok(index.length < part.index.length, "gekürzt");
  const wrong = strayed(part, index.map((v) => keep[v]!));
  assert.ok(wrong < 0.005, `${(wrong * 100).toFixed(1)} % der Fläche in falscher Farbe`);
});
