// Pausenmenü (FA-E-59): Weiterspielen, Speichern, Laden, Zum Hauptmenü. Es liegt wie das Hauptmenü auf einer Linie aus Licht, darüber sieht man
// weiter das Spiel. Solange es offen ist, steht die Uhr des Kerns. Der Titel öffnet dasselbe Fenster gleich bei der Liste zum Laden.
import { useCallback, useEffect, useRef, useSyncExternalStore, type ComponentType, type KeyboardEvent } from "react";
import type { RuntimeHost } from "../../app/runtimeHost.ts";
import type { Autosave } from "../../app/saving/autosave.ts";
import type { Shelf } from "../../app/saving/shelf.ts";
import { nextIndex } from "../useKeys.ts";
import type { Entry, View } from "./entries.ts";
import { listenForPause, mayPause, pauseMenu } from "./open.ts";
import { StandList } from "./StandList.tsx";
import { usePause } from "./usePause.ts";
import { fateText } from "./words.ts";
import "./pause.css";

type Props = { host: RuntimeHost; /** Fehlt, wenn dieses Spiel keine Stände kennt */ shelf: Shelf | undefined; autosave: Autosave | undefined; started(): boolean; /** Schriftzug des Spiels (`MenuWord` in world/gameExtras.ts) */ Word?: ComponentType<{ text: string }> | undefined };

const PlainWord = ({ text }: { text: string }) => <span aria-hidden>{text}</span>;
const STEPS: Record<string, 1 | -1> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
/** Was die Knöpfe zeigen, gilt für Maus und Tasten zugleich: Der Fokus folgt der Maus, es leuchtet immer nur einer. */
const follow = (e: { target: EventTarget }) => (e.target as Element).closest<HTMLElement>("button")?.focus({ preventScroll: true });

function Row({ entries, run, Word }: { entries: readonly Entry[]; run(entry: Entry): void; Word: ComponentType<{ text: string }> }) {
  return (
    <nav className="pause__row">
      {entries.map((e) => (
        // Grau heißt nicht `disabled`: So liest man den Grund auch mit der Tastatur.
        <button key={e.act} type="button" data-key={e.act} data-testid={`pause-${e.act}`} aria-label={e.label} aria-disabled={e.why !== undefined || undefined} aria-describedby={e.why ? "pause-why" : undefined} onClick={() => run(e)}>
          <Word text={e.label} />{e.why && <small id="pause-why" data-testid="pause-why">{e.why}</small>}
        </button>
      ))}
    </nav>
  );
}

/** Hält die Uhr an, solange das Fenster steht, und legt nach jedem Wechsel den Fokus auf den Punkt, um den es geht. */
function useDialog(host: RuntimeHost, view: View, target: string | undefined) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = box.current!, release = host.hold("pause");
    dialog.showModal();
    return () => { dialog.close(); release(); };
  }, [host]);
  useEffect(() => {
    const buttons = [...box.current!.querySelectorAll<HTMLElement>("button")];
    (buttons.find((b) => b.dataset.key === target) ?? buttons.find((b) => b.ariaDisabled !== "true"))?.focus({ preventScroll: true });
  }, [view, target]);
  return box;
}
const NAMES: Partial<Record<View, string>> = { speichern: "Speichern", laden: "Laden" };

function Sheet({ host, shelf, started, Word = PlainWord }: Omit<Props, "autosave">) {
  const { view, entries, stands, said, ask, target, run, pick, back } = usePause(shelf, started), box = useDialog(host, view, target);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); if (!e.repeat) back(); return; }
    const step = STEPS[e.key], buttons = [...box.current!.querySelectorAll<HTMLElement>("button")];
    if (!step || !buttons.length) return;
    e.preventDefault();
    buttons[nextIndex(buttons.indexOf(document.activeElement as HTMLElement), step, buttons.length)]!.focus();
  };
  const loads = view === "laden", title = NAMES[view];
  // `tabIndex`: Ein Klick ins Leere lässt den Fokus im Fenster. Sonst schlösse Esc gleich alles, und Q und E drehten die Kamera dahinter.
  return (
    <dialog ref={box} tabIndex={-1} className="pause" data-testid="pause" data-view={view} data-title={!started() || undefined} aria-label={title ?? "Pause"} onKeyDown={onKey} onPointerOver={follow} onClose={() => { if (!box.current?.open) pauseMenu.set(undefined); }}>
      {title && <div className="pause__stands"><h2>{title}</h2><StandList stands={stands} any={!loads} onPick={pick} /></div>}
      <div className="pause__line" aria-hidden />
      <div className="pause__foot">
        {ask && <p className="pause__ask" role="alert">{ask}</p>}
        <p className="pause__word" role="status" data-testid="pause-said">{said || (loads ? fateText(shelf?.fate(started())) : "")}</p>
        <Row key={view} entries={entries} run={run} Word={Word} />
      </div>
    </dialog>
  );
}

/** Vorher noch sichern, sonst wäre der automatische Stand in der Liste schon beim Öffnen veraltet. */
const open = (autosave: Autosave | undefined) => { autosave?.flush(); pauseMenu.set("pause"); };

export function PauseMenu({ autosave, ...rest }: Props) {
  const { host, started } = rest, view = useSyncExternalStore(pauseMenu.subscribe, () => pauseMenu.view);
  useEffect(() => {
    const stop = new AbortController();
    listenForPause(window, () => mayPause({ started: started(), host, shows: (selector) => document.querySelector(selector) !== null }), () => open(autosave), stop.signal);
    return () => { stop.abort(); pauseMenu.set(undefined); };
  }, [host, started, autosave]);
  return view ? <Sheet {...rest} /> : null;
}

export function PauseButton({ host, autosave, started }: Pick<Props, "host" | "autosave" | "started">) {
  const press = useCallback(() => { if (started() && !host.held) open(autosave); }, [started, host, autosave]);
  return (
    <button type="button" className="brass-button toolbar__button" data-testid="pause-button" aria-label="Pause" aria-haspopup="dialog" title="Pause (Esc)" onClick={press}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path className="solid" d="M6.8 5.2h3v13.6h-3zM14.2 5.2h3v13.6h-3z" /></svg>
    </button>
  );
}
