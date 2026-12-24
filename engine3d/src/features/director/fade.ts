// Ausblenden: Dinge mit `extras.fade` in der GLB (oder `fade` am Asset in base.json) werden durchscheinend, sobald sie
// zwischen Kamera und Lio stehen. Gerastert statt durchsichtig: Es bleibt ein Programm je Material, die Kantenglättung löst das Raster auf.
import { Box3, BufferGeometry, Ray, Vector3, type InstancedMesh, type Material, type Mesh, type NodeMaterial, type Object3D } from "three/webgpu";
import { float, fract, screenCoordinate, uniform, vec2 } from "three/tsl";
import type { Stage } from "../../world/stage.ts";

/** So viel bleibt stehen, damit man noch weiß, was da steht. */
const LEAST = 0.18;
const FADE_SEC = 0.12;
/** Punkte an Lio, die zu sehen sein sollen (m über dem Boden) */
const HEIGHTS = [0.35, 0.95, 1.5];

/** Markierte Teile eines Assets, die sich so nah kommen (m), gehören zusammen und blenden gemeinsam aus. */
const TOUCHING = 0.03;

type Heap<T> = { things: T[]; box: Box3 };
type Pile = { meshes: Mesh[]; box: Box3 };
type Body = Pile & { room: string; share: number };

/**
 * Was gemeinsam ausblendet: alles unter einem markierten Knoten, mit `whole` das ganze Asset. Markierte Meshes zerfallen
 * nach Haufen, denn der Bau fasst gleiche Materialien auch über den Raum hinweg zu einem Mesh zusammen: Kiste samt
 * Inhalt ist ein Haufen, die Kiste in der anderen Ecke ein zweiter mit eigenem Kasten.
 */
export function fadePiles(root: Object3D, whole = false): Pile[] {
  root.updateWorldMatrix(true, true);
  type Part = { mesh: Mesh; triangle?: number };
  const marks = new Map<Object3D, Heap<Part>>(), loose: Heap<Part>[] = [];
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || o.userData.target !== undefined) return;
    let marked: Object3D | null = whole ? root : o;
    while (marked && !whole && !marked.userData.fade) marked = marked === root ? null : marked.parent;
    if (marked === mesh && mesh.geometry.index && !(mesh as InstancedMesh).isInstancedMesh && !Array.isArray(mesh.material)) loose.push(...triangles(mesh));
    else if (marked) {
      const heap = marks.get(marked) ?? { things: [], box: new Box3() };
      heap.things.push({ mesh });
      heap.box.expandByObject(mesh);
      marks.set(marked, heap);
    }
  });
  const heaps = gather([...marks.values(), ...loose]).map(({ things, box }) => ({ box, by: Map.groupBy(things, (t) => t.mesh) }));
  const left = new Map<Mesh, number>();
  for (const { by } of heaps) for (const mesh of by.keys()) left.set(mesh, (left.get(mesh) ?? 0) + 1);
  const split = new Set([...left].filter(([, n]) => n > 1).map(([mesh]) => mesh));
  const piles = heaps.map(({ box, by }) => ({ box, meshes: [...by].map(([mesh, parts]) => (split.has(mesh) ? cutOut(mesh, parts.map((p) => p.triangle!)) : mesh)) }));
  for (const mesh of split) mesh.removeFromParent();
  return piles;
}

const triangles = (mesh: Mesh) => {
  const { index, attributes } = mesh.geometry, corner = new Vector3();
  return Array.from({ length: index!.count / 3 }, (_, triangle) => {
    const box = new Box3();
    for (let i = 0; i < 3; i++) box.expandByPoint(corner.fromBufferAttribute(attributes.position!, index!.getX(triangle * 3 + i)).applyMatrix4(mesh.matrixWorld));
    return { things: [{ mesh, triangle }], box };
  });
};

/** Legt zusammen, was sich berührt. Wächst ein Haufen, kann er weitere berühren, die bisher getrennt waren. */
function gather<T>(parts: Iterable<Heap<T>>): Heap<T>[] {
  const heaps: Heap<T>[] = [], reach = new Box3();
  for (let next of parts) {
    for (;;) {
      reach.copy(next.box).expandByScalar(TOUCHING);
      const i = heaps.findIndex((h) => h.box.intersectsBox(reach));
      if (i < 0) break;
      const [near] = heaps.splice(i, 1), [big, small] = near!.things.length < next.things.length ? [next, near!] : [near!, next];
      for (const t of small.things) big.things.push(t);
      big.box.union(small.box);
      next = big;
    }
    heaps.push(next);
  }
  return heaps;
}

/** Mesh aus einigen Dreiecken eines anderen, am selben Platz. Die Punkte bleiben geteilt. */
function cutOut(mesh: Mesh, parts: readonly number[]): Mesh {
  const geometry = new BufferGeometry(), index = mesh.geometry.index!, piece = mesh.clone(false);
  for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(parts.flatMap((t) => [0, 1, 2].map((i) => index.getX(t * 3 + i))));
  piece.geometry = geometry;
  mesh.parent!.add(piece);
  return piece;
}

export function createFade(stage: Stage) {
  const bodies: Body[] = [], copies = new Map<Material, Material>();
  /** Ein Klon je Ausgangsmaterial: Der Anteil steht am Mesh, nicht am Material. */
  const copyOf = (m: Material) => { const copy = copies.get(m) ?? screened(m); copies.set(m, copy); return copy; };
  for (const room of stage.rooms.values()) for (const { id, fade } of room.world.assets) {
    const root = room.asset(id)?.root;
    for (const pile of root ? fadePiles(root, fade) : []) {
      bodies.push({ ...pile, room: room.id, share: 1 });
      for (const m of pile.meshes) {
        m.material = Array.isArray(m.material) ? m.material.map(copyOf) : copyOf(m.material);
        m.userData.shown = 1;
        stage.prepare(m, room.id);
      }
    }
  }
  const ray = new Ray(), hit = new Vector3(), goal = new Vector3();
  return {
    update(dt: number, camera: Vector3, body: Vector3) {
      for (const b of bodies) {
        if (b.room !== stage.active.id) continue;
        const hides = HEIGHTS.some((h) => {
          goal.copy(body).setY(body.y + h);
          ray.origin.copy(camera);
          ray.direction.copy(goal).sub(camera).normalize();
          return ray.intersectBox(b.box, hit) !== null && hit.distanceTo(camera) < goal.distanceTo(camera) - 0.2;
        });
        b.share += ((hides ? LEAST : 1) - b.share) * (1 - Math.exp(-dt / FADE_SEC));
        if (b.share > 0.995) b.share = 1;
        for (const m of b.meshes) m.userData.shown = b.share;
      }
    },
  };
}

/** Kopie des Materials, die einen Teil ihrer Bildpunkte weglässt. Geteilte Materialien bleiben unberührt. */
function screened(material: Material): Material {
  const copy = material.clone() as NodeMaterial, shown = uniform(1).onObjectUpdate(({ object }: { object: Object3D | null }) => (object?.userData.shown as number | undefined) ?? 1);
  const noise = fract(float(52.9829189).mul(fract(screenCoordinate.xy.dot(vec2(0.06711056, 0.00583715)))));
  copy.maskNode = noise.lessThan(shown as never) as never;
  return copy;
}
