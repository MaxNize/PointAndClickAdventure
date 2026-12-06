// Drehpunkte setzen in der Figuren-Vorschau (FA-DEV-10): je Ansicht eine Bühne mit ziehbaren Drehpunkten aller Teile,
// „Drehpunkte speichern“ schreibt die geänderten als `pivots.<ansicht>.<teil>` über den Schreibweg in character.json.
// Nach dem Speichern lädt Vites Hot Reload die Inhalte neu, die Vorschau spielt dann mit den neuen Drehpunkten.
import { useEffect, useState } from "react";
import type { CharacterEntry } from "../../core/content/load.ts";
import type { View } from "../../core/scene/view.ts";
import type { Point } from "../../core/schema/common.ts";
import { VIEWS } from "../figuren-vorschau/entries.ts";
import { readContentJson, writeContentJson } from "../schreibweg/devContent.ts";
import { applyPivots, draftSize, setPivot, type PivotDraft } from "./pivotEdit.ts";
import { PivotStage } from "./PivotStage.tsx";
import "./drehpunkte.css";

type Status = { kind: "idle" | "saving" | "saved" | "error"; text: string };
const IDLE: Status = { kind: "idle", text: "Weiß: gesetzt, hohl: noch nicht gesetzt, gelb: geändert." };

type Props = { characterId: string; entry: CharacterEntry; svg: string };

export function PivotEditor({ characterId, entry, svg }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PivotDraft>({});
  const [status, setStatus] = useState<Status>(IDLE);
  // Neue Drehpunkte in character.json (Hot Reload nach dem Speichern oder Änderung von außen) ersetzen den Entwurf.
  const sourceKey = `${entry.file} ${JSON.stringify(entry.def.pivots)}`;
  useEffect(() => setDraft({}), [sourceKey]);
  const changed = draftSize(draft);

  const move = (view: View) => (part: string, p: Point) => {
    setDraft((d) => setPivot(d, view, part, p));
    setStatus(IDLE);
  };
  async function save() {
    setStatus({ kind: "saving", text: "Speichert …" });
    try {
      // Frisch lesen, damit nur die geänderten Drehpunkte ersetzt werden und Änderungen von außen erhalten bleiben.
      await writeContentJson(entry.file, applyPivots(await readContentJson(entry.file), draft));
      setStatus({ kind: "saved", text: `Gespeichert: ${entry.file}` });
    } catch (e) {
      setStatus({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    }
  }

  return (
    <div className="pv-editor" data-pivot-editor={characterId}>
      <button type="button" aria-pressed={open} onClick={() => setOpen(!open)}>Drehpunkte setzen</button>
      {open && (
        <>
          <div className="pv-views">
            {VIEWS.map((view) => (
              <figure key={view} data-pivot-view={view}>
                <PivotStage characterId={characterId} svg={svg} view={view} pivots={entry.def.pivots[view]} draft={draft[view]} onMove={move(view)} />
                <figcaption>{view}</figcaption>
              </figure>
            ))}
          </div>
          <div className="pv-actions">
            <button type="button" onClick={save} disabled={changed === 0 || status.kind === "saving"}>Drehpunkte speichern</button>
            <button type="button" onClick={() => setDraft({})} disabled={changed === 0}>Verwerfen</button>
          </div>
          <p className={`pv-status ${status.kind}`} data-pivot-status="" role="status">{status.text}</p>
        </>
      )}
    </div>
  );
}
