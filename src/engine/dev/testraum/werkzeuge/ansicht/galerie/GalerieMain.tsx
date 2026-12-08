// Hauptansicht der Asset-Galerie (FA-DEV-23): ersetzt als eigener Reiter die Bühne. Kacheln in Gruppen (Gegenstände,
// Räume, Figuren), Hintergrund und Kachelgröße aus den Einstellungen. „Auf die Bühne“ ändert die Aufstellung
// (`restage`) und wechselt zum Reiter Bühne.
import { STAGE_TAB, type TestraumContext } from "../../../shell/tool.ts";
import { TileCard } from "./ansicht/Tile.tsx";
import { stageChange } from "./logik/stage.ts";
import type { Tile } from "./logik/tiles.ts";
import { useGallery } from "./useGallery.ts";

export function GalerieMain({ ctx }: { ctx: TestraumContext }) {
  const { settings, filtered, withoutView } = useGallery(ctx);
  const onStage = (tile: Tile) => {
    const change = stageChange(tile);
    if (!change) return undefined;
    return () => {
      ctx.restage(change);
      ctx.showTab(STAGE_TAB);
    };
  };
  return (
    <div className="tr-gal" data-testid="testraum-galerie" data-background={settings.background} data-size={settings.size}>
      {filtered.map((g) => (
        <section key={g.group} className="tr-gal-group" data-group={g.group}>
          <h2>
            {g.title} <span className="tr-gal-count">({g.tiles.length})</span>
          </h2>
          <div className="tr-gal-grid">
            {g.tiles.map((t) => (
              <TileCard key={t.key} tile={t} onStage={onStage(t)} />
            ))}
          </div>
          {g.group === "characters" && withoutView.length > 0 && (
            <p className="tr-note">Ohne Ansicht in animations.json, deshalb ohne Kachel: {withoutView.join(", ")}</p>
          )}
        </section>
      ))}
    </div>
  );
}
