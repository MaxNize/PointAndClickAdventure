// Das Buch vor der Kamera: Einband aus der GLB, dazu Block und lose Blätter aus Code. Zu ist es genau das Modell aus dem Raum,
// erst beim Aufschlagen tritt der bewegliche Block an die Stelle des festen.
import { Group, Mesh, type BufferGeometry, type Material, type Object3D } from "three/webgpu";
import type { LoadedAsset } from "../../world/assets.ts";
import { BOOK, coverStretch, joints, middle, smooth, TOP } from "./bend.ts";
import { LOOSE, type Stand } from "./motion.ts";
import { BLANK, edgeMaterial, leafMaterial, type Page } from "./pageMaterial.ts";
import { leafShape, stackShape } from "./paperShapes.ts";
import { REGISTER, registerAt } from "./view.ts";

const PIECES = ["buch-deckel-vorn", "buch-deckel-hinten", "buch-ruecken", "buch-riemen", "buch-block"] as const;
/** So weit schwingen die Riemen herum: Offen liegen sie unter dem Buch. */
const SWING = 3.3;
/** Abstand zweier aufliegender Blätter, sonst flimmern sie ineinander */
const GAP = 0.00016;
export type Leaf = ReturnType<typeof leafMaterial> & { mesh: Mesh; shape: ReturnType<typeof leafShape>; at: number; curl: number; twist: number; corner: number; order: number };

function solid(geometry: BufferGeometry, material: Material): Mesh { const m = new Mesh(geometry, material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }
/** Hängt ein Teil an ein Gelenk. Das Modell hat seinen Ursprung unter der Mitte, das Buch seinen am hinteren Gelenk. */
function hinge(piece: Object3D, x: number, y: number): Group {
  const joint = new Group(), inner = new Group();
  inner.position.set(BOOK.wide / 2 - x, -y, 0);
  inner.add(piece); joint.add(inner); joint.position.set(x, y, 0);
  return joint;
}

export function createBody(asset: LoadedAsset) {
  const root = new Group(), book = new Group(), found = PIECES.map((name) => asset.node(name));
  if (found.some((o) => !o)) throw new Error(`rezeptbuch.glb fehlt ein Teil: ${PIECES.filter((_, i) => !found[i]).join()}`);
  const [front, back, spine, straps, block] = found as [Object3D, Object3D, Object3D, Object3D, Object3D];
  const front3 = hinge(front, 0, BOOK.thick), back3 = hinge(back, 0, 0), spine3 = hinge(spine, 0, 0), straps3 = hinge(straps, BOOK.wide, 0.004), block3 = hinge(block, 0, 0);
  const edges = edgeMaterial(), stacks = ([0, 1] as const).map((side) => ({ shape: stackShape(side), side })), halves = stacks.map(({ shape }) => solid(shape.geometry, edges));
  const leaves: Leaf[] = Array.from({ length: LOOSE + 1 }, (_, order) => { const paper = leafMaterial(), shape = leafShape(); return { ...paper, shape, mesh: solid(shape.geometry, paper.material), at: order === LOOSE ? 0 : 1, curl: 0, twist: 0, corner: 0, order }; });
  const list = leafShape(), index = { ...leafMaterial(), mesh: undefined as unknown as Mesh, /** Es gibt genug Rezepte für ein Register. */ wanted: false };
  index.mesh = solid(list.geometry, index.material);
  layRegister(list.geometry);
  book.add(front3, back3, spine3, straps3, block3, ...halves, ...leaves.map((l) => l.mesh), index.mesh);
  root.add(book);

  return {
    root, leaves, register: index,
    /** Rückt alles an seinen Platz. `pages`: Seiten haben sich bewegt, nur dann wird das Papier neu gerechnet. */
    update({ open, straps: loose }: Pick<Stand, "open" | "straps">, pages: boolean) {
      const { tilt, long, front: joint, turn } = joints(open), shut = open < 0.002;
      front3.position.set(joint.x, joint.y, 0); front3.rotation.z = turn;
      spine3.rotation.z = tilt; spine3.children[0]!.scale.y = long / BOOK.thick;
      for (const cover of [front3, back3]) cover.scale.x = coverStretch(open);
      straps3.rotation.z = -SWING * loose; straps3.position.x = BOOK.wide * coverStretch(open) - 0.09 * smooth(loose * 1.6); // Aufgesprungen rutschen sie gleich hinter den Deckel
      straps3.visible = open < 0.9;
      book.position.set(-middle(open), -TOP * open, 0);
      block3.visible = shut;
      for (const o of [...halves, ...leaves.map((l) => l.mesh)]) o.visible = !shut;
      index.mesh.visible = index.wanted && !shut;
      if (shut || !pages) return;
      for (const { shape } of stacks) shape.update(open);
      const rank = [...leaves].sort((a, b) => a.order - b.order), n = leaves.length;
      for (const l of leaves) { const r = rank.indexOf(l); l.shape.update({ at: l.at, open, curl: l.curl * open, twist: l.twist, corner: l.corner * open, high: TOP + GAP * (l.at > 0.5 ? r + 1 : n - r) }); }
    },
    /** Regler der Tinte, jedes Bild */
    ink(open: number) { for (const l of [...leaves, index]) l.update(open); index.update(0); },
    dispose() { for (const l of leaves) { l.set(BLANK, BLANK); } index.set(BLANK, BLANK); },
  };
}
export type Body = ReturnType<typeof createBody>;
/** Zeigt die Seiten der Doppelseite: links die Rückseite des obersten linken Blatts, rechts die Vorderseite des obersten rechten */
export function restOn(leaves: Leaf[], left: Page, right: Page): void {
  // Leere Blätter sind aus demselben alten Papier.
  const empty: Page = { ...BLANK, get paper() { return left.paper; } };
  const rank = [...leaves].sort((a, b) => a.order - b.order);
  rank.forEach((l, i) => { const last = i === rank.length - 1; l.at = last ? 0 : 1; l.curl = l.twist = 0; l.set(last ? right : empty, i === rank.length - 2 ? left : empty); });
}
function layRegister(g: BufferGeometry): void {
  const { position, normal, uv } = g.attributes;
  for (let i = 0; i < position!.count; i++) {
    const s = uv!.getX(i), v = 1 - uv!.getY(i);
        position!.setXYZ(i, ...registerAt(s * REGISTER.w, v * REGISTER.h)); normal!.setXYZ(i, 0, 1, 0);
  }
  g.computeBoundingSphere();
}
