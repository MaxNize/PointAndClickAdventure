// Die Seite: hält die Ansicht, schreibt sie in die Adresse und nimmt eigene Figuren an.
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import type { GameContent } from "../app/content.ts";
import { readAddress, writeAddress, type View } from "./address.ts";
import { exposeRoom } from "./hook.ts";
import { checkDelivery, droppedFiles, type Delivery } from "./lieferung.ts";
import { Panel } from "./panel/Panel.tsx";
import { chooseFigure, wasDelivered, withDeliveries, type Entry } from "./roster.ts";
import { Stage } from "./Stage.tsx";
import { useShow } from "./useShow.ts";

const LOST = "Deine eigene Figur liegt nicht mehr bereit. Zieh sie bitte noch einmal auf die Seite.";
const FAILED = "Die Figur ließ sich nicht prüfen. Läuft das Startfenster noch? Dann versuch es bitte noch einmal.";
const NOTHING = "Darin war keine Figur zu finden. Erwartet wird der Ordner oder die ZIP-Datei mit „figur.json“ und der GLB.";

function useView() {
  const [view, setView] = useState(() => readAddress(location.search));
  const change = useCallback((part: Partial<View>) => setView((now) => ({ ...now, ...part })), []);
  useEffect(() => { const wait = setTimeout(() => history.replaceState(null, "", writeAddress(view) || location.pathname), 200); return () => clearTimeout(wait); }, [view]);
  return [view, change] as const;
}

function useNote(first: string | undefined) {
  const [note, setNote] = useState(first);
  useEffect(() => { if (!note) return; const wait = setTimeout(() => setNote(undefined), 6000); return () => clearTimeout(wait); }, [note]);
  return [note, setNote] as const;
}

/** Eigene Figuren: prüfen lassen, Meldungen zeigen, die erste brauchbare hinstellen */
function useDeliveries(recalled: readonly Delivery[], change: (part: Partial<View>) => void, onNote: (text: string) => void) {
  const [deliveries, setDeliveries] = useState(recalled), [busy, setBusy] = useState(false), running = useRef(false);
  const take = async (files: readonly File[]) => {
    if (!files.length || running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const found = await checkDelivery(files), first = withDeliveries([], found)[0];
      if (!found.length) onNote(NOTHING);
      setDeliveries((now) => [...found, ...now.filter((d) => !found.some((f) => f.id === d.id))]);
      if (first) change({ figure: first.key, file: first.glb, hold: undefined });
    } catch (e) { console.error(e); onNote(FAILED); } finally { running.current = false; setBusy(false); }
  };
  return { deliveries, busy, take };
}

function save(blob: Blob, name: string) {
  const link = document.createElement("a"), url = URL.createObjectURL(blob);
  link.href = url; link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Page({ content, stock, recalled }: { content: GameContent; stock: readonly Entry[]; recalled: readonly Delivery[] }) {
  const [view, change] = useView(), [note, setNote] = useNote(wasDelivered(view.figure) && !recalled.length ? LOST : undefined), [over, setOver] = useState(false);
  const { deliveries, busy, take } = useDeliveries(recalled, change, setNote), entries = useMemo(() => withDeliveries(stock, deliveries), [stock, deliveries]);
  const { frame, show, loading, error } = useShow(content, entries, view), figure = chooseFigure(entries, view.figure);
  useEffect(() => exposeRoom({ show, view, change, error }), [show, view, change, error]);
  useEffect(() => { document.title = `${figure.name}: Figurenraum`; }, [figure]);
  const onSave = async () => save(await show!.picture(), `${figure.key}${view.detail === "fein" && show!.versions(figure.key)?.fine ? "-fein" : ""}-${view.room}-${view.clip}.png`);
  // Vor jedem Warten: Danach gibt der Browser die Dateien nicht mehr heraus.
  const drop = async (e: DragEvent) => { e.preventDefault(); const files = droppedFiles(e.dataTransfer); setOver(false); void take(await files); };
  return (
    <div className="figurenraum" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.relatedTarget) setOver(false); }} onDrop={(e) => void drop(e)}>
      <Stage frame={frame} view={view} show={show} loading={loading} error={error} change={change} onSave={() => void onSave()} onNote={setNote} />
      <Panel entries={entries} view={view} show={show} deliveries={deliveries} busy={busy} change={change} onFiles={(files) => void take(files)} />
      {note && <p className="note" role="alert">{note}</p>}
      {over && <div className="over">Loslassen, dann wird deine Figur geprüft und hingestellt</div>}
    </div>
  );
}
