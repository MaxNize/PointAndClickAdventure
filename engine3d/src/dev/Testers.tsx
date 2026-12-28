// Das Fenster für Tester: Szenen anspringen, Stand sichern, laden und kopieren. Nur Taste T öffnet es, bis dahin steht nichts davon im Bild.
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import type { Mark } from "./marks.ts";
import type { Tools } from "./tools.ts";
import "../ui/styles/button.css";
import "./testers.css";

const isKey = (e: Pick<globalThis.KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey" | "repeat">) => e.key.toLowerCase() === "t" && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat;

function Scenes({ tools }: { tools: Tools }) {
  const [marks, setMarks] = useState<readonly Mark[]>();
  useEffect(() => { void tools.marks().then(setMarks); }, [tools]);
  if (!marks) return <p>Die Szenen werden gesammelt …</p>;
  if (!marks.length) return <p>Dieses Spiel hat keinen Lösungsweg, also auch keine Szenen.</p>;
  return [...Map.groupBy(marks, (m) => m.group)].map(([group, list]) => (
    <section key={group}>
      <h3>{group}</h3>
      <ul>{list.map((m) => <li key={m.id}><button type="button" data-testid="testers-scene" data-scene={m.id} onClick={() => tools.jump(m.id)}>{m.label}</button></li>)}</ul>
    </section>
  ));
}

function Stand({ tools }: { tools: Tools }) {
  const [message, setMessage] = useState(""), found = tools.current();
  const load = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget, file = input.files?.[0];
    if (!file) return;
    const error = tools.load(await file.text());
    input.value = ""; // Dieselbe Datei soll sich noch einmal wählen lassen.
    setMessage(error ? `${error.message} (${error.code})` : "Die Seite lädt neu …");
  };
  const copy = () => void tools.copy().then((ok) => setMessage(ok ? "Der Stand liegt in der Zwischenablage." : "Der Browser lässt das Kopieren nicht zu. Nimm „Stand sichern“."));
  return (
    <section>
      <h3>Stand als Datei</h3>
      <p data-testid="testers-current">{found ? `${found.now ? "Jetzt" : "Letzter automatischer Stand"}: ${found.record.label.place || found.record.state.room}` : "Dieses Spiel hat noch nichts gesichert."}</p>
      <div className="testers__buttons">
        <button type="button" className="brass-button" data-testid="testers-save" disabled={!found} onClick={() => tools.save()}>Stand sichern</button>
        <button type="button" className="brass-button" data-testid="testers-copy" disabled={!found} onClick={copy}>Stand kopieren</button>
        <label className="brass-button">Stand laden<input type="file" accept=".json,application/json" data-testid="testers-load" onChange={(e) => void load(e)} /></label>
      </div>
      <p role="status" data-testid="testers-message">{message}</p>
    </section>
  );
}

export function Testers({ tools }: { tools: Tools }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => { if (isKey(e) && !document.querySelector("dialog[open]")) setOpen(true); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!open) return;
    const dialog = box.current!, release = tools.hold();
    dialog.showModal();
    return () => { dialog.close(); release(); };
  }, [open, tools]);
  if (!open) return null;
  // Die Tasten des Spiels hören am Fenster zu, solange das hier offen ist, gehen sie es nichts an.
  const onKeyDown = (e: KeyboardEvent) => { e.stopPropagation(); if (isKey(e)) setOpen(false); };
  return (
    <dialog ref={box} className="testers" data-testid="testers" aria-labelledby="testers-title" onKeyDown={onKeyDown} onClose={() => setOpen(false)} onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="testers__sheet">
        <h2 id="testers-title">Hilfen für Tester</h2>
        <p>Eine Szene oder eine Datei zählt wie ein neues Spiel. Spielst du dort, wandert dein eigener Stand nach „vorher“. Die Liste verrät den Verlauf.</p>
        <Stand tools={tools} />
        <Scenes tools={tools} />
        <button type="button" className="brass-button testers__close" data-testid="testers-close" onClick={() => setOpen(false)}>Schließen</button>
      </div>
    </dialog>
  );
}
