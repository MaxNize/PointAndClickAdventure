// Planetenwerk: Die Zähne greifen an einer gemeinsamen Welle, keine Kugel stößt an, und der Raum dreht jedes Rad so schnell, wie seine
// Zähne es verlangen.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { SHUTTER } from "../../src/features/sound/blocks/lehrsaal.ts";
import { FAN_FROM, FAN_TO, LATE, SLAM } from "../lehrsaal-fenster-1/shut.ts";
import { HOOP, PLATE, RINGS, SCALE, SHAFT, SUN, fanPair, lift, meshOf, reach, type Ring } from "./measures.ts";

type Motion = { type: string; node: string; from?: string; ratio?: number };
const room = JSON.parse(fs.readFileSync(new URL("../../kapitel1/world3d/lehrsaal/planetenwerk.json", import.meta.url), "utf8")) as { motions: Record<string, Motion> };
const wide = ({ ball }: Ring) => ball + HOOP;

test("FA-E-40: Planetenwerk: Alle Ringräder kämmen mit derselben Welle, die Übersetzung im Raum folgt den Zähnen", () => {
  for (const ring of RINGS) {
    const pair = meshOf(ring), motion = room.motions[`planetenwerk-${ring.name}`];
    assert.ok(Math.abs(pair.distance - SHAFT) < 1e-9 && pair.contact > 1.1, `${ring.name}: Abstand ${pair.distance}, Überdeckung ${pair.contact}`);
    assert.ok(motion && motion.from === "planetenwerk-welle" && Math.abs(motion.ratio! - pair.ratio) < 1e-5, `${ring.name}: ${motion?.ratio} statt ${pair.ratio}`);
  }
  assert.equal(room.motions["planetenwerk-windfang"]?.ratio, fanPair().ratio);
  assert.equal(new Set(RINGS.map((r) => r.teeth)).size, RINGS.length, "Jeder Ring läuft in seinem eigenen Tempo");
});

test("FA-E-40: Planetenwerk: Kein Ring und keine Kugel stößt in irgendeiner Stellung an", () => {
  for (const side of [1, -1] as const) {
    const row = RINGS.filter((r) => r.side === side).toSorted((a, b) => a.r - b.r);
    for (const [i, a] of row.entries()) {
      const b = row[i + 1];
      if (b) assert.ok(b.r - wide(b) - (a.r + wide(a)) > 0.001, `${a.name} streift ${b.name}`);
      // Über und unter der eigenen Schicht dreht sich nur, was weiter innen endet
      for (const other of RINGS) if (other !== a && (other.z - a.z) * side > 0) assert.ok(other.r < a.r, `Speichen von ${other.name} laufen durch den Fuß von ${a.name}`);
      assert.ok(Math.abs(lift(a)) - a.ball > 0.06, `${a.name} streift die Ringe`);
    }
    if (side > 0) assert.ok(row[0]!.r - wide(row[0]!) > Math.max(PLATE.r, SHAFT + reach(32)), "Die innerste obere Kugel streift das Räderwerk");
    assert.ok(row.at(-1)!.r + wide(row.at(-1)!) < SCALE.r, "Die äußerste Kugel streift die Bögen");
  }
  const iron = RINGS[0]!, gap = Math.hypot(iron.r, lift(iron) - SUN.z) - wide(iron) - SUN.r;
  assert.ok(gap > 0.01, `Abstand zur Sonne ${gap.toFixed(3)}`);
});

test("FA-E-40: Läden im Lehrsaal: Der Klang schlägt an, wenn im Clip die Läden anschlagen", () => {
  assert.deepEqual(SHUTTER, { left: SLAM, right: SLAM + LATE, fanFrom: FAN_FROM, fanTo: FAN_TO });
});
