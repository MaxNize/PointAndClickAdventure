// Clip `auf`: Der Raffhalter liegt immer außen um den Stoff, und an beiden Enden steht alles still, damit das Öffnen auch
// rückwärts stimmt.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AnimationMixer, Vector3, type SkinnedMesh } from "three";
import { layout } from "../kit/drape.ts";
import { createKit } from "../kit/index.ts";
import { half, loop, openClip, sample, SECONDS, SIDES } from "./stoff.ts";
import { withPull } from "./zug.ts";

const { kit } = createKit("vorhang"), clip = withPull(openClip(kit));
const at = (name: string, t: number) => {
  const track = clip.tracks.find((k) => k.name === name);
  assert.ok(track, `Spur ${name} fehlt`);
  return sample(track, t);
};

test("FA-E-32: Raffhalter: zu verborgen, dann um den Stoff, offen in Ruhelage", () => {
  for (const spec of SIDES) {
    const wide = (t: number) => Math.abs(at(`${spec.name}_2_${layout(spec).last}.position`, t)[0] - spec.fixed), scale = (t: number) => at(`${loop(spec)}.scale`, t)[0], reach = spec.tie!.width * 1.07;
    assert.ok(scale(0) < 0.01, "bei geschlossenem Vorhang ist er weg");
    assert.ok(Math.abs(scale(SECONDS) - 1) < 1e-3, "offen sitzt er wie gebaut");
    for (let t = SECONDS - 0.6; t <= SECONDS; t += 0.05) {
      const gap = scale(t) * reach - wide(t);
      assert.ok(gap > 0 && gap < 0.16, `${spec.name} bei ${t.toFixed(2)} s: Raffhalter ${(gap * 100).toFixed(1)} cm außerhalb der Stoffkante`);
    }
  }
});

test("FA-E-32: Clip steht am Anfang und am Ende still", () => {
  for (const track of clip.tracks) for (const [a, b, limit] of [[0, 0.02, 0.002], [SECONDS - 0.02, SECONDS, 0.0008]]) {
    const p = at(track.name, a), q = at(track.name, b), far = Math.max(...p.map((v, i) => Math.abs(v - q[i])));
    assert.ok(far < limit, `${track.name} springt ${(far * 1000).toFixed(1)} mm zwischen ${a} und ${b} s`);
  }
});

test("FA-E-32: Der Stoff bleibt im ganzen Clip im Portal: 4,2 m breit, 16,5 cm nach hinten, 14 cm nach vorn", () => {
  const root = kit.group(...SIDES.map((spec) => half(kit, spec))), cloth = new AnimationMixer(root), action = cloth.clipAction(kit.curtainClip("auf", SECONDS, SIDES)), v = new Vector3();
  action.play();
  for (let t = 0; t < SECONDS; t += 0.15) {
    action.time = t; cloth.update(0); root.updateMatrixWorld(true);
    root.traverse((o) => {
      const mesh = o as SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, v);
        const free = Math.abs(v.x) < 2.094 && (v.y > 3.5 ? v.z > -0.09 && v.z < 0.03 : v.z > -0.167 && v.z < 0.14);
        assert.ok(free, `bei ${t.toFixed(2)} s steht der Stoff bei ${v.toArray().map((c) => c.toFixed(3)).join(" / ")}`);
      }
    });
  }
});
