// Nur für Node (Tests, Prüfschritte): ein ganzes Spiel aus seinen zwei Ordnern, geprüft wie im Browser (src/app/content.ts).
import path from "node:path";
import type { ContentFiles, ContentIndex } from "@engine/core/content/load.ts";
import { validateContent } from "@engine/core/content/validate.ts";
import type { ContentError } from "@engine/core/schema/index.ts";
import { withStandIns } from "../content/standInSvg.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { chapterNames, levelsOf, type GameDirs } from "../../tools/lib/games.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { joinChain, type Chained, type Chapter } from "./chapters.ts";
import { extraIssues } from "./extraChecks.ts";
import type { Issue } from "./issues.ts";
import type { Layer } from "./layer.ts";
import { joinStack, type Stacked } from "./layerStack.ts";
import { composeRooms, type ComposedRoom } from "./room3d.ts";
import type { Room3D } from "./schema.ts";

export type LoadedGame = {
  /** Dateien für den Kern samt Ersatz für fehlende Zeichnungen, Schlüssel `content/…` */ files: ContentFiles; content: ContentIndex; errors: ContentError[];
  /** 3D-Dateien samt Vorrat, Schlüssel `world3d/…` */ world: ReturnType<typeof readWorld>;
  /** Räume mit der Herkunft jedes Eintrags */ rooms: Map<string, ComposedRoom>; worlds: Map<string, Room3D>;
  /** Räume mit eigener `base.json`. In einer Schicht (`over`) fehlen hier die der Spiele darunter. */ own: ReadonlySet<string>;
  /** Nur bei einer Schicht: ab welchem Flag sie gilt und womit sie beginnt */ layer?: Layer;
  /** Nur bei einem durchgehenden Spiel: seine Kapitel, das erste zuerst */ chapters?: readonly Chapter[];
  /** Funde beim Zusammensetzen, ohne die beim Lesen (`world.issues`) */ issues: Issue[];
};

/** Inhalt eines Spiels, bei einer Schicht mit dem aller Spiele darunter zusammengeführt */
function readLevels(game: GameDirs, root: string): Stacked & Partial<Pick<Chained, "chapters">> {
  const [bottom, ...layers] = levelsOf(game, root).map(({ content, layer }) => ({ ...readContent(path.resolve(root, content)), layer }));
  return game.chapters ? joinChain(chapterNames(game.chapters), bottom!, ...layers) : joinStack(bottom!, ...layers);
}

/** Ordner ab `root` oder als voller Pfad, damit ein Testspiel auch im Temp-Ordner liegen kann */
export function loadGame(game: GameDirs, root = ROOT): LoadedGame {
  const read = readLevels(game, root), files = withStandIns(read.files);
  const { content, errors } = validateContent(files, read.carried), world = readWorld(root, game), { rooms, issues } = composeRooms(world.files, world.origins);
  const extra = game.over === undefined ? [] : extraIssues(world.ownFiles, read.ownFiles);
  return { files, content, errors: [...read.errors, ...errors], world, rooms, worlds: new Map([...rooms].map(([id, r]) => [id, r.room])), own: world.own, issues: [...issues, ...extra], ...(read.layer && { layer: read.layer }), ...(read.chapters && { chapters: read.chapters }) };
}
