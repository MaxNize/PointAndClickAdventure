// Ein Material für Boden, Himmel, Kulisse und Platzhalter. Die Art steht je Ecke (shapes.ts), so bleibt es bei einem Programm.
import { MeshBasicNodeMaterial, type Node, type Texture } from "three/webgpu";
import { attribute, dFdx, dFdy, Fn, If, int, mix, normalWorld, positionWorld, pow, saturate, smoothstep, texture, vec2, vec3 } from "three/tsl";
import { fineness } from "../../materials/filter.ts";
import { STEP } from "./academy/skin.ts";
import { WEST, type Wall } from "./academy/wall.ts";
import { CRAFT, type Craft } from "./craft.ts";
import { as, beam, type Air, type F, type V2, type V3 } from "./air.ts";
import { FACE } from "./incendium.ts";
import { STONE } from "./plan.ts";
import type { Shade } from "./shade.ts";
import { WALL } from "./shapes.ts";
import type { Soil } from "./soil/node.ts";
import { ON } from "./tones.ts";

export function landMaterial(air: Air, shade: Shade, soil: Soil, wall: Wall, craft: Craft, face: Texture): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial(), look = attribute("look", "vec4") as unknown as Node<"vec4">, color = as<V3>(attribute("color", "vec3"));
  m.name = "aussen";
  m.colorNode = Fn(() => {
    const place = as<V3>(positionWorld).toVar(), way = as<V3>(place.sub(air.eye).normalize()).toVar(), result = vec3(0).toVar(), toward = as<F>(saturate(way.dot(air.sun))).toVar();
    // Ableitungen stehen vor den Zweigen, WGSL verbietet sie darin. `fineness`: Bei FSR zählt die Größe des ausgegebenen Bildpunkts.
    const at = as<V2>(place.xz).toVar(), dx = as<V2>(dFdx(at).mul(fineness)).toVar(), dy = as<V2>(dFdy(at).mul(fineness)).toVar(), side = as<V2>(dFdx(place.xy).mul(fineness)).toVar(), rise = as<V2>(dFdy(place.xy).mul(fineness)).toVar(), across = as<V3>(vec3(dx.x, side.y, dx.y)), down = as<V3>(vec3(dy.x, rise.y, dy.y)), light = as<F>(shade.node).toVar();
    const lay = as<V2>(look.zw).toVar(), layX = as<V2>(dFdx(lay).mul(fineness)).toVar(), layY = as<V2>(dFdy(lay).mul(fineness)).toVar();
    const smoky = as<Node<"bool">>(look.x.greaterThan(0.4).and(look.x.lessThan(0.7)));
    If(look.x.greaterThan(1.5).or(smoky), () => {
      result.assign(air.sky(way));
      // Rauch vor dem Himmel: Die Kulisse ist undurchsichtig, deshalb mischt er den Himmel selbst hinein.
      const drift = as<V2>(vec2(place.x, place.y).div(19).sub(vec2(0.03, 0.075).mul(air.time))), puff = as<F>(texture(air.clouds, drift).level(int(2)).r.mul(0.65).add(texture(air.clouds, as<V2>(drift.mul(2.7))).level(int(2)).r.mul(0.35)));
      const dense = smoothstep(0.05, 0.7, look.y.mul(puff.mul(2).sub(0.1))).mul(0.8);
      result.assign(mix(result, color.mul(1.2).add(air.amber.mul(pow(toward, 9)).mul(0.35)), as<F>(smoky.select(dense, 0))));
    }).ElseIf(look.x.greaterThan(0.5), () => {
      result.assign(air.haze(soil.node({ place, normal: as<V3>(normalWorld), at, dx, dy, toward, light, own: color, slab: as<F>(look.y) }), place));
    }).ElseIf(look.x.greaterThan(WALL + STEP * (CRAFT.holz - 0.5)), () => {
      result.assign(air.haze(craft({ place, normal: as<V3>(normalWorld.normalize()), across, down, way, toward, light, own: color, kind: as<F>(look.x), flame: as<F>(look.y), lay, dx: layX, dy: layY }), place, 0.22));
    }).ElseIf(look.x.greaterThan(WALL - STEP / 2), () => {
      result.assign(air.haze(wall({ place, normal: as<V3>(normalWorld.normalize()), way, toward, own: color, kind: as<F>(look.x), haze: as<F>(look.y), lay, dx: layX, dy: layY }), place, 0.22));
    }).ElseIf(look.x.greaterThan(0.2), () => {
      // Incendium: Bruchflächen im Gegenlicht, Schichten, Glut tief in den Rissen, am Fuß Dunst. Vor der Fahrt (`ember` 0) nur der dunkle Umriss.
      const grown = STONE.radius / FACE.radius, span = vec2(FACE.width, FACE.height).mul(grown), uv = place.xy.sub(vec2(STONE.at[0] + FACE.x * grown, STONE.at[1] + FACE.y * grown)).div(span), skin = as<Node<"vec4">>(as<{ grad(a: unknown, b: unknown): unknown }>(texture(face, uv)).grad(side.div(span), rise.div(span))).toVar();
      const n = as<V3>(normalWorld), awake = air.ember, tint = mix(0.62, skin.g.mul(2).sub(0.08), awake.mul(0.75).add(0.25)), rim = pow(saturate(n.dot(way).add(1)), 2.2), plane = saturate(n.x.mul(0.75).add(n.y.mul(0.5)).add(0.12)), top = saturate(n.y);
      const hollow = skin.b.mul(0.8).oneMinus(), rock = color.mul(tint).mul(hollow).mul(beam(ON.meteor.sky).add(beam(ON.meteor.low).mul(plane.mul(plane))).add(beam(ON.meteor.top).mul(top))).add(air.amber.mul(rim).mul(0.2).mul(hollow));
      const heat = skin.r, fire = mix(vec3(0.85, 0.13, 0.02), vec3(1.9, 0.98, 0.3), smoothstep(0.3, 0.95, heat)).mul(heat).mul(1.3).mul(awake);
      const mist = smoothstep(17, -3, place.y).mul(0.5).mul(awake);
      result.assign(air.haze(as<V3>(mix(rock.add(fire), air.glow(as<V3>(vec3(way.x, 0.012, way.z).normalize()), 0.2), mist)), place, 0.3));
    }).ElseIf(look.x.greaterThan(0.05), () => {
      // Laub gegen die Sonne: vorn dunkel, warm an den Rändern der Ballen und wo durch Lücken die ferne Seite der Krone zu sehen ist.
      const awake = as<F>(look.x.greaterThan(0.14).select(air.ember, 1)), fog = look.y.mul(awake).mul(as<F>(look.x.greaterThan(0.09).and(look.x.lessThan(0.11)).select(0.3, 1))), flat = air.glow(as<V3>(vec3(way.x, 0.012, way.z).normalize()), 0.15), top = saturate(normalWorld.y).mul(0.4).add(0.75), leafy = as<Node<"bool">>(look.x.lessThan(0.09)), below = as<Node<"bool">>(look.x.lessThan(0.11));
      const through = as<F>(smoothstep(-0.3, 0.65, normalWorld.normalize().dot(way)).mul(pow(toward, 10)).mul(0.3)), slope = as<F>(pow(toward, 6).mul(0.05));
      // Laub am Fuß der Akademie: jeder Ballen links und oben warm gestreift, innen fast schwarz
      const n = as<V3>(normalWorld.normalize()), swept = as<F>(pow(saturate(n.dot(WEST).mul(0.6).add(0.4)), 2.2)), clump = as<V3>(color.mul(beam(ON.leaves.sky).mul(n.y.mul(0.5).add(0.7)).add(beam(ON.leaves.low).mul(swept))));
      result.assign(air.haze(as<V3>(mix(as<V3>(leafy.not().and(below).select(clump, color.mul(top).mul(awake.mul(0.94).add(0.06)))).add(air.amber.mul(beam(ON.leaves.through)).mul(as<F>(leafy.select(through, below.select(0, slope.mul(awake)))))), flat, fog.mul(0.95))), place, as<F>(fog.mul(0.65).add(0.35))));
    }).ElseIf(look.x.greaterThan(0.015), () => {
      result.assign(air.haze(soil.stone({ place, normal: as<V3>(normalWorld.normalize()), across, down, way, toward, light, own: color, above: as<F>(look.y) }), place, 0.22));
    }).Else(() => {
      const n = as<V3>(normalWorld), rim = pow(saturate(n.dot(way).add(1)), 3).mul(pow(toward, 3)), sunny = saturate(n.dot(air.sun)).mul(light.mul(0.8).add(0.2));
      const grime = as<F>(texture(air.clouds, as<V2>(place.xy.div(11))).level(int(1)).r.mul(0.7).add(0.62)), body = color.mul(grime).mul(beam(ON.rest.sky).mul(n.y.mul(0.35).add(0.65)).add(beam(ON.rest.low).mul(sunny))).add(air.amber.mul(rim).mul(0.55)).add(color.mul(soil.warmth(place)).mul(1.4));
      result.assign(air.haze(as<V3>(mix(body, color.mul(look.y), saturate(look.y.mul(4)))), place, 0.22));
    });
    return air.veil(as<V3>(result));
  })();
  return m;
}
