// Lichtkegel, Schatten und Gold der Schattenbilder (FA-E-79). Aus drei Masken je Bild (draw.ts) rechnet das Material: Rot ist die Kulisse,
// Grün sind Figuren, Blau ist Gold. Ohne eigenen Putz malt es kein Rechteck, es hellt die echte Wand auf und nimmt ihr Licht weg.
import { Color, CustomBlending, MeshBasicNodeMaterial, OneFactor, OneMinusSrcAlphaFactor, Vector2, type Texture } from "three/webgpu";
import { float, Fn, If, mix, mrt, mx_noise_float, positionGeometry, smoothstep, texture, uniform, vec2, vec3, vec4 } from "three/tsl";
import type { F, V2, V3 } from "../../../materials/surface.ts";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import type { Slot } from "./blend.ts";
import { GROUND } from "./layout.ts";

/** Heller als die Wand: `gain` vervielfacht, was da ist, `glow` legt etwas Lampenlicht darüber. `away`: was außerhalb des Kegels bleibt */
const WALL = { gain: 1.55, glow: 0.05, away: 0.3 };
/** Eigener Putz: Helligkeit im Kegel und außerhalb */
const PLASTER = { lit: 0.62, away: 0.035, color: "#d8cdb8" };
/** Was ein Schatten vom Licht nimmt */
const DEPTH = { figures: 0.94, set: 0.66 };
const GOLD = "#f2a22c";
/** So viel größer kommt ein neues Bild an, so viele Bildstufen gröber, und so breit ist die Kante des steigenden Golds (m) */
const ARRIVE = 0.05, COARSE = 2, RIM = 0.09;

/** Alles, was sich je Bild unterscheidet. Beim Weiterschalten wandert es mit der Zeichenfläche von `now` nach `before`. */
const values = () => ({
  fill: uniform(1), arrive: uniform(1), reach: uniform(new Vector2(0, 1)), color: uniform(new Color("#ffffff")),
  /** Kulisse und Figuren: kommt die Ebene neu an, und schwankt sie? */ moves: uniform(new Vector2()), sways: uniform(new Vector2()),
});
export type Values = ReturnType<typeof values>;
export function copyValues(from: Values, to: Values): void {
  to.fill.value = from.fill.value; to.arrive.value = from.arrive.value;
  to.reach.value.copy(from.reach.value); to.color.value.copy(from.color.value); to.moves.value.copy(from.moves.value); to.sways.value.copy(from.sways.value);
}

type Shade = { /** Licht, das die Schatten übrig lassen */ clear: F; /** Anteil Gold */ gold: F; /** Kanten, die sich gerade bewegen */ stir: F };
const noise = (p: V2, cells: number) => mx_noise_float(p.mul(cells)) as unknown as F;

export function createLight({ size: [wide, high], light }: EpilogLook, blank: (slot: Slot) => Texture) {
  const { at, size, ground = false } = light!, floor = high * (GROUND - 0.5);
  const maps = { before: texture(blank("before")), now: texture(blank("now")), own: texture(blank("own")) }, slots = { before: values(), now: values() };
  const on = uniform(0), blend = uniform(1), own = uniform(0), breath = uniform(1), /** 0: Ein neues Bild steht gleich am Ort (`still`). Was sich ändert, meldet es trotzdem */ travel = uniform(1), figures = uniform(new Vector2()), set = uniform(new Vector2());

  /** Maske einer Ebene: verschoben, beim Ankommen größer und weicher, jenseits der Fläche leer */
  const layer = (slot: "before" | "now", p: V2, which: "x" | "y") => {
    const v = slots[slot], coming = v.arrive.oneMinus().mul(v.moves[which]) as unknown as F, off = coming.mul(travel) as unknown as F, by = (which === "x" ? set : figures).mul(v.sways[which]) as unknown as V2;
    const q = p.sub(by).sub(vec2(0, floor)).div(off.mul(ARRIVE).add(1)).add(vec2(0, floor)).toVar() as unknown as V2, uv = q.div(vec2(wide, high)).add(0.5) as unknown as V2;
    const inside = smoothstep(0, 0.04, vec2(wide / 2, high / 2).sub(q.abs()).x.min(vec2(wide / 2, high / 2).sub(q.abs()).y)) as unknown as F;
    return { rgb: maps[slot].sample(uv).bias(off.mul(COARSE)).rgb.mul(inside).toVar() as unknown as V3, uv, coming };
  };
  const shadeOf = (slot: "before" | "now", p: V2): Shade => {
    const v = slots[slot], back = layer(slot, p, "x"), front = layer(slot, p, "y"), dark = front.rgb.y, gold = front.rgb.z;
    // Steht Grün unter dem Blau, war die Figur eben noch nicht golden: Es steigt von unten auf.
    const line = mix(v.reach.x.sub(RIM), v.reach.y.add(RIM), v.fill), over = p.y.sub(floor).sub(line).toVar(), fresh = dark.min(gold).div(gold.max(0.01)).clamp(0, 1) as unknown as F;
    const risen = smoothstep(-RIM, RIM, over).oneMinus(), shine = smoothstep(0.55, 0.95, gold.mul(mix(1, risen, fresh))).toVar() as unknown as F;
    const cover = dark.max(gold) as unknown as F, edge = cover.mul(cover.oneMinus()).mul(4) as unknown as F, rising = smoothstep(RIM * 2.5, RIM, over.abs()).mul(fresh).mul(gold).mul(v.fill.lessThan(1).select(1, 0));
    const stir = edge.mul(front.coming).max(back.rgb.x.mul(back.rgb.x.oneMinus()).mul(4).mul(back.coming)).max(rising) as unknown as F;
    return { clear: back.rgb.x.mul(DEPTH.set).oneMinus().min(cover.mul(DEPTH.figures).oneMinus()).toVar() as unknown as F, gold: shine, stir };
  };

  const picture = () => {
    const p = positionGeometry.xy.toVar() as unknown as V2, old = shadeOf("before", p), next = shadeOf("now", p);
    const clear = mix(old.clear, next.clear, blend) as unknown as F, gold = mix(old.gold, next.gold, blend).toVar() as unknown as F, color = mix(slots.before.color, slots.now.color, blend) as unknown as V3;
    // Kegel: innen fast gleich hell, der Rand läuft weit aus
    const far = p.sub(vec2(...at)).div(vec2(...size)).length().toVar(), cone = smoothstep(1.25, 0.55, far).mul(mix(1, 0.8, far.min(1).pow(2))).toVar() as unknown as F;
    const lamp = color.mul(cone).mul(breath) as unknown as V3;
    const height = p.y.sub(floor).div(high * (1 - GROUND)).clamp(0, 1) as unknown as F, foil = noise(p, 190).mul(0.07).add(noise(p, 9).mul(0.08)).add(mix(0.6, 1.2, height)) as unknown as F;
    const tint = maps.own.sample(p.sub(figures.mul(slots.now.sways.y)).div(vec2(wide, high)).add(0.5) as unknown as V2).toVar();
    const golden = mix(uniform(new Color(GOLD)), tint.rgb, tint.a.mul(own)).mul(foil).mul(cone.mul(0.75).add(0.2)).mul(0.8) as unknown as V3;
    if (ground) {
      // Relief: Unterschied zweier Stellen quer zum Licht, so liegt das Korn schräg beleuchtet da.
      const lean = vec2(-0.006, 0.004), grain = noise(p, 19).sub(noise(p.add(lean) as unknown as V2, 19)).mul(0.36).add(noise(p, 170).mul(0.05)).add(noise(p, 1.7).mul(0.09)).add(1) as unknown as F;
      const plaster = uniform(new Color(PLASTER.color)).mul(grain).mul(lamp.mul(PLASTER.lit).mul(clear).add(color.mul(PLASTER.away).mul(clear.mul(0.5).add(0.5)))) as unknown as V3;
      return vec4(mix(plaster, golden, gold).mul(on), on);
    }
    // Eine Deckkraft unter 0 hellt die Wand auf, so bleiben Korn und Fugen stehen.
    const wall = mix(WALL.away, WALL.gain, cone.mul(breath)).mul(clear).mul(gold.oneMinus()) as unknown as F, add = mix(lamp.mul(WALL.glow).mul(clear), golden, gold) as unknown as V3;
    return vec4(add.mul(on), wall.oneMinus().mul(on));
  };
  // Ist das Licht aus, rechnet das Programm nichts. Ausblenden über `visible` ginge nicht: Dann fehlte es beim Vorwärmen des Raums.
  const result = Fn(() => { const out = vec4(0).toVar(); If(on.greaterThan(0), () => { out.assign(picture()); }); return out; });
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  material.blending = CustomBlending;
  material.blendSrc = material.blendSrcAlpha = OneFactor; material.blendDst = material.blendDstAlpha = OneMinusSrcAlphaFactor;
  material.outputNode = result();
  // Normale und Bewegung der Wand bleiben stehen. In z meldet sich, was sich im Bild gerade bewegt (uncovered.ts), sonst zöge es Schlieren.
  const stir = Fn(() => { const out = float(0).toVar(); If(on.greaterThan(0), () => { out.assign(shadeOf("now", positionGeometry.xy as unknown as V2).stir.mul(on).mul(0.9)); }); return out; })();
  material.mrtNode = mrt({ normal: vec4(0), velocity: vec4(vec3(0, 0, stir), 0) });
  return { material, maps, slots, on, blend, own, breath, travel, figures, set };
}
