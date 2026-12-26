import assert from "node:assert/strict";
import { test } from "node:test";
import { visible } from "./hidden.ts";
import { createKit } from "./index.ts";

test("FA-E-40: visible lässt nur gewünschte Seiten stehen und behält Punkte, Normalen und UV der übrigen", () => {
  const { kit } = createKit("probe"), box = kit.bevelBox(1, 1, 1, { bevel: 0 }), open = visible(box, (_, [, y]) => y > -0.5);
  assert.equal(open.index!.count, (box.index!.count * 5) / 6, "Genau die Unterseite fehlt");
  const { position, normal, uv } = open.attributes;
  assert.ok(uv!.count === position!.count && normal!.count === position!.count);
  for (let i = 0; i < normal!.count; i++) assert.ok(normal!.getY(i) > -0.5, "Kein Punkt der Unterseite bleibt übrig");
  assert.equal(visible(box, () => false).index!.count, 0);
});
