// Iuvares Hand bleibt in jeder Bewegung in der Kitteltasche: Das Tuch liegt überall vor ihr, der Rand vor dem Handgelenk, und kein Schwung der
// Schoßketten zieht die Tasche von der Hand weg.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { withSmile } from "../kit/figur/smile.ts";
import { bend } from "../kit/import/bend.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { occlusion } from "../kit/import/occlusion.ts";
import { poser } from "../kit/import/pose.ts";
import type { SourcePart } from "../kit/import/read.ts";
import { only } from "./cloth.ts";
import { freshParts } from "./parts.ts";
import { RIM, TALL } from "./pocket.ts";
import { withPocketHand } from "./pockethand.ts";
import { pocketLight } from "./pocketlight.ts";
import { SEEN, wholeHands } from "./sculpt.ts";

const { delivery, changes } = readAdopted("iuvare-sal-professor-alchemie", new URL("./", import.meta.url));
const before = withSmile((await planFigure(delivery, changes)).source), source = withPocketHand(before), parts = freshParts(source), pose = poser(source), CLIPS = ["idle", "talk", "walk", "winken", "reach", "daumen-hoch"];
const bone = (name: string) => source.bones.findIndex((b) => b.name === name), HIPS = bone("hips"), left = (part: SourcePart) => only(part, (x) => x < 0), material = new MeshBasicMaterial({ side: DoubleSide });
const hand = left(wholeHands(source)), pocket = only(parts.get("tasche")!, (x, y) => x < 0 && y < RIM + 0.01), low = RIM - TALL;

/** Punkte eines Teils im Raum der Hüfte, in ihrer Ruhelage */
function placed(part: SourcePart, clip: string, at: number): Vector3[] {
  const moved = pose({ clip, at }), back = new Matrix4().fromArray(Array.from(moved.subarray(HIPS * 16, HIPS * 16 + 16))).invert(), points = bend(part, moved);
  return Array.from({ length: points.length / 3 }, (_, i) => new Vector3().fromArray(points, i * 3).applyMatrix4(back));
}

test("FA-E-35: Iuvares Hand steckt in jeder Bewegung bis zum Handgelenk in der Tasche, das Tuch liegt vor ihr", () => {
  for (const clip of CLIPS) for (let i = 0; i <= 6; i++) {
    const shape = new BufferGeometry(), ray = new Raycaster(), points = placed(hand, clip, i / 6), when = `${clip} bei ${i}/6`;
    shape.setAttribute("position", new BufferAttribute(Float32Array.from(placed(pocket, clip, i / 6).flatMap((p) => p.toArray())), 3)); shape.setIndex([...pocket.index]);
    const cloth = new Mesh(shape, material);
    assert.ok(Math.max(...points.map((p) => p.y)) > RIM, `${when}: Das Handgelenk schaut oben heraus`);
    assert.ok(Math.min(...points.map((p) => p.y)) > low + 0.01, `${when}: Die Finger stoßen unten durch`);
    let near = Infinity;
    points.forEach((p, k) => {
      if (k % 23 || p.y > RIM - 0.016) return;
      ray.set(p, new Vector3(p.x, 0, 0).normalize());
      const hits = ray.intersectObject(cloth);
      assert.ok(hits.length, `${when}: Kein Tuch vor der Hand bei ${p.toArray().map((v) => v.toFixed(3)).join(" ")}`);
      near = Math.min(near, hits.at(-1)!.distance);
    });
    assert.ok(near > 0.002, `${when}: Nur ${(near * 1000).toFixed(1)} mm bis zur Außenseite`);
  }
});

test("FA-E-35: Tasche und Tuch um Iuvares Hand hängen an der Hüfte wie die Hand, nicht an den Schoßketten", () => {
  for (const name of ["tasche", "mantel"]) {
    const { position, joint, weight } = parts.get(name)!;
    let seen = 0;
    for (let i = 0; i < position.length / 3; i++) {
      const [x, y, z] = [position[i * 3]!, position[i * 3 + 1]!, position[i * 3 + 2]!];
      if (x > -0.1 || y < 0.89 || y > RIM || Math.abs(z - 0.01) > 0.05) continue;
      const share = [0, 1, 2, 3].reduce((s, k) => s + (joint[i * 4 + k] === HIPS ? weight[i * 4 + k]! : 0), 0);
      seen++; assert.ok(share > 0.95, `${name} bei ${x.toFixed(3)} ${y.toFixed(3)} ${z.toFixed(3)}: ${share.toFixed(2)}`);
    }
    assert.ok(seen > 100, `${name}: ${seen} Punkte`);
  }
});

test("FA-E-35: Die Taschenhand ändert nur den einen Arm, kein Clip wird länger oder kürzer", () => {
  assert.deepEqual(source.clips.map((c) => [c.name, c.duration]), before.clips.map((c) => [c.name, c.duration]));
  source.clips.forEach((clip, i) => clip.tracks.forEach((track, k) => { if (!/^(upperarm|forearm|hand)_l\.quaternion$/.test(track.name)) assert.deepEqual(track.values, before.clips[i]!.tracks[k]!.values, `${clip.name} ${track.name}`); }));
});

test("FA-E-35: Von der Taschenhand fehlt nur, was unter dem Rand steckt", () => assert.ok(source.bones[bone("hand_l")]!.getWorldPosition(new Vector3()).y - SEEN < RIM - 0.02));

test("FA-E-35: Hinten am Oberarm der Taschenseite hat Iuvares Ärmel keinen dunklen Fleck, dicht am Körper bleibt er dunkel", () => {
  const part = parts.get("aermel")!, own = { part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i).filter((i) => part.position[i * 3]! < 0) }, free = new Set<string>();
  const hanging = occlusion({ parts }, free)(own), standing = pocketLight(source, parts, free)(own, hanging), stand = pose({ clip: "idle", at: 0 }), at = bend(part, stand), facing = bend(part, stand, true);
  const darkest = (light: Float32Array, test: (x: number, y: number, back: number) => boolean) => Math.min(...Array.from(own.keep, (v, i) => (test(at[v * 3]!, at[v * 3 + 1]!, -facing[v * 3 + 2]!) ? light[i]! : 1)));
  const behind = (x: number, y: number, back: number) => back > 0.6 && x < -0.15 && y > 1.24 && y < 1.34;
  assert.ok(darkest(standing, behind) > 0.8, `hinten am Oberarm nur ${darkest(standing, behind).toFixed(2)}`);
  assert.ok(darkest(hanging, behind) < 0.3, "Gegenprobe: In der Ruheform liegt die Stelle im Dunkeln");
  assert.ok(darkest(standing, (x, y) => x > -0.13 && y < 1.3) < 0.5, "Innen am Körper bleibt es dunkel");
});
