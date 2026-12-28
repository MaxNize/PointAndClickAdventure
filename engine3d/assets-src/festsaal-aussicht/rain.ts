// Regen vor dem Fenster des Festsaals: drei Vorhänge aus Fäden, jeder mit eigener Zeit. Das Muster wiederholt sich nach `fall`, dann springt der
// Vorhang unsichtbar zurück (wie in `lehrgang-fenster/rain.ts`). Gemalt, wirft keinen Schatten.
import { AnimationClip, Group, Vector3, VectorKeyframeTrack, type Object3D } from "three";
import type { Kit } from "../kit/types.ts";
import { Foliage } from "../kit/tree.ts";

const CURTAINS = [{ z: -1.4, half: 1.9, fall: 5.6, seconds: 0.62, count: 60, wide: 0.0045 }, { z: -3, half: 2.6, fall: 6.4, seconds: 0.78, count: 110, wide: 0.0065 }, { z: -6.5, half: 4.2, fall: 8.6, seconds: 1.15, count: 170, wide: 0.011 }] as const;
const LOW = -0.4, LEAN = 0.05, TONES = [[118, 134, 164], [176, 190, 214]] as const;

export const rain = (kit: Kit): Object3D[] => CURTAINS.map(({ z, half, fall, count, wide }, k) => {
  const random = kit.rng(`faeden-festsaal-${k}`), out = new Foliage(), node = new Group();
  for (let i = 0; i < count; i++) {
    const at = random() * fall, x = (random() * 2 - 1) * half, long = (0.25 + random() * 0.4) * (1 + k * 0.3), t = random(), tone = TONES[0].map((v, c) => v + (TONES[1][c]! - v) * t) as [number, number, number];
    for (const y of [LOW + at, LOW + at + fall]) out.face([new Vector3(x - wide, y, z), new Vector3(x + wide, y, z), new Vector3(x + wide * 0.4 + LEAN * long, y + long, z), new Vector3(x - wide * 0.4 + LEAN * long, y + long, z)], tone, 0, false);
  }
  node.name = `regenfaeden-${k}`;
  node.add(kit.mesh(out.done(), "bild", { castShadow: false }));
  return node;
});
export const rainClips = (): AnimationClip[] => CURTAINS.map(({ fall, seconds }, k) => new AnimationClip(`regenfaeden-${k}`, seconds, [new VectorKeyframeTrack(`regenfaeden-${k}.position`, [0, seconds], [0, 0, 0, 0, -fall, 0])]));
