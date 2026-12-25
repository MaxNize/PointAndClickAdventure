import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BoxGeometry, Float32BufferAttribute, Mesh, MeshStandardNodeMaterial, Skeleton, SkinnedMesh, SpotLight, Uint16BufferAttribute, Vector3, type PassNode } from "three/webgpu";
import { createCapture } from "./capture.ts";

type Inner = { _callDepth: number; _nodes: { nodeFrame: { update(): void } } };
type Main = PassNode & { updateBefore(frame: unknown): void };
type Previous = Skeleton & { previousBoneMatrices: Float32Array };

/** Ein Raum mit Vorhang, davor eine Figur, ein Scheinwerfer mit Schattenkarte. `cast` schreibt mit, wer in die Karte kommt. */
async function setup() {
  const { renderer, scene, main } = await createFakeGpu(), inner = renderer as unknown as Inner, cast: string[] = [], box = new BoxGeometry(), count = box.attributes.position!.count;
  const bone = new Bone(), curtain = new SkinnedMesh(box.clone(), new MeshStandardNodeMaterial()), figure = new Mesh(box, new MeshStandardNodeMaterial()), wall = new Mesh(box, new MeshStandardNodeMaterial()), lamp = new SpotLight();
  curtain.geometry.setAttribute("skinIndex", new Uint16BufferAttribute(new Uint16Array(count * 4), 4));
  curtain.geometry.setAttribute("skinWeight", new Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  curtain.add(bone); curtain.bind(new Skeleton([bone]));
  lamp.castShadow = true; lamp.position.set(0, 0, 5);
  for (const [name, o] of Object.entries({ curtain, figure, wall })) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.onBeforeShadow = () => { cast.push(name); }; }
  scene.add(wall, curtain, figure, lamp, lamp.target);
  const capture = createCapture(renderer, () => main), into = capture.empty();
  return {
    cast, bone, skeleton: curtain.skeleton as Previous,
    frame: () => inner._nodes.nodeFrame.update(),
    /** Eine Seite der Raumspiegelung, dafür ist die Figur ausgeblendet. */
    shoot() { const work = capture.begin(scene, new Vector3(), into); figure.visible = false; work.next(); figure.visible = true; },
    /** Der Hauptpass, zwei Ebenen tiefer: Im Spiel fragt ihn die Bildkette aus einem ihrer Schritte heraus. */
    picture() { cast.length = 0; inner._callDepth += 2; (main as Main).updateBefore({ renderer }); inner._callDepth -= 2; return [...cast].sort(); },
  };
}

test("FA-E-34: Nimmt die Engine eine Raumspiegelung auf, stehen die Figuren im selben Bild in der Schattenkarte", async () => {
  const { frame, shoot, picture } = await setup(), all = ["curtain", "figure", "wall"];
  frame(); assert.deepEqual(picture(), all);
  for (let i = 0; i < 6; i++) { frame(); shoot(); assert.deepEqual(picture(), all, `Seite ${i + 1}`); }
});

test("FA-E-34: Nimmt die Engine eine Raumspiegelung auf, kennt ein bewegter Vorhang im selben Bild seine Lage aus dem vorigen", async () => {
  const { frame, shoot, picture, bone, skeleton } = await setup(), x = (m: Float32Array) => m[12];
  for (let i = 0; i < 6; i++) {
    bone.position.x = i; frame(); if (i > 1) shoot(); picture();
    assert.deepEqual([x(skeleton.previousBoneMatrices), x(skeleton.boneMatrices as Float32Array)], [Math.max(0, i - 1), i]);
  }
});
