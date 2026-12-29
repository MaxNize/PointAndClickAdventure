// Die nahe Ansicht am Prüfungstisch K1-R05 (FA-E-41): Von jedem Platz, an dem sie gilt, sind alle ihre Ziele im Bild, frei und groß genug, und
// Vita steht weder vor Schale und Flamme noch vor der Sanduhr.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, Vector3, type Object3D } from "three";
import { nearWanted } from "../features/director/nearPlace.ts";
import { play, roomOf, worlds } from "./kapitel1Stage.ts";
import { standardGoal } from "./viewCamera.ts";

const NAME = "pruefungstisch", world = worlds.get("pruefungssaal")!, camera = world.cameras[NAME]!, def = roomOf("pruefungssaal");
const HARD = ["zeit.s1w19", "k1.r05.begonnen", "k1.r05.schwer", "k1.r05.umgedreht", "k1.r05.warm", "k1.r05.getrennt"], TARGETS = camera.near!.at!;

test("FA-E-41: Aus der Nähe sind von jedem Platz am Tisch alle Ziele im Bild, frei und mindestens 24 Bildpunkte groß, Vita verdeckt keins", (t) => {
  const game = play(t);
  game.enter("pruefungssaal", HARD);
  const { frame } = game.stage.active;
  /** Umriss im Bild von 1920 × 1080 in Bildpunkten */
  const outline = ({ min, max }: Box3) => {
    const at = [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z).project(game.camera)))), [xs, ys] = [at.map((p) => (p.x + 1) * 960), at.map((p) => (1 - p.y) * 540)];
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  const spots = [...Object.values(def.hotspots!), ...def.characters!].map(({ walkTo }) => walkTo!).filter(Boolean), near = spots.filter(({ x, y }) => nearWanted(world, def, { ...game.state, player: { ...game.state.player, x, y, path: [] } }) === NAME);
  assert.ok(near.length > 3 && near.length < spots.length, `${near.length} von ${spots.length}`);
  game.look(standardGoal(frame, { ...camera, follow: { center: 0, deadZone: 0, factor: 0 } }));
  for (const { x, y } of near) {
    const foot = frame.toWorld([x, y]), vita = outline(new Box3(new Vector3(foot.x - 0.24, foot.y, foot.z - 0.24), new Vector3(foot.x + 0.24, foot.y + 1.7, foot.z + 0.24)));
    for (const target of TARGETS) {
      const { share, instead } = game.clickable(target), box = outline(new Box3().setFromObject(game.bodyOf(target) as Object3D)), at = `${target}, Vita bei ${x}, ${y}`;
      assert.ok(share > 0.4, `${at}: nur ${share.toFixed(2)} frei, dort ${instead.join()}`);
      assert.ok(box.left >= 0 && box.right <= 1920 && box.top >= 0 && box.bottom <= 1080, `${at}: ${JSON.stringify(box)}`);
      assert.ok(Math.min(box.right - box.left, box.bottom - box.top) >= 24, `${at}: ${JSON.stringify(box)}`);
      const hidden = Math.min(vita.right, box.right) - Math.max(vita.left, box.left);
      assert.ok(hidden < (box.right - box.left) * 0.2, `${at}: Vita verdeckt es um ${hidden.toFixed(0)} von ${(box.right - box.left).toFixed(0)} Bildpunkten`);
    }
  }
});
