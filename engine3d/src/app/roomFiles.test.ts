import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { content, worlds } from "../world/testWorld.ts";
import { hasFineModels } from "./modelFiles.ts";
import { createRoomFiles } from "./roomFiles.ts";

/** Kleinste gültige Datei, der Lader nimmt auch reines glTF */
const EMPTY = JSON.stringify({ asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [] }] });
const BUILT = ["hubert", "lio", "vita", "vita-fein", "werkstatt-huelle"], PLAYERS = ["lio", "vita"], never = new AbortController().signal;

/** Startet in der Werkstatt, wo Hubert steht. `broken`: Diese Dateien kommen nicht an. */
async function start(t: TestContext, models: "hoch" | "ultra", { built = BUILT, broken = [] as string[] } = {}) {
  const asked: string[] = [], said: string[] = [], shares: number[] = [];
  for (const how of ["error", "warn", "log"] as const) t.mock.method(console, how, (text: string) => { said.push(text); });
  t.mock.method(globalThis, "fetch", (url: string) => { asked.push(url); return Promise.resolve(broken.includes(url) ? new Response(null, { status: 404 }) : new Response(EMPTY)); });
  t.mock.method(globalThis, "setTimeout", (go: () => void, ms = 0) => { if (ms <= 2000) queueMicrotask(go); return 0; });
  const files = createRoomFiles({ content, worlds, built, lights: {}, lit: [], models }), { assets } = await files.start("werkstatt", PLAYERS, (share) => shares.push(share));
  return { files, asked, said, shares, assets: [...assets.keys()].sort() };
}
const ROOM = ["hubert", "lio", "vita", "werkstatt-huelle"];

test("FA-E-43: In Stufe „ultra“ lädt eine Figur mit feiner Fassung nur diese, eine ohne die normale. Alle kennen sie weiter unter ihrem Namen", async (t) => {
  const { asked, said, shares, assets } = await start(t, "ultra");
  assert.deepEqual([asked.sort(), assets, said], [["/hubert.glb", "/lio.glb", "/vita-fein.glb", "/werkstatt-huelle.glb"], ROOM, []]);
  assert.deepEqual(shares, [0.25, 0.5, 0.75, 1]);
});

test("FA-E-43: In Stufe „hoch“ fragt niemand nach einer feinen Fassung, auch nicht beim nächsten Raum", async (t) => {
  const { files, asked, said, assets } = await start(t, "hoch");
  await files.store.want("foyer", ["vita"], never);
  assert.deepEqual([asked.sort(), assets, said], [ROOM.map((id) => `/${id}.glb`), ROOM, []]);
});

test("FA-E-43: Ist keine feine Fassung gebaut, gilt in Stufe „ultra“ still die normale", async (t) => {
  const { asked, said } = await start(t, "ultra", { built: ROOM });
  assert.deepEqual([asked.sort(), said], [ROOM.map((id) => `/${id}.glb`), []]);
});

test("FA-E-43: Lädt die feine Fassung nicht, steht die normale da. Das wird einmal gemeldet, auch wenn die Figur geht und wiederkommt", async (t) => {
  const { files, asked, said, shares, assets } = await start(t, "ultra", { broken: ["/vita-fein.glb"] });
  assert.deepEqual([assets, files.lost.get("werkstatt"), shares.at(-1)], [ROOM, [], 1]);
  files.store.release("spielfiguren");
  await files.store.want("foyer", ["vita"], never);
  assert.equal(asked.filter((url) => url === "/vita-fein.glb").length, 3, "drei Versuche beim ersten Mal, danach keiner mehr");
  assert.equal(asked.filter((url) => url === "/vita.glb").length, 2);
  assert.equal(said.length, 1);
  assert.match(said[0]!, /^asset\.load-failed: vita-fein\.glb /);
});

test("FA-E-43: Fehlen beide Fassungen einer Figur im Raum, fragt das Nachholen nach der normalen", async (t) => {
  const { files, said } = await start(t, "ultra", { built: [...BUILT, "hubert-fein"], broken: ["/hubert-fein.glb", "/hubert.glb"] });
  assert.deepEqual([files.lost.get("werkstatt"), said.length], [["/hubert.glb"], 2]);
});

test("FA-E-43: Eine Wahl gibt es nur, wenn eine Figur beide Fassungen hat", () => {
  assert.deepEqual([hasFineModels(BUILT), hasFineModels(ROOM), hasFineModels(["vita-fein"])], [true, false, false]);
});
