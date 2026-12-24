// Rechenprobe des Grundrisses (grundriss.md): Standplätze, Wege und Verdeckung, gerechnet mit der Engine auf content3d/.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { distanceToSegment, isInWalkable, walkableEdges } from "@engine/core/geometry/polygon.ts";
import { findPath } from "@engine/core/pathfinding/findPath.ts";
import { ROOT } from "../lib/alias.mjs";
import { figureBox, PLAN, planBox, planFrame, planView, planViewAt, SEQUENCES } from "../../src/world/planWorld.ts";
import { floorHeight } from "../../src/world/roomShape.ts";
import { DEFAULT_VIEW } from "../../src/world/standardView.ts";
import { covered, onScreen, outline, projector } from "./occlusion.mjs";

const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const MIN_MARGIN = 10;
const MAX_COVERED = 0.15;
const MAX_FURNITURE = 0.05;
/** Bildpunkte bei 1920 × 1080: schmalste Tür von jedem Standplatz aus, kleinster Hotspot, kleinster Gegenstand */
const MIN_DOOR = 60, MIN_TARGET = 28, MIN_ITEM = 18;
/** Lio von der Seite bis zur Hand am Mantelsaum, reichlich gerechnet. */
const LIO = { width: 55, height: 170 };
/** Möbel, die Lio nur bis zur Hüfte verdecken dürfen, und Möbel, die zum Ziel selbst gehören oder es absichtlich verdecken. */
const LOW = /stuhl|zylinder|podest|kordel|vitrine/;
const BELONGS = /werkbank.*fass|brunnen.*brunnen|ruestwand.*souffleur|podest.*(souffleur|vorhang)|girlande.*vorhang/;

/** Alle Punkte, an denen jemand steht oder ankommt: Spawns, `walkTo`, Figuren und die Gänge der Zwischensequenzen. */
function standPoints(id, room) {
  const at = (name, p) => ({ name, at: [p.x, p.y] });
  return [
    ...Object.entries(room.spawns).map(([n, p]) => at(`Spawn ${n}`, p)),
    ...Object.entries(room.hotspots).map(([n, h]) => at(`walkTo ${n}`, h.walkTo)),
    ...(room.items ?? []).map((i) => at(`walkTo ${i.item}`, i.walkTo)),
    ...(room.characters ?? []).flatMap((c) => [at(`Figur ${c.character}`, c), at(`walkTo ${c.character}`, c.walkTo)]),
    ...Object.entries(SEQUENCES).filter(([, s]) => s.raum === id).flatMap(([n, s]) => s.walkTo.map((p, i) => ({ name: `${n} ${i + 1}`, at: p }))),
  ];
}
/** Breite und Höhe im Bild bei 1920 × 1080, soweit nicht abgeschnitten */
function pixels(box, project, fov) {
  const ring = onScreen(outline(box, project), fov), scale = 540 / Math.tan((fov * Math.PI) / 360);
  if (ring.length < 3) return [0, 0];
  return [0, 1].map((k) => (Math.max(...ring.map((p) => p[k])) - Math.min(...ring.map((p) => p[k]))) * scale);
}

for (const id of Object.keys(PLAN)) {
  const room = read(`content3d/rooms/${id}/room.json`);
  const points = standPoints(id, room);

  test(`FA-E-31: grundriss ${id}: jeder Standplatz liegt mindestens ${MIN_MARGIN} Einheiten im Begehbaren`, () => {
    for (const p of points) {
      assert.ok(isInWalkable(room.walkable, p.at), `${p.name} (${p.at}) liegt außerhalb der begehbaren Fläche`);
      const margin = Math.min(...walkableEdges(room.walkable).map(([a, b]) => distanceToSegment(p.at, a, b)));
      assert.ok(margin >= MIN_MARGIN, `${p.name} (${p.at}) hat nur ${margin.toFixed(1)} Einheiten Abstand zum Rand`);
    }
  });

  test(`FA-E-31: grundriss ${id}: von jedem Standplatz führt ein Weg zu jedem anderen`, () => {
    for (const a of points) for (const b of points) assert.ok(findPath(room.walkable, a.at, b.at).ok, `kein Weg von ${a.name} zu ${b.name}`);
  });

  const plan = PLAN[id], view = planView(plan), { floor } = planFrame(plan), home = projector(view);
  const figure = (at, width, height) => figureBox(at, width, height, floorHeight(floor, at));
  const targets = Object.entries({ ...plan.hotspots, ...plan.items });
  /** Bild, wenn Lio dort steht: im Anbau dessen eigene Ansicht, die ihm immer folgt */
  const seen = (at) => projector(planViewAt(plan, at), at), isInside = (at) => planViewAt(plan, at).position[2] !== view.position[2], homeOf = ({ walkTo }) => (isInside(walkTo) ? seen(walkTo) : home);
  const furniture = Object.entries(plan.objekte).map(([what, b]) => [what, planBox(b)]);
  const percent = (share) => `${(share * 100).toFixed(0)} %`;

  test(`FA-E-31: grundriss ${id}: weder Lio noch Nebenfiguren noch Möbel verdecken, worauf es ankommt`, () => {
    for (const [name, target] of targets) {
      const lio = figure(target.walkTo, LIO.width, LIO.height), near = seen(target.walkTo), share = covered(target, lio, near);
      assert.ok(share <= MAX_COVERED, `Lio am walkTo verdeckt ${name} zu ${percent(share)}`);
      for (const [who, c] of Object.entries(plan.characters))
        assert.equal(covered(target, figure(c.at, c.breite_cm, c.hoehe_cm), homeOf(target)), 0, `${who} verdeckt ${name}`);
      for (const [what, box] of furniture) {
        const hidden = covered(lio, box, near), over = covered(target, box, homeOf(target));
        assert.ok(hidden <= MAX_FURNITURE || LOW.test(what), `${what} verdeckt Lio an ${name} zu ${percent(hidden)}`);
        assert.ok(over <= MAX_COVERED || BELONGS.test(`${what} ${name}`), `${what} verdeckt ${name} zu ${percent(over)}`);
      }
    }
  });

  test(`FA-E-31: grundriss ${id}: der begehbare Boden liegt auf der Oberkante jedes Podests`, () => {
    for (const [what, { box: [x0, x1, y0, y1, , top] }] of furniture.filter(([n]) => n.startsWith("podest")))
      assert.equal(floorHeight(floor, [(x0 + x1) / 2, (y0 + y1) / 2]) * 100, top, what);
  });

  test(`FA-E-31: grundriss ${id}: jedes Ziel ist groß genug, jede Tür von jedem Standplatz aus im Bild`, () => {
    for (const [name, target] of targets) {
      const size = Math.min(...pixels(target, homeOf(target), view.fov));
      assert.ok(size >= (name in plan.items ? MIN_ITEM : MIN_TARGET), `${name} ist nur ${size.toFixed(0)} Bildpunkte groß`);
      if (room.hotspots[name]?.exit) for (const p of points) {
        // Aus dem Gemälde sieht man die Tür nicht, dafür den Rahmen, der dorthin zurückführt.
        const way = isInside(p.at) ? plan.hotspots["hotspot-rahmen-rueckseite"] : target, [width] = pixels(way, seen(p.at), view.fov);
        assert.ok(width >= MIN_DOOR, `${name} ist nur ${width.toFixed(0)} Bildpunkte breit, wenn Lio an ${p.name} steht`);
      }
    }
  });
}

test("FA-E-31: Verdeckung: davor zählt, dahinter und daneben nicht", () => {
  const home = projector(DEFAULT_VIEW), hidden = (a, b) => covered(planBox(a), planBox(b), home);
  const target = [900, 1020, 0, 10, 0, 100];
  assert.ok(hidden(target, [800, 1120, 500, 510, 0, 170]) > 0.99);
  const half = hidden(target, [960, 1300, 11, 12, 0, 200]);
  assert.ok(Math.abs(half - 0.5) < 0.02, `halb verdeckt, gerechnet ${half}`);
  assert.equal(hidden([900, 1020, 500, 510, 0, 100], [800, 1120, 0, 10, 0, 170]), 0);
  assert.equal(hidden(target, [1500, 1600, 500, 510, 0, 170]), 0);
});
