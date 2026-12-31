// Hebt Iuvare den freien Arm, bleibt der Ärmel am Ansatz so dick wie in der Mitte des Oberarms: Er fällt nicht zu einem Keil zusammen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { withSmile } from "../kit/figur/smile.ts";
import { bend } from "../kit/import/bend.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { poser } from "../kit/import/pose.ts";
import type { Source } from "../kit/import/read.ts";
import { withFreeHand } from "./freehand.ts";
import { withPocketHand } from "./pockethand.ts";
import { CAP, SLEEVE, withShoulder } from "./shoulder.ts";
import { AROUND, buildSleeves } from "./sleeves.ts";

const { delivery, changes } = readAdopted("iuvare-sal-professor-alchemie", new URL("./", import.meta.url));
const before = withFreeHand(withPocketHand(withSmile((await planFigure(delivery, changes)).source))), after = withShoulder(before), RING = AROUND + 1;
const build = (source: Source) => ({ part: buildSleeves(source, [1, 1, 1]), pose: poser(source) }), old = build(before), fresh = build(after);
/** Reihen des Ärmels: hier hört die Schulter auf, dort liegt die Mitte des Oberarms */
const MIDDLE = 50, STEP = 2;

/** Schmalste Stelle quer durch den Ärmel, je Reihe von der Naht bis zur Mitte des Oberarms, in Millimetern */
function widths({ part, pose }: typeof old, clip: string, at: number): number[] {
  const half = part.position.length / 6, first = part.position[(5 * RING + AROUND / 4) * 3]! > 0 ? 0 : half, points = bend(part, pose({ clip, at }));
  const rings = Array.from({ length: MIDDLE / STEP + 2 }, (_, r) => Array.from({ length: AROUND }, (_, c) => new Vector3().fromArray(points, (first + r * STEP * RING + c) * 3)));
  const middles = rings.map((ring) => ring.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(AROUND));
  return rings.slice(1, -1).map((ring, i) => {
    const along = middles[i + 2]!.clone().sub(middles[i]!).normalize(), x = new Vector3(0, 0, 1).cross(along).normalize(), y = along.clone().cross(x);
    return Math.min(...Array.from({ length: 12 }, (_, k) => { const way = x.clone().multiplyScalar(Math.cos((k * Math.PI) / 12)).addScaledVector(y, Math.sin((k * Math.PI) / 12)), far = ring.map((p) => p.dot(way)); return (Math.max(...far) - Math.min(...far)) * 1000; }));
  });
}
const thinnest = (sleeve: typeof old, clip: string, at: number) => { const all = widths(sleeve, clip, at); return Math.min(...all) / all.at(-1)!; };

test("FA-E-35: Iuvares Ärmel ist am gehobenen Arm nirgends dünner als in der Mitte des Oberarms", () => {
  for (const [clip, times] of [["winken", [0.13, 0.2, 0.4, 0.6, 0.8]], ["daumen-hoch", [0.4]], ["reach", [0.5]], ["talk", [0.4]]] as const) for (const at of times) { const part = thinnest(fresh, clip, at); assert.ok(part > 0.97, `${clip} bei ${at}: ${(part * 100).toFixed(0)} % der Mitte`); }
});

test("FA-E-35: Gegenprobe, ohne die zwei Gelenke an der Schulter fällt Iuvares Ärmel im Winken zusammen", () => {
  const part = thinnest(old, "winken", 0.4);
  assert.ok(part < 0.85, `noch ${(part * 100).toFixed(0)} % der Mitte`);
});

test("FA-E-35: Iuvares Arm bewegt sich wie zuvor, neu sind nur die Spuren der zwei Gelenke", () => {
  after.clips.forEach((clip, c) => {
    const known = before.clips[c]!.tracks;
    assert.deepEqual(clip.tracks.slice(0, known.length), known);
    for (const track of clip.tracks.slice(known.length)) assert.match(track.name, new RegExp(`^(${CAP}|${SLEEVE})\\.`));
  });
});
