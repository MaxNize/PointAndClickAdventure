// Programm der Schattenbilder (FA-E-79), gebaut ohne Browser. Die Attrappe der Grafikkarte kommt vor three.
import { createFakeGpu } from "../../../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { epilogLook } from "../../../world/epilogSchema.ts";
import { pen } from "./pen.fixture.ts";
import { createWall } from "./wall.ts";

const VIEW = { position: [0, 2, 4], target: [0, 2, 0], fov: 40 };
(globalThis as { document?: unknown }).document = { createElement: () => { const { c, canvas } = pen(1, 1); return Object.assign(canvas, { getContext: () => c }); } };

/** Klammertiefe jeder Zeile von `main`, die eine Zeichnung liest. 1 heißt: immer, ohne Bedingung */
function readsIn(code: string): number[] {
  let depth = 0;
  return code.slice(code.indexOf("fn main(")).split("\n").flatMap((line) => {
    const at = depth;
    depth += line.split("{").length - line.split("}").length;
    return line.includes("textureSample") ? [at] : [];
  });
}

for (const ground of [false, true]) {
  test(`FA-E-79: Bei Licht 0 liest das Programm keine Zeichnung, und das erste Bild braucht keinen neuen Shader (ground: ${ground})`, async () => {
    const { renderer, scene, main, draw, count } = await createFakeGpu(), codes: string[] = [];
    const { device } = renderer.backend as unknown as { device: GPUDevice }, make = device.createShaderModule.bind(device);
    device.createShaderModule = (d) => { codes.push(d.code); return make(d); };
    const wall = createWall(epilogLook.parse({ position: [0, 2, 0], size: [3, 2], camera: "wand", shapes: {}, figures: {}, light: { color: "#ffb066", at: [0, 0], size: [1.3, 0.8], ground } }), VIEW);
    wall.mesh.frustumCulled = false;
    scene.add(wall.mesh);
    main.getTexture("velocity"); // legt das zweite Ziel an
    draw();
    const reads = readsIn(codes.find((c) => c.includes("textureSampleBias"))!);
    assert.ok(reads.length > 0 && reads.every((depth) => depth > 1), `${reads}`);
    assert.equal((await count(() => { wall.update(1 / 60, { picture: "a", figures: [] }); draw(); })).nodes, 0);
  });
}

test("FA-E-79: Mit still kommt ein neues Bild nicht heran, es steht vom ersten Augenblick an. Nur überblendet wird noch", async () => {
  const { renderer, scene, main, draw } = await createFakeGpu(), { queue } = (renderer.backend as unknown as { device: GPUDevice }).device;
  let writes = 0;
  queue.writeBuffer = () => { writes++; };
  const wall = createWall(epilogLook.parse({ position: [0, 2, 0], size: [3, 2], camera: "wand", shapes: {}, figures: {}, light: { color: "#ffb066", at: [0, 0], size: [1.3, 0.8], still: true } }), VIEW);
  wall.mesh.frustumCulled = false;
  scene.add(wall.mesh);
  main.getTexture("velocity");
  /** Schreibt das Bild bei `sec` noch Werte auf die Karte? */
  const busy = [0.3, 1.1].map((sec, i, all) => { for (let t = all[i - 1] ?? 0; t < sec; t += 1 / 60) wall.update(1 / 60, { picture: "a", figures: [] }); draw(); writes = 0; wall.update(1 / 60, { picture: "a", figures: [] }); draw(); return writes > 0; });
  // Nach 0,3 s geht das Licht noch an, nach 1,1 s ist es an, und ein herankommendes Bild wäre noch unterwegs.
  assert.deepEqual(busy, [true, false]);
});
