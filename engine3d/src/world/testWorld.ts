// Nur für Tests in Node: echte Räume aus world3d und eine Laufzeit mit content3d. Das ist die Demo, auch wenn `GAME` etwas anderes sagt.
import { readFileSync } from "node:fs";
import { loadContent } from "@engine/core/content/load.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playerFiles } from "../demo/variants.ts";
import { lightRooms, setLitRooms } from "../features/light/rooms.ts";
import { loadGame } from "./loadGame.ts";

const demo = loadGame(GAMES.demo);
export const { content, worlds, rooms } = demo;
setLitRooms(lightRooms(rooms));
/** `as`: Inhalt mit einer anderen Spielfigur. Er kommt wie bei der Wahl auf dem Titel erst nach dem Start herein. */
export function newRuntime(room = "werkstatt", as = content) {
  const runtime = createRuntime(content, { room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! });
  if (as !== content) runtime.replaceContent(as);
  return runtime;
}
const variant = (name: string) => JSON.parse(readFileSync(`${ROOT}spielfigur3d/${name}.json`, "utf8")) as Record<string, unknown>;
/** Inhalt mit Vita als Spielfigur */
export const asVita = loadContent(playerFiles(demo.files, { vita: variant("vita"), withoutGuest: variant("lio-ohne-gast") }, true).vita).content;
