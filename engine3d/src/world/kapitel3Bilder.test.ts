// Bilder und Sätze in Kapitel 3, die zueinander passen: freier Blick auf Vita im Labor, Blick ins Becken, Haltung zum Satz. Ohne Browser.
import assert from "node:assert/strict";
import test from "node:test";
import type { Point } from "@engine/core/schema/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { PLAYER_SPEAKER, shotName, withPartner } from "../features/director/dialogShots.ts";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT } from "./roomFrame.ts";

const game = loadGame(GAMES.kapitel3);
const metres = ({ x, y }: { x: number; y: number }): Point => [x * METERS_PER_UNIT, y * METERS_PER_UNIT];

test("FA-E-86: Im Labor steht Gutta neben Vita im Bild, nicht groß davor, solange sie spricht", () => {
  const gutta = game.content.rooms.get("kellerraum")!.def.characters!.find((c) => c.character.startsWith("cognitio"))!, vita = metres(gutta.walkTo), other = metres(gutta);
  for (const dialog of ["s5f-ankunft", "s5f-gespraech"]) {
    const view = withPartner(game.worlds.get("kellerraum")!.cameras[shotName(dialog, PLAYER_SPEAKER)]!, vita, other);
    assert.ok(view, `${dialog}: Beide passen nicht ins Bild`);
    const [x, , z] = view.position, far = Math.hypot(other[0] - x, other[1] - z), own = Math.hypot(vita[0] - x, vita[1] - z);
    assert.ok(far > 1.4, `${dialog}: Gutta steht ${far.toFixed(2)} m vor der Kamera`);
    assert.ok(own < far + 0.5, `${dialog}: Vita steht ${(own - far).toFixed(2)} m hinter ihm`);
  }
});
test("FA-E-86: Sinkt der Schlamm im Becken, zeigt ihn die Kamera von oben, bevor Vita davon spricht", () => {
  const { scenes = {} } = game.worlds.get("kellerraum")!, { hotspots = {} } = game.content.rooms.get("kellerraum")!.def;
  for (const metal of ["kupfer", "zinn", "blei"]) {
    const id = `s6w2-sinkt-${metal}`;
    assert.deepEqual(scenes[id]?.shots.map(({ how, path }) => [how, path]), [["schnitt", "becken-grund"]], id);
    assert.ok(JSON.stringify(hotspots[`hotspot-${metal}`]).includes(`"cutscene":"${id}"`), `${metal}: Der Griff startet ${id} nicht`);
    assert.deepEqual(game.content.cutscenes.get(id)!.steps.map((s) => s.type), ["setFlag", "wait", "say"], id);
  }
});
// Vita ist ausgenommen: Die Spielfigur kennt keine Ruheplätze.
test("FA-E-86: Wer in einem Gespräch zu Vita sagt, dass er sich setzt, hat dort einen Ruheplatz", () => {
  for (const [id, dialog] of game.content.dialogs) for (const { speaker, text } of Object.values(dialog.nodes).flatMap((n) => n.lines ?? [])) {
    if (speaker === "vita" || speaker === PLAYER_SPEAKER || !/\bIch setze mich\b/.test(text)) continue;
    const seats = [...game.content.rooms.values()].filter((r) => JSON.stringify(r.def).includes(`"dialog":"${id}"`)).flatMap((r) => (r.def.characters ?? []).filter((c) => c.character === speaker && c.rest));
    assert.ok(seats.length > 0, `${id}: ${speaker} sagt „${text}“ und bleibt stehen`);
  }
});
