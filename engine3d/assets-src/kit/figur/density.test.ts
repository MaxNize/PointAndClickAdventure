import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D } from "three";
import { counted, thinned } from "./density.ts";

test("FA-E-35: über ihrer Grenze an Dreiecken wird eine Figur nicht gebaut (figure.triangles)", () => {
  const part = (triangles: number) => ({ index: new Uint32Array(triangles * 3) }), plan = { figure: "Cura", role: "wichtig" } as const;
  assert.equal(counted(plan, [part(40_000), part(60_000)], "normal"), 100_000);
  assert.throws(() => counted(plan, [part(40_000), part(60_001)], "normal"), /figure\.triangles: 100\.001 Dreiecke, als wichtige Figur sind 100\.000 erlaubt \(Cura, normal\)/);
  assert.equal(counted(plan, [part(250_000)], "fein"), 250_000);
});

test("FA-E-35: wer ein Teil kürzt, das es nicht gibt, erfährt die bekannten (figure.part-unknown)", async () => {
  const plan = { figure: "Cura", role: "neben" as const, share: { normal: { hut: 5 }, fein: {} }, poses: [] };
  await assert.rejects(thinned(plan, new Map([["rock", { index: [], position: [] } as never]]), { root: new Object3D(), bones: [], inverses: [], clips: [] } as never, () => new Float32Array(), "normal"), /figure\.part-unknown.*hut.*rock/);
});
