import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, MathUtils } from "three";
import { createKit } from "../kit/index.ts";
import wegweiser, { ALONG, ARM } from "./index.ts";

test("FA-E-32: tuerbogen: der Wegweiser bleibt über dem Türbogen, unter 3 m glatter Wand und pendelt frei unter dem Arm", async () => {
  const root = await wegweiser.build(createKit(wegweiser.id).kit), sign = root.children.find((o) => o.name.includes("wegweiser"))!;
  const box = (deg: number) => { sign.rotation.z = MathUtils.degToRad(deg); root.updateMatrixWorld(true); return { all: new Box3().setFromObject(root, true), sign: new Box3().setFromObject(sign, true) }; };
  for (const deg of [-3, 0, 3]) {
    const { all, sign: plate } = box(deg);
    assert.ok(all.min.y > 2.6, `Unterkante ${all.min.y} m, darunter beginnt der Bogen aus tuer-werkstatt`);
    assert.ok(plate.max.y < ARM + 0.012, "Tafel stößt an den Arm");
    assert.ok(plate.min.z > 0.09, "Tafel stößt an Wandplatte oder Stütze");
    assert.ok(all.min.z >= 0 && Math.abs((all.min.x + all.max.x) / 2 - ALONG) < 0.03, "sitzt nicht an seinem Platz");
  }
});
