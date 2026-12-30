// Vitas Koffer im Zimmer: Er steht dort in jedem Kapitel, nur nicht am Abend vor der Heimreise. Da steht er schon am Tor, und das Fenster sagt es.
import assert from "node:assert/strict";
import test from "node:test";
import type { Effect } from "@engine/core/schema/index.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

// Kapitel 3 liegt über allen anderen, sein Zimmer kennt also jeden Stand.
const { content, worlds } = loadGame(GAMES.kapitel3!), def = content.rooms.get("zimmer")!.def, world = worlds.get("zimmer")!;

/** Steht der Koffer im Zimmer, wenn diese Flags gesetzt sind? */
function stands(...flags: string[]): boolean {
  const runtime = createRuntime(content, { room: "zimmer", spawn: "von-korridor" }), drives = createRoomDrives(world, def);
  runtime.runEffects(flags.map((flag): Effect => ({ type: "setFlag", flag })));
  drives.sync(runtime.state, { snap: true });
  return drives.shown.get("part:koffer") === 1;
}

/** Was gesetzt ist, sobald dieses Kapitel läuft. 0 ist der Prolog. */
const upTo = (chapter: number) => ["zimmer.betreten", ...[1, 2, 3].slice(0, chapter).map((n) => `kapitel${n}.begonnen`)];

test("FA-E-32: Der Koffer steht im Zimmer, sobald Vita eingezogen ist, in jedem Kapitel bei Tag und am Abend", () => {
  for (const chapter of [0, 1, 2, 3]) for (const time of [[], ["tag.abend"]]) assert.ok(stands(...upTo(chapter), ...time), `Kapitel ${chapter} ${time}`);
  assert.ok(stands(...upTo(3), "tag.abend", "zeit.s6w4"), "nach den Ferien ist er wieder da");
});

test("FA-E-32: Am Abend vor der Heimreise fehlt der Koffer im Zimmer, denn am Fenster steht er schon am Tor", () => {
  assert.equal(stands(...upTo(3), "tag.abend", "zeit.s5ferien"), false);
  assert.match(JSON.stringify(def.hotspots!["hotspot-nachtfenster"]!.verbs!.look), /mein Koffer schon am Tor/);
});

test("FA-E-32: Im gebackenen Licht fehlt der Koffer, sonst bliebe sein Schatten auf den Dielen liegen", () => {
  // Gebacken wird der Stand ohne jedes Flag (tools/licht/build.ts).
  assert.equal(stands(), false);
});
