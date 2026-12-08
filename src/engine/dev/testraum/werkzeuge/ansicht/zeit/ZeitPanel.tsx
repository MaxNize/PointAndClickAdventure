// Werkzeug „Zeit“ des Testraums (FA-DEV-20): Pause und Weiter, Einzelschritt in der Pause, Tempo 0,1 bis 2 per
// Schieberegler oder Stufe. Die Einstellung steht in `setup.tools.zeit` und damit in der URL, der Einzelschritt geht
// direkt an die Uhr (`timeControl`). Tasten: Leertaste Pause/Weiter, Punkt Einzelschritt, nicht in Eingabefeldern.
import { useEffect } from "react";
import { setTool } from "../../../setup/setup.ts";
import { toolSetting, type TestraumContext } from "../../../shell/tool.ts";
import { clampTempo, readTimeSetting, TEMPO_MAX, TEMPO_MIN, TEMPO_PRESETS, timeControl, toToolValue, TOOL_ID, type TimeSetting } from "./zeit.ts";

const formatTempo = (t: number) => `${t.toLocaleString("de-DE", { maximumFractionDigits: 2 })}×`;

/** Fokus in einem Eingabefeld: Tasten gehören dem Feld. */
const isTextEntry = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName));

/** Leertaste und Punkt, solange kein Eingabefeld den Fokus hat. Auf einem Knopf löst die Leertaste den Knopf aus. */
function useShortcuts(togglePause: () => void, step: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTextEntry(e.target)) return;
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        togglePause();
      } else if (e.key === ".") step();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePause, step]);
}

export function ZeitPanel({ ctx }: { ctx: TestraumContext }) {
  const raw = toolSetting(ctx.setup, TOOL_ID);
  const { setting, error } = readTimeSetting(raw);
  const { paused, tempo } = setting;
  const { update, report } = ctx;
  // Ungültige Einstellung aus der URL: einmal melden, dann gilt die Vorgabe auch im Setup.
  useEffect(() => {
    if (!error) return;
    report(error);
    update(setTool(TOOL_ID, undefined));
  }, [error, report, update]);
  const change = (next: Partial<TimeSetting>) => update(setTool(TOOL_ID, toToolValue({ ...setting, ...next })));
  const togglePause = () => change({ paused: !paused });
  useShortcuts(togglePause, timeControl.step);

  return (
    <div data-testid="testraum-zeit" data-paused={paused} data-tempo={tempo}>
      <p>
        <button type="button" data-testid="zeit-pause" aria-pressed={paused} onClick={togglePause}>
          {paused ? "Weiter" : "Pause"}
        </button>{" "}
        <button type="button" data-testid="zeit-schritt" disabled={!paused} onClick={timeControl.step}>
          Einzelschritt
        </button>
      </p>
      <label>
        Tempo <output data-testid="zeit-tempo">{formatTempo(tempo)}</output>
        <input
          type="range" data-testid="zeit-regler" min={TEMPO_MIN} max={TEMPO_MAX} step={0.05} value={tempo}
          onChange={(e) => change({ tempo: clampTempo(Number(e.target.value)) })}
        />
      </label>
      <p role="group" aria-label="Tempo-Stufen">
        {TEMPO_PRESETS.map((t) => (
          <button key={t} type="button" data-testid={`zeit-stufe-${t}`} aria-pressed={t === tempo} onClick={() => change({ tempo: t })}>
            {formatTempo(t)}
          </button>
        ))}
      </p>
      <p className="tr-note">Leertaste: Pause und Weiter. Punkt: Einzelschritt (1 Frame = 1/60 s). Nicht in Eingabefeldern.</p>
    </div>
  );
}
