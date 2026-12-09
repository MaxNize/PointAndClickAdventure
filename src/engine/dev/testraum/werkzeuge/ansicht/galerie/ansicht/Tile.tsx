// Eine Kachel der Asset-Galerie (FA-DEV-23): verkleinertes SVG, darunter ID, Art, viewBox-Maße und Fehler. `data-tile`
// nennt die Art, `data-id` das Asset, `data-view` die Ansicht einer Figur. Ein Prop (FA-DEV-25) trägt `data-category`
// (Ordner) und `data-tags` (Tags aus prop.json, mit `|` verbunden, leer ohne Tags) und zeigt beides in der Beschriftung.
// Fehlerhafte Assets bleiben sichtbar (`data-error`). Kein `data-actor`, `data-character` oder `data-item`: Die zählen
// Akteure auf der Bühne.
import { useLayoutEffect, useRef } from "react";
import { KIND_LABEL, summarizeErrors, VIEW_LABEL, type Tile } from "../logik/tiles.ts";
import { embedTile, sizeLabel } from "./embed.ts";

type Props = { tile: Tile; onStage?: () => void };

function Thumb({ tile }: { tile: Tile }) {
  const embedded = embedTile(tile);
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!("element" in embedded) || !host.current) return;
    host.current.append(embedded.element);
    return () => embedded.element.remove();
  }, [embedded]);
  return (
    <>
      <div ref={host} className="tr-gal-thumb" />
      {"code" in embedded && (
        <p className="tr-gal-problem" data-code={embedded.code}>
          <code>{embedded.code}</code> {embedded.message}
        </p>
      )}
      <span className="tr-gal-size">{"element" in embedded ? sizeLabel(embedded.size) : ""}</span>
    </>
  );
}

const kindText = (tile: Tile) => {
  const folder = tile.folder ?? tile.category;
  return tile.kind === "character-view" ? `${KIND_LABEL[tile.kind]} ${VIEW_LABEL[tile.view!]}` : folder ? `${KIND_LABEL[tile.kind]}, ${folder}/` : KIND_LABEL[tile.kind];
};

export function TileCard({ tile, onStage }: Props) {
  const failed = tile.errors.length > 0 || "code" in embedTile(tile);
  return (
    <figure className="tr-gal-tile" data-tile={tile.kind} data-id={tile.id} data-view={tile.view}
      data-category={tile.category} data-tags={tile.tags?.join("|")} data-error={failed || undefined}>
      <Thumb tile={tile} />
      <figcaption>
        <code className="tr-gal-id">{tile.id}</code>
        <span className="tr-gal-kind">{kindText(tile)}</span>
        {tile.name !== undefined && <span className="tr-gal-name">{tile.name}</span>}
        {tile.tags?.map((tag, i) => (
          <span key={i} className="tr-gal-tag" data-tag="">
            {tag}
          </span>
        ))}
        {summarizeErrors(tile.errors).map((e) => (
          <span key={e.code} className="tr-gal-problem" data-code={e.code} title={`${tile.file}: ${e.messages.join(" | ")}`}>
            {e.count > 1 ? `${e.code} ×${e.count}` : e.code}
          </span>
        ))}
      </figcaption>
      {onStage && (
        <button type="button" data-auf-buehne="" onClick={onStage}>
          Auf die Bühne
        </button>
      )}
    </figure>
  );
}
