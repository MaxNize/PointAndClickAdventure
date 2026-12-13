// Felder des Werkzeugs „Werte“ (FA-DEV-22): ein Wert mit Original aus der Datei, Kennzeichnung und Knopf „Original“
// (setzt zurück; nicht „Zurücksetzen“, das heißt auf derselben Seite schon der Knopf der Bühnenwahl, FA-DEV-24),
// dazu die Schrittweite der Laufanimation am aktuellen Fußpunkt.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { CharacterEntry } from "../../../../../core/content/load.ts";
import { PLAYER, type Runtime } from "../../../../../core/runtime/runtime.ts";
import type { Room } from "../../../../../core/schema/index.ts";
import { stepOf, WALK } from "./logik/schritt.ts";
import { parseInput } from "./logik/werte.ts";

const format = (n: number) => String(Math.round(n * 1000) / 1000);

/** Zustand der Eingabe eines Felds, solange sie nicht übernommen ist. */
export type DraftState = "none" | "valid" | "invalid";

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
  /** Größter erlaubter Wert (`LIMITS`) */
  max: number;
  /** Neuer Wert, `undefined` setzt zurück */
  onCommit(value: number | undefined): void;
  /** Meldet, ob eine Eingabe noch nicht übernommen ist, damit „Speichern“ sie berücksichtigt */
  onDraft(field: string, state: DraftState): void;
};

/** Eingabe im Feld, solange sie nicht übernommen ist. `next`: der Wert, falls gültig und zwischen `min` und `max`. */
function useDraft(field: string, min: number, max: number, onDraft: RowProps["onDraft"]) {
  const [draft, setDraft] = useState<string>();
  const parsed = draft === undefined ? undefined : parseInput(draft, max);
  const next = parsed !== undefined && parsed >= min ? parsed : undefined;
  const state: DraftState = draft === undefined ? "none" : next === undefined ? "invalid" : "valid";
  useEffect(() => onDraft(field, state), [field, state, onDraft]);
  return { draft, setDraft, next, invalid: state === "invalid" };
}

/** Eingabe wird mit Enter oder beim Verlassen übernommen (auch per Klick auf „Speichern“), ungültige nie. Escape verwirft sie. */
export function ValueRow({ field, label, unit, original, value, min = 0, max, onCommit, onDraft }: RowProps) {
  const { draft, setDraft, next, invalid } = useDraft(field, min, max, onDraft);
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
      {invalid && <InvalidNote min={min} max={max} unit={unit} />}
    </div>
  );
}

function InvalidNote({ min, max, unit }: { min: number; max: number; unit: string }) {
  const range = min > 0 ? `${format(min)} (letzter Keyframe) bis ${format(max)} ${unit}` : `größer 0 bis ${format(max)} ${unit}`;
  return (
    <p className="tr-werte-invalid" data-testid="testraum-werte-ungueltig">
      Nur Dezimalzahlen {range}, wird nicht übernommen.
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
