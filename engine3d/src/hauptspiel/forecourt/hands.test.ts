// Aufhelllicht der Hände: Es brennt in der Nahaufnahme und sonst nirgends, und es ist nie zu sehen, wie es angeht.
import assert from "node:assert/strict";
import test from "node:test";
import { DirectionalLight, HemisphereLight, SpotLight, Vector3 } from "three/webgpu";
import { GAMES } from "../../../tools/lib/games.mjs";
import { createGlide, poseOf, viewOf } from "../../features/director/scenes/glide.ts";
import { compileShot } from "../../features/director/scenes/track.ts";
import { loadGame } from "../../world/loadGame.ts";
import { lookAt, RIDE } from "../opening/ride.ts";
import { bounceOn, closeness, PLACE } from "./hands.ts";

const { worlds } = loadGame(GAMES.hauptspiel!), yard = worlds.get("vorplatz")!, NEAR = ["cura-box 0", "cura-box 1"];
type Look = { position: readonly number[]; fov: number };
const eye = ({ position: [x, y, z], fov }: Look) => ({ position: new Vector3(x, y, z), fov });
const share = (look: Look) => closeness(eye(look));
const home = () => { const { position, target, fov } = yard.cameras.standard!; return viewOf(position, target, fov); };
const PARTS = ["cura-abschied", "box-geben", "cura-box", "cura-antwort", "gutta-kommt", "gutta-abholung", "erster-schnitt"];
const SHOTS = PARTS.flatMap((part) => yard.scenes[part]!.shots.map((shot, i) => ({ name: `${part} ${i}`, sec: shot.sec, at: compileShot(shot, { world: yard }, home) })));

test("FA-E-41: Die Hände sind nur in der Nahaufnahme aufgehellt, dort ganz", () => {
  for (const { name, at } of SHOTS) for (const t of [0, 5, 60]) assert.equal(share(poseOf(at(t))), NEAR.includes(name) ? 1 : 0, `${name}, ${t} s`);
  for (const [name, camera] of Object.entries(yard.cameras)) assert.equal(share(camera), 0, name);
  for (let t = 0; t <= RIDE.marks.end; t += 0.1) assert.equal(share(lookAt(t)), 0, `Eröffnung, ${t.toFixed(1)} s`);
});

test("FA-E-41: Das Licht kommt und geht mit der Kamera, gleich wie schnell jemand weiterklickt", () => {
  for (const pause of [0.3, 1, 3, 8]) {
    const glide = createGlide(home());
    let before = 0, turns = 0, way = 1, next = 0;
    for (let t = 0; t < SHOTS.length * pause + 12; t += 1 / 60) {
      if (next < SHOTS.length && t >= next * pause) { const { at, sec } = SHOTS[next++]!; glide.go(t, at, sec); }
      const now = share(poseOf(glide.viewAt(t))), move = now - before;
      assert.ok(Math.abs(move) < 0.03, `alle ${pause} s: ${move.toFixed(3)} in einem Bild bei ${t.toFixed(2)} s`);
      if (Math.abs(move) > 1e-4 && Math.sign(move) !== way) { way = -way; turns++; }
      before = now;
    }
    assert.ok(turns <= 1 && before === 0 && next === SHOTS.length, `alle ${pause} s: ${turns}-mal die Richtung gewechselt`);
  }
});

test("FA-E-41: Geliehen wird nur eine dunkle Lampe ohne Schatten, und danach steht jede wieder, wie sie war", () => {
  const cast = new SpotLight(), used = new SpotLight(0xffffff, 3), free = new SpotLight(0x112233, 0, 7, 0.5, 0.1, 1), fill = new DirectionalLight(0x9a6f9a, 0.55), all = [new HemisphereLight(), cast, new DirectionalLight(), used, free];
  cast.castShadow = true; cast.intensity = 0;
  const near = eye(poseOf(SHOTS.find((s) => s.name === NEAR[0])!.at(0))), far = eye(yard.cameras.standard!);
  const stand = () => JSON.stringify([...all, fill].map((l) => [l.position, l.color, l.intensity, (l as SpotLight).target?.position, (l as SpotLight).angle, (l as SpotLight).penumbra, (l as SpotLight).distance, (l as SpotLight).decay])), rest = stand();
  for (const nothing of [bounceOn(far, { visible: true }, all, fill), bounceOn(near, { visible: false }, all, fill), bounceOn(near, undefined, all, fill)]) assert.equal(nothing, undefined);
  assert.equal(stand(), rest);
  const undo = bounceOn(near, { visible: true }, all, fill)!;
  assert.ok(free.intensity > 0 && cast.intensity === 0 && used.intensity === 3);
  assert.ok(free.position.y < PLACE.y - 0.3 && free.position.z > PLACE.z, "das Licht kommt vom Boden vor den Händen");
  undo();
  assert.equal(stand(), rest);
  // Während des Bildes hat ein anderer Raum den Platz übernommen
  const late = bounceOn(near, { visible: true }, all, fill)!;
  free.intensity = 5; free.position.set(1, 2, 3); fill.intensity = 0.4;
  late();
  assert.deepEqual([free.intensity, ...free.position, fill.intensity, ...fill.position], [5, 1, 2, 3, 0.4, 0, 1, 0]);
});
