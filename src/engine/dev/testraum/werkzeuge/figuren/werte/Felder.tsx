// Felder des Werkzeugs „Werte“ (FA-DEV-22): ein Wert mit Original aus der Datei, Kennzeichnung und Knopf „Original“
// (setzt zurück; nicht „Zurücksetzen“, das heißt auf derselben Seite schon der Knopf der Bühnenwahl, FA-DEV-24),
// dazu die Schrittweite der Laufanimation am aktuellen Fußpunkt.
import { useCallback, useState, useSyncExternalStore } from "react";
import type { CharacterEntry } from "../../../../../core/content/load.ts";
import { PLAYER, type Runtime } from "../../../../../core/runtime/runtime.ts";
import type { Room } from "../../../../../core/schema/index.ts";
import { stepOf, WALK } from "./logik/schritt.ts";
import { parseInput } from "./logik/werte.ts";

const format = (n: number) => String(Math.round(n * 1000) / 1000);

type RowProps = {
  /** `height`, `speed` oder `duration:<animation>` */
  field: string;
  label: string;
  unit: string;
  original: number;
  /** Wert auf der Bühne (mit Überschreibung) */
  value: number;
  /** Kleinster erlaubter Wert, z. B. letzter Keyframe bei `duration` */
  min?: number;
  /** Neuer Wert, `undefined` setzt zurück */
  onCommit(value: number | undefined): void;
};

/** Eingabe wird mit Enter oder beim Verlassen übernommen, ungültige Eingaben nie. Escape verwirft sie. */
/** Eingabe im Feld, solange sie nicht übernommen ist. `next`: der Wert, falls gültig und mindestens `min`. */
function useDraft(min: number) {
  const [draft, setDraft] = useState<string>();
  const parsed = draft === undefined ? undefined : parseInput(draft);
  const next = parsed !== undefined && parsed >= min ? parsed : undefined;
  return { draft, setDraft, next, invalid: draft !== undefined && next === undefined };
}

export function ValueRow({ field, label, unit, original, value, min = 0, onCommit }: RowProps) {
  const { draft, setDraft, next, invalid } = useDraft(min);
  const changed = value !== original;
  const commit = () => {
    if (next === undefined) return;
    setDraft(undefined);
    onCommit(next);
  };
  const reset = () => {
    setDraft(undefined);
    onCommit(undefined);
  };
  const onKey = (key: string) => {
    if (key === "Enter") commit();
    if (key === "Escape") setDraft(undefined);
  };
  return (
    <div className="tr-werte-row" data-field={field} data-changed={changed ? "true" : "false"}>
      <label>
        {label}
        <input type="text" inputMode="decimal" value={draft ?? format(value)} aria-invalid={invalid}
          onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => onKey(e.key)} />
      </label>
      <span className="tr-werte-original" data-original={original}>
        Datei: {format(original)} {unit}
        {changed && <strong className="tr-werte-mark"> geändert</strong>}
      </span>
      <button type="button" disabled={!changed && draft === undefined} onClick={reset}>
        Original
      </button>
      {invalid && <InvalidNote min={min} unit={unit} />}
    </div>
  );
}

function InvalidNote({ min, unit }: { min: number; unit: string }) {
  return (
    <p className="tr-werte-invalid" data-testid="testraum-werte-ungueltig">
      {min > 0 ? `Mindestens ${format(min)} ${unit} (letzter Keyframe)` : "Nur positive Zahlen"}, wird nicht übernommen.
    </p>
  );
}

/** Fußpunkt-y des Akteurs, aktuell bei jeder Bewegung. Ohne Pose in der Laufzeit `fallback` (Platz auf der Bühne). */
function useActorY(runtime: Runtime, actor: string, fallback: number): number {
  const subscribe = useCallback(
    (notify: () => void) => runtime.events.on("actorMoved", (e) => e.actor === actor && notify()),
    [runtime, actor],
  );
  const y = () => (actor === PLAYER ? runtime.state.player : runtime.state.figures.get(actor))?.y ?? fallback;
  return useSyncExternalStore(subscribe, () => Math.round(y() * 10) / 10);
}

type StepProps = { runtime: Runtime; actor: string; entry: CharacterEntry; depth: Room["depth"]; fallbackY: number };

/** Schrittweite = speed × Tiefenskalierung × duration der Laufanimation, mit den Werten auf der Bühne. */
export function StepInfo({ runtime, actor, entry, depth, fallbackY }: StepProps) {
  const y = useActorY(runtime, actor, fallbackY);
  const step = stepOf(entry, depth, y);
  if (!step) return <p className="tr-note">Ohne Animation „{WALK}“ keine Schrittweite.</p>;
  return (
    <p className="tr-note tr-werte-step" data-testid="testraum-werte-schritt" data-length={step.length}>
      Schrittweite je Durchlauf „{WALK}“: <strong>{format(step.length)}</strong> Einheiten bei y {format(y)} ={" "}
      {format(step.speed)} × {format(step.scale)} × {format(step.duration)} s ({format(step.unscaled)} bei Skalierung 1)
    </p>
  );
}
