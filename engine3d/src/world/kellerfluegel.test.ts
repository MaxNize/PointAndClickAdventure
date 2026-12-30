// Kellerflügel: Tür und Nische sind nur da, wo ihre Blende fehlt, in Kapitel 2 und in Kapitel 3.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const K2 = ["zeit.s4w7", "kapitel2.begonnen", "k2.r07.begonnen"], K3 = [...K2, "k2.r07.geloest", "kapitel3.begonnen"];
function shown(name: "kapitel2" | "kapitel3", flags: string[]) {
  const game = loadGame(GAMES[name]), world = game.worlds.get("kellerfluegel")!, { def } = game.content.rooms.get("kellerfluegel")!, drives = createRoomDrives(world, def);
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  return (part: string) => (drives.shown.get(`part:${part}`) ?? 1) > 0;
}
/** Genau eines von beiden: der Raum hinter dem Bogen oder die Mauer davor */
function either(name: "kapitel2" | "kapitel3", flags: string[], open: { door: boolean; niche: boolean }) {
  const is = shown(name, flags), where = `${name}: ${flags.at(-1)}`;
  assert.deepEqual({ door: is("keller-tuer"), niche: is("keller-nische") }, open, where);
  assert.deepEqual({ door: !is("blende-links"), niche: !is("blende-rechts") }, open, `${where}: Blende`);
}
test("FA-E-31: In Kapitel 2 schließt an jeder Kreuzung eine Mauer die Bögen, bis Nische oder Tür dran ist", () => {
  for (const state of ["kreuzung-1", "kreuzung-2", "kreuzung-3", "kreuzung-4", "horcht"]) either("kapitel2", [...K2, `k2.r07.${state}`], { door: false, niche: false });
  either("kapitel2", [...K2, "k2.r07.umkehr"], { door: false, niche: true });
  for (const state of ["tuer", "geloest"]) either("kapitel2", [...K2, `k2.r07.${state}`], { door: true, niche: false });
});
test("FA-E-31: In Kapitel 3 steht die Tür immer frei, die Nische nur in den Wochen, in denen Mond hereinfällt", () => {
  either("kapitel3", K3, { door: true, niche: false });
  for (const week of ["zeit.s5ferien", "zeit.s6w2"]) either("kapitel3", [...K3, week], { door: true, niche: true });
});
