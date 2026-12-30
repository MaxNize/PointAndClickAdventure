// Krümel einer Auflösung. Beim Laden sind die Stellen auf der Oberfläche gewürfelt, jede kennt
// den Stand, bei dem die Front sie erreicht. Dann nimmt sie den Ort, den die Figur in diesem Bild dort hat, und fällt nach
// geschlossener Formel: erst rutschen, dann Fall mit Luftwiderstand, am Boden bleibt sie liegen. Nichts wird simuliert.
import { Color, CylinderGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, Vector3, type LightsNode, type Node } from "three/webgpu";
import { attribute, cos, cross, float, Fn, luminance, mix, modelViewMatrix, mrt, normalGeometry, positionGeometry, positionPrevious, sin, transformNormalToView, uniform, vec3, vec4, velocity } from "three/tsl";
import { levelAt, wayOf, type DissolveRun } from "../materials/dissolveState.ts";
import { createRandom } from "../features/effects/emission.ts";
import type { DissolvePart } from "../world/dissolveParts.ts";

type F = Node<"float">; type V3 = Node<"vec3">;
export type CrumbLook = { count: number; /** Größe von, bis (m) */ size: [number, number]; /** Dicke zur Breite */ flat: number; /** Endtempo (m/s) */ fall: number; wind: [number, number]; /** Streuung am Boden (m) */ spread: number };
export type Crumbs = { object: Mesh; /** `seconds`: Zeit der Szene, `before`: im vorigen Bild */ update(seconds: number, before: number): void };
type Spot = { mesh: Mesh; vertex: number; level: number };

/** Stellen nach Fläche verteilt */
function scatter(parts: readonly DissolvePart[], run: DissolveRun, count: number, upTo: number, random: () => number): Spot[] {
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), triangles: { mesh: Mesh; vertex: number; way: number; upTo: number }[] = [];
  let total = 0;
  for (const { mesh, toRest, arm } of parts) {
    const { index, attributes: { position } } = mesh.geometry, read = (i: number, to: Vector3) => to.fromBufferAttribute(position!, index ? index.getX(i) : i).applyMatrix4(toRest);
    for (let i = 0; i + 2 < (index?.count ?? position!.count); i += 3) {
      read(i, a); read(i + 1, b); read(i + 2, c);
      const way = wayOf(run, a, arm);
      if (way > upTo) continue;
      total += b.sub(a).cross(c.sub(a)).length() / 2;
      triangles.push({ mesh, vertex: index ? index.getX(i) : i, way, upTo: total });
    }
  }
  const spots = Array.from({ length: count }, () => {
    const at = random() * total;
    let low = 0, high = triangles.length - 1;
    while (low < high) { const mid = (low + high) >> 1; if (triangles[mid]!.upTo < at) low = mid + 1; else high = mid; }
    const { mesh, vertex, way } = triangles[low]!;
    return { mesh, vertex, level: levelAt(run, way + (random() * 1.6 - 0.8) * run.look.edge.ragged) };
  });
  return spots.sort((x, y) => x.level - y.level);
}

/** Ort zur Zeit `t`: `from` mit Geburt in w. Wer noch nicht dran war, ist an seinem Ort und hat die Größe null. */
function flight(from: Node<"vec4">, seed: Node<"vec4">, look: CrumbLook, floor: F, t: F): { at: V3; turn: F } {
  const age = t.sub(from.w).max(0), slow = seed.x.mul(0.35).add(0.12), pace = float(look.fall).mul(seed.y.mul(0.7).add(0.55));
  const dropped = pace.mul(age.sub(slow.mul(age.div(slow).negate().exp().oneMinus()))), high = from.y.sub(floor).max(0), land = high.div(pace).add(slow), flown = age.min(land), way = flown.div(flown.add(0.5));
  const around = seed.z.mul(2 * Math.PI), out = float(look.spread).mul(seed.w.mul(0.9).add(0.1)).mul(way);
  const drift = vec3(cos(around).mul(out).add(flown.mul(look.wind[0])), dropped.min(high).negate(), sin(around).mul(out).add(flown.mul(look.wind[1])));
  return { at: from.xyz.add(drift) as V3, turn: flown.mul(seed.w.mul(5).add(1.5)).add(seed.x.mul(9)) as F };
}

export function createCrumbs(parts: readonly DissolvePart[], run: DissolveRun, look: CrumbLook, { lights, upTo, floorY = 0, pixel }: { lights: LightsNode; /** Weg, an dem die Front hält */ upTo: number; floorY?: number; /** Breite eines Bildpunkts in 1 m Abstand */ pixel: () => number }): Crumbs {
  const random = createRandom(4711), spots = scatter(parts, run, look.count, upTo, random), shape = new CylinderGeometry(0.5, 0.4, 1, 5).toNonIndexed(), geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", shape.getAttribute("position")); geometry.setAttribute("normal", (shape.computeVertexNormals(), shape.getAttribute("normal")));
  const born = new InstancedBufferAttribute(new Float32Array(look.count * 4).fill(1e9), 4), seeds = new InstancedBufferAttribute(Float32Array.from({ length: look.count * 4 }, random), 4);
  geometry.setAttribute("aFrom", born); geometry.setAttribute("aSeed", seeds);
  geometry.instanceCount = look.count;
  const from = attribute<"vec4">("aFrom", "vec4"), seed = attribute<"vec4">("aSeed", "vec4"), now = uniform(0), then = uniform(0), floor = uniform(floorY), wide = uniform(0.0005);
  const material = new MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  material.name = "kruemel"; material.lightsNode = lights;
  const place = (t: F) => {
    const { at, turn } = flight(from, seed, look, floor, t), far = modelViewMatrix.mul(vec4(at, 1)).z.negate(), dice = seed.w.mul(17).fract();
    // Kleiner als gut ein Bildpunkt wird keiner, sonst flimmert er
    const size = mix(float(look.size[0]), float(look.size[1]), dice.mul(dice).mul(dice)).max(far.mul(wide).mul(1.4)), axis = vec3(seed.x.sub(0.5), seed.y.sub(0.5), seed.z.sub(0.5)).normalize();
    const spin = (p: V3) => p.mul(cos(turn)).add(cross(axis, p).mul(sin(turn))).add(axis.mul(axis.dot(p)).mul(cos(turn).oneMinus())) as V3, shaped = positionGeometry.mul(vec3(1, float(look.flat), seed.y.mul(0.6).add(0.55)));
    return { spot: at.add(spin(shaped as V3).mul(size)).add(vec3(0, size.mul(0.2), 0)), spin };
  };
  material.positionNode = Fn((builder) => {
    // Der Ort im vorigen Bild aus derselben Formel: So kennt die Kantenglättung den wirklichen Weg
    if ((builder as unknown as { needsPreviousData(): boolean }).needsPreviousData()) (positionPrevious as unknown as { assign(n: unknown): void }).assign(place(then as unknown as F).spot);
    return from.w.lessThan(1e8).select(place(now as unknown as F).spot, vec3(0, -50, 0));
  })();
  material.normalNode = transformNormalToView(place(now as unknown as F).spin(normalGeometry as unknown as V3)).toVarying().normalize();
  const tint = uniform(new Color(run.look.color)), dark = uniform(new Color(run.look.dark));
  material.colorNode = mix(dark, tint, seed.z.mul(0.6).add(0.05).toVarying());
  material.mrtNode = mrt({ velocity: vec4(velocity.xy, luminance(vec3(0.35)), 1) });
  const object = new Mesh(geometry, material);
  object.name = "kruemel"; object.frustumCulled = false; object.receiveShadow = true;
  let done = 0;
  const at = new Vector3();
  return {
    object,
    update(seconds, before) {
      now.value = seconds; then.value = before; wide.value = pixel();
      const first = done;
      for (; done < spots.length && spots[done]!.level <= run.level; done++) {
        const { mesh, vertex } = spots[done]!;
        mesh.getVertexPosition(vertex, at).applyMatrix4(mesh.matrixWorld);
        born.setXYZW(done, at.x, at.y, at.z, seconds - random() * Math.max(0, seconds - before));
      }
      if (done > first) born.needsUpdate = true;
    },
  };
}
