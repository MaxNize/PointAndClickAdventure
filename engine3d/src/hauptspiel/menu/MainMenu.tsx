// Hauptmenü (Entwurf, zwei Richtungen). Es ist Titel, Ladeanzeige und Menü in einem: Die Linie wächst mit dem Ladestand, dann geht das Licht
// auf, und beim Beginn eines Spiels geht es unter, bis nur die Linie bleibt, auf der die Eröffnung beginnt.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type RefObject } from "react";
import { graphicsMenu } from "../../ui/grafik/open.ts";
import type { TitleGate, TitleView } from "../../ui/title/gate.ts";
import { Lettering, NAME } from "../brand/Wordmark.tsx";
import { entriesOf, firstOf, stepOf, type Act, type Entry } from "./entries.ts";
import { Horizon } from "./horizon/Horizon.tsx";
import { Credits, SoundPanel } from "./panels.tsx";
import { SPAN, type Saved, type SoundStore, type View } from "./types.ts";
import { Wall } from "./wall/Wall.tsx";
import "./menu.css";

export type Look = "horizont" | "wand";
type Props = { gate: TitleGate; look: Look; sound: SoundStore; saved?: Saved | undefined };

/** Lage des Lichts: beim Ton die Lautstärke, sonst über dem gewählten Punkt */
const lampAt = (view: View, volume: number, spot: number) => (view === "ton" ? volume - 0.5 : spot);

function Loading({ view: { phase, progress, text } }: { view: TitleView }) {
  const percent = Math.round(progress * 100);
  return <div className="menu__line" style={{ "--share": progress } as CSSProperties} {...(phase === "loading" && { role: "progressbar", "aria-label": text, "aria-valuenow": percent, "aria-valuemin": 0, "aria-valuemax": 100 })} />;
}

type RowProps = { entries: readonly Entry[]; at: number; ready: boolean; row: RefObject<HTMLElement | null>; pick(at: number): void; run(entry: Entry): void };
const Row = ({ entries, at, ready, row, pick, run }: RowProps) => (
  <nav ref={row} className="menu__row" aria-label="Hauptmenü">
    {entries.map((e, i) => (
      <button key={e.act} type="button" disabled={!ready} data-testid={e.testid} aria-label={e.hint ? `${e.label}, ${e.hint}` : e.label} data-on={i === at || undefined} onPointerEnter={() => pick(i)} onFocus={() => pick(i)} onClick={() => run(e)}>
        <Lettering word={e.word} />{e.hint && <small>{e.hint}</small>}
      </button>
    ))}
  </nav>
);
/** Was über der Reihe steht: Mitwirkende, Ton oder die Störung */
function Panel({ now: { phase, text }, view, sound }: { now: TitleView; view: View; sound: SoundStore }) {
  if (phase === "failed") return <div className="menu__failed" role="alert"><p>Das Spiel startet nicht.</p><p>{text}</p></div>;
  if (phase !== "ready") return null;
  return view === "mitwirkende" ? <Credits /> : view === "ton" ? <SoundPanel sound={sound} /> : null;
}

export function MainMenu({ gate, look, sound, saved }: Props) {
  const now = useSyncExternalStore(gate.subscribe, () => gate.view), { volume } = useSyncExternalStore(sound.subscribe, () => sound.values);
  const [view, setView] = useState<View>("start"), [at, setAt] = useState(0), [spot, setSpot] = useState(0), row = useRef<HTMLElement>(null);
  const { phase, note } = now, ready = phase === "ready", entries = entriesOf(view, saved);

  // Das Licht steht über dem gewählten Punkt, gemessen an der Breite des Namens (`SPAN` der Fläche).
  useEffect(() => {
    const button = row.current?.querySelectorAll("button")[at], area = row.current?.closest(".menu")?.clientWidth;
    if (!button || !area || !ready) return;
    const box = button.getBoundingClientRect(), whole = row.current!.closest(".menu")!.getBoundingClientRect();
    setSpot((box.left + box.width / 2 - whole.left - area / 2) / (area * SPAN));
    if (view !== "ton") button.focus({ preventScroll: true });
  }, [at, view, ready]);

  if (phase === "gone") return null;
  const open = (next: View, from: Act) => { setView(next); setAt(firstOf(entriesOf(next, saved), from)); };
  const run = ({ act }: Entry) => {
    if (act === "neu" || act === "weiter") gate.enter();
    else if (act === "grafik") graphicsMenu.set(true);
    else open(act, view);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && view !== "start") { open(view === "ton" ? "einstellungen" : "start", view); return; }
    const next = view === "ton" ? undefined : stepOf(e.key, at, entries.length);
    if (next !== undefined) { e.preventDefault(); setAt(next); }
  };
  const Backdrop = look === "horizont" ? Horizon : Wall;
  return (
    <section className="menu" data-testid="title" data-phase={phase} data-look={look} data-view={view} aria-label={NAME} style={{ "--span": `${SPAN * 100}%`, "--rest": `${(1 - SPAN) * 50}%`, "--grow": SPAN / 0.6 } as CSSProperties} onKeyDown={onKey}>
      <Backdrop power={ready ? 1 : 0} x={ready ? lampAt(view, volume, spot) : 0} view={view} />
      <h1 className="menu__name">{NAME}</h1>
      <Loading view={now} />
      <Panel now={now} view={view} sound={sound} />
      {(ready || phase === "opening") && <Row key={view} {...{ entries, at, ready, row, run }} pick={setAt} />}
      {note && phase !== "failed" && <p className="menu__note">{note}</p>}
    </section>
  );
}
