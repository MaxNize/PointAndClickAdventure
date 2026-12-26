// Das Vereinfachen (`slim`) gegen die ganze Vorlage: gleiche Punkte, gleicher Umriss, gleiche Verformung in allen Clips. Aus ihr stammen
// Gesicht, Skelett und Bewegungen. Die gebaute Vita mit neuen Teilen prüft shape.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { gapOf, outline } from "./measure.ts";
import { buildModel, slim } from "./model.ts";
import { BUDGET, NETS } from "./parts.ts";
import { poser } from "../kit/import/pose.ts";
import { readSource, SOURCE_NAMES } from "./source.ts";

const source = await readSource(), model = await buildModel(source), pose = poser(source), slims = model.nets.flatMap((n) => n.slims);

test("FA-E-35: Vita: jedes Teil der Quelle kommt genau einmal vor, 17 Netze im Budget", () => {
  assert.deepEqual(NETS.flatMap((n) => Object.keys(n.parts)).sort(), [...SOURCE_NAMES].sort());
  assert.equal(model.nets.length, 17);
  assert.ok(model.triangles <= BUDGET, `${model.triangles} Dreiecke`);
});

test("FA-E-35: Vita: jeder verbliebene Punkt trägt Ort, Normale, Gelenke und Gewichte der Quelle", () => {
  for (const { net, geometry: g, slims: list } of model.nets) {
    let i = 0;
    for (const { part, keep } of list) for (const v of keep) {
      const at = i++;
      for (const [name, from, size] of [["position", part.position, 3], ["normal", part.normal, 3], ["uv", part.uv, 2], ["skinIndex", part.joint, 4], ["skinWeight", part.weight, 4]] as const)
        for (let k = 0; k < size; k++) if (g.attributes[name].array[at * size + k] !== from[v * size + k]) assert.fail(`${net.name}: ${name} von Punkt ${at} weicht von der Quelle ab`);
    }
    assert.equal(i, g.attributes.position.count);
  }
});

/** Höchster Wert, unter dem 99 von 100 Stellen liegen, in mm. Aus 1,5 m ist ein Bildpunkt 0,8 mm. Die Schleppe schwingt weit und weich. */
const P99: Record<string, number> = { gesicht: 0.3, auge: 0.2, mund: 0.2, strich: 0.25, haut: 1, schleppe: 2 };
test("FA-E-35: Vita: Flächen liegen in jedem Clip am Original, auch gebeugt und mit ausgelenktem Rock", () => {
  source.clips.forEach((clip, c) => {
    const p = pose({ clip: clip.name, at: 0.15 + 0.11 * c, swing: c % 2 ? 14 : 0 });
    for (const s of slims) { const { p99, max } = gapOf(s, p, 7), limit = P99[s.part.name] ?? 1.2; assert.ok(p99 * 1000 <= limit && max * 1000 <= limit * 3.2, `${s.part.name} in ${clip.name}: p99 ${(p99 * 1000).toFixed(2)} mm, größte ${(max * 1000).toFixed(2)} mm, erlaubt ${limit}`); }
  });
});

test("FA-E-35: Vita: Umriss von vorn, Seite und hinten deckt sich in jedem Clip, der Kopf aus der Nähe noch genauer", () => {
  for (const clip of source.clips) { const p = pose({ clip: clip.name, at: 0.45 }); for (const yaw of [0, 90, 180]) { const score = outline(slims, p, yaw); assert.ok(score >= 0.995, `${clip.name} ${yaw}°: ${score.toFixed(4)}`); } }
  for (const yaw of [0, 40, 90]) { const score = outline(slims, pose({ clip: "idle", at: 0.3 }), yaw, 0.0007, 1.2); assert.ok(score >= 0.997, `Kopf ${yaw}°: ${score.toFixed(4)}`); }
});

test("FA-E-35: Vita: Gegenprobe, ein zu grobes Gesicht fällt auf", async () => {
  const [rough] = await slim(source, { ...NETS[0], parts: { gesicht: { mm: 3 } } });
  assert.ok(gapOf(rough, pose({ clip: "idle", at: 0.3 }), 5).p99 * 1000 > P99.gesicht);
});
