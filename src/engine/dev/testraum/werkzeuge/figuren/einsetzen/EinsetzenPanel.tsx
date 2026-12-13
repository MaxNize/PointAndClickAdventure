// Werkzeug „Assets einsetzen“ des Testraums (FA-DEV-18): Feld mit der Liste aller Figuren und Gegenstände, „Alle
// aufstellen“, „Alle entfernen“ und dem gewählten Akteur als Schnipsel für room.json. Die Ebene über der Bühne markiert
// den gewählten Akteur. Jede Änderung der Aufstellung geht über `ctx.restage`, genau einmal je Knopf.
import { PLAYER } from "../../../../../core/runtime/runtime.ts";
import { removePlaced } from "../../../setup/setup.ts";
import { actorRef, type TestraumContext } from "../../../shell/tool.ts";
import { assetRows, lineUp, lineUpPlan, placeAsset, removeAll, snippet, stagePlacements, type AssetRow } from "./einsetzen.ts";
import { takeOverActor } from "./ziehen/ziehen.ts";
import "./einsetzen.css";

type Props = { ctx: TestraumContext };

function AssetLine({ ctx, row }: Props & { row: AssetRow }) {
  const base = ctx.base.content;
  const action = row.onStage ? (
    <button type="button" onClick={() => ctx.restage(removePlaced(row.kind, row.ref))}>Entfernen</button>
  ) : (
    <button type="button" disabled={row.blocked !== undefined} title={row.blocked} onClick={() => ctx.restage(placeAsset(base, row.kind, row.ref))}>
      Setzen
    </button>
  );
  return (
    <li data-key={row.key} data-on-stage={row.onStage} data-selected={ctx.selected === row.key}>
      <button type="button" className="ei-name" disabled={!row.onStage} onClick={() => ctx.select(row.key)}>
        {row.name} <small>{row.kind === "character" ? "Figur" : "Gegenstand"} {row.ref}</small>
      </button>
      {action}
      {row.blocked && <span className="ei-reason">{row.blocked}</span>}
    </li>
  );
}

function Selected({ ctx }: Props) {
  const ref = ctx.selected === PLAYER ? undefined : actorRef(ctx, ctx.selected);
  const text = snippet(ctx.content, ctx.selected);
  if (!ref || !text) return <p className="tr-note">Klick auf einen gesetzten Akteur wählt ihn aus. Ziehen verschiebt ihn.</p>;
  return (
    <div className="ei-selected" data-testid="einsetzen-auswahl" data-key={ctx.selected}>
      <label>
        Platzierung für room.json ({ref.kind === "character" ? "characters" : "items"})
        <textarea data-testid="einsetzen-schnipsel" readOnly rows={text.split("\n").length} value={text} onFocus={(e) => e.target.select()} />
      </label>
      {ref.kind === "character" && (
        <button type="button" data-testid="einsetzen-uebernehmen" onClick={() => takeOverActor(ctx, ref.ref)}>
          Als Spielfigur übernehmen
        </button>
      )}
    </div>
  );
}

export function EinsetzenPanel({ ctx }: Props) {
  const rows = assetRows(ctx.base.content, ctx.content);
  const lines = lineUpPlan(ctx.base.content, ctx.setup).rows;
  return (
    <div className="ei-panel">
      <div className="ei-actions">
        <button type="button" data-testid="einsetzen-alle" disabled={rows.length === 0} onClick={() => ctx.restage(lineUp(ctx.base.content))}>
          Alle aufstellen
        </button>
        <button type="button" data-testid="einsetzen-keine" disabled={ctx.setup.placed.length === 0} onClick={() => ctx.restage(removeAll)}>
          Alle entfernen
        </button>
      </div>
      {lines > 1 && (
        <p className="tr-note" data-testid="einsetzen-reihen">
          Eine Reihe reicht nicht für alle: „Alle aufstellen“ nutzt {lines} Reihen, Größen nur innerhalb einer Reihe vergleichen.
        </p>
      )}
      <ul className="ei-list" aria-label="Figuren und Gegenstände">
        {rows.map((row) => (
          <AssetLine key={row.key} ctx={ctx} row={row} />
        ))}
      </ul>
      <Selected ctx={ctx} />
      <p className="tr-note">Doppelklick auf eine gesetzte Figur macht sie zur Spielfigur, die bisherige bleibt stehen.</p>
    </div>
  );
}

/** Markiert den gewählten gesetzten Akteur am Fußpunkt. Beim Ziehen springt die Markierung erst beim Loslassen nach. */
export function EinsetzenOverlay({ ctx }: Props) {
  const at = ctx.selected === PLAYER ? undefined : stagePlacements(ctx.content).get(ctx.selected);
  if (!at) return null;
  return (
    <svg className="ei-overlay" viewBox="0 0 1920 1080" aria-hidden="true">
      <ellipse cx={at.x} cy={at.y} rx={70} ry={16} />
    </svg>
  );
}
