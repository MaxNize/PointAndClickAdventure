// Das Farbbild des Klebfensters kommt bis in die GLB: Nur von dort liest das Spiel, wie die Scherben das Licht färben.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Color, SRGBColorSpace } from "three";
import { buildAsset } from "../kit/export.ts";
import { createKit } from "../kit/index.ts";
import { middleOf } from "../kit/mend.ts";
import { lightThrough } from "./glass.ts";
import def, { pattern } from "./index.ts";

type Glass = { size: [number, number]; width: number; height: number; rgb: string };
type Node = { name?: string; translation?: [number, number, number]; extras?: { glass?: Glass } };
const nodesOf = (glb: Uint8Array): Node[] => {
  const view = new DataView(glb.buffer, glb.byteOffset);
  return (JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + view.getUint32(12, true)))) as { nodes: Node[] }).nodes;
};
const lights = JSON.parse(fs.readFileSync(new URL("../../kapitel1/world3d/professorenzimmer/lights.json", import.meta.url), "utf8")) as { lights: Record<string, { glass?: string }> };

test("FA-E-34: Professorenzimmer: Der gebaute Knoten, den die Lagerlampe nennt, trägt das Farbbild, und jede Scherbe hat darin ihre Farbe", async () => {
  const name = lights.lights.lagerlampe.glass, node = nodesOf((await buildAsset(def)).glb).find((n) => n.name === name), glass = node?.extras?.glass;
  assert.ok(name && node?.translation && glass, `Knoten „${name}“ ohne extras.glass`);
  const { size, width, height, rgb } = glass, [x0, y0] = node.translation, bytes = Buffer.from(rgb, "base64");
  assert.equal(bytes.length, width * height * 3);
  const { kit } = createKit("professor-fenster"), { shards } = pattern(kit), color = lightThrough(kit, shards), seen = new Set<string>();
  shards.forEach((shard, i) => {
    const [x, y] = middleOf(shard), u = Math.floor(((x - x0) / size[0]) * width), v = Math.floor(((y - y0) / size[1]) * height);
    const want = color(x0 + ((u + 0.5) / width) * size[0], y0 + ((v + 0.5) / height) * size[1]);
    if (!want) return;
    const c = new Color().setRGB(...(want as [number, number, number])), { r, g, b } = c.getRGB(new Color(), SRGBColorSpace), at = (v * width + u) * 3;
    const got = [...bytes.subarray(at, at + 3)];
    [r, g, b].forEach((part, k) => assert.ok(Math.abs(part * 255 - got[k]) <= 1, `Scherbe ${i}: im Bild ${got.join(" ")}`));
    seen.add(got.map((part) => part >> 5).join(" "));
  });
  assert.ok(seen.size >= 4, `nur ${seen.size} verschiedene Farben im Glas`);
});
