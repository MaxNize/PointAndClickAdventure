// Wer antwortet, sieht sein Gegenüber: Die Ansicht der Spielfigur dreht sich an ihrem Ort, bis beide im Bild sind (FA-E-37).
import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils } from "three";
import type { Point, Room } from "@engine/core/schema/index.ts";
import type { RoomCamera } from "../../world/schema.ts";
import { ASPECT } from "../../world/standardView.ts";
import { content, worlds } from "../../world/kapitel1Stage.ts";
import { everythingSaid } from "../../world/kapitel1Talks.ts";
import { PLAYER_SPEAKER, shotName, talksOf, withPartner } from "./dialogShots.ts";

/** Wo jemand waagerecht im Bild steht, −1 links bis 1 rechts, `undefined` hinter der Kamera */
function across({ position: [x, , z], target: [tx, , tz], fov }: RoomCamera, [px, pz]: Point): number | undefined {
  const reach = Math.hypot(tx - x, tz - z), [ax, az] = [(tx - x) / reach, (tz - z) / reach], ahead = (px - x) * ax + (pz - z) * az;
  return ahead <= 0 ? undefined : ((pz - z) * ax - (px - x) * az) / ahead / (ASPECT * Math.tan((fov * MathUtils.DEG2RAD) / 2));
}
const VIEW: RoomCamera = { position: [0, 1.5, 0], target: [0, 1.3, -2], fov: 30 };
const inside = (view: RoomCamera, own: Point, other: Point) => { const [a, b] = [across(view, own)!, across(view, other)!]; assert.ok(Math.abs(a) < 0.601 && Math.abs(b) < 0.721, `${a.toFixed(2)} und ${b.toFixed(2)}`); };

test("FA-E-37: Steht das Gegenüber schon im Bild, bleibt die Ansicht, wie sie ist", () => {
  assert.equal(withPartner(VIEW, [0, -2], [0.6, -2]), VIEW);
});

test("FA-E-37: Fehlt das Gegenüber, dreht sich die Kamera an ihrem Ort bis zu ihm, links wie rechts", () => {
  for (const side of [-1, 1]) {
    const other: Point = [side * 1.2, -2], view = withPartner(VIEW, [0, -2], other)!;
    assert.deepEqual([view.position, view.target[1], view.fov], [VIEW.position, 1.3, 30]);
    assert.ok(Math.abs(view.focus! - Math.hypot(2, 0.2)) < 1e-9, "scharf bleibt die Spielfigur");
    inside(view, [0, -2], other);
  }
});

test("FA-E-37: Reicht das Drehen nicht, wird das Bild weiter, und wer nicht hineinpasst, ändert nichts", () => {
  const view = withPartner(VIEW, [0, -2], [1.6, -2])!;
  assert.ok(view.fov > 30 && view.fov <= 42, `${view.fov}°`);
  inside(view, [0, -2], [1.6, -2]);
  assert.equal(withPartner(VIEW, [0, -2], [4, -2]), undefined);
  assert.equal(withPartner(VIEW, [0, -2], [0.5, 2]), undefined, "hinter der Kamera");
});

test("FA-E-37, FA-E-85: Wer ein Zeitspiel beginnt, behält seine Ansichten auch im Gespräch ohne Zeitdruck", () => {
  const verbs = { talk: [{ type: "if", cond: { flag: "x" }, then: [{ type: "startTiming", timing: "klopfen" }], else: [{ type: "startDialog", dialog: "plausch" }] }], use: [{ type: "startTiming", timing: "gibt-es-nicht" }] };
  const room = { characters: [{ character: "kolben", x: 3, y: 4, walkTo: { x: 1, y: 2 }, verbs }] } as unknown as Room, seat = { partner: "kolben", stand: [1, 2], at: [3, 4] };
  assert.deepEqual(talksOf(room, undefined, new Map([["klopfen", { def: { calm: "klopfen-ruhig" } }]])), [{ dialog: "klopfen-ruhig", ...seat }, { dialog: "plausch", ...seat }]);
  assert.deepEqual(talksOf(room), [{ dialog: "plausch", ...seat }]);
});

/** Hier steht das Gegenüber zu weit neben der Spielfigur: Beide passten nur mit einer eigenen Kamera ins Bild. */
const APART = ["r03-dominae", "r03-rezept"];

test("FA-E-37: In jedem Gespräch von Kapitel 1 mit Auswahl ist jemand im Bild, dem man antwortet", () => {
  const open = new Set<string>(), seen = new Set<string>();
  for (const { room, id, scene, speaker, people } of everythingSaid()) {
    const { cameras } = worlds.get(room)!, camera = cameras[shotName(id, PLAYER_SPEAKER)], nodes = content.dialogs.get(id)?.nodes;
    if (scene || !camera || speaker === PLAYER_SPEAKER || !Object.values(nodes ?? {}).some((n) => n.options?.length)) continue;
    const at = (who: string): Point => { const { x, z } = people.find((p) => p.id === who)!; return [x, z]; }, others = people.filter((p) => p.id !== PLAYER_SPEAKER && p.z > 0 && cameras[shotName(id, p.id)]);
    const view = others.map((p) => ({ p, view: withPartner(camera, at(PLAYER_SPEAKER), [p.x, p.z]) })).find((v) => v.view);
    if (others.length === 0) continue;
    seen.add(id);
    if (view) inside(view.view!, at(PLAYER_SPEAKER), [view.p.x, view.p.z]); else open.add(id);
  }
  assert.ok(seen.size >= 20, `${seen.size} Gespräche`);
  assert.deepEqual([...open].sort(), APART);
});
