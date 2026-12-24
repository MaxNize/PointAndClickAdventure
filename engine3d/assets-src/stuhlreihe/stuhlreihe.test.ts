// Klatschen: Die Sitze schlagen zwei Sekunden lang als Schleife gegen ihre Lehnen. Geprüft an der echten Form, nicht am Gelenk.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createKit } from "../kit/index.ts";
import { clap, clapClip, REST, seat } from "./sitz.ts";
import { backZ, COUNT, crest, HALF, PITCH, SEAT } from "./stuhl.ts";

const { kit } = createKit("stuhlreihe"), RAD = Math.PI / 180;
/** Punkte von Sitz i in Ruhe, Ursprung im Gelenk. */
const seats = REST.map((_, i) => Object.values(seat(kit, i)).flatMap((g) => { const p = g.attributes.position; return Array.from({ length: p.count }, (_, k): [number, number, number] => [p.getX(k), p.getY(k), p.getZ(k)]); }));

test("FA-E-32: Klatschen: beginnt und endet in Ruhe, die Schleife hat keinen Sprung", () => {
  const { duration, tracks } = clapClip();
  assert.equal(tracks.length, COUNT);
  for (const [i, { times, values }] of tracks.entries()) {
    assert.deepEqual([...values.slice(0, 4)], [0, 0, 0, 1]); assert.deepEqual([...values.slice(-4)], [0, 0, 0, 1]);
    assert.equal(times.at(-1), duration);
    let most = 0;
    for (let t = 0; t <= duration; t += 0.01) most = Math.max(most, Math.abs(clap(i, t)));
    assert.ok(most > 25, `Sitz ${i + 1} bewegt sich nur ${most.toFixed(1)} Grad`);
  }
  // Applaus ist kein Gleichschritt: Zu keiner Zeit sind alle Sitze zugleich angeschlagen
  for (let t = 0.3; t < 1.6; t += 0.02) assert.ok(REST.some((_, i) => Math.abs(clap(i, t)) > 12), `Pause bei ${t.toFixed(2)} s`);
});

test("FA-E-32: Klatschen: kein Sitz stößt durch Lehne, Nachbarn oder nach vorn in den Laufweg", () => {
  for (const [i, points] of seats.entries()) for (let t = 0; t <= 2; t += 0.025) {
    const a = clap(i, t) * RAD, c = Math.cos(a), s = Math.sin(a);
    for (const [x, y0, z0] of points) {
      const y = SEAT.y + y0 * c - z0 * s, z = SEAT.z + y0 * s + z0 * c, where = `Sitz ${i + 1}, ${t.toFixed(3)} s: ${x.toFixed(3)} / ${y.toFixed(3)} / ${z.toFixed(3)}`;
      assert.ok(Math.abs(x) < PITCH / 2 - 0.02 && y > 0.3 && z > -0.2675, where);
      // 6 mm vor der Mittelfläche steht das Holz der Lehne, davor das Polster: Stoff auf Stoff darf drücken, Holz nicht
      if (Math.abs(x) < HALF - 0.02 && y > 0.51 && y < crest(x)) assert.ok(z < backZ(x, y) - 0.006, where);
    }
  }
});
