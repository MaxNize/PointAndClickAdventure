// Was beide Richtungen des Ladebildschirms teilen: die Linie, die Schrift und die Knöpfe am Ende.
import { useEffect, useState, useSyncExternalStore } from "react";
import { graphicsMenu } from "../../ui/grafik/open.ts";
import type { TitleGate, TitleView } from "../../ui/title/gate.ts";
import { type Beat, beatAt, lightAt } from "./pace.ts";
import type { Occasion } from "./pictures.ts";
import "./loading.css";

export type LoadingProps = { gate: TitleGate; occasion: Occasion; /** Name des Spiels, bis der gezeichnete Schriftzug da ist */ title: string };

export const useGate = (gate: TitleGate): TitleView => useSyncExternalStore(gate.subscribe, () => gate.view);

/** Zählt die Räume weiter und sagt, wie hell es ist. Alles Sichtbare sind Übergänge in CSS, die auch laufen, solange die Welt den Hauptfaden belegt. */
export function useBeat(progress: number, rooms: number): Beat & { light: number } {
  const [beat, setBeat] = useState<Beat>({ turn: 0, closing: false }), [dawn, setDawn] = useState(0), [start] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => {
      const t = (performance.now() - start) / 1000;
      setBeat((b) => beatAt(b, t, progress, rooms));
      setDawn(lightAt(t, 0));
    }, 200);
    return () => clearInterval(timer);
  }, [progress, rooms, start]);
  return { ...beat, light: Math.max(dawn, progress) };
}

/** Die Linie aus Licht, ihre Länge ist der Ladestand. Sie wächst über `transform`, ihre volle Breite ist die der Eröffnung. */
export function LoadLine({ phase, progress, text }: TitleView) {
  const percent = Math.round(progress * 100), bar = { role: "progressbar", "aria-label": text, "aria-valuenow": percent, "aria-valuemin": 0, "aria-valuemax": 100 };
  return <div className="load__line" {...(phase === "loading" && bar)}><i /><b /></div>;
}

export function Caption({ occasion, title }: Pick<LoadingProps, "occasion" | "title">) {
  return (
    <header className="load__caption">
      <h1 className="load__name">{occasion.name ?? title}</h1>
      {occasion.below && <p className="load__below">{occasion.below}</p>}
    </header>
  );
}

/** Störung, Hinweis und bis zum Hauptmenü die Knöpfe von heute */
export function Foot({ gate, view: { phase, text, note } }: { gate: TitleGate; view: TitleView }) {
  if (phase === "failed") return <div className="load__failed" role="alert"><strong>Es bleibt dunkel.</strong><p>Das Spiel startet nicht: {text}</p></div>;
  return (
    <>
      <nav className="load__menu" data-shown={phase === "ready" || undefined}>
        {phase !== "loading" && <button type="button" autoFocus data-testid="title-enter" disabled={phase !== "ready"} onClick={() => gate.enter()}>Beginnen</button>}
        {phase === "ready" && <button type="button" className="load__more" data-testid="title-graphics" title="Grafik (G)" onClick={() => graphicsMenu.set(true)}>Grafik</button>}
      </nav>
      {note && <p className="load__note">{note}</p>}
    </>
  );
}
