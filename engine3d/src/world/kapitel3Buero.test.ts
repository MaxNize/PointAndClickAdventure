// Das Gespräch im Büro in Kapitel 3 spielt am Abend: Vor der dunklen Wand ist die Spielfigur nicht zu sehen, vor dem Fenster schon.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { shotName, withPartner } from "../features/director/dialogShots.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), room = game.worlds.get("buero")!, { def } = game.content.rooms.get("buero")!;

test("FA-E-86: Im Gespräch im Büro steht die Spielfigur vor dem Fenster, und ihr Gegenüber ist mit im Bild", () => {
  const partner = def.characters!.find((c) => c.character === "ordo-cera-kommunikator")!, own = partner.walkTo!, camera = room.cameras[shotName("s5w10-buero", "player")]!;
  const [x, , z] = camera.position, [px, pz] = [own.x / 200, own.y / 200], pane = room.assets.find((a) => a.id === "buero-fenster")!;
  // Wo die Linie von der Kamera durch sie die Fensterwand trifft. Das Fenster ist 1,3 m breit
  const wall = pane.at![0]! / 200, hit = z + ((pz - z) * (wall - x)) / (px - x);
  assert.ok(Math.abs(hit - pane.at![1]! / 200) < 0.65, `trifft die Wand bei ${hit.toFixed(2)}`);
  assert.ok(withPartner(camera, [px, pz], [partner.x / 200, partner.y / 200]));
});
