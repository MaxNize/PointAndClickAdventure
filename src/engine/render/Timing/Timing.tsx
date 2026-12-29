// Bedienung eines Zeitspiels (FA-E-63, FA-E-64) und der Weg in die ruhige Fassung (FA-E-85). Zeigt der Raum selbst nichts dazu, kommt die
// schlichte Ansicht darüber: ein Ring, der auf dem Schlag voll ist, oder ein Satz, dazu die Fehler als Punkte. Gewertet wird nur im Kern.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import type { Runtime } from "../../core/runtime/runtime.ts";
import type { CallTiming, Timing as TimingDef } from "../../core/schema/index.ts";
import type { OpenTiming } from "../../core/timing/types.ts";
import { bindTimingInput } from "./input.ts";
import { ringOf, wordsOf } from "./look.ts";
import "./timing.css";

type Props = {
  runtime: Runtime;
  /** `event.timeStamp` → `after` (pace.ts), `undefined`: zählt nicht */ after(stamp: number): number | undefined;
  /** Zeigt der Raum dieses Zeitspiel selbst? Vorgabe nein */ drawn?: ((timing: string) => boolean) | undefined;
};

/** Ohne Laufzeit (Startraum nie betretbar, NF-V-04) gibt es kein Zeitspiel. */
export function Timing({ runtime, ...rest }: Omit<Props, "runtime"> & { runtime?: Runtime | undefined }) {
  return runtime ? <Watcher runtime={runtime} {...rest} /> : null;
}

function Watcher(props: Props) {
  const { events, state, content } = props.runtime;
  const subscribe = useCallback((onChange: () => void) => {
    const offs = (["timingOpened", "timingClosed"] as const).map((type) => events.on(type, onChange));
    return () => offs.forEach((off) => off());
  }, [events]);
  const timing = useSyncExternalStore(subscribe, () => state.timing), def = timing && content.timings.get(timing.timing)?.def;
  return timing && def ? <Panel key={timing.timing} {...props} timing={timing} def={def} /> : null;
}

/** Der Kern ändert seinen Stand an Ort und Stelle. Je Bild wird nachgesehen, gezeichnet nur bei einem Wechsel, der Ring ohne React. */
function useLook(def: TimingDef, timing: OpenTiming) {
  const ring = useRef<HTMLDivElement>(null), [, setSeen] = useState("");
  useEffect(() => {
    let frame = 0;
    const look = () => {
      setSeen([timing.phase, timing.faults, timing.easy, wordsOf(def, timing)].join("|"));
      ring.current?.style.setProperty("--full", timing.phase === "play" ? ringOf(timing).toFixed(3) : "0");
      frame = requestAnimationFrame(look);
    };
    look();
    return () => cancelAnimationFrame(frame);
  }, [def, timing]);
  return ring;
}

function Panel({ runtime, after, drawn, timing, def }: Props & { timing: OpenTiming; def: TimingDef }) {
  const box = useRef<HTMLDivElement>(null), ring = useLook(def, timing), calls = def.kind === "call" ? def.calls : [];
  const latest = useRef(after);
  latest.current = after;
  const call = useCallback((index: number, stamp: number) => {
    const to = def.kind === "call" ? def.calls[index] : undefined, ms = latest.current(stamp);
    if (to && ms !== undefined && timing.phase === "play") runtime.dispatch({ type: "call", call: to.id, after: ms });
  }, [runtime, def, timing]);
  useEffect(() => bindTimingInput({
    open: () => runtime.state.timing, panel: () => box.current, call,
    hit(stamp) { const ms = latest.current(stamp); if (ms !== undefined) runtime.dispatch({ type: "hit", after: ms }); },
  }), [runtime, def, call]);
  // Was jetzt nichts bewirkt, verschwindet, solange das Spiel offen ist (timing.css).
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    dataset.timing = "";
    return () => { delete dataset.timing; };
  }, []);

  return (
    <div ref={box} className="timing" data-testid="timing" data-timing={def.id} data-phase={timing.phase} role="group" aria-label="Zeitspiel">
      <div className="timing__look" data-unseen={drawn?.(def.id) || undefined}>
        {def.kind === "beat" && <div ref={ring} className="timing__ring" aria-hidden="true" />}
        <p role="status" data-wrong={(timing.phase === "play" && timing.call?.wrong) || undefined}>{wordsOf(def, timing)}</p>
        <Faults now={timing.faults} most={def.foam} />
      </div>
      {calls.length > 0 && <Calls calls={calls} resting={timing.phase !== "play"} call={call} />}
      <button type="button" className="timing__calm" data-bright={timing.easy || undefined} onClick={() => void runtime.dispatch({ type: "calmTiming" })}>Ohne Zeitdruck</button>
    </div>
  );
}

const Faults = ({ now, most }: { now: number; most: number }) => (
  <span className="timing__faults" role="img" aria-label={`${now} von ${most} Fehlern`}>
    {Array.from({ length: most }, (_, i) => <i key={i} data-on={i < now || undefined} />)}
  </span>
);

function Calls({ calls, resting, call }: { calls: CallTiming["calls"]; /** Gerade läuft eine Liste, ein Ruf zählt nicht. */ resting: boolean; call(index: number, stamp: number): void }) {
  const down = (index: number) => (e: PointerEvent) => { if (e.button === 0) call(index, e.timeStamp); };
  return (
    <div className="timing__calls" role="group" aria-label="Rufe">
      {calls.map(({ id, text }, i) => (
        // Der Klick zählt nur ohne Zeiger, etwa aus einem Vorleseprogramm. Nach einem Mausklick bliebe sonst der Rahmen stehen und sähe wie ein Tipp aus.
        <button key={id} type="button" data-call={id} aria-disabled={resting || undefined} onPointerDown={down(i)} onMouseDown={(e) => e.preventDefault()} onClick={(e) => { if (e.detail === 0) call(i, e.timeStamp); }}>
          <kbd aria-hidden="true">{i + 1}</kbd>{text}
        </button>
      ))}
    </div>
  );
}
