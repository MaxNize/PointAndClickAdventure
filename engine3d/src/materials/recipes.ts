// Die Oberflächen des Vertrags. Jedes Rezept greift höchstens zweimal ins Rauschen. Farben stammen aus der
// Artstyle-Palette oder sind Mischungen daraus.
import type { Weave } from "./fabricLight.ts";
import { abs, float, floor, fract, hash, max, min, mix, normalView, normalWorld, positionViewDirection, select, sign, smoothstep, uniform, uv, vec2, vec3 } from "three/tsl";
import { Color } from "three/webgpu";
import { GLOW_COLORS, MATERIALS, type GlowColor, type SurfaceName } from "./names.ts";
import type { GlassLook } from "./glass.ts";
import { FELS_RECIPES } from "./recipes-fels.ts";
import { FIGURE_RECIPES } from "./recipes-figur.ts";
import { HALL_RECIPES } from "./recipes-halls.ts";
import { snowCover } from "./recipes-schnee.ts";
import { wallPlates } from "./recipes-wand.ts";
import { blend, cavity, detail, featureSize, fiberWhere, grainy, hex, place, relief, sharp, tilt, tiltUv, visible, visibleAlong, type F, type ParamNodes, type Surface, type V2, type V3 } from "./surface.ts";

export type Look = {
  color: V3; rough: F; metal?: F; normal?: V3; emissive?: V3; opacity?: F;
  /** 0 bis 1: spiegelt den Raum, wenn die Stufe es kann (Öl). */
  mirror?: F;
  /** Umgebungsverdeckung, wenn sie nicht in R der Vertexfarbe steht. */
  ao?: F;
  /** Lichtantwort des neuen dunklen Figurenstoffs (fabricLight.ts) */
  weave?: Weave;
  /** Dünner Stoff ohne eigene Innenseite: von beiden Seiten sichtbar. */
  both?: true;
  /** Bricht das Bild dahinter, wenn der Schalter „Glas“ an ist (glass.ts). `color` und `opacity` gelten sonst. */
  glass?: GlassLook;
  /** Flor, der streifend schimmert (Schalter „Samt“): Farbe und Breite des Schimmers. Nur mit Licht zu sehen. */
  sheen?: { color: V3; rough: F };
};
export type Recipe = (s: Surface, params: ParamNodes) => Look;

const P = { dark: 0x2a181d, soot: 0x33202a, wood: 0x5e353a, joint: 0x6a3e42, brick: 0x9a4e44, rust: 0xb5665a, copper: 0xc9824a, gold: 0xffcf6b, iron: 0xb8c0cc, earth: 0xc98a4e, sand: 0xe8a16a };
const f = (v: F | number): F => float(v as F) as F;
const facing = (): F => normalView.dot(positionViewDirection).clamp(0, 1) as F;

type Metal = { base: V3; grime: V3; bare: V3; rough: [clean: number, grimy: number, bare: number]; metal: number; grain: { scale: V3 | number; strength: number; /** Größe eines Korns in Metern, wenn es bis zur Grenze eines Bildpunkts zu sehen sein soll. Sonst blendet es früher aus. */ size?: number }; spots?: V3 | number };
/** Metall mit Belag in Kehlen, blanken Kanten und feinem Relief. */
function metal(s: Surface, m: Metal): Look & { spots: ReturnType<typeof detail>; grain: ReturnType<typeof relief> } {
  const spots = detail(place.mul(m.spots ?? 3.1) as V3), even = typeof m.grain.scale === "number";
  const grain = relief(place.mul(m.grain.scale) as V3), near = m.grain.size ? grainy(m.grain.size) : even ? sharp(featureSize(m.grain.scale as number)) : sharp(0.004);
  const g = s.grime(spots.x as F), b = s.bare(spots.y as F).mul(g.mul(0.6).oneMinus()) as F;
  const fine = grain.w.sub(0.5).mul(near) as F;
  let color = blend(m.base, blend(m.base, m.grime, 0.45), spots.y.sub(0.5).mul(2.2).clamp(0, 1) as F);
  color = blend(blend(color, m.grime, g), m.bare, b);
  const slope = even ? grain.xyz : grain.xyz.mul(vec3(0.15, 1, 1));
  return {
    spots, grain, color: color.mul(fine.mul(0.35).add(1)).mul(cavity(s.ao, 0.45)) as V3,
    rough: mix(mix(f(m.rough[0]), m.rough[1], max(g, spots.x.sub(0.45).mul(1.6).clamp(0, 0.6))), m.rough[2], b).add(fine.mul(0.22)) as F,
    metal: f(m.metal).mul(g.mul(0.55).oneMinus()) as F,
    normal: tilt(slope.mul(m.grain.strength).mul(near).mul(b.mul(0.7).oneMinus()) as V3),
  };
}

/** Holz: Jahresringe und Fasern entlang U. */
function wood(s: Surface, dark: V3, light: V3, worn: V3, rings = 0.2): Look & { spots: ReturnType<typeof detail>; oilMask: F } {
  const t = uv() as V2, spots = detail(vec3(t.x.mul(0.17), t.y.mul(2.4), t.y.mul(0.4)) as V3), near = grainy(featureSize(11));
  const fiber = fiberWhere(vec3(t.x.mul(1.3), t.y.mul(14), 0.37) as V3, 14, near), pores = smoothstep(0.3, 0.22, fiber.w) as F;
  const wave = abs(fract(spots.x.mul(1.7).add(t.y.mul(13))).sub(0.5)).mul(2) as F, ring = smoothstep(0.1, 0.95, wave) as F;
  const fine = fiber.w.sub(0.5) as F, tone = ring.mul(rings).add(spots.y.mul(1 - rings)).add(fine.mul(0.75)).add(spots.z.sub(0.5).mul(0.35)).sub(pores.mul(0.2).sub(0.012)).clamp(0, 1) as F;
  // Abgetretenes läuft weich aus, eine harte Kante sähe auf Bodengröße nach Rauschen aus.
  const b = smoothstep(0.15, 1, s.wear.mul(spots.z.mul(1.1).add(0.45))) as F, g = s.grime(spots.y as F);
  return {
    spots, oilMask: g, color: blend(blend(blend(dark, light, tone), dark.mul(0.55) as V3, g.mul(0.8) as F), worn, b.mul(0.65) as F).mul(cavity(s.ao)) as V3,
    // Glanz ohne die Ringe: Im Gegenlicht sähe Holz sonst aus wie Marmor
    rough: mix(f(0.8).sub(spots.y.sub(0.5).mul(0.12)).add(fine.mul(0.1)), 0.58, b) as F,
    // Steigung quer zur Faser: tiefe Poren, dazu der weiche Zug der Ringe
    normal: tiltUv(vec2(fiber.x.mul(0.06), fiber.y.mul(0.36)) as V2, t),
  };
}

/** Ziegel im Läuferverband, 25 × 8,3 cm mit Fuge. Höhe und Steigung kommen aus demselben Abstand zum Rand. */
const bricks: Recipe = (s) => {
  const size = vec2(0.25, 0.083), t = uv() as V2, row = floor(t.y.div(size.y)) as F;
  const spots = detail(place.mul(3.7) as V3), grain = relief(place.mul(7) as V3);
  const shifted = vec2(t.x.div(size.x).add(row.mul(0.5)).add(hash(row.add(500)).mul(0.12)), t.y.div(size.y)), id = floor(shifted), at = fract(shifted).sub(0.5) as V2;
  const seed = id.x.mul(37).add(id.y.mul(1013)).add(20000) as F, one = hash(seed) as F, two = hash(seed.add(7)) as F;
  // Abstand zum Steinrand in Metern, jeder Stein etwas kleiner oder größer, Rand ausgefranst
  const edge = vec2(0.5).sub(abs(at)).mul(size) as V2, d = min(edge.x, edge.y).sub(one.mul(0.0025)).add(spots.z.sub(0.5).mul(0.009)) as F;
  const h = smoothstep(0.0035, 0.0125, d) as F, k = d.sub(0.0035).div(0.009).clamp(0, 1) as F, steep = k.mul(k.oneMinus()).mul(6) as F;
  const across = select(edge.x.lessThan(edge.y), vec2(sign(at.x).negate(), 0), vec2(0, sign(at.y).negate())) as V2;
  const near = visibleAlong(t, 0.02), b = s.bare(spots.y as F), g = s.grime(spots.x as F);
  const stone = blend(blend(hex(0x855a54), hex(0x98665b), one), hex(0xa86f5a), smoothstep(0.75, 1, two).mul(0.6) as F).mul(spots.y.mul(0.4).add(0.8)).mul(grain.w.sub(0.5).mul(sharp(featureSize(7))).mul(0.5).add(1)) as V3;
  const joint = hex(0x78524e).mul(spots.x.mul(0.3).add(0.75)) as V3;
  const tilted = vec2(one.sub(0.5), two.sub(0.5)).mul(0.09) as V2; // jeder Stein sitzt ein wenig schief
  const bumpy = tilt(grain.xyz.mul(0.2).mul(sharp(featureSize(7))) as V3);
  return {
    color: blend(blend(joint, stone, h), hex(P.soot), g.mul(0.7) as F).add(hex(P.sand).mul(b.mul(h).mul(0.22))).mul(cavity(s.ao)) as V3,
    rough: f(0.93).sub(h.mul(0.1)).sub(grain.w.mul(0.06)) as F,
    normal: tiltUv(across.mul(steep.mul(0.55)).mul(near).add(tilted.mul(h).mul(min(near.x, near.y))) as V2, t).add(bumpy.sub(normalView)).normalize() as V3,
  };
};

const solid = (base: V3, light: V3, rough: number, scale: number, strength: number): Recipe => (s) => {
  const spots = detail(place.mul(2.7) as V3), grain = relief(place.mul(scale) as V3), near = sharp(featureSize(scale)), b = s.bare(spots.y as F), g = s.grime(spots.x as F);
  return {
    color: blend(blend(base, hex(P.dark), g.mul(0.6) as F), light, b.mul(0.6) as F).mul(spots.y.sub(0.5).mul(0.45).add(1)).mul(grain.w.sub(0.5).mul(near).mul(0.5).add(1)).mul(cavity(s.ao)) as V3,
    rough: f(rough).sub(b.mul(0.2)).add(spots.x.sub(0.5).mul(0.15)) as F, normal: tilt(grain.xyz.mul(strength).mul(near) as V3),
  };
};

const glass = (tint: number, floorOpacity: number, clear: number): Recipe => (s) => {
  const fresnel = facing().oneMinus().pow(3) as F, smear = detail(place.mul(4) as V3).x as F;
  // Am Rand mehr Film: So bleibt das Glas vor dunklem Grund zu sehen, aber nur, wo Licht hinkommt.
  const film = s.dirt.mul(smear.mul(0.25).add(0.12)).add(0.012).add(fresnel.mul(0.2)).clamp(0, 0.6) as F;
  return { color: hex(tint).mul(0.12) as V3, rough: f(0.04).add(smear.sub(0.5).clamp(0, 1).mul(0.25)).add(s.dirt.mul(0.4)) as F, opacity: mix(f(floorOpacity).add(s.dirt.mul(0.4)), 0.92, fresnel) as F, glass: { clear: hex(clear), film, dust: hex(0xa08a7c) } };
};

export const RECIPES: Record<Exclude<SurfaceName, "schnitt">, Recipe> = {
  messing: (s) => metal(s, { base: blend(hex(P.copper), hex(P.gold), 0.4), grime: hex(0x54332a), bare: hex(P.gold), rough: [0.3, 0.55, 0.2], metal: 1, grain: { scale: 9, strength: 0.018 } }),
  kupfer: (s) => {
    const m = metal(s, { base: blend(hex(P.copper), hex(P.brick), 0.5).mul(0.62) as V3, grime: hex(0x4a2826), bare: hex(0xd0906c), rough: [0.4, 0.65, 0.28], metal: 1, grain: { scale: 7, strength: 0.024 } });
    // Patina: Alchemiegrün mit Ziegel gebrochen, damit sie nicht als Leuchtfarbe gelesen wird
    const patina = smoothstep(0.35, 0.75, s.dirt.add(m.spots.w.sub(0.5).mul(0.5))) as F;
    return { ...m, color: blend(m.color, hex(0x6f8a78).mul(m.grain.w.mul(0.6).add(0.6)) as V3, patina), rough: mix(m.rough, 0.85, patina) as F, metal: m.metal!.mul(patina.oneMinus()) as F };
  },
  gusseisen: (s) => metal(s, { base: hex(0x43303c), grime: hex(0x26181f), bare: hex(0xb98464), rough: [0.56, 0.82, 0.36], metal: 0.5, grain: { scale: 26, strength: 0.13, size: featureSize(26) } }),
  nietenstahl: (s) => {
    // Flecken senkrecht gestreckt: Rost läuft nach unten. Relief waagerecht gestreckt: Walzrichtung.
    const m = metal(s, { base: hex(0x4a2c33).mul(1.25) as V3, grime: hex(0x2e1c22), bare: hex(P.iron).mul(0.6) as V3, rough: [0.46, 0.75, 0.3], metal: 0.9, spots: vec3(5.5, 0.8, 5.5) as V3, grain: { scale: vec3(0.7, 11, 11) as V3, strength: 0.13 } });
    const rust = smoothstep(0.62, 1.05, m.spots.y.mul(0.8).add(m.grain.w.mul(0.12)).add(s.dirt.mul(0.45)).add(s.ao.oneMinus().mul(0.3))) as F;
    return { ...m, color: blend(m.color, blend(hex(P.brick), hex(P.rust), m.grain.w as F).mul(cavity(s.ao)) as V3, rust.mul(0.85) as F), rough: mix(m.rough, 0.9, rust) as F, metal: m.metal!.mul(rust.mul(0.85).oneMinus()) as F };
  },
  "nietenstahl-wand": wallPlates,
  "stahl-blank": (s) => metal(s, { base: hex(0x9c9496), grime: hex(0x5c4a4c), bare: hex(0xc8c0bc), rough: [0.3, 0.55, 0.22], metal: 1, grain: { scale: vec3(1.1, 19, 19) as V3, strength: 0.1 } }),
  "eisen-matt": (s) => {
    const m = metal(s, { base: hex(P.iron).mul(0.62) as V3, grime: hex(0x5a4a48), bare: hex(P.iron), rough: [0.72, 0.9, 0.45], metal: 0.6, grain: { scale: 12, strength: 0.07 } });
    const dust = smoothstep(0.25, 0.95, normalWorld.y.add(m.spots.x.sub(0.5).mul(1.2))).mul(s.wear.mul(0.7).oneMinus()) as F;
    return { ...m, color: blend(m.color, hex(0xa08a7c), dust.mul(0.6) as F), rough: mix(m.rough, 0.97, dust) as F, metal: m.metal!.mul(dust.mul(0.8).oneMinus()) as F };
  },
  ziegel: bricks,
  holz: (s) => wood(s, hex(0x43262a), blend(hex(P.wood), hex(P.earth), 0.3), hex(P.earth)),
  "holz-dunkel": (s) => wood(s, hex(0x24151a), hex(0x472c31), hex(0x8a5a44)),
  dielen: (s) => {
    const w = wood(s, hex(0x38262f), hex(0x4f343c), hex(0x80564c), 0.18);
    const oil = smoothstep(0.4, 0.56, s.dirt.add(w.spots.y.sub(0.5).mul(0.7)).add(w.spots.z.sub(0.5).mul(0.15)).mul(smoothstep(0, 0.2, s.dirt))) as F;
    return { ...w, color: mix(w.color, w.color.mul(0.14), oil) as V3, rough: mix(w.spots.y.sub(0.5).mul(0.16).add(0.8).sub(s.wear.mul(0.12)), 0.42, oil) as F, normal: blend(w.normal!, normalView as unknown as V3, oil.mul(0.85) as F).normalize() as V3, mirror: oil };
  },
  glas: glass(0xbfe9f5, 0.1, 0xf3fbfa),
  // Altes Fensterglas: fast nur zu ahnen. Gezogene Schlieren fangen einen Hauch vom Abendhimmel, zum Rand hin mehr. Etwas rau, damit Glanz nicht zackig wird.
  "glas-alt": (s, p) => {
    const reams = detail(place.mul(vec3(1.1, 7, 1.1)) as V3).x as F, graze = facing().oneMinus().pow(3) as F, dim = s.dirt.mul(0.3).add(0.004).add(graze.mul(0.08)) as F;
    return { ...glass(0xe6dcc8, 0.06, 0xf6f0e2)(s, p), rough: reams.mul(0.12).add(0.13) as F, emissive: hex(0x9a4e44).mul(smoothstep(0.5, 0.8, reams).mul(0.012).add(graze.mul(0.05))) as V3, glass: { clear: hex(0xf6f0e2), film: dim, dust: hex(0xa08a7c) } };
  },
  "glas-rauch": (s, p) => ({ ...glass(0x3a242b, 0.62, 0xa08a90)(s, p), color: hex(P.dark) }),
  wachs: (s) => {
    const spots = detail(place.mul(6) as V3), edge = facing().oneMinus() as F, c = blend(hex(MATERIALS.wachs.color), hex(P.brick), s.grime(spots.x as F));
    // Dünne Ränder schimmern durch: abhängig vom Umfeld, nicht leuchtend
    return { color: c.mul(spots.y.mul(0.3).add(0.85)) as V3, rough: f(0.42).add(spots.x.sub(0.5).mul(0.3)) as F, emissive: c.mul(edge.mul(edge).mul(0.2).add(0.035)).mul(s.ao) as V3 };
  },
  leder: solid(hex(P.soot).mul(1.15) as V3, hex(0x9a5f48), 0.68, 8, 0.4),
  stoff: (s) => {
    const spots = detail(place.mul(3) as V3), near = visible(0.003), weave = place.mul(1100).sin() as V3, sheen = facing().oneMinus().pow(3) as F;
    return { color: blend(hex(0x3f2832), hex(P.rust), sheen.mul(0.35) as F).mul(spots.y.mul(0.5).add(0.75)).mul(weave.x.mul(weave.y).mul(near).mul(0.25).add(1)).mul(cavity(s.ao)) as V3, rough: f(0.92) as F, normal: tilt(relief(place.mul(5) as V3).xyz.mul(0.16) as V3) };
  },
  gummi: solid(hex(P.dark).mul(0.9) as V3, hex(0x5a4448), 0.8, 14, 0.12),
  "lack-rot": (s) => {
    const spots = detail(place.mul(4) as V3), peel = relief(place.mul(5) as V3), b = smoothstep(0.45, 0.52, s.wear.mul(spots.y.mul(1.4).add(0.35))) as F, g = s.grime(spots.x as F);
    return {
      color: blend(blend(hex(0xd8493f), hex(0x6e2622), g), hex(0x6b5658), b).mul(cavity(s.ao)) as V3, rough: mix(mix(f(0.24), 0.6, g), 0.45, b).add(spots.z.sub(0.5).mul(0.12)) as F,
      metal: b.mul(0.85) as F, normal: tilt(peel.xyz.mul(0.035) as V3),
    };
  },
  tafel: (s) => {
    const spots = detail(place.mul(vec3(1.6, 3.4, 3.4)) as V3), grain = relief(place.mul(12) as V3), dust = smoothstep(0.3, 1.1, spots.x.add(s.dirt.mul(0.5))) as F, b = s.bare(spots.z as F);
    return { color: blend(blend(hex(P.dark).mul(1.1) as V3, hex(0x8a7672), dust.mul(0.22).add(grain.w.sub(0.5).mul(0.12)).clamp(0, 1) as F), hex(P.wood), b).mul(cavity(s.ao)) as V3, rough: f(0.82).add(dust.mul(0.12)) as F, normal: tilt(grain.xyz.mul(0.07).mul(sharp(featureSize(12))) as V3) };
  },
  papier: (s) => {
    const spots = detail(place.mul(4) as V3), fiber = relief(place.mul(vec3(9, 16, 9)) as V3), g = s.grime(spots.x as F), stain = smoothstep(0.62, 0.7, spots.y).mul(smoothstep(0.8, 0.7, spots.y)) as F;
    return { color: blend(hex(P.earth).mul(1.12) as V3, hex(P.wood), g.mul(0.7).add(stain.mul(0.25)) as F).mul(fiber.w.mul(0.2).add(0.9)).mul(cavity(s.ao, 0.35)) as V3, rough: f(0.95) as F, normal: tilt(fiber.xyz.mul(0.06).add(spots.xyz.sub(0.5).mul(0.12)) as V3) };
  },
  "wasser-schnee": snowCover,
  ...HALL_RECIPES,
  ...FELS_RECIPES,
  ...FIGURE_RECIPES,
};

/** Leuchtendes: heißer Kern, satter Rand. `glow` kommt je Objekt aus `userData.glow`, `color` ist eine Farbe der Palette oder ein Regler je Netz (leuchten-figur). `glint`: Anteil des Kerns, fehlt er, ist es der ganze. */
export const glowRecipe = (color: GlowColor | V3, glow: F, glint?: F): Recipe => (s) => {
  // Die Farbe ist ein Wert und keine Zahl im Shader: Sonst bräuchte jede ein eigenes Programm.
  // Etwas satter als die Palette: Über 0,62 bleicht die Farbabbildung (toneMap.ts) leicht, so kommt der Palettenton heraus.
  const c = (typeof color === "string" ? uniform(new Color(GLOW_COLORS[color])) as unknown as V3 : color).pow(vec3(1.2)) as V3, ball = facing().pow(2) as F, core = (glint ? ball.mul(glint) : ball) as F, spots = detail(place.mul(5) as V3).x as F;
  return { color: c.mul(0.25).mul(cavity(s.ao)) as V3, rough: f(0.35) as F, emissive: blend(c, hex(0xfff8e0), core.mul(0.1).mul(glow.clamp(0, 1)) as F).mul(core.mul(0.9).add(0.9)).mul(spots.mul(0.3).add(0.85)).mul(glow) as V3 };
};
