// Nur für Node (Tests, Prüfschritte): ein ganzes Spiel aus seinen zwei Ordnern, geprüft wie im Browser (src/app/content.ts).
import path from "node:path";
import type { ContentFiles, ContentIndex } from "@engine/core/content/load.ts";
import { validateContent } from "@engine/core/content/validate.ts";
import type { ContentError } from "@engine/core/schema/index.ts";
import { withStandIns } from "../content/standInSvg.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import type { GameDirs } from "../../tools/lib/games.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import type { Issue } from "./issues.ts";
import { composeRooms, type ComposedRoom } from "./room3d.ts";
import type { Room3D } from "./schema.ts";

export type LoadedGame = {
  /** Dateien für den Kern samt Ersatz für fehlende Zeichnungen, Schlüssel `content/…` */ files: ContentFiles; content: ContentIndex; errors: ContentError[];
  /** 3D-Dateien samt Vorrat, Schlüssel `world3d/…` */ world: ReturnType<typeof readWorld>;
  /** Räume mit der Herkunft jedes Eintrags */ rooms: Map<string, ComposedRoom>; worlds: Map<string, Room3D>;
  /** Funde beim Zusammensetzen, ohne die beim Lesen (`world.issues`) */ issues: Issue[];
};

/** Ordner ab `root` oder als voller Pfad, damit ein Testspiel auch im Temp-Ordner liegen kann */
export function loadGame({ content: contentDir, world: worldDir }: GameDirs, root = ROOT): LoadedGame {
  const read = readContent(path.resolve(root, contentDir)), files = withStandIns(read.files);
  const { content, errors } = validateContent(files), world = readWorld(root, { world: worldDir }), { rooms, issues } = composeRooms(world.files);
  return { files, content, errors: [...read.errors, ...errors], world, rooms, worlds: new Map([...rooms].map(([id, r]) => [id, r.room])), issues };
}
