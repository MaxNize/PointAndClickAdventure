// Splitter des Meteors: ein Edelstein, in den man hineinsieht. Der Shader bricht den Blick an der Oberfläche und verfolgt ihn
// im Inneren über höchstens BOUNCES Spiegelungen an den Ebenen des Kristalls (facets.ts). Unterwegs sammelt er das Licht des
// Körpers, zweier kleinerer Kristalle im Inneren, der Kanten und feiner Lichtpunkte auf den Flächen. Durch die Spiegelungen
// steht all das vielfach hintereinander: Innen ist mehr Platz als außen. Nichts davon bewegt sich von selbst.
import { Vector3, Vector4, type Object3D } from "three/webgpu";
import { cameraPosition, float, Fn, hash, Loop, max, min, mix, modelWorldMatrixInverse, normalGeometry, normalView, positionGeometry, positionViewDirection, reflect, refract, select, smoothstep, step, uniform, vec3, vec4 } from "three/tsl";
import { FAR, facetsOf, MAX_FACETS } from "./facets.ts";
import { footprint, lookupWhere } from "./filter.ts";
import { noiseTextures } from "./noise.ts";
import type { Look } from "./recipes.ts";
import { hex, place, relief, sharp, tilt, type F, type Surface, type V3, type V4 } from "./surface.ts";

/** Feste Obergrenze der Innenspiegelungen. */
export const BOUNCES = 4;
/** Brechzahl. Höher heißt mehr Spiegelung im Inneren und unruhigere Flächen, Bergkristall hat 1,54, Diamant 2,4. */
const IOR = 1.72;
/** Darunter läuft der Blick neben einer Fläche her. */
const FLAT = 1e-4;
/**
 * Kleinere Kristalle im Inneren, wie frühere Stufen des Wachstums, alle auf demselben Fuß. Größe, Leuchten je Meter Weg,
 * Helligkeit der Flächen und der Kanten. Der äußerste ist nur ein Hauch.
 */
const INNER = [[0.76, 1, 0.04, 0.2], [0.49, 5, 0.3, 1.1], [0.27, 40, 0.9, 1.7]] as const;
const LINE = 0.00022;
const GREEN = 0x8dffbd, DEEP = 0x0c5a3c, PALE = 0xeafff3;
/** Dämpfung je Meter: Rot verliert sich zuerst, deshalb wird die Tiefe grün. */
const DIM = vec3(34, 7, 15);

type Update = { object: Object3D | null };
type Var<T> = T & { assign(n: unknown): void; addAssign(n: unknown): void; mulAssign(n: unknown): void };
const v = (n: unknown): Var<V3> => (n as V3).toVar() as Var<V3>, f = (n: F | number): Var<F> => float(n as F).toVar() as Var<F>;

/** Feine Lichtpunkte auf einer Fläche, je Zelle höchstens einer. Weit weg werden sie größer und dafür schwächer. */
const specks = (at: V3, pixel: F): F => {
  const cells = at.mul(150).add(500) as V3, cell = cells.floor() as V3, seed = cell.dot(vec3(1, 57, 113)) as F;
  const middle = vec3(hash(seed), hash(seed.add(7)), hash(seed.add(13))).mul(0.5).add(0.25), size = max(hash(seed.add(29)).pow(3).mul(0.09).add(0.035), pixel.mul(150)) as F;
  const near = cells.sub(cell).sub(middle).length().div(size) as F;
  return smoothstep(1, 0.2, near).mul(hash(seed.add(41)).greaterThan(0.45).select(1, 0)).mul(float(0.05).div(size).min(1).pow(2)) as F;
};

/** Feine helle Linie, wo der Abstand zur Kante null ist. Weit weg bleibt sie gut einen Bildpunkt breit und wird dafür schwächer. */
const stroke = (distance: F, pixel: F): F => { const width = max(pixel.mul(1.3), LINE) as F; return smoothstep(width, width.mul(0.3), distance.abs()).mul(float(LINE).div(width).pow(0.7)) as F; };

/** Rauschen an Orten im Inneren: Die Stufe folgt der Oberfläche, denn hinter einer Spiegelung springt der Ort. */
const cloud = (at: V3, scale: number): V4 => lookupWhere(noiseTextures().relief, at.mul(scale) as V3, scale, float(1) as F);

/** Was ein Blick sieht, der den Kristall verlässt: dunkles Grün, wenige helle Felder. Sie machen einzelne Flächen gleißend hell. */
const outside = (way: V3): V3 => {
  const field = cloud(way.mul(0.21).add(0.37) as V3, 1).w as F;
  return hex(DEEP).mul(way.y.mul(0.14).add(0.16)).add(hex(GREEN).mul(smoothstep(0.54, 0.74, field).mul(0.32))).add(hex(PALE).mul(smoothstep(0.62, 0.84, field).mul(0.8))) as V3;
};

/** Kante der Dreiecke, aus denen das Sprungnetz besteht, in Metern. */
const CELL = 0.011;
/**
 * Haarfeine Sprünge in einer Ebene, `u` und `w` sind Meter darin. Über einem Dreiecksgitter liegt ein Relief aus ebenen Stücken, der
 * Sprung ist seine Höhenlinie: gerade Strecken, die an den Gitterlinien knicken. Ein zweiter läuft nur auf einer Seite des ersten und
 * endet an ihm, wie bei echtem Bruch. Jedes Stück glänzt verschieden stark.
 */
const cracks = (u: F, w: F, pixel: F): F => {
  const x = u.div(CELL).add(300) as F, y = w.div(CELL).add(300) as F, lean = x.add(y).mul(0.366) as F, a = x.add(lean).toVar() as F, b = y.add(lean).toVar() as F;
  const s = a.fract().toVar() as F, t = b.fract().toVar() as F, right = s.greaterThan(t), long = max(s, t) as F, short = min(s, t) as F;
  const first = a.floor().add(b.floor().mul(1571)).toVar() as F, second = first.add(select(right, 1, 1571)) as F, seeds = vec3(first, second, first.add(1572));
  const weights = vec3(long.oneMinus(), long.sub(short), short), one = vec3(hash(seeds.x), hash(seeds.y), hash(seeds.z)).toVar() as V3, two = one.mul(61.7).fract() as V3;
  // Höhe über der Mitte, geteilt durch die Steigung: der Abstand zum Sprung
  const line = (h: V3): F => weights.dot(h).sub(0.5).div(vec3(h.y.sub(h.x), h.z.sub(h.y), 0.12).length()).mul(CELL * 0.8) as F;
  const main = line(one).toVar() as F, shine = hash(first.add(select(right, 9001, 5003))).pow(2).add(0.12) as F;
  return stroke(main, pixel).add(stroke(line(two), pixel).mul(step(0, main)).mul(0.7)).mul(shine) as F;
};

/** Verheilte Risse: zwei Ebenen mitten im Kristall mit Wolken feinster Bläschen und haarfeinen Sprüngen. Sie zeigen beim Vorbeigehen die Tiefe. */
const VEILS = [[0.78, 0.3, 0.55, 0.004], [-0.62, 0.42, 0.66, -0.006]] as const;
const veils = (p: V3, way: V3, far: F, pixel: F): F => VEILS.reduce<F>((sum, [x, y, z, w]) => {
  const n = new Vector3(x, y, z).normalize(), side = new Vector3(0, 1, 0).cross(n).normalize(), up = n.clone().cross(side), at3 = (a: Vector3) => vec3(a.x, a.y, a.z);
  const down = at3(n).dot(way) as F, t = float(w).sub(at3(n).dot(p)).div(select(down.abs().greaterThan(FLAT), down, FLAT)) as F, at = p.add(way.mul(t.clamp(0, FAR))) as V3;
  const wide = cloud(at, 9).toVar() as V4, patch = smoothstep(0.56, 0.76, wide.w) as F, bubbles = smoothstep(0.42, 0.9, cloud(at, 70).w) as F;
  const crack = cracks(at.dot(at3(side)) as F, at.dot(at3(up)) as F, pixel).mul(smoothstep(0.35, 0.6, wide.x)) as F;
  return sum.add(patch.mul(bubbles).add(crack.mul(1.6)).mul(step(FLAT, t)).mul(step(t, far))) as F;
}, float(0) as F);

/** Die inneren Kristalle entlang eines Blicks: wo er eintritt, wo er austritt und durch welche Fläche. */
type Core = { enter: Var<F>; leave: Var<F>; face: Var<V3> };

export function shardLook(s: Surface, glow: F): Look {
  const planes = Array.from({ length: MAX_FACETS }, (_, i) => uniform(new Vector4()).onObjectUpdate(({ object }: Update, self: { value: Vector4 }) => { self.value.copy(facetsOf(object).planes[i]!); }) as unknown as V4);
  const root = uniform(new Vector3()).onObjectUpdate(({ object }: Update, self: { value: Vector3 }) => { self.value.copy(facetsOf(object).root); }) as unknown as V3;

  // Wachstumsriefen quer zum Kristall (Abnutzung im Netz sagt, wo) und eine kaum sichtbare Welligkeit
  const lines = relief(place.mul(vec3(1.5, 46, 1.5)) as V3), waves = relief(place.mul(7) as V3);
  const slope = vec3(0, lines.y.mul(s.wear).mul(0.035).mul(sharp(0.002)), 0).add(waves.xyz.mul(0.02)) as V3;

  /** Nächste Fläche auf dem Weg, dazu die Abschnitte in den inneren Kristallen. */
  const meet = (p: V3, way: V3) => {
    const far = f(FAR), hit = v(vec3(0, 1, 0)), cores: Core[] = INNER.map(() => ({ enter: f(0), leave: f(FAR), face: v(vec3(0, 1, 0)) }));
    for (const plane of planes) {
      const n = plane.xyz as V3, down = n.dot(way).toVar() as F, gap = plane.w.sub(n.dot(p)).toVar() as F, reach = plane.w.sub(n.dot(root)) as F, away = down.greaterThan(FLAT), toward = down.lessThan(-FLAT);
      const safe = select(down.abs().greaterThan(FLAT), down, FLAT).toVar() as F, t = gap.max(0).div(safe).toVar() as F, first = away.and(t.lessThan(far));
      hit.assign(select(first, n, hit)); far.assign(select(first, t, far));
      cores.forEach(({ enter, leave, face }, k) => {
        const own = gap.sub(reach.mul(1 - INNER[k]![0])).toVar() as F, at = own.div(safe).toVar() as F, later = toward.and(at.greaterThan(enter));
        // Läuft der Blick neben der Fläche her, liegt er ganz davor (dann gibt es keinen Abschnitt) oder ganz dahinter
        leave.assign(select(away, min(leave, at), select(toward.not().and(own.lessThan(0)), float(0), leave)));
        face.assign(select(later, n, face)); enter.assign(select(later, at, enter));
      });
    }
    return { far, hit, cores };
  };
  /** Abstand zur nächsten Kante der Fläche `facet`, auf der `at` liegt. `size` unter 1: am inneren Kristall. */
  const toEdge = (at: V3, facet: V3, size = 1): F => {
    const edge = f(1);
    for (const plane of planes) edge.assign(min(edge, plane.w.sub(plane.xyz.dot(at)).sub(plane.w.sub(plane.xyz.dot(root)).mul(1 - size)).add(plane.xyz.dot(facet).greaterThan(0.9999).select(1, 0))));
    return edge;
  };

  const inside = Fn(() => {
    const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz as V3, skin = normalGeometry.sub(slope).normalize() as V3;
    const p = v(positionGeometry), way = v(refract(positionGeometry.sub(eye).normalize(), skin, float(1 / IOR))), light = v(vec3(0)), through = v(vec3(1)), pixel = f(footprint);
    Loop(BOUNCES, () => {
      const { far, hit, cores } = meet(p, way), q = v(p.add(way.mul(far)));
      // Licht des Körpers: je länger der Weg hindurch, desto heller
      light.addAssign(through.mul(hex(GREEN)).mul(far.mul(0.2).add(veils(p, way, far, pixel).mul(0.4))));
      cores.forEach(({ enter, leave, face }, k) => {
        const [size, bright, faces, edges] = INNER[k]!, front = v(p.add(way.mul(enter))), inner = min(leave, far).sub(enter).max(0) as F, seen = step(1e-5, inner).mul(step(FLAT, enter)) as F;
        const veil = DIM.mul(enter).negate().exp() as V3, frost = cloud(front, 26).w.mul(0.9).add(0.55) as F;
        // Jede Fläche des inneren Kristalls leuchtet anders hell, sonst verschwimmt er zu einem weißen Fleck
        const grain = face.dot(vec3(0.62, 0.35, 0.7)).mul(0.45).add(0.62).mul(frost) as F;
        const surface = hex(GREEN).mul(face.dot(way).abs().pow(3).mul(faces).mul(frost)).add(hex(PALE).mul(stroke(toEdge(front, face, size), pixel).mul(edges))) as V3;
        light.addAssign(through.mul(veil).mul(surface.mul(seen).add(hex(GREEN).mul(inner).mul(bright).mul(grain))));
      });
      through.mulAssign(DIM.mul(far).negate().exp());
      light.addAssign(through.mul(hex(PALE)).mul(stroke(toEdge(q, hit), pixel).mul(1.1).add(specks(q, pixel).mul(16))));
      // Totalreflexion oder Austritt. Beim Austritt zählt, was in dieser Richtung liegt.
      const along = way.dot(hit).clamp(0, 1).toVar() as F, bent = along.mul(along).oneMinus().mul(IOR * IOR).oneMinus().toVar() as F, steep = bent.max(0).sqrt().toVar() as F;
      const kept = select(bent.lessThanEqual(0), float(1), steep.oneMinus().pow(5).mul(0.93).add(0.07)).toVar() as F;
      light.addAssign(through.mul(kept.oneMinus()).mul(outside(way.mul(IOR).sub(hit.mul(along.mul(IOR).sub(steep))) as V3)));
      through.mulAssign(kept);
      way.assign(reflect(way, hit)); p.assign(q);
    });
    return light.add(through.mul(hex(DEEP)).mul(0.5));
  });

  const graze = normalView.dot(positionViewDirection).clamp(0, 1).oneMinus().pow(5).mul(0.93).add(0.07) as F;
  return {
    color: hex(DEEP).mul(0.05) as V3, rough: mix(float(0.05), 0.5, s.dirt) as F, normal: tilt(slope),
    emissive: (inside() as unknown as V3).mul(graze.oneMinus()).mul(s.dirt.mul(0.8).oneMinus()).mul(glow) as V3,
  };
}
