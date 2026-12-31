// Grafikmenü. Taste G, Knopf oben rechts und Knopf im Titel. Es steht rechts, damit jede Änderung links gleich zu sehen ist.
// Solange es offen ist, steht die Uhr des Kerns.
import { useEffect, useRef, useSyncExternalStore } from "react";
import built from "virtual:built-assets";
import { innerSize } from "../../app/graphics.ts";
import type { Game } from "../../app/startGame.ts";
import { usableFilter, usableScale } from "../../render/antialias.ts";
import { titleGate } from "../title/gate.ts";
import { graphicsMenu } from "./open.ts";
import { COLUMNS, isShown, PRESET, type Row } from "./rows.ts";
import "./grafik.css";

const size = ([width, height]: readonly [number, number]) => `${width} × ${height}`;
const isMenuKey = (e: KeyboardEvent) => e.key.toLowerCase() === "g" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !document.querySelector("dialog[open]:not(.grafik)");
/** Während des Übergangs vom Titel ins Spiel nicht, den führt die Regie. */
const mayOpen = () => titleGate.view.phase === "ready" || titleGate.view.phase === "gone";

export function GraphicsMenu({ game }: { game: Game }) {
  const open = useSyncExternalStore(graphicsMenu.subscribe, () => graphicsMenu.open), box = useRef<HTMLDialogElement>(null);
  const { settings, host } = game.ctx;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (isMenuKey(e)) graphicsMenu.set(!graphicsMenu.open && mayOpen()); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); graphicsMenu.set(false); };
  }, []);
  useEffect(() => {
    if (!open) return;
    // Der Vergleich mit der Zeichnung nähme den Reglern die Pfeiltasten weg.
    settings.set({ compare: 0 });
    const dialog = box.current!, release = host.hold("grafik");
    dialog.showModal();
    dialog.querySelector<HTMLElement>("input:checked")?.focus();
    return () => { dialog.close(); release(); };
  }, [open, host, settings]);
  return (
    <dialog ref={box} className="grafik" data-testid="graphics-menu" aria-labelledby="graphics-title" onClose={() => graphicsMenu.set(false)} onClick={(e) => e.target === e.currentTarget && graphicsMenu.set(false)}>
      {open && <Sheet game={game} />}
    </dialog>
  );
}

function Sheet({ game }: { game: Game }) {
  const { settings, renderer, host } = game.ctx, { graphics } = settings;
  const values = useSyncExternalStore(graphics.subscribe, () => graphics.values), display = useSyncExternalStore(settings.subscribe, () => settings.values);
  const rebuild = useSyncExternalStore(game.rebuild.subscribe, () => game.rebuild.state);
  // Je Bild gelesen, denn die Ausgabe folgt auch der Fenstergröße. React zeichnet nur, wenn der Text ein anderer ist.
  const output = useSyncExternalStore(game.onFrame, () => size(game.output()));
  const inside = useSyncExternalStore(game.onFrame, () => size(innerSize(game.output(), usableScale(renderer, values.upscale))));
  const fsr = usableFilter(renderer, "fsr") === "fsr";
  const note = (row: Row) => (row.key === "output" ? output : row.key === "upscale" ? `Intern ${inside}` : undefined);
  const line = (row: Row) => {
    const now = row.from === "grafik" ? values[row.key] : display[row.key];
    const pick = (value: unknown) => { if (row.from === "grafik") graphics.change({ [row.key]: value }); else settings.set({ [row.key]: value }); };
    return (
      <fieldset key={row.key} className={`grafik__row${row.key === "upscale" ? " grafik__row--wide" : row.key === "preset" ? " grafik__row--top" : ""}`} data-row={row.key}>
        <legend>{row.key === "upscale" && !fsr ? "Hochskalierung" : row.label}</legend>
        {note(row) && <span className="grafik__note">{note(row)}</span>}
        <div className="grafik__choices">
          {!(row.key === "upscale" && !fsr) && row.choices.map(([value, name, detail]) => value === "eigene" && now !== "eigene" ? null : (
            <label key={String(value)}><input type="radio" name={row.key} value={String(value)} checked={now === value} onChange={() => pick(value)} /><span>{name}{detail && <small>{detail}</small>}</span></label>
          ))}
        </div>
        {row.key === "upscale" && !fsr && <p className="grafik__why">Ohne WebGPU gibt es kein FSR. Gerechnet wird in voller Auflösung. Läuft es zu langsam, wähl oben eine kleinere.</p>}
      </fieldset>
    );
  };
  return (
    <div className="grafik__sheet">
      <h2 id="graphics-title">Grafik</h2>
      {line(PRESET)}
      <div className="grafik__columns">
        {COLUMNS.map((groups) => (
          <div key={groups[0]!.title}>
            {groups.map(({ title, rows }) => <section key={title} aria-label={title}><h3>{title}</h3>{rows.filter((r) => isShown(r, built)).map(line)}</section>)}
          </div>
        ))}
      </div>
      <div className="grafik__foot">
        <p role="status">{rebuild === "umbau" ? (host.runtime.state.cutscenes.length ? "Gilt, sobald die Szene vorbei ist." : "Das Licht wird umgebaut …") : rebuild === "gescheitert" ? "Das ging nicht. Das Bild bleibt, wie es war." : ""}</p>
        <button type="button" className="brass-button" data-testid="graphics-close" onClick={() => graphicsMenu.set(false)}>Fertig</button>
      </div>
    </div>
  );
}
