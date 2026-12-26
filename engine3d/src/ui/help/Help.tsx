// Hilfe, ihre Überschrift nennt das Spiel (`help` in tools/lib/games.mjs). Taste H oder der Knopf oben rechts. Solange sie offen ist, steht die Uhr des Kerns.
import { useEffect, useRef, useState } from "react";
import { unlockedRecipes } from "@engine/core/recipes/book.ts";
import type { RuntimeHost } from "../../app/runtimeHost.ts";
import { keysFor } from "./keys.ts";
import "./help.css";

const MOUSE = [
  ["Linksklick", "Hingehen. Auf eine Tür: hindurchgehen."],
  ["Rechtsklick", "Zeigt, was mit einem Ding oder einer Person geht."],
  ["Rechtsklick ins Inventar", "Ansehen, kombinieren oder in die Hand nehmen."],
  ["Klick beim Reden", "Weiter zum nächsten Satz."],
  ["Gedrückt halten", "Überspringt eine Zwischensequenz."],
  ["Ziehen", "Dreht den Blick. Nach einer Weile kehrt er zurück."],
  ["Mausrad", "Holt den Raum näher und wieder weg."],
] as const;

export function Help({ host, drawings, note, started }: { host: RuntimeHost; drawings: boolean; started: () => boolean; note?: string | undefined }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!started() || e.key.toLowerCase() !== "h" || e.ctrlKey || e.altKey || e.metaKey || e.repeat || document.querySelector("dialog[open]:not(.help)")) return;
      setOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started]);
  useEffect(() => {
    if (!open) return;
    const dialog = box.current!, release = host.hold("hilfe");
    dialog.showModal();
    return () => { dialog.close(); release(); };
  }, [open, host]);
  const { content, state } = host.runtime, keys = keysFor({ drawings, book: open && unlockedRecipes(content, state).length > 0 });
  return (
    <>
      <button type="button" className="brass-button help-button" data-testid="help-button" aria-label="Hilfe" onClick={() => setOpen(true)}>?</button>
      <dialog ref={box} className="help" data-testid="help" aria-labelledby="help-title" onClose={() => setOpen(false)} onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
        <div className="help__sheet">
          <h2 id="help-title">{__GAME__.help}</h2>
          <dl>{MOUSE.map(([what, effect]) => <div key={what}><dt>{what}</dt><dd>{effect}</dd></div>)}</dl>
          <dl className="help__keys">{keys.map(([keys, effect]) => <div key={effect}><dt>{keys.map((k) => (k === "bis" ? <span key={k}>{k}</span> : <kbd key={k}>{k}</kbd>))}</dt><dd>{effect}</dd></div>)}</dl>
          {note && <p className="help__note">{note}</p>}
          <button type="button" className="brass-button" autoFocus onClick={() => setOpen(false)}>Verstanden</button>
        </div>
      </dialog>
    </>
  );
}
