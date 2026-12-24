// Im Code erzeugte Skelettfigur: prüft Bewegungsvektoren mit der Kantenglättung und trägt zur Last bei. Kein Entwurf für Lio.
import type { BufferGeometry} from "three/webgpu";
import { Bone, CapsuleGeometry, Float32BufferAttribute, Group, Mesh, Skeleton, SkinnedMesh, SphereGeometry, Uint16BufferAttribute, Vector3, type Material } from "three/webgpu";
import { merge } from "./geometry.ts";

type Limb = { bone: string; parent: string | null; at: [number, number, number]; length: number; radius: number; blend?: number };

/** Gelenke: Lage relativ zum Elterngelenk, Glied hängt nach unten (Länge positiv) oder steht nach oben (negativ). */
const LIMBS: Limb[] = [
  { bone: "hips", parent: null, at: [0, 0.92, 0], length: 0.08, radius: 0.13 },
  { bone: "chest", parent: "hips", at: [0, 0.1, 0], length: -0.36, radius: 0.15 },
  { bone: "head", parent: "chest", at: [0, 0.52, 0], length: -0.1, radius: 0.11 },
  ...(["l", "r"] as const).flatMap((s): Limb[] => {
    const x = s === "l" ? 1 : -1;
    return [
      { bone: `arm.${s}`, parent: "chest", at: [x * 0.21, 0.36, 0], length: 0.28, radius: 0.05 },
      { bone: `hand.${s}`, parent: `arm.${s}`, at: [0, -0.3, 0], length: 0.26, radius: 0.043 },
      { bone: `leg.${s}`, parent: "hips", at: [x * 0.09, -0.04, 0], length: 0.4, radius: 0.075 },
      { bone: `foot.${s}`, parent: `leg.${s}`, at: [0, -0.43, 0], length: 0.38, radius: 0.058 },
    ];
  }),
];

export type Figure = { root: Group; pose(seconds: number): void };

export function createFigure(material: Material, accent: Material, detail = 34): Figure {
  const bones = new Map<string, Bone>(), rest = new Map<string, Vector3>();
  const parts: BufferGeometry[] = [];
  const list: Bone[] = [];
  for (const limb of LIMBS) {
    const bone = new Bone();
    bone.name = limb.bone;
    bone.position.set(...limb.at);
    const parent = limb.parent ? bones.get(limb.parent) : undefined;
    parent?.add(bone);
    const at = new Vector3(...limb.at).add(limb.parent ? rest.get(limb.parent)! : new Vector3());
    bones.set(limb.bone, bone);
    rest.set(limb.bone, at);
    const index = list.push(bone) - 1;
    const parentIndex = parent ? list.indexOf(parent) : index;
    const g = new CapsuleGeometry(limb.radius, Math.abs(limb.length), 10, detail, 12).toNonIndexed();
    g.translate(0, -limb.length / 2, 0);
    const position = g.attributes.position, skin: number[] = [], weight: number[] = [];
    for (let i = 0; i < position.count; i++) {
      // Am Gelenk zur Hälfte am Elternknochen, damit Knie und Ellbogen sich biegen statt zu knicken.
      const along = (-position.getY(i) * Math.sign(limb.length)) / limb.radius;
      const own = Math.min(1, Math.max(0, 0.5 + along * 0.35));
      skin.push(index, parentIndex, 0, 0);
      weight.push(own, 1 - own, 0, 0);
    }
    g.setAttribute("skinIndex", new Uint16BufferAttribute(skin, 4));
    g.setAttribute("skinWeight", new Float32BufferAttribute(weight, 4));
    parts.push(g.translate(...at.toArray()));
  }
  const mesh = new SkinnedMesh(merge(parts), material);
  mesh.name = "Skelettfigur";
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.add(list[0]);
  mesh.bind(new Skeleton(list));
  const lamp = new Mesh(new SphereGeometry(0.035, 24, 16), accent);
  lamp.position.set(0.05, 0.25, 0.15);
  bones.get("chest")!.add(lamp);
  const root = new Group();
  root.add(mesh);
  return {
    root,
    pose(t) {
      const phase = t * Math.PI * 2 * 0.9, swing = Math.sin(phase);
      const turn = (name: string, x: number) => { bones.get(name)!.rotation.x = x; };
      turn("leg.l", swing * 0.55); turn("leg.r", -swing * 0.55);
      turn("foot.l", Math.max(0, -Math.cos(phase)) * 0.8); turn("foot.r", Math.max(0, Math.cos(phase)) * 0.8);
      turn("arm.l", -swing * 0.5); turn("arm.r", swing * 0.5);
      turn("hand.l", -0.35); turn("hand.r", -0.35);
      list[0].position.y = 0.92 + Math.abs(Math.cos(phase)) * 0.025;
      bones.get("chest")!.rotation.y = swing * 0.12;
    },
  };
}
