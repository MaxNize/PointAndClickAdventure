// Gemeinsamer Zustand von Feld und Hauptansicht der Asset-Galerie (FA-DEV-23): Einstellungen aus `w.galerie`, alle
// Kacheln aus dem geladenen Inhalt (nicht aus dem abgeleiteten, der nur die Bühne kennt) und die gefilterten.
import { useEffect, useMemo } from "react";
import { toolSetting, type TestraumContext } from "../../../shell/tool.ts";
import { releaseTiles } from "./ansicht/embed.ts";
import { activeItemType, filterGroups, GALLERY_ID, parseSettings } from "./logik/filter.ts";
import { galleryGroups } from "./logik/tiles.ts";

export function useGallery(ctx: TestraumContext) {
  const raw = toolSetting(ctx.setup, GALLERY_ID);
  const { settings, error } = useMemo(() => parseSettings(raw), [raw]);
  const { content, errors } = ctx.base;
  const groups = useMemo(() => galleryGroups(content, errors), [content, errors]);
  const filtered = useMemo(() => filterGroups(groups, settings), [groups, settings]);
  // Gebaute SVGs von Kacheln, die es nicht mehr gibt, freigeben.
  useEffect(() => releaseTiles(new Set(groups.flatMap((g) => g.tiles.map((t) => t.key)))), [groups]);
  return { settings, error, groups, filtered, itemType: activeItemType(groups, settings.itemType) };
}
