import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D } from "three";
import { counted, thinned, type Plan } from "./density.ts";
import { limitFor } from "./limits.ts";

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

test("FA-E-44: Ohne gültige Rolle wird nicht gebaut, auch nicht unter der kleinsten Grenze (figure.role-missing)", async () => {
  // So sieht der Plan einer Figur aus, die nach Reginas alter Vorlage begonnen wurde
  const old = { figure: "Cura", limit: { normal: 100_000, fein: 250_000 }, share: { normal: {}, fein: {} }, poses: [] } as unknown as Plan, says = /^Error: figure\.role-missing: Cura: role fehlt\. .*„limit“ streichen.*role: "wichtig" eintragen.*world3d\/figuren\/<id>\.json$/;
  assert.throws(() => counted(old, [{ index: new Uint32Array(3) }], "normal"), says);
  await assert.rejects(thinned(old, new Map(), { root: new Object3D(), bones: [], inverses: [], clips: [] } as never, () => new Float32Array(), "normal"), says);
  assert.throws(() => counted({ ...old, role: "hauptfigur" as never }, [], "normal"), /figure\.role-missing: Cura: Die Rolle „hauptfigur“ gibt es nicht/);
  // `budget` in index.ts liest die Grenze schon beim Laden der Datei
  assert.throws(() => limitFor("hauptfigur" as never), /figure\.role-missing: .*„hauptfigur“/);
});
