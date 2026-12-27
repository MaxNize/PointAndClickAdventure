// Mauern, Dächer, Kupfer und Fels der Akademie im Programm der Kulisse. Licht wie auf Boden und Wegstein: Von links streift der
// Abend die Flächen, rechts liegt kühler Schatten, von unten kommt Schein von der Wiese. Farben linear.
import type { DataArrayTexture, Node } from "three/webgpu";
import { exp, mix, normalize, pow, reflect, saturate, smoothstep, step, texture, vec2, vec3 } from "three/tsl";
import { as, beam, tone, type Air, type F, type V2, type V3 } from "../air.ts";
import { SCHOOL, SUN } from "../plan.ts";
import { ON } from "../tones.ts";
import { WALL } from "../shapes.ts";
import type { SoilMaps } from "../soil/node.ts";
import { TILE } from "./courses.ts";
import { LAYER, SLIM, STEP } from "./skin.ts";

type V4 = Node<"vec4"> & { r: F; g: F; b: F; a: F };
/** `lay`: Lage im Muster (m), `dx`, `dy`: Weg darin zum nächsten Bildpunkt, `haze`: Abendluft vor den hinteren Reihen */
export type WallSpot = { place: V3; normal: V3; way: V3; toward: F; own: V3; kind: F; haze: F; lay: V2; dx: V2; dy: V2 };

/** Der helle Himmel rund um die Sonne, vom Platz aus links hinter der Akademie */
export const WEST = as<V3>(normalize(vec3(-0.8, 0.16, -0.32)));

export function createWall(air: Air, courses: DataArrayTexture, { crumb }: Pick<SoilMaps, "crumb">) {
  const moss = tone("#2c2a12"), patina = tone("#3f5a4a"), hewn = tone("#4a3230"), bare = tone("#3d2c27"), soot = tone("#0c0709");
  const west = WEST, east = normalize(vec3(0.75, 0.25, 0.5));

  return ({ place, normal, way, toward, own, kind, haze, lay, dx, dy }: WallSpot): V3 => {
    const read = (map: unknown, scale: number) => as<{ grad(a: unknown, b: unknown): unknown }>(texture(map as never, lay.mul(scale))).grad(dx.mul(scale), dy.mul(scale));
    const stuff = as<F>(kind.sub(WALL).div(STEP)).toVar(), layer = as<F>(stuff.round()).toVar(), broadside = as<F>(saturate(stuff.sub(layer).div(SLIM)).mul(0.85).oneMinus()).toVar(), is = (n: number) => as<F>(step(n - 0.5, layer).mul(step(layer, n + 0.5)));
    const slate = is(LAYER.schiefer), copper = is(LAYER.kupfer), crag = is(LAYER.fels), brick = is(LAYER.ziegel), near = as<F>(haze.oneMinus()).toVar(), up = as<F>(place.y.sub(SCHOOL.at[1])).toVar();
    const skin = as<V4>(as<{ depth(n: unknown): unknown }>(read(courses, 1 / TILE)).depth(layer.toInt())).toVar(), grit = as<V4>(read(crumb, 1 / 34)).toVar(), broad = as<V4>(read(air.clouds, 1 / 27)).toVar();
    const run = as<F>(as<V4>(as<{ grad(a: unknown, b: unknown): unknown }>(texture(air.clouds, lay.mul(vec2(1 / 9, 1 / 90)))).grad(dx.mul(vec2(1 / 9, 1 / 90)), dy.mul(vec2(1 / 9, 1 / 90)))).r).toVar();
    // Tangente quer zur Wand, Falllinie hinauf: dieselben Richtungen wie in skin.ts
    const side = as<V3>(normalize(vec3(normal.z, 0, normal.x.negate()).add(vec3(1e-4, 0, 0)))), rise = as<V3>(normal.cross(side)), tilt = as<V2>(skin.rg.sub(0.5).mul(crag.mul(1.6).add(3.4)).mul(near.mul(0.75).add(0.25))).toVar();
    const n = as<V3>(normalize(normal.add(side.mul(tilt.x)).add(rise.mul(tilt.y)))).toVar(), open = as<F>(mix(1, skin.a, near.mul(0.6).add(0.4))).toVar();
    // Ton: Stein für Stein, darüber Korn, große Flecken aus fünf Jahrhunderten und Wasserläufe
    const stone = as<F>(skin.b.sub(0.5).mul(2.4).mul(near.mul(0.7).add(0.3)).add(1)), grain = as<F>(grit.g.sub(0.5).mul(near.mul(0.9).add(0.2)).add(1)), old = as<F>(mix(1, broad.r.mul(1.1).add(0.45), near.mul(0.75).add(0.25))), wet = as<F>(smoothstep(0.42, 0.72, run).mul(0.45).oneMinus());
    const damp = as<F>(smoothstep(15, 1, up.add(broad.g.sub(0.5).mul(16))).mul(near)).toVar(), sooty = as<F>(brick.mul(smoothstep(13, 27, up.add(run.sub(0.5).mul(9)))));
    const green = as<F>(copper.mul(saturate(run.mul(1.5).sub(0.32).add(skin.b.sub(0.5)).add(n.y.mul(0.3))))), mossy = as<F>(saturate(damp.mul(smoothstep(0.45, 0.75, broad.g.add(n.y.mul(0.35))))).mul(copper.oneMinus()));
    const quarry = as<V3>(mix(mix(own, hewn, as<F>(is(LAYER.quader).mul(near).mul(0.42))), bare, crag.mul(0.6)));
    const base = as<V3>(mix(mix(mix(quarry, patina.mul(0.42), green.mul(0.75)), moss, mossy.mul(crag.mul(-0.3).add(0.6))), soot, sooty.mul(0.8))).mul(stone).mul(grain).mul(old).mul(wet).mul(damp.mul(0.25).oneMinus()).toVar();
    // Licht
    const glow = as<F>(pow(saturate(n.dot(west).mul(0.62).add(0.38)), 2)).toVar(), sun = as<F>(saturate(n.dot(air.sun).div(SUN[1]).mul(0.4))), high = as<F>(smoothstep(2, 34, up).mul(0.45).add(0.55).max(crag));
    const sky = beam(ON.wall.sky).mul(crag.mul(-0.4).add(1)).mul(near.mul(0.5).add(0.5)).mul(n.y.mul(0.5).add(0.72)).mul(open), cool = beam(ON.wall.cool).mul(near).mul(saturate(n.dot(east))).mul(open), warm = beam(ON.wall.low).mul(glow.mul(near.mul(1.35).add(0.2)).mul(crag.mul(0.1).add(1)).add(sun.mul(2))).mul(high).mul(open).mul(broadside), meadow = beam(ON.wall.bounce).mul(n.y.oneMinus().mul(0.5)).mul(exp(up.div(-13)));
    // Glatter Schiefer und Kupferblech spiegeln den hellen Himmel, Stein nur am Rand
    const shine = as<F>(pow(saturate(as<V3>(reflect(way, n)).dot(west)), 7).mul(copper.mul(0.13).add(slate.mul(0.05))).mul(open).mul(stone)), rim = as<F>(pow(saturate(n.dot(way).add(1)), 3).mul(pow(toward, 3)).mul(open).mul(crag.mul(0.6).oneMinus()).mul(broadside));
    const lit = base.mul(as<V3>(sky.add(cool).add(warm).add(meadow))).add(air.amber.mul(rim.mul(0.4).add(shine).mul(near.mul(0.5).add(0.5))));
    // Unten steht Abenddunst vor den Mauern.
    const low = as<F>(exp(up.max(0).div(-5)).mul(0.17));
    return as<V3>(mix(lit, air.glow(as<V3>(normalize(vec3(way.x, 0.012, way.z))), 0.1).mul(0.24), low));
  };
}
export type Wall = ReturnType<typeof createWall>;
