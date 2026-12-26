// Nur für Node (Tests, Prüfschritte): ein ganzes Spiel aus seinen zwei Ordnern, geprüft wie im Browser (src/app/content.ts).
import fs from "node:fs";
import path from "node:path";
import type { ContentFiles, ContentIndex } from "@engine/core/content/load.ts";
import { validateContent } from "@engine/core/content/validate.ts";
import type { ContentError } from "@engine/core/schema/index.ts";
import { withStandIns } from "../content/standInSvg.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { baseOf, type GameDirs } from "../../tools/lib/games.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import type { Issue } from "./issues.ts";
import { joinContent, LAYER_FILE, parseLayer } from "./layer.ts";
import { extraIssues } from "./layerWorld.ts";
import { composeRooms, type ComposedRoom } from "./room3d.ts";
import type { Room3D } from "./schema.ts";

export type LoadedGame = {
  /** Dateien für den Kern samt Ersatz für fehlende Zeichnungen, Schlüssel `content/…` */ files: ContentFiles; content: ContentIndex; errors: ContentError[];
  /** 3D-Dateien samt Vorrat, Schlüssel `world3d/…` */ world: ReturnType<typeof readWorld>;
  /** Räume mit der Herkunft jedes Eintrags */ rooms: Map<string, ComposedRoom>; worlds: Map<string, Room3D>;
  /** Räume mit eigener `base.json`. In einer Schicht (`over`) fehlen hier die des Grundspiels. */ own: ReadonlySet<string>;
  /** Funde beim Zusammensetzen, ohne die beim Lesen (`world.issues`) */ issues: Issue[];
};

/** Inhalt eines Spiels, bei einer Schicht mit dem des Grundspiels zusammengeführt */
function readBoth({ content, over }: GameDirs, root: string): { files: ContentFiles; errors: ContentError[]; ownFiles: ContentFiles } {
  const own = readContent(path.resolve(root, content)), base = baseOf({ over });
  if (!base) return { ...own, ownFiles: own.files };
  const file = path.resolve(root, content, "..", LAYER_FILE), { layer, errors } = parseLayer(fs.existsSync(file) ? fs.readFileSync(file, "utf8") : undefined);
  if (!layer) return { ...own, ownFiles: own.files, errors: [...own.errors, ...errors] };
  const below = readContent(path.resolve(root, base.content)), joined = joinContent(below.files, own.files, layer);
  return { files: joined.files, errors: [...below.errors, ...own.errors, ...joined.errors], ownFiles: own.files };
}

/** Ordner ab `root` oder als voller Pfad, damit ein Testspiel auch im Temp-Ordner liegen kann */
export function loadGame(game: GameDirs, root = ROOT): LoadedGame {
  const read = readBoth(game, root), files = withStandIns(read.files);
  const { content, errors } = validateContent(files), world = readWorld(root, game), { rooms, issues } = composeRooms(world.files);
  const extra = game.over === undefined ? [] : extraIssues(world.ownFiles, read.ownFiles);
  return { files, content, errors: [...read.errors, ...errors], world, rooms, worlds: new Map([...rooms].map(([id, r]) => [id, r.room])), own: world.own, issues: [...issues, ...extra] };
}
