// Ein Material für Boden, Himmel, Kulisse und Platzhalter. Die Art steht je Ecke (shapes.ts), so bleibt es bei einem Programm.
import { MeshBasicNodeMaterial, type Node } from "three/webgpu";
import { attribute, dFdx, dFdy, Fn, If, int, mix, normalWorld, normalize, positionWorld, pow, saturate, smoothstep, texture, vec2, vec3 } from "three/tsl";
import { as, tone, type Air, type F, type V2, type V3 } from "./air.ts";
import type { Shade } from "./shade.ts";

export function landMaterial(air: Air, shade: Shade): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial(), look = attribute("look", "vec2") as unknown as Node<"vec2">, color = as<V3>(attribute("color", "vec3"));
  const soil = tone("#3a241a"), straw = tone("#8a5a30");
  m.name = "aussen";
  m.colorNode = Fn(() => {
    const place = as<V3>(positionWorld).toVar(), way = as<V3>(place.sub(air.eye).normalize()).toVar(), result = vec3(0).toVar(), toward = as<F>(saturate(way.dot(air.sun))).toVar();
    // Ableitungen stehen vor den Zweigen, WGSL verbietet sie darin.
    const at = as<V2>(place.xz).toVar(), dx = dFdx(at).toVar(), dy = dFdy(at).toVar(), light = as<F>(shade.node).toVar();
    const grain = (size: number, turn: V2) => as<{ grad(a: unknown, b: unknown): Node<"vec4"> }>(texture(air.clouds, turn.div(size))).grad(dx.div(size), dy.div(size));
    const smoky = as<Node<"bool">>(look.x.greaterThan(0.4).and(look.x.lessThan(0.7)));
    If(look.x.greaterThan(1.5).or(smoky), () => {
      result.assign(air.sky(way));
      // Rauch vor dem Himmel: Die Kulisse ist undurchsichtig, deshalb mischt er den Himmel selbst hinein.
      const drift = as<V2>(vec2(place.x, place.y).div(19).sub(vec2(0.03, 0.075).mul(air.time))), puff = as<F>(texture(air.clouds, drift).level(int(2)).r.mul(0.65).add(texture(air.clouds, as<V2>(drift.mul(2.7))).level(int(2)).r.mul(0.35)));
      const dense = smoothstep(0.05, 0.7, look.y.mul(puff.mul(2).sub(0.1))).mul(0.8);
      result.assign(mix(result, color.mul(1.2).add(air.amber.mul(pow(toward, 9)).mul(0.35)), as<F>(smoky.select(dense, 0))));
    }).ElseIf(look.x.greaterThan(0.5), () => {
      const wide = grain(9.5, at).toVar(), mid = grain(1.37, as<V2>(vec2(at.y, at.x))).toVar(), fine = grain(0.31, at).toVar(), far = place.sub(air.eye).length();
      const slope = wide.zw.sub(0.5).mul(0.5).add(mid.wz.sub(0.5).mul(0.9)).add(fine.zw.sub(0.5).mul(0.85)), n = as<V3>(normalize(normalWorld.sub(vec3(slope.x, 0, slope.y).mul(1.5))));
      const sunny = as<F>(saturate(n.dot(air.sun))).mul(light), field = as<F>(smoothstep(0.25, 1.1, place.y.negate())), swell = air.gust(at, as<F>(air.time));
      const base = mix(soil.mul(mid.r.mul(0.7).add(0.45)).mul(fine.r.mul(0.6).add(0.7)), straw.mul(0.4).mul(mid.r.add(0.4)), field);
      // Streiflicht auf Krumen und, wo Gras steht, dessen Schein im Gegenlicht
      const sheen = pow(toward, 7).mul(0.34).add(pow(toward, 90).mul(0.6)).add(0.03).mul(light).mul(field).mul(swell.mul(1.1).add(0.4)).mul(mid.r.mul(0.9).add(0.3)).mul(smoothstep(8, 60, far).mul(0.5).add(0.12));
      const lit = base.mul(vec3(0.3, 0.2, 0.24).add(vec3(5.2, 2.7, 1.05).mul(sunny))).add(air.gold.mul(vec3(1, 0.7, 0.34)).mul(sheen));
      result.assign(air.haze(as<V3>(lit), place));
    }).Else(() => {
      const n = as<V3>(normalWorld), rim = pow(saturate(n.dot(way).add(1)), 3).mul(pow(toward, 3)), sunny = saturate(n.dot(air.sun)).mul(light.mul(0.8).add(0.2));
      const lit = as<F>(look.x.greaterThan(0.1).select(air.ember, 1)), grime = as<F>(texture(air.clouds, as<V2>(place.xy.div(11))).level(int(1)).r.mul(0.7).add(0.62)), body = color.mul(as<F>(look.x.lessThan(0.1).select(grime, 1))).mul(vec3(0.42, 0.28, 0.34).mul(n.y.mul(0.35).add(0.65)).add(vec3(3.4, 1.7, 0.7).mul(sunny))).add(air.amber.mul(rim).mul(0.55));
      result.assign(air.haze(as<V3>(mix(body, color.mul(look.y).mul(lit), saturate(look.y.mul(4)).mul(lit))), place, 0.22));
    });
    return air.veil(as<V3>(result));
  })();
  return m;
}
