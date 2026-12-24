import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BufferGeometry, Group, Matrix4, MeshBasicMaterial, Skeleton, SkinnedMesh, type Mesh, type Object3D } from "three";
import { NETS } from "../../assets-src/vita/parts.ts";
import { createLibrary } from "../materials/library.ts";
import { createFigureLook } from "./figureLook.ts";

/** Vita wie in der GLB, nur ohne Form: Netze, Platzhalter und Extras kommen aus derselben Tabelle wie der Bau. */
function vita(nets: readonly { name: string; material: string; dark: string; glow?: number; darkOnly?: true }[] = NETS) {
  const root = new Group(), bone = new Bone(), skeleton = new Skeleton([bone], [new Matrix4()]);
  root.add(bone);
  for (const net of nets) {
    const mesh = new SkinnedMesh(new BufferGeometry(), new MeshBasicMaterial({ name: `mat:${net.material}` }));
    mesh.name = net.name; mesh.userData = { dark: net.dark, ...(net.glow === undefined ? {} : { glow: net.glow }) };
    mesh.bind(skeleton, new Matrix4());
    if (net.darkOnly) { const part = new Group(); part.name = part.userData.name = "part:nur-dunkel"; part.add(mesh); root.add(part); } else root.add(mesh);
  }
  return root;
}
const seen = (root: Object3D) => { const out: Record<string, string> = {}; root.traverseVisible((o) => { const m = o as Mesh; if (m.isMesh) out[m.name] = (m.material as { name: string }).name; }); return out; };

test("FA-E-31: Vita: farbig ist die Vorgabe, dunkel tauscht Messing und Linse und blendet die Gesichtszüge aus", () => {
  const root = vita(), library = createLibrary(), look = createFigureLook(root, library)!;
  library.apply(root);
  const bright = seen(root);
  assert.equal(look.look, "farbig");
  assert.equal(bright.metall, "messing"); assert.equal(bright.zuege, "figur-gesicht"); assert.equal(bright.lichter, undefined);
  assert.deepEqual(Object.keys(bright).sort(), NETS.filter((n) => !n.darkOnly).map((n) => n.name).sort(), "farbig sind genau die farbigen Netze zu sehen");
  look.set("dunkel");
  const dark = seen(root);
  assert.equal(dark.metall, undefined); assert.equal(dark["metall-dunkel"], "figur-hell"); assert.equal(dark["linse-dunkel"], "leuchten-gold"); assert.equal(dark.lichter, "leuchten-gold");
  for (const gone of ["zuege", "glanz"]) assert.equal(dark[gone], undefined);
  for (const net of NETS) if (net.material.startsWith("figur-") && net.dark.startsWith("figur")) { assert.equal(dark[net.name], net.material); assert.equal(library.params(net.material).dark.value, 1); }
  look.set("farbig");
  assert.deepEqual(seen(root), bright);
  assert.equal(library.params("figur-stoff").dark.value, 0);
});

test("FA-E-31: Vita: das zweite Netz teilt Form und Skelett, ein Umschalten legt nichts Neues an", () => {
  const root = vita(), library = createLibrary(), look = createFigureLook(root, library)!;
  library.apply(root);
  const all: SkinnedMesh[] = []; root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) all.push(o as SkinnedMesh); });
  const metal = all.find((m) => m.name === "metall")!, twin = all.find((m) => m.name === "metall-dunkel")!, materials = all.map((m) => m.material);
  assert.equal(twin.geometry, metal.geometry); assert.equal(twin.skeleton, metal.skeleton);
  look.set("dunkel"); look.set("farbig");
  let count = 0; root.traverse((o) => { if ((o as Mesh).isMesh) count++; });
  assert.equal(count, all.length); assert.deepEqual(all.map((m) => m.material), materials);
});

test("FA-E-31: Vita: unbekanntes dunkles Material bricht ab, eine Figur ohne zweites Aussehen bleibt, wie sie ist", () => {
  assert.throws(() => createFigureLook(vita([{ name: "metall", material: "messing", dark: "figur-hel" }]), createLibrary()), /figure\.dark-unknown/);
  const lio = vita([]); assert.equal(createFigureLook(lio, createLibrary()), undefined);
});
