import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, type Mesh } from "three";
import { createKit } from "../kit/index.ts";
import suitcase from "./index.ts";

test("FA-E-33: Die Riemen liegen flach auf dem Koffer, statt hochkant abzustehen", async () => {
  const root = await suitcase.build(createKit("koffer").kit), shells = new Box3().setFromObject(root.children[0]!, true);
  let over = 0;
  root.children[1]!.traverse((o) => {
    const p = (o as Mesh).geometry?.attributes.position;
    // Neben dem Griff und dem Anhänger, dort sind nur Riemen und Ecken
    for (let i = 0; p && i < p.count; i++) if (Math.abs(Math.abs(p.getX(i)) - 0.2) < 0.03) over = Math.max(over, p.getY(i) - shells.max.y);
  });
  assert.ok(over > 0 && over < 0.012, `${over}`);
});
