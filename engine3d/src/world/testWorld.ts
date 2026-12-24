// Nur für Tests in Node: echte Räume aus world3d und eine Laufzeit mit content3d.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadContent } from "@engine/core/content/load.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { playerFiles } from "../app/variants.ts";
import { composeRooms } from "./room3d.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
export const { content } = loadContent(readContent(`${root}content3d`).files);
export const worlds = new Map([...composeRooms(readWorld(root).files).rooms].map(([id, r]) => [id, r.room]));
/** `as`: Inhalt mit einer anderen Spielfigur. Er kommt wie bei der Wahl auf dem Titel erst nach dem Start herein. */
export function newRuntime(room = "werkstatt", as = content) {
  const runtime = createRuntime(content, { room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! });
  if (as !== content) runtime.replaceContent(as);
  return runtime;
}
const variant = (name: string) => JSON.parse(readFileSync(`${root}spielfigur3d/${name}.json`, "utf8")) as Record<string, unknown>;
/** Inhalt mit Vita als Spielfigur */
export const asVita = loadContent(playerFiles(readContent(`${root}content3d`).files, { vita: variant("vita"), withoutGuest: variant("lio-ohne-gast") }, true).vita).content;
