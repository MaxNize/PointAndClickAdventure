// Nachgebaute GLB für Tests, in denen Räume kommen und gehen: echte Räume aus world3d, jedes Asset ein paar Würfel.
import { BoxGeometry, BufferAttribute, Group, InstancedMesh, Mesh, MeshStandardMaterial } from "three/webgpu";
import { copyAsset, indexNodes, type LoadedAsset } from "./assets.ts";
import { worlds } from "./testWorld.ts";

/** Asset wie aus einer GLB: Platzhalter statt Materialien */
export function asset(...names: string[]): LoadedAsset {
  const root = new Group();
  for (const name of names) {
    const geometry = new BoxGeometry(), mesh = new Mesh(geometry, new MeshStandardMaterial({ name: `mat:${name}` }));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(geometry.attributes.position!.count * 3).fill(1), 3));
    mesh.frustumCulled = false; mesh.name = name;
    root.add(mesh);
  }
  // Kettenglieder, Räder: ein Netz an vielen Stellen, mit eigenen Puffern für die Lagen
  if (names.length > 2) root.add(Object.assign(new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial({ name: `mat:${names[2]}` }), 3), { frustumCulled: false }));
  return { root, node: indexNodes(root), clips: [] };
}
const PRISTINE = { shell: asset("holz-dunkel", "eisen-matt", "messing"), piece: asset("nietenstahl-wand", "holz-dunkel") };
/** Alles gebaut, kein Graukasten: Dessen Leuchtflächen und Schrift gehören dem Raum, nicht dem Platz, und entstünden jedes Mal neu. */
export const assetsOf = (room: string) => new Map([[`${room}-huelle`, copyAsset(PRISTINE.shell)], ...worlds.get(room)!.assets.map(({ id }) => [id, copyAsset(PRISTINE.piece)] as [string, LoadedAsset])]);
