// Inhalt und Räume des gewählten Spiels für den Browser. Fehler brechen den Start ab, denn beides ist eingecheckt und geprüft.
import extras from "@game";
import built from "virtual:built-assets";
import { browserContentFiles } from "@engine/adapters/browserContent.ts";
import type { ContentFiles, ContentIndex } from "@engine/core/content/load.ts";
import { validateContent } from "@engine/core/content/validate.ts";
import { hasDrawings, withStandIns } from "../content/standInSvg.ts";
import { readGameFiles } from "./gameFiles.ts";
import { lightRooms } from "../features/light/rooms.ts";
import type { RoomLight } from "../features/light/values.ts";
import { figureSchema, type FigureSpec } from "../world/characterRig.ts";
import type { DissolveStuff } from "../world/dissolveSchema.ts";
import { composeEffects, type ChangeLook } from "../world/effects.ts";
import { applyFabricLook } from "../world/fabricLook.ts";
import { formatIssue } from "../world/issues.ts";
import { composePalettes, type Palettes } from "../world/palettes.ts";
import { composeRooms } from "../world/room3d.ts";
import type { Room3D } from "../world/schema.ts";
import { nightLookSchema, type NightLook } from "../world/nightLook.ts";
import type { Chapter } from "../world/chapters.ts";
import { openingOf, type Layer, type Opening } from "../world/layer.ts";
import { extraOrigins, layerIssues, readEffectFiles, readFigureFiles, readNightLook, readWorldFiles } from "../world/worldFiles.ts";

export type GameContent = { /** Nur bei einem durchgehenden Spiel: seine Kapitel, das erste zuerst */ chapters?: readonly Chapter[]; /** Inhalt, mit dem das Spiel lädt: der der ersten Spielfigur */ content: ContentIndex; /** Inhalt je Spielfigur, für `runtime.replaceContent` vor dem Start */ variants: ReadonlyMap<string, ContentIndex>; worlds: Map<string, Room3D>; /** Lichtwerte der Räume, die eigene haben */ lit: RoomLight[]; /** Farbwelten und wann welche gilt */ palettes: Palettes & { opening: Opening | undefined }; /** Angaben zum Skelett je Figur */ figures: Map<string, FigureSpec>; /** Aussehen der dunklen Figuren */ nightLook: NightLook; /** Stoffe für Verwandlungen */ looks: ReadonlyMap<string, ChangeLook>; /** Stoffe zum Auflösen */ stuffs: ReadonlyMap<string, DissolveStuff>; /** Nur bei einer Schicht: ab welchem Flag sie gilt und womit sie beginnt */ layer?: Layer; /** Gibt es gezeichnete Räume, mit denen man 3D vergleichen kann? */ drawings: boolean };

const ownPlayer = (files: ContentFiles) => (files["content/game.json"] as { player?: string } | undefined)?.player ?? "";
/** Wen man spielen kann. Steht schon vor dem Laden fest, denn gewählt wird auf dem Titel. */
export const playerIds = (): string[] => extras.players?.faces.map((f) => f.id) ?? [ownPlayer(browserContentFiles().files)];

export function loadGameContent(): GameContent {
  const figures = new Map(Object.entries(readFigureFiles()).map(([id, json]) => [id, figureSchema.parse(json)]));
  const { files, errors, ownFiles, layer, carried, chapters } = readGameFiles(), all = withStandIns(files), sources = extras.players?.files(all, (id) => built.includes(id) && figures.has(id)) ?? { [ownPlayer(all)]: all };
  const loaded = Object.entries(sources).map(([id, own]) => [id, validateContent(own, carried)] as const), variants = new Map(loaded.map(([id, { content }]) => [id, content]));
  const { rooms, issues } = composeRooms(readWorldFiles(), extraOrigins);
  const problems = [...[...errors, ...loaded.flatMap(([, own]) => own.errors)].map((e) => `${e.code} ${e.file}: ${e.message}`), ...[...issues, ...layerIssues(ownFiles)].filter((i) => i.level === "error").map(formatIssue)];
  if (problems.length) throw new Error(`Inhalt ungültig:\n${problems.join("\n")}`);
  // Wie bei den Stimmungen nur melden: Mit einer fehlerhaften Farbwelt läuft das Spiel, `npm run check` ist rot.
  const effectFiles = readEffectFiles(), palettes = composePalettes(effectFiles), { effects } = composeEffects(effectFiles), { content } = loaded[0]![1];
  for (const i of palettes.issues) console.error(formatIssue(i));
  applyFabricLook(); // gemeinsame Regler, gelten für alle Figuren, die danach entstehen
  return { content, variants, worlds: new Map([...rooms].map(([id, r]) => [id, r.room])), lit: lightRooms(rooms), palettes: { ...palettes, opening: openingOf(layer, content.game) }, figures, nightLook: nightLookSchema.parse(readNightLook()), looks: effects.looks, stuffs: effects.dissolves, ...(layer && { layer }), ...(chapters && { chapters }), drawings: hasDrawings(files) };
}
