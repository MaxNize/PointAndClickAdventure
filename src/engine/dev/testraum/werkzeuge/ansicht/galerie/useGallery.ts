// Gemeinsamer Zustand von Feld und Hauptansicht der Asset-Galerie (FA-DEV-23): Einstellungen aus `w.galerie`, alle
// Kacheln aus dem geladenen Inhalt (nicht aus dem abgeleiteten, der nur die Bühne kennt) und die gefilterten.
import { useMemo } from "react";
import { toolSetting, type TestraumContext } from "../../../shell/tool.ts";
import { filterGroups, GALLERY_ID, parseSettings } from "./logik/filter.ts";
import { charactersWithoutView, galleryGroups } from "./logik/tiles.ts";

export function useGallery(ctx: TestraumContext) {
  const raw = toolSetting(ctx.setup, GALLERY_ID);
  const { settings, error } = useMemo(() => parseSettings(raw), [raw]);
  const { content, errors } = ctx.base;
  const groups = useMemo(() => galleryGroups(content, errors), [content, errors]);
  const filtered = useMemo(() => filterGroups(groups, settings), [groups, settings]);
  const withoutView = useMemo(() => charactersWithoutView(content), [content]);
  return { settings, error, groups, filtered, withoutView };
}
