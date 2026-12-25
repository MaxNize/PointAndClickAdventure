import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Vector3 } from "three";
import { figureSchema, type FigureSpec } from "../../src/world/characterRig.ts";
import { ROOT } from "../lib/alias.mjs";
import { limitOf, measureCloth } from "./cloth.ts";
import { deliveredSpec } from "./deliveredSpec.ts";
import { loadFigure } from "./figure.ts";
import { firstHit, lastHit, layersOf } from "./layers.ts";

test("FA-E-35: Schichten: erste und äußerste Wand auf einer waagerechten Linie, darüber und daneben nichts", () => {
  const wall = (z: number) => [-1, 0, z, 1, 0, z, 0, 2, z], layers = layersOf([{ faces: [0, 1, 2, 3, 4, 5], at: Float64Array.from([...wall(1), ...wall(3)]) }]), ray = new Vector3(0, 0, 2), at = (y: number) => new Vector3(0, y, 0);
  assert.deepEqual([firstHit(layers, at(1), ray), lastHit(layers, at(1), ray)].map((t) => Math.round(t * 1e6) / 1e6), [0.5, 1.5]);
  assert.deepEqual([firstHit(layers, at(2.5), ray), lastHit(layers, at(1), new Vector3(0, 0, -1))], [Infinity, 0]);
});

const read = (id: string) => ({ glb: fs.readFileSync(path.join(ROOT, `assets-src/${id}/quelle/${id}.glb`)), spec: deliveredSpec(figureSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, `world3d/figuren/${id}.json`), "utf8")))) });
const worst = async (glb: Uint8Array, spec: FigureSpec, clip: string, what: string) => Math.max(...measureCloth(await loadFigure(glb), spec, clip).filter((r) => r.what === what).map((r) => r.depth));

test("FA-E-35: Zopf: Regina hält ihn mit der Kapsel am Rücken vor dem Rumpf, ohne sie steckt er bei der Wendung darin", async () => {
  const { glb, spec } = read("regina-aurum-zimmerpartnerin");
  assert.ok(await worst(glb, spec, "idle", "behind") < 0.01);
  assert.ok(await worst(glb, { ...spec, capsules: spec.capsules.filter((c) => c.only !== "hair") }, "idle", "behind") > 0.02);
});

for (const [id, chain] of [["cura-lana-adoptivmutter", "rock"], ["statist-pruefer", "schoss"], ["domus-lignum-hausmeister", "schuerze"]] as const) test(`FA-E-35: ${chain}: im Gang in der Grenze, enger am Körper aufgehängt tritt das Bein hindurch`, async () => {
  const { glb, spec } = read(id), limit = limitOf({ chain, what: "under" }), depth = async (narrow: number) => {
    const figure = await loadFigure(glb);
    figure.root.traverse((o) => { if (new RegExp(`^${chain}_\\d+$`).test(o.name)) { o.position.x *= narrow; o.position.z *= narrow; } });
    return Math.max(...measureCloth(figure, { ...spec, capsules: narrow < 1 ? [] : spec.capsules }, "walk").filter((r) => r.what === "under" && r.chain === chain).map((r) => r.depth));
  };
  const good = await depth(1), bad = await depth(0.4);
  assert.ok(good < limit && bad > limit, `${good} und ${bad}, Grenze ${limit}`);
});

test("FA-E-35: Eine Kette ohne Regel fällt auf", async () => {
  const { glb, spec } = read("cura-lana-adoptivmutter"), figure = await loadFigure(glb);
  assert.throws(() => measureCloth(figure, { ...spec, chains: spec.chains.map((c) => ({ ...c, name: "schal" })) }), /figure\.cloth-rule: .*schal/);
});
