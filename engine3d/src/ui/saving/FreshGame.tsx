// „Neues Spiel“, wenn es schon einen Stand gibt: fragt nach, denn das neue Spiel ersetzt den automatischen Stand.
import { useState, type KeyboardEvent } from "react";
import "./freshGame.css";

type Props = { fresh(): void; className?: string; /** Ohne Rückfrage, wenn es nichts zu verlieren gibt */ ask?: boolean; autoFocus?: boolean; testid?: string; disabled?: boolean };

export function FreshGame({ fresh, className, ask = true, autoFocus = false, testid = "title-enter", disabled = false }: Props) {
  const [asking, setAsking] = useState(false), [back, setBack] = useState(false);
  const close = () => { setAsking(false); setBack(true); };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  if (!asking) return <button type="button" className={className} data-testid={testid} disabled={disabled} autoFocus={autoFocus || back} onClick={() => { if (ask) setAsking(true); else fresh(); }}>Neues Spiel</button>;
  return (
    <div className="fresh-game" role="alertdialog" aria-labelledby="fresh-game-text" onKeyDown={onKey}>
      <p id="fresh-game-text">Neu beginnen? Das ersetzt deinen automatischen Stand.</p>
      <button type="button" className={className} data-testid="fresh-confirm" onClick={fresh}>Neu beginnen</button>
      {/* Der Fokus liegt auf dem harmlosen Knopf: Zweimal Eingabe soll nichts ersetzen. */}
      <button type="button" className={className} data-testid="fresh-cancel" autoFocus onClick={close}>Abbrechen</button>
    </div>
  );
}
