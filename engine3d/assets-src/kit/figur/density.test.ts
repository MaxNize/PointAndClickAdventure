import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D } from "three";
import { counted, thinned } from "./density.ts";

const limit = { normal: 10, fein: 20 } as const;

test("FA-E-35: über ihrer Grenze an Dreiecken wird eine Figur nicht gebaut (figure.triangles)", () => {
  const part = (triangles: number) => ({ index: new Uint32Array(triangles * 3) });
  assert.equal(counted({ figure: "Cura", limit }, [part(4), part(6)], "normal"), 10);
  assert.throws(() => counted({ figure: "Cura", limit }, [part(4), part(7)], "normal"), /figure\.triangles: Cura hat 11 Dreiecke, erlaubt sind 10/);
});

test("FA-E-35: wer ein Teil kürzt, das es nicht gibt, erfährt die bekannten (figure.part-unknown)", async () => {
  const plan = { figure: "Cura", limit, share: { normal: { hut: 5 }, fein: {} }, poses: [] };
  await assert.rejects(thinned(plan, new Map([["rock", { index: [], position: [] } as never]]), { root: new Object3D(), bones: [], inverses: [], clips: [] } as never, () => new Float32Array(), "normal"), /figure\.part-unknown.*hut.*rock/);
});
