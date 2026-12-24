// Gras als Instanzen: Ein Halm ist ein gebogenes Band, alles Weitere (Ort, Größe, Neigung) folgt im Eckenprogramm aus seiner
// Nummer. Kacheln zu 4 m, je Bild auf vier Stufen verteilt und von vorn nach hinten gezeichnet. Fern stehen weniger, dafür
// breitere Halme, die über den Abstand stufenlos schrumpfen: Kein Halm springt, keiner wird dünner als ein Bildpunkt.
import { BufferAttribute, Frustum, Group, InstancedBufferGeometry, Box3, Matrix4, Mesh, MeshBasicNodeMaterial, Vector3, Vector4, type PerspectiveCamera, type Node, type Texture } from "three/webgpu";
import { cos, float, Fn, hash, instanceIndex, int, mix, positionGeometry, positionPrevious, pow, saturate, sin, smoothstep, texture, uint, uniform, uniformArray, varying, vec2, vec3 } from "three/tsl";
import { as, tone, type Air, type F, type V2, type V3 } from "./air.ts";
import { FIELD, heightAt, turfAt } from "./plan.ts";
import type { Shade } from "./shade.ts";

const TILE = 4, FULL = 2200, MOST = 900;
/** Stufen nach Abstand bei 34° Bildwinkel (m): Halme je Kachel folgen aus `share` am nahen Rand */
const LEVELS = [{ to: 7, segments: 7 }, { to: 16, segments: 4 }, { to: 40, segments: 2 }, { to: 400, segments: 1 }];
const NEAR = 5.5, FALL = 1.32, LEAST = 0.012;
const shareAt = (m: number) => Math.min(1, Math.max(LEAST, (NEAR / Math.max(m, NEAR)) ** FALL));
const ZOOM = Math.tan((17 * Math.PI) / 180);

function ribbon(segments: number): InstancedBufferGeometry {
  const points: number[] = [], index: number[] = [], g = new InstancedBufferGeometry();
  for (let i = 0; i < segments; i++) points.push(-1, i / segments, 0, 1, i / segments, 0);
  points.push(0, 1, 0);
  for (let i = 0; i < segments - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  index.push(segments * 2 - 2, segments * 2 - 1, segments * 2);
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(points.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  g.setIndex(index);
  // Fester Kasten: Das Gras zeichnet vor dem Boden, den es verdeckt.
  g.boundingBox = new Box3(new Vector3(-1, 0, -1), new Vector3(1, 1, 1));
  return g;
}

type Tile = { x: number; z: number; box: Box3 };
function tiles(): Tile[] {
  const found: Tile[] = [];
  for (let x = FIELD.x + TILE; x < FIELD.x + FIELD.width - TILE; x += TILE) for (let z = FIELD.z + TILE; z < FIELD.z + FIELD.depth - TILE; z += TILE) {
    const highs = [0, 0.5, 1].flatMap((a) => [0, 0.5, 1].map((b) => heightAt(x + a * TILE, z + b * TILE))), turf = Math.max(...[0, 0.5, 1].flatMap((a) => [0, 0.5, 1].map((b) => turfAt(x + a * TILE, z + b * TILE, 9))));
    if (turf > 0.02) found.push({ x, z, box: new Box3(new Vector3(x - 0.5, Math.min(...highs) - 0.2, z - 0.5), new Vector3(x + TILE + 0.5, Math.max(...highs) + turf * 1.5, z + TILE + 0.5)) });
  }
  return found;
}

/** Was für jeden Halm und jede Zeit gleich gerechnet wird: `bend` gibt Ort und Krümmung zu einer Windstärke. */
function blade(air: Air, ground: Texture, slots: ReturnType<typeof uniformArray>, zoom: F) {
  const per = uniform(1).onObjectUpdate(({ object }) => (object as Mesh).userData.per as number), first = uniform(0).onObjectUpdate(({ object }) => (object as Mesh).userData.first as number);
  const count = per.toUint(), slot = instanceIndex.div(count), number = instanceIndex.mod(count).toVar();
  const tile = as<Node4>(as<Node<"vec4">>(as<{ element(i: unknown): unknown }>(slots).element(slot.add(first.toUint()))).toVar()), seed = tile.z.toUint().mul(uint(FULL)).add(number).mul(uint(8)).toVar();
  const roll = (n: number) => as<F>(hash(seed.add(uint(n))));
  // Zwei Drittel stehen in Büscheln, der Rest frei dazwischen.
  const tuft = tile.z.toUint().mul(uint(64)).add(number.mod(uint(26))).mul(uint(4)).add(uint(900000007)).toVar(), clump = as<V2>(vec2(hash(tuft), hash(tuft.add(uint(1))))), free = as<V2>(vec2(roll(0), roll(1)));
  const loose = as<V2>(vec2(roll(0).sub(0.5).mul(roll(2)), roll(1).sub(0.5).mul(roll(2))).mul(0.26)), at = as<V2>(tile.xy.add(mix(free, clump.add(loose), roll(3).lessThan(0.66).select(1, 0)).mul(TILE))).toVar();
  const land = texture(ground, at.sub(vec2(FIELD.x, FIELD.z)).div(vec2(FIELD.width, FIELD.depth))).level(int(0)).toVar();
  const root = as<V3>(vec3(at.x, land.x.sub(0.03), at.y)).toVar();
  // Abstand, gemessen in Bildgröße: Bei langer Brennweite rückt alles heran.
  const far = as<F>(root.sub(air.eye).length().mul(zoom)).toVar(), share = as<F>(pow(float(NEAR).div(far.max(NEAR)), FALL).max(LEAST)).toVar();
  const rank = number.toFloat().add(0.5).div(FULL), alive = smoothstep(share, share.mul(0.72), rank).mul(smoothstep(0.35, 1.0, root.sub(air.eye).length()));
  const ear = as<F>(roll(4).lessThan(0.13).and(land.y.greaterThan(0.3)).select(1, 0)).toVar();
  const tall = as<F>(land.y.mul(roll(5).mul(0.6).add(0.55)).mul(ear.mul(0.55).add(1)).mul(alive)).toVar();
  const width = as<F>(mix(0.0052, 0.0034, ear).mul(land.y.mul(0.7).add(0.55)).mul(far.div(NEAR).max(1).mul(smoothstep(4, 15, far).mul(0.5).add(0.95))).mul(roll(6).mul(0.5).add(0.75))).toVar();
  // Ferne Halme sind nur noch wenige Bildpunkte breit. Je weiter, desto ähnlicher werden sie einander, sonst flimmert das Feld in der Fahrt.
  const calm = as<F>(smoothstep(5, 32, far).mul(0.8)).toVar();
  return { at, root, roll, ear, tall, width, tuft, land, calm };
}
type Node4 = { x: F; y: F; z: F; xy: V2 };

function bladeMaterial(air: Air, shade: Shade, ground: Texture, slots: ReturnType<typeof uniformArray>, zoom: F): MeshBasicNodeMaterial {
  const { root, at, roll, ear, tall, width, tuft, land, calm } = blade(air, ground, slots, zoom);
  const v = as<F>(positionGeometry.y), turn = as<F>(roll(7).mul(2.2).add(hash(tuft.add(uint(2))).mul(6.283))).toVar();
  // Ähre: oben breit und gezackt, darunter ein dünner Stiel
  const head = smoothstep(0.66, 0.74, v).mul(sin(v.mul(96)).mul(0.22).add(1)), outline = mix(float(1).sub(v.mul(v).mul(0.86)), head.mul(2.7).mul(float(1.04).sub(v).mul(2.4).min(1)).add(0.55), ear);
  const facing = as<V2>(vec2(cos(turn), sin(turn))), side = as<V2>(vec2(facing.y.negate(), facing.x));
  const placed = (when: F): V3 => {
    const lean = facing.mul(roll(2).mul(0.55).add(0.12)).add(vec2(0.95, 0.2).mul(air.wind(at, when, roll(5)))).toVar(), k = as<F>(lean.length().max(0.02)).toVar(), way = lean.div(k), arc = k.mul(v);
    const reach = float(1).sub(cos(arc)).div(k).mul(tall), rise = sin(arc).div(k).mul(tall), across = side.mul(positionGeometry.x.mul(width).mul(outline));
    return as<V3>(vec3(root.x.add(way.x.mul(reach)).add(across.x), root.y.add(rise), root.z.add(way.y.mul(reach)).add(across.y)));
  };
  const m = new MeshBasicNodeMaterial({ side: 2 });
  m.name = "gras";
  const lit = varying(as<F>(shade.soft(as<V3>(root.add(vec3(0, v.mul(tall), 0)))))), swell = varying(air.gust(at, as<F>(air.time))), up = varying(v), own = varying(as<F>(mix(roll(6), 0.5, calm))), quiet = varying(calm), ears = varying(ear), high = varying(as<F>(land.y)), place = varying(vec3());
  m.positionNode = Fn(() => {
    as<{ assign(x: unknown): void }>(positionPrevious).assign(placed(as<F>(air.before)));
    const now = placed(as<F>(air.time)).toVar();
    as<{ assign(x: unknown): void }>(place).assign(now);
    return now;
  })();
  const dark = tone("#1b110d"), dry = tone("#a8703a"), leaf = tone("#5d4a20");
  m.colorNode = Fn(() => {
    const way = place.sub(air.eye).normalize().toVar(), toward = as<F>(saturate(way.dot(air.sun))).toVar(), h = mix(up, 0.62, quiet.mul(0.75)).mul(smoothstep(0.02, 0.4, high).mul(0.75).add(0.25)).toVar();
    // Gegenlicht scheint durch die Spitzen, unten steht das Gras in seinem eigenen Schatten.
    const through = pow(toward, 7).mul(0.42).add(pow(toward, 90).mul(0.75)).add(0.05).mul(pow(h, 2.4)).mul(lit).mul(own.mul(0.7).add(0.65)).mul(swell.mul(1.1).add(0.42));
    const body = mix(dark, mix(leaf, dry, own.mul(0.6).add(ears.mul(0.4))), h.mul(0.6)).mul(vec3(0.62, 0.42, 0.44));
    return air.veil(air.haze(as<V3>(body.add(mix(air.gold, air.amber, own.mul(0.6)).mul(vec3(1, 0.72, 0.36)).mul(through))), as<V3>(place)));
  })();
  return m;
}

export function createGrass(air: Air, shade: Shade, ground: Texture) {
  const places = Array.from({ length: MOST }, () => new Vector4()), slots = uniformArray(places, "vec4"), zoom = uniform(1), group = new Group(), all = tiles();
  const material = bladeMaterial(air, shade, ground, slots, as<F>(zoom)), frustum = new Frustum(), projection = new Matrix4();
  const levels = LEVELS.map(({ segments }, i) => { const mesh = new Mesh(ribbon(segments), material); mesh.frustumCulled = false; mesh.name = `gras-${i}`; mesh.userData = { per: 1, first: 0 }; group.add(mesh); return mesh; });
  const stats = { tiles: 0, blades: 0, triangles: 0 };
  return {
    group, stats,
    update(camera: PerspectiveCamera) {
      const scale = Math.tan((camera.fov * Math.PI) / 360) / ZOOM;
      zoom.value = scale;
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()), camera.coordinateSystem);
      const seen = all.flatMap((tile, id) => (frustum.intersectsBox(tile.box) ? [{ tile, id, m: tile.box.distanceToPoint(camera.position) * scale }] : [])).sort((a, b) => a.m - b.m).slice(0, MOST);
      Object.assign(stats, { tiles: seen.length, blades: 0, triangles: 0 });
      let first = 0;
      for (const [i, { to, segments }] of LEVELS.entries()) {
        const end = seen.findIndex((s) => s.m >= to), last = end < 0 ? seen.length : end, mesh = levels[i]!, per = Math.ceil(FULL * shareAt(i ? LEVELS[i - 1]!.to : 0)), count = Math.max(0, last - first) * per;
        for (let n = first; n < last; n++) places[n]!.set(seen[n]!.tile.x, seen[n]!.tile.z, seen[n]!.id, 0);
        Object.assign(mesh.userData, { per, first });
        mesh.visible = count > 0;
        (mesh.geometry as InstancedBufferGeometry).instanceCount = count;
        stats.blades += count; stats.triangles += count * (segments * 2 - 1);
        first = Math.max(first, last);
      }
    },
    dispose() { material.dispose(); for (const m of levels) m.geometry.dispose(); },
  };
}
