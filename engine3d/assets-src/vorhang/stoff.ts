// Der Bühnenvorhang selbst: zwei Hälften aus dem Stoff-Baukasten, dazu die Raffhalter, die sich beim Öffnen um den Stoff
// legen. Maße in Metern, Ursprung in der Mitte des Portals auf Raumnull, die Bühne liegt auf 0,95 m.
import { AnimationClip, VectorKeyframeTrack, type KeyframeTrack, type Mesh, type Object3D } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import type { CurtainSpec } from "../kit/curtain.ts";
import { layout } from "../kit/drape.ts";

/** `HALF` lässt zum Portal (innen 2,1 m) Luft, weil der Stoff beim Raffen kurz nach außen schwingt. */
export const STAGE = 0.95, RAIL = 3.95, HALF = 2.065, SECONDS = 1.8;
const FABRIC = { cloth: "samt", trim: "gold", ring: "messing" } as const;
/** Taille auf knapp halber Höhe wie in der Zeichnung (y 408 von 170 bis 604), oben und unten wieder breiter. */
const TIE = { y: 2.34, width: 0.4, below: 0.6 };
const SHARED = { tone: 1, lead: 0, top: RAIL, floor: STAGE, folds: 12, depth: 0.122, packed: 0.05, rows: 9, puddle: 0.1, tie: TIE, materials: FABRIC };
export const SIDES: readonly CurtainSpec[] = [
  { ...SHARED, name: "vorhang-links", fixed: -HALF, seed: "links" },
  { ...SHARED, name: "vorhang-rechts", fixed: HALF, seed: "rechts", delay: 0.05 },
];
export const loop = (spec: CurtainSpec) => spec.name.replace("vorhang", "raffhalter");

/** Eine Hälfte. Der Samt ist nicht überall gleich rot: Breite Bahnen gehen ins Weinrote, unten hat die Rampe ihn ausgebleicht. */
export function half(kit: Kit, spec: CurtainSpec): Object3D {
  const curtain = kit.curtain(spec), seed = spec.seed === "links" ? 3 : 11;
  curtain.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || !(mesh.material as { name: string }).name.endsWith("samt")) return;
    const { position, color } = mesh.geometry.attributes, array = color.array as Uint8Array;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), low = Math.max(0, 1 - (y - STAGE) / 0.9), patch = kit.noise(x * 3.1 + 20, y * 0.35, 0, seed) - 0.5;
      array[i * 4 + 3] = Math.round(Math.min(255, Math.max(0, array[i * 4 + 3] - 78 * Math.max(0, patch * 2.6) + 10 * low)));
      array[i * 4 + 1] = Math.round(Math.min(255, array[i * 4 + 1] + 46 * low * low));
    }
  });
  return curtain;
}

/** Raffhalter um den Haken herum gebaut, damit ihn der Clip zuziehen kann. */
export function holder(kit: Kit, spec: CurtainSpec): Object3D {
  const { cord, tassel, hook } = kit.tieback(spec, { radius: 0.013 }), home = ([x, y, z]: V3): V3 => [x - hook[0], y - hook[1], z - hook[2]];
  const group = kit.group(
    kit.mesh(kit.place(cord, { at: home([0, 0, 0]) }), "gold"),
    kit.mesh(kit.place(kit.tassel({ length: 0.24, radius: 0.034, seed: spec.name }), { at: home(tassel) }), "gold"),
  );
  group.name = loop(spec);
  group.position.set(...hook);
  return group;
}

/** Rosette mit Haken am Portal, an der der Raffhalter hängt. Bleibt auch bei geschlossenem Vorhang stehen. */
export function hook(kit: Kit, spec: CurtainSpec): Object3D {
  const { hook: at } = kit.tieback(spec), inward = -Math.sign(spec.fixed);
  return kit.mesh(kit.place(kit.lathe([[0, 0], [0.034, 0], [0.036, 0.006], [0.022, 0.011], [0.012, 0.014], [0.008, 0.034], [0.013, 0.04], [0.011, 0.05], [0, 0.053]], { segments: 12, bevel: 0 }), { at: [Math.sign(spec.fixed) * 2.1, at[1], at[2]], up: [inward, 0, 0] }), "messing");
}

/** Wert einer Spur zur Zeit `t`, zwischen den Schlüsseln gerade. */
export function sample({ times, values }: KeyframeTrack, t: number): number[] {
  const size = values.length / times.length;
  let i = 0;
  while (i < times.length - 2 && times[i + 1] < t) i++;
  const f = Math.min(1, Math.max(0, (t - times[i]) / (times[i + 1] - times[i])));
  return Array.from({ length: size }, (_, k) => values[i * size + k] * (1 - f) + values[(i + 1) * size + k] * f);
}

/**
 * Clip zum Öffnen. Der Raffhalter wächst aus dem Haken, liegt erst weit um den Stoff und zieht sich mit ihm zur Taille
 * zusammen: Seine Breite folgt der losen Kante auf Höhe der Taille. Rückwärts lockert er sich und fällt zum Haken zurück.
 */
export function openClip(kit: Kit): AnimationClip {
  const curtain = kit.curtainClip("auf", SECONDS, SIDES), tracks = [...curtain.tracks];
  for (const spec of SIDES) {
    const edge = curtain.tracks.find((t) => t.name === `${spec.name}_2_${layout(spec).last}.position`);
    if (!edge) throw new Error(`Vorhang: Gelenk an der losen Kante von ${spec.name} fehlt`);
    const times = Array.from({ length: 28 }, (_, i) => (i / 27) * 0.74 + SECONDS - 0.74);
    const wide = (t: number) => Math.abs(sample(edge, t)[0] - spec.fixed), rest = wide(SECONDS), values: number[] = [];
    for (const t of times) {
      const grow = Math.min(1, Math.max(0, (t - times[0]) / 0.13)), out = grow * grow * (3 - 2 * grow);
      values.push(Math.max(1e-3, (out * (wide(t) + 0.02)) / (rest + 0.02)), Math.max(1e-3, out), Math.max(1e-3, out));
    }
    tracks.push(new VectorKeyframeTrack(`${loop(spec)}.scale`, times, values));
  }
  return new AnimationClip("auf", SECONDS, tracks);
}
