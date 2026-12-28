// Meldung über allem, wenn die Grafikkarte weg ist (render/deviceLoss.ts). Sie hängt neben dem Spiel, damit sie auch beim Laden und im Titel erscheint.
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { DeviceLoss } from "../../render/deviceLoss.ts";
import { FreshGame } from "../saving/FreshGame.tsx";
import "./loss.css";

/** Was das Spiel über seinen Stand weiß (app/saving/session.ts) */
type Saves = { canResume(): boolean; isShort(): boolean; replaces(): boolean; fresh(): void };

/** `after` sagt, was das Neuladen kostet. Die Seiten neben dem Spiel verlieren nichts. Mit Stand geht es dort weiter, und wer genau dort nicht weiterkommt, beginnt neu. */
export function DeviceLost({ loss, saves, after }: { loss: DeviceLoss; saves?: Saves; after?: string | undefined }) {
  const shown = useSyncExternalStore(loss.subscribe, () => loss.shown), box = useRef<HTMLDialogElement>(null);
  const resumes = shown && saves?.canResume() === true, cost = after ?? (resumes ? " Das Spiel geht danach beim letzten Spielstand weiter." : " Das Spiel beginnt dann von vorn.");
  useEffect(() => {
    if (!shown) return;
    const dialog = box.current!;
    // `showModal` legt den Fokus auf den einzigen Knopf.
    dialog.showModal();
    return () => dialog.close();
  }, [shown]);
  return (
    // Schließen hilft niemandem, dahinter steht ein totes Bild. Wer `closedby` nicht kennt, macht mit Esc zu, dann geht sie wieder auf.
    <dialog ref={box} className="device-lost" role="alertdialog" data-testid="device-lost" aria-labelledby="device-lost-title" aria-describedby="device-lost-text" closedby="none" onClose={() => { if (loss.shown && !box.current!.open) box.current!.showModal(); }}>
      <div className="device-lost__sheet">
        <h2 id="device-lost-title">Die Verbindung zur Grafikkarte ist abgerissen.</h2>
        <p id="device-lost-text">Lade die Seite neu.{cost}</p>
        <button type="button" className="brass-button" data-testid="device-lost-reload" onClick={() => location.reload()}>Neu laden</button>
        {resumes && <FreshGame fresh={saves.fresh} isShort={saves.isShort()} replaces={saves.replaces()} className="brass-button" testid="device-lost-fresh" />}
      </div>
    </dialog>
  );
}
