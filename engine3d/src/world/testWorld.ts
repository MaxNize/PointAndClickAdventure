// Nur für Tests in Node: echte Räume aus world3d und eine Laufzeit mit content3d.
import { fileURLToPath } from "node:url";
import { loadContent } from "@engine/core/content/load.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { composeRooms } from "./room3d.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
export const { content } = loadContent(readContent(`${root}content3d`).files);
export const worlds = new Map([...composeRooms(readWorld(root).files).rooms].map(([id, r]) => [id, r.room]));
export const newRuntime = (room = "werkstatt", spawn = Object.keys(content.rooms.get(room)!.def.spawns)[0]!) => createRuntime(content, { room, spawn });
