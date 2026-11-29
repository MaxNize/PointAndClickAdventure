// Tests zum Klick außerhalb der begehbaren Fläche (FA-E-09).
// Akzeptanzkriterium: Endposition höchstens 2 Einheiten vom nächstgelegenen Randpunkt entfernt. Den Randpunkt
// bestimmt der Test unabhängig vom Modul: Er tastet jede Kante in Schritten von 0,1 Einheiten ab.
// Laufen gibt es erst mit FA-E-07. Geprüft wird hier der Zielpunkt, den die Figur ansteuert.
import test from "node:test";
import assert from "node:assert/strict";
import { closestWalkablePoint } from "./closestPoint.ts";

// ---------- Orakel ----------
const STEP = 0.1;
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const ringsOf = (area) => [area.outer, ...(area.holes ?? [])];
const edgesOf = (ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);
function distToSeg(p, [a, b]) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
}
const distToBoundary = (area, p) => Math.min(...ringsOf(area).flatMap(edgesOf).map((e) => distToSeg(p, e)));
function rayCast([x, y], ring) {
  let inside = false;
  for (const [[ax, ay], [bx, by]] of edgesOf(ring)) {
    if (ay > y !== by > y && ax + ((y - ay) * (bx - ax)) / (by - ay) > x) inside = !inside;
  }
  return inside;
}
const oracleInside = (area, p) =>
  distToBoundary(area, p) <= 1e-6 || (rayCast(p, area.outer) && !(area.holes ?? []).some((h) => rayCast(p, h)));

function boundarySamples(area) {
  const samples = [];
  for (const [a, b] of ringsOf(area).flatMap(edgesOf)) {
    const n = Math.ceil(dist(a, b) / STEP);
    for (let i = 0; i < n; i++) samples.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  }
  return samples;
}

/** Nächstgelegene Randpunkte laut Abtastung. Bei fast gleich weit entfernten Randstellen zählen alle. */
function nearestSamples(samples, p) {
  const d = samples.map((s) => dist(p, s));
  const min = Math.min(...d);
  return samples.filter((_, i) => d[i] <= min + STEP);
}

function assertAcceptance(area, samples, p) {
  const r = closestWalkablePoint(area, p);
  const gap = Math.min(...nearestSamples(samples, p).map((s) => dist(r, s)));
  assert.ok(gap <= 2, `${JSON.stringify(p)} → ${JSON.stringify(r)}: ${gap} Einheiten vom nächstgelegenen Randpunkt`);
  // Strenger als das Kriterium: Das Ergebnis liegt auf dem Rand (FA-E-08 akzeptiert Punkte bis 1e-6 neben dem Rand)
  // und ist nicht weiter entfernt als der wahre Abstand zum Rand.
  assert.ok(distToBoundary(area, r) <= 1e-9, `${JSON.stringify(r)} liegt nicht auf dem Rand`);
  assert.ok(dist(p, r) <= distToBoundary(area, p) + 1e-9);
  assert.ok(oracleInside(area, r));
  return r;
}

// ---------- Flächen ----------
const testraum = {
  outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]],
  holes: [[[800, 820], [1000, 820], [1000, 900], [800, 900]]],
};
const lWithHoles = {
  outer: [[0, 0], [400, 0], [400, 150], [150, 150], [150, 400], [0, 400]],
  holes: [[[50, 50], [100, 40], [110, 100], [60, 110]], [[200, 60], [260, 60], [230, 120]]],
};
const triangle = { outer: [[0, 0], [100, 0], [0, 100]] };

const near = (actual, expected) =>
  assert.ok(dist(actual, expected) < 1e-9, `${JSON.stringify(actual)} statt ${JSON.stringify(expected)}`);

// ---------- Feste Fälle ----------
test("FA-E-09: Punkt in der Fläche bleibt unverändert", () => {
  assert.deepEqual(closestWalkablePoint(testraum, [300, 950]), [300, 950]);
  assert.deepEqual(closestWalkablePoint({ outer: testraum.outer }, [900, 860]), [900, 860], "Fläche ohne Löcher");
});

test("FA-E-09: Punkt auf dem Rand bleibt unverändert", () => {
  for (const p of [[1820, 900], [100, 700], [900, 820], [1000, 900], [500, 1060]]) near(closestWalkablePoint(testraum, p), p);
});

test("FA-E-09: Klick oberhalb, seitlich und unterhalb führt senkrecht auf den Außenrand", () => {
  near(closestWalkablePoint(testraum, [500, 300]), [500, 700]);
  near(closestWalkablePoint(testraum, [20, 900]), [100, 900]);
  near(closestWalkablePoint(testraum, [1900, 800]), [1820, 800]);
  near(closestWalkablePoint(testraum, [900, 1080]), [900, 1060]);
});

test("FA-E-09: Klick im Eckbereich führt auf die Ecke", () => {
  near(closestWalkablePoint(testraum, [0, 0]), [100, 700]);
  near(closestWalkablePoint(testraum, [1920, 1080]), [1820, 1060]);
});

test("FA-E-09: Klick in ein Loch führt auf den nächsten Lochrand", () => {
  near(closestWalkablePoint(testraum, [900, 830]), [900, 820]);
  near(closestWalkablePoint(testraum, [990, 860]), [1000, 860]);
  near(closestWalkablePoint(testraum, [850, 895]), [850, 900]);
});

test("FA-E-09: Klick außerhalb einer schrägen Kante führt senkrecht auf die Kante", () => {
  near(closestWalkablePoint(triangle, [100, 100]), [50, 50]);
});

test("FA-E-09: Ergebnis ist eine Kopie, die Raumdefinition bleibt unverändert", () => {
  const r = closestWalkablePoint(testraum, [0, 0]);
  r[0] = -1;
  assert.deepEqual(testraum.outer[0], [100, 700]);
});

// ---------- Akzeptanzkriterium ----------
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

for (const [name, area, box] of [
  ["testraum", testraum, [0, 0, 1920, 1080]],
  ["lWithHoles", lWithHoles, [-100, -100, 500, 500]],
]) {
  test(`FA-E-09: 500 zufällige Klicks außerhalb von ${name}, Endposition höchstens 2 Einheiten vom nächstgelegenen Randpunkt`, () => {
    const samples = boundarySamples(area);
    const rand = mulberry32(115);
    let outside = 0;
    while (outside < 500) {
      const p = [box[0] + rand() * (box[2] - box[0]), box[1] + rand() * (box[3] - box[1])];
      if (oracleInside(area, p)) {
        assert.deepEqual(closestWalkablePoint(area, p), p);
        continue;
      }
      assertAcceptance(area, samples, p);
      outside++;
    }
  });
}
