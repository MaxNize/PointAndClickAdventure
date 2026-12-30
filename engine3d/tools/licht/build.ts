// Rechnet das indirekte Licht der Räume: `npm run licht`, `npm run licht -- werkstatt --entwurf`. Ohne Browser und ohne Grafik.
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { lightRooms } from "../../src/features/light/rooms.ts";
import { createRoomDrives } from "../../src/world/drives.ts";
import { loadGame, type LoadedGame } from "../../src/world/loadGame.ts";
import { placeLamps } from "../../src/features/light/values.ts";
import { ROOT } from "../lib/alias.mjs";
import { gameDirs } from "../lib/games.mjs";
import { bakeAmbient, bakeLamps, bakeRoom, lampsInWalls, stateNames } from "./bake.ts";
import { bakedKey, DRAFT_RAYS, holdKeys, RAYS } from "./key.mjs";
import { withoutTargets } from "./buildTargets.ts";
import { collectRoom } from "./scene.ts";
import { startWatch } from "./watch.ts";
import { encodeLight, writeLight } from "./write.ts";

/** Räume mit Lichtwerten aus allen Spielen. Raum-IDs sind über alle Spiele eindeutig (`game.room-duplicate`). */
const ROOMS = gameDirs(ROOT).flatMap((dirs) => {
  const game = loadGame(dirs);
  // Eine Schicht backt nur ihre eigenen Räume, die des Grundspiels sind schon dabei.
  return lightRooms(game.rooms).filter(({ room }) => game.own.has(room)).map((light) => ({ ...light, game, world: dirs.world }));
});
/** Der Raum, wie man ihn zum ersten Mal betritt: noch kein Flag gesetzt. */
const firstState = ({ content }: LoadedGame, room: string) => createRuntime(content, { room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! }).state;

const HELP = `npm run licht -- [raum …] [Optionen]
  raum           Vorgabe: alle Räume mit eigenen Lichtwerten (look in lights.json)
  --neu          auch Räume rechnen, an denen sich nichts geändert hat
  --entwurf      32 statt 256 Strahlen, zum Einregeln
  --strahlen <n> Strahlen je Probe
  --kerne <n>    Vorgabe: alle
  --out <ordner> Vorgabe assets-out/licht`;

export async function main(argv: string[]): Promise<number> {
  const { values: args, positionals } = parseArgs({ args: argv, allowPositionals: true, options: { entwurf: { type: "boolean" }, neu: { type: "boolean" }, strahlen: { type: "string" }, kerne: { type: "string" }, out: { type: "string" }, help: { type: "boolean" } } });
  if (args.help) { console.log(HELP); return 0; }
  const draft = args.entwurf === true, wanted = positionals.length ? positionals : ROOMS.map((r) => r.room), assets = path.join(ROOT, "assets-out"), rays = Number(args.strahlen ?? (draft ? DRAFT_RAYS : RAYS)), out = path.resolve(args.out ?? path.join(assets, "licht"));
  for (const id of wanted) if (!ROOMS.some((r) => r.room === id)) throw new Error(`bake.room-unknown: Raum „${id}“ hat keine Lichtwerte. Es gibt: ${ROOMS.map((r) => r.room).join(", ")}`);
  const keys = new Map(wanted.map((id) => [id, holdKeys([id], { rays, world: ROOMS.find((r) => r.room === id)!.world })]));
  let stale = 0;
  for (const id of wanted) {
    const own = ROOMS.find((r) => r.room === id)!, { content, worlds } = own.game, world = worlds.get(id)!, held = keys.get(id)!;
    const start = performance.now(), key = held.key(id)!;
    if (!args.neu && bakedKey(id, out) === key) { console.log(`${id}: unverändert`); continue; }
    // Was beim ersten Betreten nicht zu sehen ist, wirft auch keinen Schatten.
    const drives = createRoomDrives(world, content.rooms.get(id)!.def);
    drives.sync(firstState(own.game, id), { snap: true });
    const lasting = withoutTargets(world, new Set([...drives.shown].filter(([, v]) => v === 0).map(([n]) => n)));
    const room = collectRoom(lasting.world, { dir: assets, hidden: lasting.hidden, bounceTint: own.baked?.bounceTint ?? 0.7, bounceGain: own.baked?.bounceGain ?? 1 });
    if (room.missing.length) console.warn(`Warnung bake.asset-missing: ${id} wird ohne ${room.missing.join(", ")} gerechnet`);
    console.log(`${id}: gelesen (${((performance.now() - start) / 1000).toFixed(1)} s)`);
    const { values, missing } = placeLamps(own, (node) => room.lamps[node]);
    if (missing.length) console.warn(`Warnung light.node-missing: ${id} wird ohne ${missing.join(", ")} gerechnet`);
    const lamps = bakeLamps(values), stuck = lampsInWalls(room, lamps);
    if (stuck.length) throw new Error(`bake.lamp-in-wall: In „${id}“ stecken Lampen in einem Teil: ${stuck.join(", ")}`);
    const watch = startWatch(id);
    const baked = await bakeRoom(room, lamps, bakeAmbient(values), { rays, soft: draft ? 4 : 16, cores: Number(args.kerne ?? os.availableParallelism()), log: (t) => console.log(`  ${t}`), begin: watch.begin }, stateNames(values));
    watch.end();
    if (held.changed(id)) {
      stale++;
      console.error(`FEHLER bake.changed: Während des Laufs haben sich Eingaben von „${id}“ geändert. Das Ergebnis passt nicht mehr dazu und ist verworfen, die bisherige Datei bleibt. Noch einmal: npm run licht -- ${id}`);
      continue;
    }
    const bytes = writeLight(out, id, encodeLight(room, baked, key));
    console.log(`${id}: fertig in ${((performance.now() - start) / 1000).toFixed(0)} s, ${(bytes / 1e6).toFixed(1)} MB, ${(baked.buried * 100).toFixed(0)} % der Proben verdeckt`);
  }
  return stale ? 1 : 0;
}
main(process.argv.slice(2)).then((code) => process.exit(code), (e: Error) => { console.error(`FEHLER ${e.stack}`); process.exit(1); });
