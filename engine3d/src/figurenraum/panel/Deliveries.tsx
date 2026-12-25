// Eigene Figur laden: Ordner oder ZIP wählen, oder auf die Seite ziehen. Darunter, was die Prüfung sagt.
import { useRef, type ChangeEvent } from "react";
import type { Delivery } from "../lieferung.ts";

const VERDICT: Record<Delivery["verdict"], string> = { gruen: "Alles in Ordnung", gelb: "Geht, mit Hinweisen", rot: "So geht es noch nicht" };

/** Bei einer ganzen Besetzung bleiben die grünen zu, sonst stünden die roten weit unten. */
const FEW = 3;

type Props = { deliveries: readonly Delivery[]; busy: boolean; onFiles(files: readonly File[]): void };

export function Deliveries({ deliveries, busy, onFiles }: Props) {
  const folder = useRef<HTMLInputElement>(null), zip = useRef<HTMLInputElement>(null);
  const take = (e: ChangeEvent<HTMLInputElement>) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) onFiles(files); };
  return (
    <div className="own">
      <p className="hint">Eigene Figur: auf die Seite ziehen oder wählen</p>
      <div className="row">
        <button type="button" disabled={busy} onClick={() => folder.current?.click()}>Ordner wählen</button>
        <button type="button" disabled={busy} onClick={() => zip.current?.click()}>ZIP wählen</button>
      </div>
      <input ref={folder} type="file" hidden multiple {...{ webkitdirectory: "" }} onChange={take} data-testid="ordner" />
      <input ref={zip} type="file" hidden multiple accept=".zip" onChange={take} data-testid="zip" />
      {busy && <p className="busy" role="status">Wird geprüft … Das dauert etwa eine halbe Minute. Du kannst solange weiterarbeiten.</p>}
      {deliveries.map((d) => (
        <details key={d.id} className={`verdict ${d.verdict}`} open={d.verdict !== "gruen" || (d.hints.length > 0 && deliveries.length <= FEW)} data-testid="meldung">
          <summary><strong>{d.name}</strong> {VERDICT[d.verdict]}</summary>
          {d.messages.length > 0 && <ul>{d.messages.map((m, i) => <li key={i}>{m.text} <code>{m.code}</code></li>)}</ul>}
          {d.hints.map((h, i) => <p className="info" key={i} data-testid="hinweis">{h.text} {h.code && <code>{h.code}</code>}</p>)}
        </details>
      ))}
    </div>
  );
}
