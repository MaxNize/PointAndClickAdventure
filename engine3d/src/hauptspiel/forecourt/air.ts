// Himmel, Dunst und Wind des Vorplatzes als TSL-Bausteine. Boden und Gras rechnen mit denselben Funktionen, deshalb gehen sie in
// der Ferne ohne Kante ineinander und in den Himmel über. Farben linear, abgeleitet aus „Akademie mit Incendium“.
import { Vector3, type Node, type Texture } from "three/webgpu";
import { Color } from "three/webgpu";
import { dFdx, dFdy, exp, float, int, mix, normalize, pow, saturate, sin, smoothstep, texture, uniform, vec2, vec3 } from "three/tsl";
import { DISC, SUN } from "./plan.ts";
import { HEAVEN, type Rgb } from "./tones.ts";

export type F = Node<"float">;
export type V2 = Node<"vec2">;
export type V3 = Node<"vec3">;
/** TSL-Typen kennen nicht jede Mischung aus Zahl und Knoten, hier steht die Umwandlung einmal. */
export const as = <T>(node: unknown): T => node as T;
export const tone = (hex: string): V3 => as<V3>(uniform(new Color(hex)));
/** Licht aus tones.ts */
export const beam = (rgb: Rgb): V3 => as<V3>(vec3(...rgb));

export const createAir = (clouds: Texture) => {
  const time = uniform(0), before = uniform(0), gale = uniform(1), eye = uniform(new Vector3()), eyeBefore = uniform(new Vector3());
  /** 0: Blende zu, alles Violett. 1: der volle Abend */
  const open = uniform(1);
  /** Glimmen der Risse im Incendium */
  const ember = uniform(1);
  const disc = uniform(new Vector3(...DISC)), sun = uniform(new Vector3(...SUN));
  const violet = tone(HEAVEN.violet), rose = tone(HEAVEN.rose), amber = tone(HEAVEN.amber), gold = tone(HEAVEN.gold);

  /** Himmel ohne Wolken und Scheibe. `strength`: wie viel vom Schein um die Sonne dazukommt */
  const glow = (way: V3, strength = 1): V3 => {
    const up = as<F>(way.y.max(0)), near = as<F>(saturate(way.dot(disc))).toVar(), side = as<F>(pow(near.mul(0.5).add(0.5), 3));
    const ember = mix(rose.mul(0.95), amber.mul(1.7), side), base = mix(mix(ember, rose.mul(side.mul(1.15).add(0.55)), smoothstep(0.0, HEAVEN.bands[0], up)), violet.mul(1.05), smoothstep(0.1, HEAVEN.bands[1], up));
    const low = exp(up.mul(-9)).mul(0.75).add(0.25), halo = pow(near, 26).mul(0.55).add(pow(near, 420).mul(3.4)).mul(low), core = pow(near, 3200).mul(2.4);
    return as<V3>(base.add(gold.mul(halo).mul(strength)).add(beam(HEAVEN.core).mul(core).mul(strength)));
  };
  /** Vor der Blende bleibt vom Abend nur ein violetter Schein. */
  const veil = (color: V3): V3 => as<V3>(mix(beam(HEAVEN.veil).mul(color.dot(beam(HEAVEN.weigh)).mul(0.22).add(0.012)), color, open));

  /** Eine Wolkenschicht: Dichte und wie weit die Sonne von unten hineinleuchtet. Ein zweiter, feiner Griff franst die Ränder aus. */
  const layer = (way: V3, size: V2, speed: number, channel: "r" | "g", from: number, to: number) => {
    const plane = way.xz.div(way.y.add(0.11)).toVar(), at = as<V2>(plane.mul(size).add(vec2(0.87, 0.25).mul(time.mul(speed)))).toVar(), gx = dFdx(at).toVar(), gy = dFdy(at).toVar();
    const read = (place: V2, scale: number) => as<Node<"vec4">>(as<{ grad(a: unknown, b: unknown): unknown }>(texture(clouds, place)).grad(gx.mul(scale), gy.mul(scale)));
    const here = read(at, 1)[channel].toVar(), ragged = read(as<V2>(at.mul(5.3).add(time.mul(speed * 1.7))), 5.3).r.sub(0.5).mul(0.3), toward = read(as<V2>(at.add(vec2(sun.x, sun.z).mul(0.03))), 1)[channel];
    return { cover: as<F>(smoothstep(from, to, here.add(ragged))), lit: as<F>(saturate(here.sub(toward).mul(5).add(ragged.mul(1.5)).add(0.36))) };
  };
  const sky = (way: V3): V3 => {
    const base = glow(way).toVar(), near = as<F>(saturate(way.dot(disc))).toVar(), low = as<F>(smoothstep(0.004, 0.05, way.y));
    const shine = as<V3>(base.add(beam(HEAVEN.disc).mul(smoothstep(0.0128, 0.0112, way.dot(disc).acos()).mul(open))));
    const high = layer(way, as<V2>(vec2(0.3, 0.42)), 0.0016, "g", 0.52, 0.92), deep = layer(way, as<V2>(vec2(0.36, 0.7)), 0.0034, "r", 0.54, 0.74);
    // Weit weg von der Sonne glühen nur noch die Ränder, rosa statt golden.
    const warm = as<V3>(mix(rose.mul(0.85), beam(HEAVEN.cloud), pow(near, 48))), dark = as<V3>(mix(violet.mul(HEAVEN.shadow[0]), rose.mul(HEAVEN.shadow[1]), pow(near, 30)));
    const thin = mix(shine, warm.mul(high.lit.mul(0.9).add(0.3)), high.cover.mul(0.62).mul(low));
    return as<V3>(mix(thin, mix(dark, warm, pow(deep.lit, 1.8)), deep.cover.mul(HEAVEN.shadow[2]).mul(low).mul(as<F>(smoothstep(0.62, 0.16, way.y)).mul(0.75).add(0.25))));
  };

  /** Dunst nach Entfernung, in Senken dichter. Zur Sonne hin leuchtet er. */
  const haze = (color: V3, place: V3, amount: F | number = 1): V3 => {
    const path = place.sub(eye).toVar(), far = path.length().toVar(), way = as<V3>(path.div(far));
    const flat = normalize(vec3(way.x, way.y.max(0.012), way.z)), deep = smoothstep(0, 9, place.y.negate());
    const thick = float(1).sub(exp(far.mul(deep.mul(0.0009).add(deep.mul(deep).mul(0.0013)).add(0.00024)).negate()));
    return as<V3>(mix(color, glow(as<V3>(flat), 0.22), saturate(thick.mul(amount))));
  };

  /** Böen ziehen als Wellen über das Feld, dazu zittert jeder Halm für sich. `when`: Zeit, `own`: Zufall des Halms */
  const gust = (at: V2, when: F): F => as<F>(smoothstep(0.36, 0.74, texture(clouds, at.mul(vec2(0.0125, 0.0066)).sub(vec2(0.068, 0.016).mul(when))).level(int(1)).r));
  const wind = (at: V2, when: F, own: F): F => {
    const wave = gust(at, when).toVar(), beat = when.mul(own.mul(4).add(4.2)).add(own.mul(43)).add(at.x.mul(0.9));
    return as<F>(gale.mul(wave.mul(0.72).add(0.1).add(sin(beat).mul(wave.mul(0.09).add(0.035)))));
  };
  return { clouds, time, before, gale, eye, eyeBefore, open, ember, disc, sun, glow, veil, sky, haze, gust, wind, violet, rose, amber, gold };
};
export type Air = ReturnType<typeof createAir>;
