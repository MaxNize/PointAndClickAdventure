// Gedenkstatue: Sie steht gerade mit hängenden Armen, und nichts von ihr ragt neben den Sockel in die freien Hälften der Nische.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3 } from "three";
import { NICHE } from "../halle-huelle/measures.ts";
import { bend } from "../kit/import/bend.ts";
import { stillPose } from "../kit/import/freeze.ts";
import type { SourcePart } from "../kit/import/read.ts";
import { createKit } from "../kit/index.ts";
import { flowers } from "./blumen.ts";
import { CASTS, DULL, STILL, template } from "./figur.ts";
import { base, PLINTH } from "./index.ts";

const source = await template(), pose = stillPose(source, STILL), at = (name: string) => bend(source.parts.get(name)!, pose);
/** Kleinster und größter Wert einer Achse, auf Wunsch nur von Punkten einer Körperhälfte der Vorlage */
function span(part: SourcePart, place: ArrayLike<number>, axis: number, side = 0): [number, number] {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < place.length; i += 3) if (!side || Math.sign(part.position[i]!) === side) { lo = Math.min(lo, place[i + axis]!); hi = Math.max(hi, place[i + axis]!); }
  return [lo, hi];
}

test("FA-E-32: beide Arme der Gedenkstatue hängen gleich, keine Hand liegt an der Hüfte", () => {
  const hands = source.parts.get("haut")!, place = at("haut"), [left, right] = [-1, 1].map((s) => ({ x: span(hands, place, 0, s), y: span(hands, place, 1, s) }));
  assert.ok(Math.abs(left!.y[0] - right!.y[0]) < 0.03, `Fingerspitzen ${left!.y[0]} und ${right!.y[0]}`);
  assert.ok(Math.abs(left!.x[0] + right!.x[1]) < 0.03, `Abstand zur Mitte ${left!.x[0]} und ${right!.x[1]}`);
  assert.ok(Math.max(left!.y[1], right!.y[1]) < 1.02, "Hand über der Hüfte");
});
test("FA-E-32: die Gedenkstatue bleibt über ihrem Sockel, beide Hälften der Nische sind frei", () => {
  for (const [name] of CASTS) for (const v of span(source.parts.get(name)!, at(name), 0)) assert.ok(Math.abs(v) < PLINTH.w / 2, `${name} ragt bis ${v}`);
});
test("FA-E-32: neben dem Sockel der Gedenkstatue bleiben links und rechts 0,7 m im Quadrat frei", () => {
  // Derselbe Platz wie im Test der Hülle, hier von der anderen Seite gemessen: gegen den gebauten Sockel und die Blumen davor
  const PLACE = 0.7, { kit } = createKit("statue-test"), room = NICHE.half - PLACE;
  assert.ok(PLINTH.w / 2 <= room, `Neben ${PLINTH.w} m Sockel bleiben nur ${(NICHE.half - PLINTH.w / 2).toFixed(2)} m`);
  for (const o of [...base(kit), ...flowers(kit)]) {
    const { min, max } = new Box3().setFromObject(o), beside = Math.max(max.x, -min.x) > 0.355 && min.z < PLACE / 2;
    assert.ok(!beside, `${o.name} reicht von ${min.x.toFixed(3)} bis ${max.x.toFixed(3)} und ab z ${min.z.toFixed(3)}`);
  }
});
test("FA-E-32: der matte Fleck liegt auf dem Ärmel der Gedenkstatue", () => {
  const coat = at("frack"), near = Array.from({ length: coat.length / 3 }, (_, i) => Math.hypot(...[0, 1, 2].map((k) => coat[i * 3 + k]! - DULL.at[k]!)));
  assert.ok(near.filter((d) => d < DULL.r * 0.7).length > 20, `nächster Punkt ${Math.min(...near)}`);
});
