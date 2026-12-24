// Blechwand des Maschinenraums: geschwärzter Stahl mit violettem Einschlag, ruhige Flächen, breiter weicher Glanz. Alles
// Kleine hängt an den Blechen selbst: Die UV nennt den Abstand zum Rand (`WALL_PLATE`), daraus kommen Fuge, blanke Kante,
// Schatten und Rost je Niet. Form (Überlappung, Beulen, Nietköpfe) baut das Asset.
import { abs, float, floor, fract, hash, max, min, mix, select, smoothstep, uv, vec2, vec3 } from "three/tsl";
import { footprint } from "./filter.ts";
import { WALL_PLATE } from "./names.ts";
import type { HallLook } from "./recipes-halls.ts";
import { blend, cavity, detail, featureSize, hex, place, relief, sharp, tilt, type F, type Surface, type V2, type V3 } from "./surface.ts";

const f = (v: F | number): F => float(v as F) as F;
const { pitch, inset, id: STRIDE, cover: COVER, under: UNDER, plain: PLAIN } = WALL_PLATE;
/** Abstand zum nächsten Niet entlang der Reihe. */
const toRivet = (along: F): F => abs(fract(along.sub(inset).div(pitch).add(0.5)).sub(0.5)).mul(pitch) as F;
/** Zerlegt eine UV-Richtung: Abstand zur eigenen Kante, Abstand zum Bauteil darüber (fern, wenn keins aufliegt), wie tief es greift. */
const edge = (coded: F): { own: F; over: F; deep: F; open: F } => {
  const step = floor(coded.div(COVER)) as F, own = coded.sub(step.mul(COVER)) as F, deep = step.sub(1).max(0).mul(UNDER) as F, open = select(step.greaterThan(0.5), 0, 1) as F;
  return { own, deep, open, over: own.sub(deep).max(0).add(open.mul(9)) as F };
};

/** Tönung (A) als Farbe: −1 Ruß, 0 geschwärzter Stahl, 0,5 helles Ersatzblech, 1 alte Mennige. Schmutz (B) ist Rost, Abnutzung (G) blanke Kante. */
export function wallPlates(s: Surface): HallLook {
  const t = uv() as V2, plate = floor(t.y.div(STRIDE)) as F, side = edge(abs(t.x) as F), flat = edge(t.y.sub(plate.mul(STRIDE)) as F), du = side.own, dv = flat.own, upper = select(t.x.greaterThan(0), 1, 0) as F;
  const one = hash(plate.add(70000)) as F, two = hash(plate.add(71000)) as F, tone = s.tone.sub(1).div(0.45).clamp(-1, 1) as F;
  // Senkrecht gestreckt: Wischspuren und Rost laufen nach unten. Jedes Blech hat seinen eigenen Ausschnitt.
  const streak = detail(place.add(vec3(one, two, one).mul(5)).mul(vec3(4.2, 0.42, 4.2)) as V3), grain = relief(place.mul(17) as V3), near = sharp(featureSize(17));
  const fine = grain.w.sub(0.5).mul(near) as F;

  const steps: [number, number][] = [[-1, 0x1f1821], [-0.5, 0x3d3142], [0, 0x685566], [0.5, 0x96797b], [1, 0xa2513f]], shade = tone.add(streak.y.sub(0.5).mul(0.08)) as F;
  const base = steps.slice(1).reduce((c, [at, color], i) => blend(c, hex(color), shade.sub(steps[i]![0]).div(at - steps[i]![0]).clamp(0, 1) as F), hex(steps[0]![1]));
  // Kein Blech stammt aus derselben Walze: mal kühler, mal wärmer
  const cast = mix(vec3(0.9, 0.95, 1.12), vec3(1.1, 1, 0.9), two) as V3;

  // Freier Rand: dunkle Fuge, dahinter ein schmaler heller Streifen, wo die Kante das Licht fängt. Schmaler als ein Bildpunkt wird er blasser statt feiner.
  const d = min(du.add(side.open.oneMinus().mul(9)), dv.add(flat.open.oneMinus().mul(9))) as F, soft = footprint.mul(0.7) as F;
  const gap = smoothstep(f(0.0045).add(soft), f(0.0015), d).mul(f(0.009).div(soft.add(0.0045)).min(1)) as F;
  const lip = smoothstep(f(0.017).add(soft), f(0.007), d).mul(gap.oneMinus()) as F;
  const bare = max(s.bare(streak.z as F).mul(select(plate.greaterThan(PLAIN - 0.5), f(1), lip)), 0) as F;
  // Verdeckter Rand: Das Bauteil darüber wirft seinen Schatten auf das Blech, unter dem ausladenden Gurt breiter als unter einem Blech
  const throwShade = (e: ReturnType<typeof edge>): F => { const reach = mix(0.06, 0.15, smoothstep(0.05, 0.08, e.deep)); return smoothstep(reach, 0, e.over).pow(1.6) as F; };
  const shadow = max(throwShade(side), throwShade(flat)) as F;

  // Nietreihen entlang der vier Kanten. Wo keine Niete sitzen, malt das Asset keinen Schmutz an den Rand.
  const across = toRivet(du), high = toRivet(dv), row = vec2(across, dv.sub(inset)).length() as F, column = vec2(high, du.sub(inset)).length() as F, r = min(row, column) as F;
  // Bis 0,35 ist Schmutz Rost am Niet, darüber eine Laufspur
  const stain = s.dirt.mul(2.6).min(1) as F, riveted = smoothstep(0.1, 0.4, stain) as F, contact = smoothstep(0.036, 0.016, r).mul(riveted) as F;
  const halo = smoothstep(0.055, 0.012, r) as F, below = dv.sub(inset) as F;
  const run = smoothstep(0.022, 0.004, across).mul(smoothstep(0.42, 0.03, below)).mul(smoothstep(0, 0.02, below)).mul(upper).mul(smoothstep(0.45, 0.6, streak.x)) as F;
  const atRivet = max(halo.mul(streak.x.mul(0.9).add(0.3)), run.mul(1.2)).add(smoothstep(0.03, 0.004, d).mul(streak.y).mul(0.6)).mul(stain) as F;
  // Laufspuren: ein dunkler, nasser Schleier, darin Rost in weichen Bahnen
  const wet = smoothstep(0.34, 0.76, s.dirt) as F, trail = smoothstep(0.36, 0.84, streak.x.mul(0.75).add(streak.z.mul(0.35)).add(wet.sub(0.5).mul(0.5))).mul(smoothstep(0, 0.4, wet)) as F;
  const rust = smoothstep(0.16, 0.62, atRivet.add(fine.mul(0.12))).max(trail.mul(fine.mul(0.5).add(0.72))).mul(bare.mul(0.7).oneMinus()) as F;

  const steel = blend(base.mul(cast).mul(streak.x.sub(0.5).mul(0.1).add(1)).mul(fine.mul(0.16).add(1)) as V3, hex(0xc4aaa2), bare.mul(0.7).add(lip.mul(0.22)).min(0.85) as F);
  const soot = tone.negate().clamp(0, 1) as F, dark = gap.mul(0.8).oneMinus().mul(contact.mul(0.5).oneMinus()).mul(shadow.mul(0.78).oneMinus()).mul(wet.mul(0.35).oneMinus()) as F;
  return {
    ownTone: true,
    color: blend(steel, blend(hex(0x5f3029), hex(0xac5e47), grain.w.mul(0.7).add(streak.z.mul(0.3)) as F), rust.mul(0.85) as F).mul(dark).mul(cavity(s.ao, 0.55)) as V3,
    rough: mix(mix(f(0.52).add(one.sub(0.5).mul(0.14)).add(streak.x.sub(0.5).mul(0.08)).add(soot.mul(0.25)).sub(wet.mul(0.12)), 0.34, bare), 0.9, rust).add(fine.mul(0.1)) as F,
    metal: f(0.62).sub(soot.mul(0.3)).mul(rust.mul(0.9).oneMinus()).mul(shadow.mul(0.6).oneMinus()) as F,
    normal: tilt(grain.xyz.mul(rust.mul(0.16).add(0.02)).mul(near) as V3),
  };
}
