// Knöpfe oben rechts neben der Hilfe: Ton, Vergleich mit der Zeichnung (nur wenn das Spiel welche hat), Grafik und Pause.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { Game } from "../../app/startGame.ts";
import { graphicsMenu } from "../grafik/open.ts";
import "./toolbar.css";

/** Taste V. Solange ein Fenster offen ist oder jemand in ein Feld schreibt, gilt sie nicht. */
const isCompareKey = (e: KeyboardEvent) => e.key.toLowerCase() === "v" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !document.querySelector("dialog[open]");

export function Toolbar({ game, drawings, started, children }: { game: Game; drawings: boolean; started: () => boolean; /** Weitere Knöpfe links davon */ children?: ReactNode }) {
  const { settings, host } = game.ctx, { runtime } = host;
  const { compare, volume, muted, music } = useSyncExternalStore(settings.subscribe, () => settings.values);
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  const toggle = useCallback(() => {
    if (settings.values.compare > 0) settings.set({ compare: 0 });
    else if (started() && !host.held && !runtime.busy && !runtime.state.ended) settings.set({ compare: 0.5 });
  }, [settings, host, runtime, started]);
  useEffect(() => {
    if (!drawings) return;
    const onKey = (e: KeyboardEvent) => { if (isCompareKey(e)) toggle(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawings, toggle]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    // Vor den Tasten des Spiels: Esc schließt nur die Tafel, Pfeile und Leertaste gehören ihren Reglern.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); }
      // Die Taste M überhört ein Feld mit Fokus (features/sound).
      else if (e.key.toLowerCase() === "m" && !e.repeat && document.activeElement?.matches(".sound-panel input")) settings.set({ muted: !settings.values.muted });
      else if (!box.current?.contains(document.activeElement) || !/^(Arrow|Home|End| )/.test(e.key)) return;
      e.stopPropagation();
    };
    window.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener("pointerdown", outside, true); document.removeEventListener("focusin", outside); window.removeEventListener("keydown", onKey, true); };
  }, [open, settings]);
  const silent = muted || volume === 0;
  return (
    <div className="toolbar" ref={box}>
      <button type="button" className="brass-button toolbar__button" data-testid="sound-button" aria-label="Ton" aria-expanded={open} title="Ton (M schaltet stumm)" onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path className="solid" d="M3 9.2v5.6h3.6L11.6 19V5L6.6 9.2z" />{silent ? <path d="M15 9.4l5.4 5.4M20.4 9.4L15 14.8" /> : <path d={volume > 0.5 ? "M14.8 9a4.4 4.4 0 0 1 0 6M17.4 6.4a8 8 0 0 1 0 11.2" : "M14.8 9a4.4 4.4 0 0 1 0 6"} />}</svg>
      </button>
      {drawings && <button type="button" className="brass-button toolbar__button" data-testid="compare-button" aria-label="Mit der Zeichnung vergleichen" aria-pressed={compare > 0} title="Mit der Zeichnung vergleichen (V)" onClick={toggle}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6v18.8M3.4 6.4H12M3.4 6.4v11.2H12" /><path className="solid" d="M12 5.6h9.4v12.8H12z" /></svg>
      </button>}
      <button type="button" className="brass-button toolbar__button" data-testid="graphics-button" aria-label="Grafik" aria-haspopup="dialog" title="Grafik (G)" onClick={() => graphicsMenu.set(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.6h6.4M15.4 6.6H21M3 17.4h3.4M12.4 17.4H21" /><circle className="solid" cx="12.4" cy="6.6" r="2.5" /><circle className="solid" cx="9.4" cy="17.4" r="2.5" /></svg>
      </button>
      {children}
      {open && (
        <div className="sound-panel" role="group" aria-label="Ton" data-testid="sound-panel">
          <label className="sound-panel__volume"><span>Lautstärke</span><output>{Math.round(volume * 100)} %</output>
            <input type="range" min={0} max={100} step={5} autoFocus value={Math.round(volume * 100)} style={{ "--fill": volume } as CSSProperties} data-testid="volume" onChange={(e) => settings.set({ volume: Number(e.target.value) / 100, ...(muted ? { muted: false } : {}) })} />
          </label>
          <label><span>Musik</span><input type="checkbox" role="switch" checked={music} data-testid="music" onChange={(e) => settings.set({ music: e.target.checked })} /></label>
          <label><span>Alles stumm <kbd>M</kbd></span><input type="checkbox" role="switch" checked={muted} data-testid="muted" onChange={(e) => settings.set({ muted: e.target.checked })} /></label>
        </div>
      )}
    </div>
  );
}
