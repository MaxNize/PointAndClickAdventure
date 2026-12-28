// Was Menschen neben den Weg gebaut haben: Zaun aus verwittertem Holz, Laternen aus Gusseisen und Glas. Maserung und Rost liegen auf
// derselben Karte wie das Mauerwerk der Akademie (academy/courses.ts). `look`: x = Stoff, y = Schein der eigenen Flamme, z und w = Lage im Muster.
import type { BufferGeometry, DataArrayTexture, Node } from "three/webgpu";
import { cross, exp, mix, normalize, pow, saturate, smoothstep, step, texture, vec3 } from "three/tsl";
import { TILE } from "./academy/courses.ts";
import { LAYER, STEP } from "./academy/skin.ts";
import { WEST } from "./academy/wall.ts";
import { as, beam, tone, type Air, type F, type V2, type V3 } from "./air.ts";
import { SUN, type V3 as Point } from "./plan.ts";
import { ON } from "./tones.ts";
import { dress, WALL } from "./shapes.ts";
import type { Soil } from "./soil/node.ts";

/** Stoffe nach den Lagen der Karte. Glas hat kein Muster, dort ist die Lage der Ort auf der Scheibe (−1 bis 1). */
export const CRAFT = { holz: LAYER.holz, eisen: LAYER.eisen, glas: 7 } as const;
/** So viel feiner als Mauerwerk liegt das Muster: eine Kachel sind 1,28 m. */
const FINE = 10;
const GLOW = 0.3;

/** Bauteil in seinem Stoff. `size`: Umfang und Länge (m) von rund gebauten Teilen, sonst zählt die Lage je Seite. `flame`: Ort der Flamme, die es anleuchtet */
export function made(source: BufferGeometry, color: string, kind: keyof typeof CRAFT, size: readonly [number, number], flame?: Point, shift = 0): BufferGeometry {
  const flat = source.index ? source.toNonIndexed() : source, uv = flat.attributes.uv!.clone(), g = dress(flat, color, WALL + STEP * CRAFT[kind]), { position, look } = g.attributes;
  for (let i = 0; i < position!.count; i++) {
    const near = flame ? Math.exp(-Math.hypot(position!.getX(i) - flame[0], position!.getY(i) - flame[1], position!.getZ(i) - flame[2]) / GLOW) : 0;
    if (kind === "glas") look!.setXYZW(i, look!.getX(i), 1, uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1);
    else look!.setXYZW(i, look!.getX(i), near, (uv.getX(i) * size[0] + shift) * FINE, (uv.getY(i) * size[1] + shift) * FINE);
  }
  return g;
}

type V4 = Node<"vec4"> & { r: F; g: F; b: F; a: F };
/** `across`, `down`: Weg im Raum zum nächsten Bildpunkt, `dx`, `dy`: derselbe Weg im Muster */
export type CraftSpot = { place: V3; normal: V3; across: V3; down: V3; way: V3; toward: F; light: F; own: V3; kind: F; flame: F; lay: V2; dx: V2; dy: V2 };

export function createCraft(air: Air, soil: Soil, courses: DataArrayTexture) {
  const rust = tone("#6a3820"), silver = tone("#75685a"), fire = tone("#ffb04a");
  return ({ place, normal, across, down, way, toward, light, own, kind, flame, lay, dx, dy }: CraftSpot): V3 => {
    const layer = as<F>(kind.sub(WALL).div(STEP).round()).toVar(), glass = as<F>(step(CRAFT.glas - 0.5, layer)).toVar(), iron = as<F>(step(CRAFT.eisen - 0.5, layer).mul(glass.oneMinus())).toVar(), wood = as<F>(step(layer, CRAFT.holz + 0.5));
    const grid = 1 / TILE, skin = as<V4>(as<{ grad(a: unknown, b: unknown): { depth(n: unknown): unknown } }>(texture(courses as never, lay.mul(grid))).grad(dx.mul(grid), dy.mul(grid)).depth(layer.min(CRAFT.eisen).toInt())).toVar();
    // Richtungen des Musters aus den Nachbarpunkten, denn Stangen liegen schräg. Der Betrag fällt heraus.
    const a = as<V3>(cross(down, normal)).toVar(), b = as<V3>(cross(normal, across)).toVar(), side = as<V3>(a.mul(dx.x).add(b.mul(dy.x))).toVar(), rise = as<V3>(a.mul(dx.y).add(b.mul(dy.y))).toVar();
    const bump = as<F>(iron.mul(-1.6).add(3)), unit = (v: V3) => as<V3>(v.div(v.length().max(1e-12))), n = as<V3>(normalize(normal.add(unit(side).mul(skin.r.sub(0.5).mul(bump))).add(unit(rise).mul(skin.g.sub(0.5).mul(bump))))).toVar();
    // Holz: grau verwitterte Fasern über dunklem Kern, Risse fast schwarz. Eisen: wenig Rost, dazwischen glatt
    const grey = as<F>(smoothstep(0.42, 0.7, skin.b).mul(wood)), rusty = as<F>(smoothstep(0.5, 0.08, skin.a).mul(iron)).toVar(), open = as<F>(mix(skin.a, 1, iron));
    const base = as<V3>(mix(mix(own, silver, grey.mul(0.45)), rust, rusty.mul(0.75))).mul(mix(skin.b.mul(1.9).add(0.02), skin.b.mul(1.2).add(0.25), iron)).toVar();
    const sun = as<F>(saturate(n.dot(air.sun).div(SUN[1]).mul(0.4)).mul(2.5).mul(light)), west = as<F>(pow(saturate(n.dot(WEST).mul(0.6).add(0.4)), iron.mul(-2).add(5)));
    const sky = mix(beam(ON.wood.sky), beam(ON.iron.sky), iron).mul(n.y.mul(0.5).add(0.65)).mul(open), bounce = beam(ON.wood.bounce).mul(n.y.oneMinus().mul(0.5)), low = mix(beam(ON.wood.low), beam(ON.iron.low), iron).mul(sun.mul(iron.mul(0.55).add(0.45)).add(west.mul(2.6))).mul(open);
    const shine = as<F>(pow(saturate(as<V3>(way.sub(n.mul(n.dot(way).mul(2)))).dot(WEST)), 12).mul(iron).mul(rusty.oneMinus()).mul(0.7).mul(skin.b.add(0.3))), rim = as<F>(pow(saturate(n.dot(way).add(1)), 3).mul(pow(toward, 3)).mul(mix(as<F>(smoothstep(-0.1, 0.6, n.dot(WEST)).mul(0.4).add(0.03)), 0.16, iron)).mul(open));
    const solid = base.mul(as<V3>(sky.add(bounce).add(low).add(soil.warmth(place).mul(1.4)).add(fire.mul(flame.mul(flame)).mul(n.y.mul(0.35).add(0.9)).mul(3.4)))).add(air.amber.mul(rim.add(shine))).add(fire.mul(flame.mul(flame)).mul(0.1).mul(skin.b));
    // Scheibe: unten die Flamme mit hellem Kern, darum ihr Schein auf rußigem Glas, am Rand spiegelt sich der Abend
    const x = lay.x, y = lay.y, heart = exp(x.mul(x).mul(9).add(pow(y.add(0.22), 2).mul(y.greaterThan(-0.22).select(2.6, 9))).negate()), halo = exp(x.mul(x).mul(1.1).add(pow(y.add(0.15), 2).mul(0.9)).negate()), sooty = as<F>(smoothstep(0.35, 1.05, y).mul(0.55).oneMinus());
    const pane = own.mul(halo.mul(1.75).mul(sooty).add(0.12)).add(vec3(1.6, 1.05, 0.42).mul(heart)).add(air.rose.mul(smoothstep(0.7, 1, x.abs().max(y.abs()))).mul(0.12));
    return as<V3>(mix(solid, pane, glass));
  };
}
export type Craft = ReturnType<typeof createCraft>;
