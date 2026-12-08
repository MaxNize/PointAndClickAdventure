// Feld der Asset-Galerie (FA-DEV-23) in der Seitenleiste: Hintergrund, Kachelgröße, Filter nach Text (ID, bei Props auch Kategorie und Tags) und Typ. Das Feld
// ist immer eingehängt und hält den Reiter im Setup (`w.galerie`): Beim Laden öffnet es die Galerie wieder, ein Wechsel
// des Reiters landet in der URL. Eine Einstellung mit falscher Form meldet `testraum.galerie-invalid` und fällt weg.
import { useEffect, useRef } from "react";
import { setTool } from "../../../setup/setup.ts";
import type { TestraumContext } from "../../../shell/tool.ts";
import {
  BACKGROUNDS, changeSettings, GALLERY_ID, itemTypes, SIZES, type Background, type GallerySettings, type Size,
} from "./logik/filter.ts";
import { useGallery } from "./useGallery.ts";

const BACKGROUND_LABEL: Record<Background, string> = { hell: "hell", dunkel: "dunkel", schach: "Schachbrett" };
const SIZE_LABEL: Record<Size, string> = { klein: "klein", mittel: "mittel", gross: "groß" };

/** Reiter und Setup im Einklang: beim Laden wieder öffnen, danach jeden Wechsel des Reiters speichern. */
function useTabSetting(ctx: TestraumContext, open: boolean) {
  useEffect(() => {
    if (open) ctx.showTab(GALLERY_ID);
  }, []); // nur beim Laden
  const seen = useRef(ctx.tab);
  useEffect(() => {
    if (seen.current === ctx.tab) return;
    seen.current = ctx.tab;
    const shown = ctx.tab === GALLERY_ID;
    if (shown !== open) ctx.update(changeSettings({ open: shown }));
  }, [ctx.tab]); // nur bei neuem Reiter
}

function useSettingCheck(ctx: TestraumContext, error: string | undefined) {
  useEffect(() => {
    if (!error) return;
    ctx.report({ code: "testraum.galerie-invalid", message: `w.${GALLERY_ID}: ${error}` });
    ctx.update(setTool(GALLERY_ID, undefined));
  }, [error]); // je neuer Meldung
}

type Option = { value: string; label: string };
function Choice(props: { label: string; testId: string; value: string; options: Option[]; onChange(value: string): void }) {
  return (
    <label>
      {props.label}
      <select data-testid={props.testId} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function GaleriePanel({ ctx }: { ctx: TestraumContext }) {
  const { settings, error, groups, filtered, itemType } = useGallery(ctx);
  useTabSetting(ctx, settings.open);
  useSettingCheck(ctx, error);
  const set = (patch: Partial<GallerySettings>) => ctx.update(changeSettings(patch));
  const count = (gs: typeof groups) => gs.reduce((n, g) => n + g.tiles.length, 0);
  return (
    <div className="tr-gal-panel">
      <p className="tr-note" data-testid="galerie-anzahl">
        {count(filtered)} von {count(groups)} Kacheln
      </p>
      <Choice label="Hintergrund" testId="galerie-hintergrund" value={settings.background}
        options={BACKGROUNDS.map((b) => ({ value: b, label: BACKGROUND_LABEL[b] }))} onChange={(v) => set({ background: v as Background })} />
      <Choice label="Kachelgröße" testId="galerie-groesse" value={settings.size}
        options={SIZES.map((s) => ({ value: s, label: SIZE_LABEL[s] }))} onChange={(v) => set({ size: v as Size })} />
      <label>
        Filter (ID, Kategorie, Tags)
        <input type="search" data-testid="galerie-filter" value={settings.query} onChange={(e) => set({ query: e.target.value })} />
      </label>
      <Choice label="Typ der Gegenstände" testId="galerie-typ" value={itemType}
        options={[{ value: "", label: "alle" }, ...itemTypes(groups).map((t) => ({ value: t, label: t }))]} onChange={(v) => set({ itemType: v })} />
    </div>
  );
}
