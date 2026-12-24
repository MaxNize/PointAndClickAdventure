// Inhalt und Räume des gewählten Spiels für den Browser. Fehler brechen den Start ab, denn beides ist eingecheckt und geprüft.
import built from "virtual:built-assets";
import { browserContentFiles } from "@engine/adapters/browserContent.ts";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { validateContent } from "@engine/core/content/validate.ts";
import { withStandIns } from "../content/standInSvg.ts";
import { figureSchema, type FigureSpec } from "../world/characterRig.ts";
import { composeEffects, type ChangeLook } from "../world/effects.ts";
import { formatIssue } from "../world/issues.ts";
import { composeRooms } from "../world/room3d.ts";
import type { Room3D } from "../world/schema.ts";
import { nightLookSchema, type NightLook } from "../world/nightLook.ts";
import { readEffectFiles, readFigureFiles, readNightLook, readWorldFiles } from "../world/worldFiles.ts";
import withoutGuest from "../../spielfigur3d/lio-ohne-gast.json" with { type: "json" };
import vita from "../../spielfigur3d/vita.json" with { type: "json" };
import { playerFiles, type PlayerId } from "./variants.ts";

export type GameContent = { /** Inhalt, mit dem das Spiel lädt: der von Lio */ content: ContentIndex; /** Inhalt je Spielfigur, für `runtime.replaceContent` vor dem Start */ variants: ReadonlyMap<PlayerId, ContentIndex>; worlds: Map<string, Room3D>; /** Angaben zum Skelett je Figur */ figures: Map<string, FigureSpec>; /** Aussehen der dunklen Figuren */ nightLook: NightLook; /** Stoffe für Verwandlungen */ looks: ReadonlyMap<string, ChangeLook> };

export function loadGameContent(): GameContent {
  const figures = new Map(Object.entries(readFigureFiles()).map(([id, json]) => [id, figureSchema.parse(json)]));
  const files = browserContentFiles(), sources = playerFiles(withStandIns(files.files), { vita, withoutGuest }, built.includes("vita") && figures.has("vita"));
  const lio = validateContent(sources.lio), asVita = validateContent(sources.vita);
  const { rooms, issues } = composeRooms(readWorldFiles());
  const problems = [...[...files.errors, ...lio.errors, ...asVita.errors].map((e) => `${e.code} ${e.file}: ${e.message}`), ...issues.filter((i) => i.level === "error").map(formatIssue)];
  if (problems.length) throw new Error(`Inhalt ungültig:\n${problems.join("\n")}`);
  return { content: lio.content, variants: new Map([["lio", lio.content], ["vita", asVita.content]]), worlds: new Map([...rooms].map(([id, r]) => [id, r.room])), figures, nightLook: nightLookSchema.parse(readNightLook()), looks: composeEffects(readEffectFiles()).effects.looks };
}
