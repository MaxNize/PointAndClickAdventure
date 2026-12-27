// Boden im Programm der Kulisse: Krume aus zwei verschobenen Griffen (so wiederholt sie sich nicht sichtbar), darüber Klumpen,
// der Platz mit Weg und Spuren, die Abdrücke des Gefährts und der warme Schein der Laternen. Farben linear.
import { Vector3, type Node, type Texture } from "three/webgpu";
import { float, fract, floor, int, mix, pow, saturate, sin, smoothstep, texture, uniform, vec2 } from "three/tsl";
import { as, beam, tone, type Air, type F, type V2, type V3 } from "../air.ts";
import { FIELD, SUN } from "../plan.ts";
import { ON } from "../tones.ts";
import { CRUMB } from "./crumb.ts";
import { BRIGHT } from "./fields.ts";
import { LANE } from "./prints.ts";
import { YARD } from "./yard.ts";

type V4 = Node<"vec4"> & { r: F; g: F; b: F; a: F };
export type SoilMaps = { crumb: Texture; yard: Texture; prints: Texture; ground: Texture };
/** Feldstein. `across`, `down`: Weg im Raum zum nächsten Bildpunkt, `above`: 0 am Boden, 1 frei */
export type StoneSpot = { place: V3; normal: V3; across: V3; down: V3; way: V3; toward: F; light: F; own: V3; above: F };
export type Spot = { place: V3; normal: V3; at: V2; dx: V2; dy: V2; toward: F; light: F; /** Trittplatten: eigene Farbe und wie sehr sie zählt */ own: V3; slab: F };

export function createSoil(air: Air, { crumb, yard, prints, ground }: SoilMaps) {
  /** Uhr des Gefährts als Anteil bis zur Ankunft */
  const clock = uniform(1), lantern = uniform(new Vector3(0, -99, 0)), lamp = uniform(1);
  const earth = tone("#47301f"), dust = tone("#86664a"), gravel = tone("#74665c"), straw = tone("#8a5a30"), shine = tone("#ff9d45");
  const read = (map: Texture, uv: V2, dx: V2, dy: V2) => as<V4>(as<{ grad(a: unknown, b: unknown): unknown }>(texture(map, uv)).grad(dx, dy));
  /** Karte über einem festen Ausschnitt, `inside` läuft an ihrem Rand aus */
  const sheet = (map: Texture, box: { x: number; z: number; width: number; depth: number }, { at, dx, dy }: Spot) => {
    const size = vec2(box.width, box.depth), uv = as<V2>(at.sub(vec2(box.x, box.z)).div(size)).toVar(), edge = as<V2>(uv.sub(0.5).abs()).toVar();
    return { map: as<V4>(read(map, uv, as<V2>(dx.div(size)), as<V2>(dy.div(size))).toVar()), inside: as<F>(smoothstep(0.5, 0.47, edge.x).mul(smoothstep(0.5, 0.44, edge.y))) };
  };
  /** Warmes Licht an einem Ort, auch für Steine und Pfosten */
  const warmth = (place: V3): V3 => { const d = as<V3>(place.sub(lantern)).toVar(); return as<V3>(shine.mul(as<F>(float(0.34).div(d.dot(d).add(0.16)))).mul(lamp)); };

  const node = (spot: Spot): V3 => {
    const { place, normal, at, dx, dy, toward, light, own, slab } = spot;
    const wide = read(air.clouds, as<V2>(at.div(9.5)), as<V2>(dx.div(9.5)), as<V2>(dy.div(9.5))).toVar(), pick = as<F>(wide.r.mul(9)).toVar(), step = as<F>(floor(pick)), part = as<F>(fract(pick));
    const shift = (n: F) => as<V2>(sin(vec2(3, 7).mul(n)).mul(0.5)), uv = as<V2>(at.div(CRUMB)).toVar(), ux = as<V2>(dx.div(CRUMB)).toVar(), uy = as<V2>(dy.div(CRUMB)).toVar();
    const one = as<V4>(read(crumb, as<V2>(uv.add(shift(step))), ux, uy)), two = as<V4>(read(crumb, as<V2>(uv.add(shift(as<F>(step.add(1))))), ux, uy));
    const fine = as<V4>(mix(one, two, smoothstep(0.25, 0.75, part)).toVar()), clods = as<V4>(read(crumb, as<V2>(uv.mul(0.223).add(0.37)), as<V2>(ux.mul(0.223)), as<V2>(uy.mul(0.223))).toVar());
    const land = as<V4>(texture(ground, as<V2>(at.sub(vec2(FIELD.x, FIELD.z)).div(vec2(FIELD.width, FIELD.depth)))).level(int(0))), far = as<F>(place.sub(air.eye).length()).toVar(),
      // Nah an der Kamera ist die Karte des Platzes grob (3 cm je Punkt). Die Krume verschiebt dort ihren Ort, so enden Schatten und Spuren an Körnern statt weich.
      frayed = as<V2>(at.add(vec2(fine.b, fine.g).sub(0.5).add(vec2(clods.b, clods.g).sub(0.5).mul(0.6)).mul(as<F>(smoothstep(18, 6, far).mul(0.11))))), lot = sheet(yard, YARD, { ...spot, at: frayed }), lane = sheet(prints, LANE, spot);
    // Abdruck erst, wenn der Fuß aufgesetzt hat
    const pressed = as<F>(lane.map.a.mul(lane.inside).mul(smoothstep(-0.002, 0.004, clock.sub(lane.map.b)))).toVar();
    // Zwischen den Büscheln am Rand liegt trockenes Gras, so läuft die Wiese in die Erde aus.
    const worn = as<F>(saturate(mix(land.a, lot.map.g, lot.inside))).toVar(), turf = as<F>(smoothstep(0.02, 0.34, land.g).mul(clods.g.add(0.45)).min(1)), field = as<F>(smoothstep(0.25, 1.1, place.y.negate()).max(turf.mul(0.85)).mul(worn.oneMinus())).toVar();
    // Kies liegt in Nestern, dazwischen ist die Erde festgetreten. Weiter weg zählt nur noch die große Form, sonst glitzert der Boden wie Schuppen.
    const nest = as<F>(smoothstep(0.52, 0.78, wide.g)).toVar(), calm = as<F>(mix(0.95, 0.3, smoothstep(5, 17, far)));
    const loose = as<F>(calm.mul(nest.mul(0.55).add(0.45)).mul(mix(1, 0.55, worn.mul(0.8).add(pressed.mul(0.6)).add(slab).min(1)))), grit = mix(1, fine.r.mul(BRIGHT), loose), lumps = mix(1, clods.r.mul(BRIGHT).min(2), as<F>(slab.oneMinus().mul(0.5))), form = mix(1, lot.map.r.mul(BRIGHT), lot.inside);
    const slope = as<F>(saturate(normal.dot(air.sun).div(SUN[1]).mul(0.4)).mul(2.5)), sun = as<F>(mix(grit.mul(lumps).mul(form), as<F>(lane.map.r.mul(BRIGHT).mul(grit.mul(0.5).add(0.5))), pressed).min(2.6).mul(slope).mul(light)).toVar();
    const deep = as<F>(fine.b.mul(1.1).add(0.45).mul(clods.b.mul(0.7).add(0.65)).mul(mix(1, lot.map.b.mul(1.2).add(0.4), lot.inside)).mul(mix(1, lane.map.g.mul(1.3).add(0.35), pressed))).toVar();
    const tint = as<V3>(mix(mix(mix(earth, dust, as<F>(worn.mul(0.6).add(smoothstep(0.35, 0.75, wide.r).mul(0.5)).min(1))), gravel, as<F>(fine.a.mul(nest.mul(0.55).add(0.12)))), own, as<F>(slab.mul(0.85))).mul(fine.g.mul(0.5).add(0.75))), base = as<V3>(mix(tint, straw.mul(0.4).mul(clods.g.add(0.3)), field)).toVar();
    // Gegen die Sonne gesehen streut trockene Erde nach vorn: Zur Scheibe hin wird der Boden heller, jede beschienene Krume glitzert.
    const ahead = as<F>(pow(toward, 6)).toVar(), glint = air.gold.mul(beam(ON.soil.glint)).mul(ahead.mul(0.012).add(pow(toward, 60).mul(0.06)).mul(sun).mul(field.oneMinus()));
    const swell = air.gust(at, as<F>(air.time)), sheen = pow(toward, 7).mul(0.34).add(pow(toward, 90).mul(0.6)).add(0.03).mul(light).mul(field).mul(swell.mul(1.1).add(0.4)).mul(clods.g.mul(0.9).add(0.3)).mul(smoothstep(8, 60, far).mul(0.5).add(0.12));
    const glow = as<V3>(warmth(place).mul(fine.r.mul(1.6).add(0.55)).add(shine.mul(lot.map.a.mul(lot.inside).mul(1.1)))), sky = beam(ON.soil.sky).mul(deep), low = beam(ON.soil.low).mul(sun).mul(ahead.mul(0.5).add(0.75));
    const lit = base.mul(as<V3>(sky.add(low).add(glow))).add(glint).add(air.gold.mul(beam(ON.soil.sheen)).mul(sheen));
    return as<V3>(lit);
  };

  /** Korn aus derselben Krume, nur feiner: ein Griff für Punkte und Poren, ein grober für Flecken. Die Karte liegt schräg auf dem Stein,
   *  je Seite in die passende Richtung gekippt, so zieht sie sich nirgends in die Länge. Licht wie auf dem Boden daneben. */
  const stone = ({ place, normal, across, down, way, toward, light, own, above }: StoneSpot): V3 => {
    const lean = as<V2>(normal.xz.greaterThanEqual(0).select(vec2(-0.7), vec2(0.7))), flat = (v: V3, scale: number) => as<V2>(v.xz.add(lean.mul(v.y)).div(CRUMB).mul(scale));
    const fine = as<V4>(read(crumb, flat(place, 2.6), flat(across, 2.6), flat(down, 2.6)).toVar()), broad = as<V4>(read(crumb, flat(place, 0.7), flat(across, 0.7), flat(down, 0.7)).toVar());
    const grain = as<F>(mix(1, fine.r.mul(BRIGHT).min(2.2), 0.55)).toVar(), pore = as<F>(fine.b.mul(1.2).add(0.4)), sun = as<F>(saturate(normal.dot(air.sun).div(SUN[1]).mul(0.4)).mul(2.5).mul(light).mul(grain)).toVar();
    // Unten hängt Erde, oben liegt Staub
    const soiled = as<F>(smoothstep(0.75, 0.1, above.add(broad.g.sub(0.5).mul(0.7)))), dusty = as<F>(smoothstep(0.55, 1, normal.y.add(broad.g.sub(0.5).mul(0.5))).mul(0.55));
    const tint = as<V3>(mix(mix(own.mul(fine.g.mul(1.3).add(0.35)).mul(broad.g.add(0.5)), dust, dusty), earth, as<F>(soiled.mul(0.8))));
    const sky = beam(ON.soil.sky).mul(normal.y.mul(0.5).add(0.6)).mul(pore).mul(above.mul(0.55).add(0.45)), bounce = beam(ON.soil.bounce).mul(normal.y.oneMinus().mul(0.5)), low = beam(ON.soil.low).mul(sun);
    const rim = as<F>(pow(saturate(normal.dot(way).add(1)), 3).mul(pow(toward, 3)).mul(0.4).mul(grain));
    return as<V3>(tint.mul(sky.add(bounce).add(low).add(warmth(place).mul(grain).mul(1.4))).add(air.amber.mul(rim)));
  };
  return { node, stone, warmth, clock, lantern, lamp };
}
export type Soil = ReturnType<typeof createSoil>;
