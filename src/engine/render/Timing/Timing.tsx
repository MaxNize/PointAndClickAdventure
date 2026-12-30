// Bedienung eines Zeitspiels (FA-E-63, FA-E-64, FA-E-66) und der Weg in die ruhige Fassung (FA-E-85). Zeigt der Raum selbst nichts dazu, kommt
// die schlichte Ansicht darüber: ein Ring, der auf dem Schlag voll ist, ein Satz oder die Hitze als Balken, dazu die Fehler als Punkte.
// Gewertet wird nur im Kern.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type { Command } from "../../core/runtime/commands.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import type { CallTiming, Timing as TimingDef } from "../../core/schema/index.ts";
import type { OpenTiming } from "../../core/timing/types.ts";
import { Brew, flash, HeatBar, placeHeat } from "./Brew.tsx";
import { dropOf, flameOf, trayOf } from "./brewing.ts";
import { bindTimingInput } from "./input.ts";
import { ringOf, wordsOf } from "./look.ts";
import { PressButton } from "./PressButton.tsx";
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

/** Was die Leiste beim Brauen zeigt. Den Stand je Bild nur einmal lesen, jeder Zugriff rechnet. */
const brewOf = (runtime: Runtime, def: TimingDef, { heat }: OpenTiming) => (def.kind === "heat" && heat ? { heat, tray: trayOf(runtime, def, heat) } : undefined);

type Brewing = NonNullable<ReturnType<typeof brewOf>>;

/** Der Kern ändert seinen Stand an Ort und Stelle. Je Bild wird nachgesehen, gezeichnet nur bei einem Wechsel, Ring und Balken ohne React. */
function useLook(runtime: Runtime, def: TimingDef, timing: OpenTiming) {
  const gauge = useRef<HTMLDivElement>(null), [, setSeen] = useState("");
  useEffect(() => {
    let frame = 0;
    const look = () => {
      const brew = brewOf(runtime, def, timing);
      setSeen(JSON.stringify([timing.phase, timing.faults, timing.easy, wordsOf(def, timing, brew?.heat), brew && [brew.heat.flame, brew.heat.calm, brew.tray]]));
      if (gauge.current && brew) placeHeat(gauge.current, brew.heat);
      else gauge.current?.style.setProperty("--full", timing.phase === "play" ? ringOf(timing).toFixed(3) : "0");
      frame = requestAnimationFrame(look);
    };
    look();
    return () => cancelAnimationFrame(frame);
  }, [runtime, def, timing]);
  return gauge;
}

/** Was ein Druck auslöst. Fiel er in eine Unterbrechung oder bewirkt er gerade nichts, geht kein Befehl an den Kern. */
function useActs({ runtime, after, timing, def }: Props & { timing: OpenTiming; def: TimingDef }, panel: RefObject<HTMLDivElement | null>) {
  const latest = useRef(after);
  latest.current = after;
  return useMemo(() => {
    const at = (stamp: number, command: (after: number) => Command | undefined, knob = "") => {
      const ms = latest.current(stamp), to = ms === undefined ? undefined : command(ms);
      if (!to) return;
      if (knob) flash(panel.current, knob);
      runtime.dispatch(to);
    };
    const shout = (index: number, ms: number): Command | undefined => {
      const to = def.kind === "call" && timing.phase === "play" ? def.calls[index] : undefined;
      return to && { type: "call", call: to.id, after: ms };
    };
    return {
      hit: (stamp: number) => at(stamp, (ms) => ({ type: "hit", after: ms })),
      call(index: number, stamp: number) {
        if (def.kind === "heat") at(stamp, () => dropOf(runtime, def, index), `[data-call="${def.tray[index]?.item}"]`);
        else at(stamp, (ms) => shout(index, ms));
      },
      fire: (by: 1 | -1, stamp: number) => at(stamp, () => flameOf(runtime, by), `[data-fire="${by}"]`),
    };
  }, [runtime, def, timing, panel]);
}

function Panel(props: Props & { timing: OpenTiming; def: TimingDef }) {
  const { runtime, drawn, timing, def } = props, resting = timing.phase !== "play", brew = brewOf(runtime, def, timing);
  const box = useRef<HTMLDivElement>(null), gauge = useLook(runtime, def, timing), acts = useActs(props, box);
  useEffect(() => bindTimingInput({ open: () => runtime.state.timing, panel: () => box.current, ...acts }), [runtime, acts]);
  // Was jetzt nichts bewirkt, verschwindet, solange das Spiel offen ist (timing.css).
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    dataset.timing = "";
    return () => { delete dataset.timing; };
  }, []);

  return (
    <div ref={box} className="timing" data-testid="timing" data-timing={def.id} data-phase={timing.phase} role="group" aria-label="Zeitspiel">
      <Look {...{ def, timing, brew, gauge }} unseen={drawn?.(def.id) ?? false} />
      {def.kind === "call" && <Calls calls={def.calls} resting={resting} call={acts.call} />}
      {brew && <Brew {...brew} resting={resting} drop={acts.call} fire={acts.fire} />}
      <Ways runtime={runtime} resting={resting} easy={timing.easy} brew={brew} />
    </div>
  );
}

type LookProps = { def: TimingDef; timing: OpenTiming; brew: Brewing | undefined; gauge: RefObject<HTMLDivElement | null>; /** Der Raum zeigt es selbst, der Satz bleibt für Vorleser. */ unseen: boolean };
const Look = ({ def, timing, brew, gauge, unseen }: LookProps) => (
  <div className="timing__look" data-unseen={unseen || undefined}>
    {def.kind === "beat" && <div ref={gauge} className="timing__ring" aria-hidden="true" />}
    {brew && <HeatBar bar={gauge} />}
    <p role="status" data-wrong={(timing.phase === "play" && timing.call?.wrong) || undefined}>{wordsOf(def, timing, brew?.heat)}</p>
    <Faults now={timing.faults} most={def.foam} />
  </div>
);

/** Die Wege hinaus: beim Brauen zurücktreten, sonst nur ohne Zeitdruck weiter */
const Ways = ({ runtime, resting, easy, brew }: { runtime: Runtime; resting: boolean; easy: boolean; brew: Brewing | undefined }) => (
  <div className="timing__ways">
    {brew && <button type="button" aria-disabled={resting || undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => void runtime.dispatch({ type: "leaveTiming" })}>Zurücktreten</button>}
    <button type="button" className="timing__calm" data-gone={brew?.heat.calm || undefined} data-bright={easy || undefined} onClick={() => void runtime.dispatch({ type: "calmTiming" })}>Ohne Zeitdruck</button>
  </div>
);

const Faults = ({ now, most }: { now: number; most: number }) => (
  <span className="timing__faults" role="img" aria-label={`${now} von ${most} Fehlern`}>
    {Array.from({ length: most }, (_, i) => <i key={i} data-on={i < now || undefined} />)}
  </span>
);

const Calls = ({ calls, resting, call }: { calls: CallTiming["calls"]; /** Gerade läuft eine Liste, ein Ruf zählt nicht. */ resting: boolean; call(index: number, stamp: number): void }) => (
  <div className="timing__calls" role="group" aria-label="Rufe">
    {calls.map(({ id, text }, i) => <PressButton key={id} sign={i + 1} data-call={id} resting={resting} press={(stamp) => call(i, stamp)}>{text}</PressButton>)}
  </div>
);
