// Bewegungen als Knöpfe, darunter Abspielen, Zeitleiste und Tempo.
import { useEffect, useRef } from "react";
import { TEMPO, type View } from "../address.ts";
import { bodyFor, chooseClip, clipName } from "../roster.ts";
import type { Show } from "../show.ts";
import { Choice } from "./Choice.tsx";

type Props = { show: Show; view: View; change(part: Partial<View>): void };
const seconds = (v: number) => `${v.toFixed(2).replace(".", ",")} s`;

/** Schreibt die laufende Zeit je Bild an React vorbei. */
function useTimeline(show: Show, change: Props["change"]) {
  const bar = useRef<HTMLInputElement>(null), text = useRef<HTMLOutputElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => show.onFrame(() => {
    const { time, duration, paused } = show.hero.clock;
    if (bar.current && document.activeElement !== bar.current) bar.current.value = String(time / duration);
    if (bar.current) bar.current.style.setProperty("--done", `${(time / duration) * 100}%`);
    if (text.current) text.current.textContent = `${seconds(time)} von ${seconds(duration)}`;
    if (button.current) button.current.textContent = paused ? "Abspielen" : "Pause";
  }), [show, change]);
  return { bar, text, button };
}

function Transport({ show, view, change }: Props) {
  const { bar, text, button } = useTimeline(show, change), { clock } = show.hero;
  const toggle = () => { if (!clock.paused) change({ hold: clock.time }); else if (view.hold === undefined) show.hero.replay(view); else change({ hold: undefined }); };
  const step = (by: number) => { clock.step(by); change({ hold: clock.time }); };
  return (
    <div className="transport">
      <div className="row">
        <button type="button" title="Ein Bild zurück" aria-label="Ein Bild zurück" onClick={() => step(-1)}>−1</button>
        <button type="button" className="main" ref={button} onClick={toggle} data-testid="abspielen">Pause</button>
        <button type="button" title="Ein Bild vor" aria-label="Ein Bild vor" onClick={() => step(1)}>+1</button>
        <output ref={text} />
      </div>
      <input type="range" ref={bar} min={0} max={1} step={0.001} defaultValue={0} aria-label="Stelle in der Bewegung" data-testid="zeitleiste"
        onInput={(e) => change({ hold: Number(e.currentTarget.value) * clock.duration })} onPointerUp={(e) => e.currentTarget.blur()} />
      <label className="slider">Tempo <input type="range" min={TEMPO.min} max={TEMPO.max} step={0.1} value={view.tempo} onChange={(e) => change({ tempo: Number(e.target.value) })} /><output>{String(view.tempo).replace(".", ",")}×</output></label>
      <Choice label="Wiederholen" value={view.loop ? "1" : "0"} options={[["1", "Schleife"], ["0", "Einmal"]]} onPick={(v) => change({ loop: v === "1", hold: undefined })} />
    </div>
  );
}

/** `figure`: Schlüssel der gewählten Figur */
export function Clips({ show, figure, view, change }: Props & { figure: string }) {
  const { clips } = bodyFor(show, figure), shown = chooseClip(clips.map((c) => c.name), view.clip);
  const pick = (clip: string) => { if (clip === shown && view.hold === undefined && !view.walk) show.hero.replay(view); else change({ clip, hold: undefined, walk: false }); };
  return (
    <section>
      <h2>Bewegung</h2>
      <div className="clips">
        {clips.map((c) => <button type="button" key={c.name} aria-pressed={!view.walk && c.name === shown} onClick={() => pick(c.name)} data-clip={c.name}><span>{clipName(c.name)}</span><small>{seconds(c.seconds)}</small></button>)}
        <button type="button" className="wide" aria-pressed={view.walk} onClick={() => change({ walk: !view.walk, hold: undefined })} data-testid="laufen"><span>Durch den Raum laufen</span></button>
      </div>
      {view.walk ? <p className="hint">Klick auf den Boden, dann läuft die Figur dorthin wie im Spiel.</p> : <Transport show={show} view={view} change={change} />}
    </section>
  );
}
