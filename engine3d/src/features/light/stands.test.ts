import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, MathUtils, Vector3 } from "three/webgpu";
import type { Light, Look } from "../../world/schema.ts";
import { createLevels, lampLevel, layerWeights, sharedLight } from "./levels.ts";
import { readLight } from "./shared.ts";
import { standPlace, wayOf } from "./stands.ts";
import type { LightSpec } from "./values.ts";

const look: Look = { ambient: { sky: "#ffffff", ground: "#000000", intensity: 1 }, environment: { from: [0, 1, 0], intensity: 1 }, picture: { exposure: 1, bloom: 0, godrays: 0, haze: "#ffffff", vignette: 0, occlusion: 0 } };
const at = (up: number, side: number): [number, number, number] => { const [a, b] = [up, side].map(MathUtils.degToRad) as [number, number]; return [Math.sin(b) * Math.cos(a) * 9, Math.sin(a) * 9 + 1, -Math.cos(b) * Math.cos(a) * 9]; };
const stand = (up: number, side: number, layer: string, more: Partial<Light> = {}) => ({ type: "sun", position: at(up, side), target: [0, 1, 0], color: "#ff0000", intensity: 30, layer, ...more }) as Light;
const LAMPS: Record<string, Light> = {
  s1: stand(29, 49, "eins", { shadow: "static" }), s2: stand(20, 30, "zwei", { with: "s1" }), s3: stand(11, 14, "drei", { with: "s1" }), s4: stand(3, 8, "vier", { with: "s1" }),
  blau: { type: "sun", with: "s1", color: "#0000ff", intensity: 3, layer: "abend" } as Light,
};
const values = readLight("saal", { look, lights: LAMPS }), host = values.lights[0]!, ORDER = ["s1", "s2", "s3", "s4", "blau"];

/** Spielt Lösungen ab: Zu jeder Zeit (s) ist genau eine Lampe das Ziel, jede geht gleich schnell an und aus. */
function play(changes: readonly [number, string][], seconds: number, see: (t: number, level: { lightLevel: (name: string) => number }) => void): void {
  const now = new Map(ORDER.map((n) => [n, n === changes[0]![1] ? 1 : 0]));
  for (let t = 0; t <= seconds; t += 1 / 30) {
    const goal = changes.filter(([from]) => from <= t).at(-1)![1];
    for (const [n, v] of now) now.set(n, MathUtils.clamp(v + (n === goal ? 1 : -1) / 30 / (goal === "blau" ? 2 : 6), 0, 1));
    see(t, { lightLevel: (name) => now.get(name) ?? 1 });
  }
}
const sun = { position: new Vector3(), target: new Vector3() }, angle = () => MathUtils.radToDeg(wayOf(sun.position.toArray(), sun.target.toArray()).up);

test("FA-E-34: Die Sonne steigt nie und wird nicht dunkler, auch wenn die zweite Lösung nach 3 s kommt und die dritte gleich danach", () => {
  for (const changes of [[[0, "s1"], [1, "s2"], [9, "s3"], [17, "s4"]], [[0, "s1"], [1, "s2"], [4, "s3"], [5, "s4"]]] as [number, string][][]) {
    let last = Infinity;
    play(changes, 26, (t, level) => {
      assert.ok(standPlace(values, level, host, sun, sun.position));
      assert.ok(angle() <= last + 1e-6, `bei ${t.toFixed(1)} s steigt sie von ${last.toFixed(2)}° auf ${angle().toFixed(2)}°`);
      last = angle();
      const sum = values.lights.slice(0, 4).reduce((s, l) => s + lampLevel(values, level, l), 0);
      assert.ok(Math.abs(sum - 1) < 1e-6, `Summe der Stände bei ${t.toFixed(1)} s: ${sum}`);
      assert.ok(Math.abs(sun.position.distanceTo(sun.target) - 9) < 1e-6, "gleicher Abstand, sonst wandert der Raum aus der Schattenkamera");
    });
    assert.ok(Math.abs(last - 3) < 1e-6);
  }
});

test("FA-E-34: Die Dämmerung scheint vom Hauptlicht aus, der Platz springt erst, wenn er dunkel ist, beide scheinen nie zugleich", () => {
  let last = Infinity, end = 0;
  play([[0, "s4"], [1, "blau"]], 6, (t, level) => {
    const four = lampLevel(values, level, values.lights[3] as LightSpec), blue = lampLevel(values, level, values.lights[4] as LightSpec);
    assert.ok(four === 0 || blue === 0, `bei ${t.toFixed(2)} s scheinen beide: ${four}, ${blue}`);
    end = sharedLight(values, level, host, new Color());
    if (!standPlace(values, level, host, sun, sun.position)) return;
    assert.ok(angle() <= last + 1e-6 || (four === 0 && end < 0.1), `springt bei ${t.toFixed(2)} s, obwohl der Platz mit ${end} leuchtet`);
    last = angle();
  });
  assert.ok(Math.abs(last - 29) < 1e-6 && end === 3, `Am Ende scheint nur noch die Dämmerung, vom Ort des Hauptlichts: ${last}, ${end}`);
});

test("FA-E-34: Kommt die Sonne aus der Dämmerung zurück, steht sie im neuen Stand, bevor sie hell wird, ebenso bei halber Dämmerung nach dem Laden", () => {
  let last = NaN;
  play([[0, "blau"], [1, "s4"]], 8, (t, level) => {
    standPlace(values, level, host, sun, sun.position);
    if (values.lights.slice(0, 4).some((l) => lampLevel(values, level, l) > 0)) assert.ok(Math.abs(angle() - 3) < 1e-6, `bei ${t.toFixed(2)} s steht sie ${angle().toFixed(1)}° hoch`);
    last = angle();
  });
  assert.ok(Math.abs(last - 3) < 1e-6);
  const seen: Vector3[] = [], half = createLevels(values, { lightLevel: (name) => ({ s4: 0.8, blau: 0.2 })[name] ?? 0 }, { lights: [], shown: () => true, move: (_, p) => seen.push(p.clone()) });
  half.update(0, true);
  assert.ok(seen.length === 1 && seen[0]!.distanceTo(new Vector3(...values.lights[3]!.position)) < 1e-6);
});

test("FA-E-34: Jeder Stand wiegt seine Schicht der Lichtdatei mit seinem Anteil", () => {
  const level = { lightLevel: (name: string) => ({ s1: 0.5, s2: 0.5, s3: 0, s4: 0, blau: 0 })[name] ?? 1 }, got = layerWeights(values, level);
  assert.deepEqual(["eins", "zwei", "drei", "abend"].map((n) => got.get(n)), [0.5, 0.5, 0, 0]);
});

test("FA-E-34: Die Sonne wandert in jedem Bild ein Stück, auch wenn das Licht nur 30-mal je Sekunde gemischt wird, und steht danach still", () => {
  const now = { s1: 1, s2: 0 } as Record<string, number>, moves: number[] = [], levels = createLevels(values, { lightLevel: (name) => now[name] ?? 0 }, { lights: [], shown: () => true, move: (_, p) => moves.push(p.y) });
  for (let i = 1; i <= 24; i++) { now.s1 = 1 - i / 24; now.s2 = i / 24; levels.update(1 / 120); }
  assert.equal(moves.length, 24);
  assert.ok(moves.every((y, i) => !i || y < moves[i - 1]!) && levels.gliding());
  levels.update(1 / 120);
  assert.ok(moves.length === 24 && !levels.gliding());
});

test("FA-E-34: Teilen sich zwei Stände eine Schicht, bleibt sie auf dem Weg vom einen zum anderen gleich hell", () => {
  const shared = readLight("saal", { look, lights: { ...LAMPS, s4: { ...LAMPS.s4!, layer: "drei" } } });
  for (const part of [0, 0.25, 0.5, 0.9, 1]) {
    const got = layerWeights(shared, { lightLevel: (name) => ({ s3: 1 - part, s4: part })[name] ?? 0 });
    assert.ok(Math.abs(got.get("drei")! - 1) < 1e-6 && got.get("eins") === 0, `bei ${part}: ${got.get("drei")}`);
  }
  assert.equal(layerWeights(shared, { lightLevel: (name) => (name === "blau" ? 1 : 0) }).get("drei"), 0);
});
