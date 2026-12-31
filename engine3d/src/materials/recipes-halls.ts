// Oberflächen der drei Säle: Rotunde, Galerie, Bühne. Regeln wie in recipes.ts: höchstens zwei Griffe ins Rauschen,
// Farben aus der Artstyle-Palette. Mehrere Rezepte lesen die Tönung (A) als Farbverlauf statt als Helligkeit.
import type { Object3D } from "three/webgpu";
import { abs, attribute, clamp, float, floor, fract, fwidth, hash, max, min, mix, normalGeometry, normalView, normalWorld, positionGeometry, positionViewDirection, select, sign, smoothstep, sRGBTransferEOTF, time, uniform, uv, varying, vec2, vec3 } from "three/tsl";
import { perAxis } from "./filter.ts";
import { floorPolish, wipeMarks } from "./floorPolish.ts";
import { readsMesh } from "./meshValue.ts";
import type { SurfaceName } from "./names.ts";
import { sheenOn } from "./switches.ts";
import type { Look, Recipe } from "./recipes.ts";
import { blend, cavity, detail, featureSize, grainWhere, grainy, hex, place, relief, sharp, tilt, tiltUv, tiltHeight, visible, type F, type Surface, type V2, type V3 } from "./surface.ts";

export type HallLook = Look & {
  /** Das Rezept wertet die Tönung selbst aus, die Bibliothek hellt nicht noch einmal auf. */
  ownTone?: true;
  /** Leuchtet von selbst mit `color`, kein Licht des Raums. */
  unlit?: true;
  /** Wie stark die Umgebungsverdeckung der Bildkette wirken darf, 0 bis 1. Fehlt es, gilt 1. */
  occlusion?: F;
};
type HallRecipe = (...args: Parameters<Recipe>) => HallLook;
export type HallName = Extract<SurfaceName, "stein" | "putz" | "fliese" | "samt" | "gold" | "pappe" | "wasser" | "himmel" | "bild">;

const f = (v: F | number): F => float(v as F) as F;
const facing = (): F => normalView.dot(positionViewDirection).clamp(0, 1) as F;
/** Tönung aus der Vertexfarbe, −1 bis 1. */
const toneOf = (s: Surface): F => s.tone.sub(1).div(0.45).clamp(-1, 1) as F;

/** Farbverlauf über die Tönung. Stützstellen aufsteigend von −1 bis 1. */
function ramp(t: F, stops: readonly (readonly [at: number, color: number])[]): V3 {
  let c = hex(stops[0][1]);
  for (let i = 1; i < stops.length; i++) c = blend(c, hex(stops[i][1]), t.sub(stops[i - 1][0]).div(stops[i][0] - stops[i - 1][0]).clamp(0, 1) as F);
  return c;
}

/** Zahl je Objekt aus `mesh.userData`. Im Asset gesetzt landet sie über `extras` in der GLB, im Spiel darf sie sich ändern. */
const perObject = (key: string, fallback: number): F => readsMesh(uniform(fallback).onObjectUpdate(({ object }: { object: Object3D | null }) => (object?.userData[key] as number | undefined) ?? fallback), key) as unknown as F;

/** Fliesen aus der UV in Metern. `extras.tile` = Kantenlänge: ab 10 cm Schachbrett, darunter Mosaik mit streuenden Tönen. */
const tiles: HallRecipe = (s) => {
  const dull = floorPolish().mul(0.75).oneMinus().toVar() as F, size = perObject("tile", 0.4), mosaic = size.lessThan(0.1), t = uv() as V2, grid = t.div(size) as V2, id = floor(grid) as V2, at = fract(grid).sub(0.5) as V2;
  const spots = detail(place.mul(1.9) as V3), seen = grainy(featureSize(9)), grain = grainWhere(9, seen), w = grain.w.sub(0.5) as F, pixel = fwidth(grid) as V2, wide = max(pixel.x, pixel.y) as F;
  const seed = id.x.mul(37).add(id.y.mul(1013)).add(40000) as F, one = hash(seed) as F, two = hash(seed.add(7)) as F;
  // Schachbrett aus zwei Dreieckswellen: Die Flanke ist genau einen Bildpunkt breit, in der Ferne wird daraus der Mittelton
  const wave = abs(fract(grid.mul(0.5).add(0.25)).sub(0.5)).sub(0.25).mul(4) as V2, side = clamp(wave.div(pixel.mul(1.4).max(0.004)), -1, 1) as V2, light = side.x.mul(side.y).mul(0.5).add(0.5) as F;
  const calm = smoothstep(0.7, 0.25, wide) as F, step = select(mosaic, one.sub(0.5).mul(0.62).mul(calm), light.sub(1).mul(0.5)) as F;
  const base = ramp(toneOf(s).add(step).add(spots.y.sub(0.5).mul(0.22)) as F, [[-1, 0x24151a], [-0.5, 0x321d24], [0, 0x5e353a], [0.5, 0x9a4e44], [1, 0xe8a16a]]);
  // Fuge: 3 mm im Schachbrett, 2 mm im Mosaik, dort steht jeder Stein ein wenig schief
  const edge = vec2(0.5).sub(abs(at)).mul(size) as V2, d = edge.sub(select(mosaic, two.mul(0.0012), float(0))) as V2, half = select(mosaic, float(0.0011), float(0.0015)) as F;
  const each = perAxis(grid), soft = each.mul(size) as V2, stone = smoothstep(half.sub(soft.mul(0.5)), half.add(soft).add(0.0012), d) as V2, joints = stone.oneMinus().mul(half.div(half.add(soft)).mul(1.35).min(1)) as V2, joint = max(joints.x, joints.y) as F;
  const g = s.grime(spots.x as F), b = smoothstep(0.25, 0.8, s.wear.mul(spots.y.add(0.5))) as F;
  const near = smoothstep(0.35, 0.08, each) as V2, lip = smoothstep(half.add(select(mosaic, float(0.0016), float(0.004))), half, min(d.x, d.y)) as F;
  const across = select(edge.x.lessThan(edge.y), vec2(sign(at.x).negate(), 0), vec2(0, sign(at.y).negate())) as V2, lean = vec2(one.sub(0.5), two.sub(0.5)).mul(select(mosaic, float(0.16), float(0.012))) as V2;
  // Gebrannter Scherben: feine Poren und helle Körnchen, in der glatten Glasur kaum erhaben
  const pores = smoothstep(0.3, 0.24, grain.w) as F, chips = smoothstep(0.7, 0.78, grain.w).mul(smoothstep(0.45, 0.6, spots.z)) as F;
  const speckle = w.mul(0.42).add(spots.z.sub(0.5).mul(0.25)).sub(pores.mul(0.28)).add(chips.mul(0.35)).add(1.008) as F;
  return {
    ownTone: true,
    color: blend(blend(base.mul(speckle) as V3, hex(0x2a181d), g.mul(0.55) as F), hex(0x2a181d).mul(0.75) as V3, joint).mul(cavity(s.ao)) as V3,
    rough: mix(mix(f(0.42).add(two.mul(0.1)).add(smoothstep(0.2, 0.8, spots.x).mul(0.08)).sub(w.mul(0.25)).add(pores.mul(0.2)), 0.68, max(b, g.mul(0.8))).mul(dull).add(wipeMarks()).clamp(0.05, 1), 0.92, joint) as F,
    normal: tiltUv(across.mul(lip.mul(0.3)).mul(near).add(lean.mul(min(near.x, near.y)).mul(dull)) as V2, t).add(tilt(grain.xyz.mul(joint.oneMinus()).mul(0.05).mul(dull) as V3).sub(normalView)).normalize() as V3,
  };
};

/** Farbe des Flors, wo er aufrecht steht. Mit eigenem Schimmer bleibt es dabei. */
const PILE = 0.431;
/** Farbe der Haarspitzen: die des Stoffs, dazu ein Hauch Rosa */
const tips = (base: V3): V3 => base.mul(2.4).add(hex(0xc8606a).mul(0.35)) as V3;
/** Samt ohne eigenen Schimmer (Stufe Niedrig): Was der Schimmer im Mittel dazugäbe, steht hier in der Farbe. Es folgt der des Stoffs, sonst verschwindet jedes Muster. `graze`: 1 streifend gesehen */
export const plainVelvet = (base: V3, graze: F): V3 => base.mul(PILE).add(tips(base).mul(graze.pow(2).mul(0.16))) as V3;

export const HALL_RECIPES: Record<HallName, HallRecipe> = {
  // Rötlicher Kalkstein: grobe Flecken, feine helle Adern, offene Poren. Schmutz ist hier Kalk, wie ihn Wasser hinterlässt.
  stein: (s) => {
    const spots = detail(place.mul(1.7) as V3), near = grainy(featureSize(9)), grain = grainWhere(9, near), b = s.bare(spots.y as F);
    const vein = smoothstep(0.035, 0.004, abs(spots.y.sub(0.5).add(grain.w.sub(0.5).mul(0.05)))).mul(smoothstep(0.5, 0.68, spots.x)) as F;
    const pores = smoothstep(0.3, 0.2, grain.w).mul(smoothstep(0.5, 0.72, spots.w)).mul(near) as F, tint = toneOf(s).add(spots.x.sub(0.5).mul(0.55)) as F;
    const base = ramp(tint, [[-1, 0x2e1c22], [0, 0x553239], [1, 0xa45c4e]]).mul(grain.w.sub(0.5).mul(0.8).add(spots.z.sub(0.5).mul(0.55)).add(1)) as V3;
    const lime = smoothstep(0.3, 0.62, s.dirt.add(spots.w.sub(0.5).mul(0.35)).add(grain.w.sub(0.5).mul(0.2)).mul(smoothstep(0, 0.12, s.dirt))) as F;
    const soot = s.ao.oneMinus().mul(0.7).add(spots.y.sub(0.5).mul(0.4)).clamp(0, 1) as F;
    return {
      ownTone: true,
      color: blend(blend(blend(base, hex(0x24151a), soot.mul(0.7) as F), hex(0xc98a72), b.mul(0.5).add(vein.mul(0.3)) as F).mul(pores.mul(0.45).oneMinus()) as V3, hex(0xd6b8a2).mul(grain.w.mul(0.4).add(0.72)) as V3, lime).mul(cavity(s.ao)) as V3,
      rough: mix(f(0.84).sub(b.mul(0.24)).sub(spots.x.sub(0.5).mul(0.2)), 0.97, lime) as F, normal: tilt(grain.xyz.mul(mix(0.13, 0.2, lime)) as V3),
    };
  },
  // Wandputz für große Flächen. Eine Farbe: Der Verlauf von Gold nach Violett kommt aus dem Licht (Stilregeln), die Tönung
  // deutet ihn nur an. Der erste Griff legt die Kellenzüge, der zweite das Sandkorn. Kanten entstehen aus Schwellen statt
  // aus der Textur, deshalb bleiben sie auch in der Nahaufnahme scharf.
  putz: (s) => {
    const spots = detail(place.mul(vec3(1.3, 2.1, 1.3)) as V3), seen = grainy(featureSize(8)), sand = grainWhere(8, seen), w = sand.w.sub(0.5) as F, crumb = spots.z.sub(0.5) as F;
    // Kellenzüge: Wo die Kelle gedrückt hat, ist der Sand zugestrichen, glatter und eine Spur heller. Der Rand der Züge ist
    // scharf und vom Korn ausgefranst. Dazwischen steht der Sand offen.
    const press = smoothstep(0.5, 0.6, spots.x.add(w.mul(0.16)).add(crumb.mul(0.12))) as F, open = press.mul(0.72).oneMinus() as F;
    const pits = smoothstep(0.29, 0.24, sand.w).mul(open) as F, flecks = smoothstep(0.7, 0.76, sand.w).mul(open) as F;
    const g = s.grime(spots.x as F), b = s.bare(spots.y as F), base = ramp(toneOf(s).add(spots.y.sub(0.5).mul(0.3)) as F, [[-1, 0x6a4a50], [0, 0x966258], [1, 0xb4826a]]);
    const shade = press.mul(0.07).add(crumb.mul(0.32)).add(w.mul(open).mul(0.5)).sub(pits.mul(0.25)).add(flecks.mul(0.15)).add(0.98) as F;
    return {
      ownTone: true,
      color: blend(blend(base.mul(shade) as V3, base.mul(0.4) as V3, g.mul(0.8) as F), hex(0xd6a68a), b.mul(0.55) as F).mul(cavity(s.ao)) as V3,
      rough: f(0.94).sub(press.mul(0.16)).sub(w.mul(0.2)) as F,
      normal: tilt(sand.xyz.mul(open.mul(0.13)) as V3).add(tiltHeight(crumb.mul(0.0032).add(press.mul(0.0008)) as F).sub(normalView)).normalize() as V3,
    };
  },
  fliese: tiles,
  // Samt lebt vom Flor: Von vorn schluckt er das Licht, streifend leuchten die Haarspitzen. Mit dem Schalter „Samt“ macht das
  // `sheen` von three: Der Schimmer kommt aus dem Licht, im Dunkeln bleibt der Stoff dunkel. Ohne wandert nur die Farbe mit dem Blickwinkel.
  samt: (s) => {
    const nap = detail(place.mul(vec3(5.2, 1.1, 5.2)) as V3), near = grainy(featureSize(15)), pile = grainWhere(15, near), streak = nap.z.sub(0.5) as F;
    // Strichrichtung: Wo der Flor anders liegt, kippt der helle Saum früher oder später
    const graze = facing().oneMinus().add(nap.x.sub(0.5).mul(0.26)).add(streak.mul(0.12)).add(pile.w.sub(0.5).mul(0.2)).clamp(0, 1) as F;
    const base = ramp(toneOf(s), [[-1, 0x33202a], [0, 0x5a2530], [1, 0x8e2c26]]), bald = s.bare(nap.y as F), dust = s.grime(nap.z as F).mul(s.dirt) as F;
    const lie = pile.w.sub(0.5).mul(0.5).add(streak.mul(0.6)).add(nap.x.sub(0.5).mul(0.5)).add(1) as F, worn = base.mul(1.1).add(hex(0x6a3e42).mul(0.3)) as V3;
    if (sheenOn()) {
      return {
        ownTone: true, color: blend(blend(base.mul(lie.mul(PILE)) as V3, worn, bald.mul(0.7) as F), hex(0xa08a7c), dust.mul(0.35) as F).mul(cavity(s.ao, 0.92)) as V3,
        rough: mix(f(0.95), 0.7, bald) as F, normal: tilt(pile.xyz.mul(0.16).add(nap.xyz.sub(0.5).mul(vec3(0.16, 0, 0.16))) as V3),
        sheen: { color: blend(tips(base), hex(0x8a6a66), bald).mul(lie).mul(cavity(s.ao, 0.92)) as V3, rough: mix(f(0.36), 0.8, bald).sub(streak.mul(0.12)) as F },
      };
    }
    return {
      ownTone: true,
      color: blend(blend(plainVelvet(base, graze).mul(lie) as V3, worn, bald.mul(0.7) as F), hex(0xa08a7c), dust.mul(0.35) as F).mul(cavity(s.ao, 0.92)) as V3,
      rough: mix(f(0.95), 0.7, bald) as F, normal: tilt(pile.xyz.mul(0.12) as V3),
    };
  },
  // Blattgold auf rotem Grund. Vom Messing trennt es dreierlei: heller und gelber, glatt poliert ohne Anlauf, und wo es
  // abgegriffen ist, kommt kein blankes Metall, sondern der rote Bolus darunter.
  gold: (s) => {
    const spots = detail(place.mul(4.3) as V3), dent = relief(place.mul(3.2) as V3), near = sharp(featureSize(3.2));
    // Blätter von 8 cm, jedes anders poliert
    const leaf = floor(place.div(0.08)) as V3, one = hash(leaf.x.mul(31).add(leaf.y.mul(1009)).add(leaf.z.mul(7919)).add(90000)) as F;
    const rub = smoothstep(0.5, 0.8, s.wear.mul(spots.y.mul(1.7).add(0.1))) as F, thin = smoothstep(0.2, 0.6, s.wear.mul(spots.y.mul(1.7).add(0.1))).mul(0.3) as F;
    const g = s.grime(spots.x as F).mul(0.6) as F, pure = hex(0xffcf6b).pow(vec3(1, 1.04, 1.25)).mul(1.18) as V3, bolus = hex(0x7a2c22);
    return {
      color: blend(blend(blend(pure.mul(one.mul(0.06).add(0.97)) as V3, hex(0xd97a3a), thin), hex(0x5a3420), g), bolus.mul(dent.w.mul(0.5).add(0.75)) as V3, rub).mul(cavity(s.ao, 0.4)) as V3,
      rough: mix(mix(f(0.22).add(one.mul(0.03)).add(spots.z.mul(0.08)), 0.5, g), 0.62, rub) as F, metal: rub.mul(0.9).oneMinus().mul(g.mul(0.35).oneMinus()) as F,
      normal: tilt(dent.xyz.mul(0.03).mul(near) as V3),
    };
  },
  // Bemalte Wellpappe. Bemalt ist nur, was im Asset nach +Z zeigt. Hinten rohe Pappe mit durchgedrückten Wellen, an den
  // Schnittkanten die Welle selbst: Sie läuft senkrecht, also sieht man sie oben und unten als Zickzack, seitlich als Lagen.
  pappe: (s) => {
    // Striche schräg, waagerecht sähen sie wie Maserung aus
    const brush = relief(vec3(place.x.mul(0.5).add(place.y.mul(0.22)), place.y.mul(4).sub(place.x.mul(1.5)), place.z) as V3), spots = detail(place.mul(2.6) as V3), near = visible(0.006), n = normalGeometry;
    const front = smoothstep(0.55, 0.75, n.z) as F, back = smoothstep(0.55, 0.75, n.z.negate()) as F, edge = front.add(back).oneMinus() as F;
    const paintTone = toneOf(s).add(brush.w.sub(0.5).mul(0.2)).add(spots.x.sub(0.5).mul(0.12)).mul(7) as F;
    // Handgemalter Verlauf: Die Töne liegen in Stufen nebeneinander, nur halb verstrichen
    const paint = ramp(floor(paintTone).add(smoothstep(0.2, 0.8, fract(paintTone))).div(7) as F, [[-1, 0x2e1c22], [-0.6, 0x42243a], [-0.3, 0x5e353a], [0, 0x9a4e44], [0.5, 0xe8a16a], [1, 0xffe2a6]]);
    const raw = hex(0xb8845a).mul(spots.y.mul(0.4).add(0.72)) as V3, bald = smoothstep(0.42, 0.56, s.wear.mul(spots.y.mul(1.2).add(brush.w.mul(0.4)))) as F;
    // Welle in Lagen von 7 mm, 9 mm lang
    const flute = place.x.mul((Math.PI * 2) / 0.009).sin() as F, layer = fract(place.z.div(0.007)) as F;
    const paper = max(smoothstep(0.2, 0.08, abs(layer.sub(0.5).sub(flute.mul(0.32)))), smoothstep(0.36, 0.46, abs(layer.sub(0.5)))) as F;
    const cut = raw.mul(mix(0.72, mix(0.28, 1.12, paper), near)) as V3, ridge = flute.mul(visible(0.009)) as F;
    const color = blend(blend(raw.mul(ridge.mul(0.07).add(1)) as V3, blend(paint, raw, bald), front), cut, edge);
    return {
      ownTone: true, color: blend(color, hex(0x33202a), s.grime(spots.x as F).mul(0.6) as F).mul(cavity(s.ao)) as V3,
      rough: f(0.94).sub(front.mul(brush.w).mul(0.12)) as F,
      normal: tilt(vec3(ridge.mul(back.mul(0.14).add(front.mul(0.025))), 0, 0).add(brush.xyz.mul(vec3(0.3, 1, 1)).mul(front).mul(0.1).mul(near)) as V3),
    };
  },
  // Wasser: durchsichtig, spiegelt am Rand, bricht nach `glass`, Wellen aus zwei gegeneinander laufenden Reliefs. Das Muster fällt
  // im Raumrauschen nach unten. An Bögen läuft es so als Strähne abwärts, auf dem Becken wandelt es sich an Ort und Stelle.
  wasser: (s) => {
    const flow = time.mul(perObject("flow", 1.1)) as F;
    const a = relief(place.mul(vec3(8.5, 1.3, 8.5)).add(vec3(flow.mul(0.08), flow.mul(1.3), 0)) as V3), b = relief(place.mul(vec3(3.3, 1.7, 3.3)).add(vec3(0.3, flow.mul(1.7), flow.mul(-0.07))) as V3);
    const steep = smoothstep(0.25, 0.7, normalWorld.y.abs().oneMinus()) as F, swell = a.w.add(b.w).mul(0.5) as F, edge = facing().oneMinus().pow(3) as F;
    const foam = smoothstep(0.42, 0.74, s.dirt.add(swell.sub(0.5).mul(1.5))).mul(smoothstep(0, 0.25, s.dirt)) as F, streak = smoothstep(0.5, 0.78, a.w.mul(0.75).add(b.w.mul(0.25))).mul(steep) as F;
    const white = max(foam, streak.mul(0.65)) as F, deep = hex(0x5ac8ff).pow(vec3(1.35)) as V3;
    return {
      color: blend(deep.mul(0.55) as V3, hex(0xe6f6ff), white) as V3, rough: mix(f(0.13), 0.6, foam) as F, normal: tilt(a.xyz.mul(mix(0.3, 1, steep)).add(b.xyz).mul(mix(0.055, 0.13, steep)) as V3),
      emissive: blend(deep.mul(0.1) as V3, hex(0xbfe9f5).mul(0.2) as V3, white),
      opacity: mix(f(0.36).add(streak.mul(0.45)).sub(steep.mul(0.16)), 0.9, max(edge.mul(0.55), foam)) as F,
      glass: { clear: hex(0x86c4ea), film: max(foam.mul(0.85), streak.mul(0.35)) as F, dust: hex(0xbfe4fa) },
    };
  },
  // Himmel: Die Tönung ist die Höhe (−1 Horizont, 1 Zenit), `userData.night` blendet von Abend (0) nach Nacht (1).
  himmel: (s) => {
    const night = perObject("night", 0), power = perObject("glow", 1), high = toneOf(s).mul(0.5).add(0.5) as F, t = uv() as V2;
    const haze = detail(positionGeometry.mul(vec3(0.16, 0.85, 0.16)) as V3), veil = smoothstep(0.5, 0.78, haze.x.add(high.oneMinus().sub(0.5).mul(0.22))) as F;
    const dusk = blend(blend(hex(0xf29a5e), hex(0xffe2a6), high), hex(0xd9705a), veil.mul(high.oneMinus().mul(0.4).add(0.3)) as F).pow(vec3(1.15)).mul(1.1) as V3;
    const dark = blend(blend(hex(0x6a3a5e), hex(0x0e0a20), smoothstep(0, 0.75, high) as F), hex(0x4a2c4e), veil.mul(0.45) as F) as V3;
    // Ein Stern je Zelle von 16 cm, nie kleiner als ein Bildpunkt, damit nichts flimmert
    const cell = t.div(0.16) as V2, id = floor(cell) as V2, seed = id.x.mul(37).add(id.y.mul(1013)).add(60000) as F, one = hash(seed) as F, two = hash(seed.add(7)) as F, three = hash(seed.add(13)) as F;
    const away = fract(cell).sub(vec2(one, two).mul(0.7).add(0.15)).length().mul(0.16) as F, pixel = fwidth(t).length() as F, size = max(three.pow(4).mul(0.004).add(0.0012), pixel.mul(0.75)) as F;
    const twinkle = time.mul(one.mul(2).add(1.2)).add(two.mul(40)).sin().mul(0.3).add(0.7) as F;
    const star = smoothstep(size, size.mul(0.3), away).mul(three.pow(3).mul(2.2).add(0.15)).mul(twinkle).mul(smoothstep(0.2, 0.6, high)).mul(veil.mul(0.8).oneMinus()) as F;
    return { unlit: true, ownTone: true, rough: f(1), color: mix(dusk, dark.add(hex(0xfff8e0).mul(star)), night).mul(power) as V3 };
  },
  // Gemalte Farbe, auf jeder Fläche und unter jedem Licht gleich. Die Bytes der Vertexfarbe sind sRGB, sonst blieben den
  // dunklen Tönen in 8 Bit nur wenige Stufen. Entschlüsselt wird je Punkt, gemischt also linear.
  bild: () => {
    const paint = attribute<"vec4">("color", "vec4");
    return { unlit: true, ownTone: true, rough: f(1), color: varying(sRGBTransferEOTF(paint.rgb) as V3) as V3, occlusion: varying(paint.a as F) as F };
  },
};
