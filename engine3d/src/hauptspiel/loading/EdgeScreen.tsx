// Ladebildschirm „Die Kante“: Ein Raum füllt das Bild, und seine Kante zwischen Wand und Boden ist die Ladelinie. Aus ihr heraus geht das
// Licht auf. Dauert es länger, zieht es sich auf die Linie zurück, und aus derselben Linie öffnet sich der nächste Raum. Bewegt werden nur
// `transform` und `opacity`: Das rechnet der Browser neben dem Hauptfaden, den das Laden der Welt oft lange belegt.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Occasion, Picture } from "./occasion.ts";
import { type Beat, beatAt, DAWN, lightAt, type Stage } from "./pace.ts";
import "./edge.css";

/** `onArrive`: Alle Bilder des Raums sind da und entziffert. Fehlt eines, kommt er trotzdem, dann bleibt es dort dunkel. */
function Room({ picture, shown, onArrive }: { picture: Picture; shown: boolean; onArrive(): void }) {
  const root = useRef<HTMLElement>(null), tell = useRef(onArrive), [here, setHere] = useState(false);
  useEffect(() => {
    let left = false;
    void Promise.allSettled([...root.current!.querySelectorAll("img")].map((i) => i.decode())).then(() => { if (!left) { setHere(true); tell.current(); } });
    return () => { left = true; };
  }, []);
  return (
    <figure ref={root} className="edge__room" data-shown={(shown && here) || undefined}>
      <div className="edge__far"><img src={picture.dark} alt="" /><img className="edge__first" src={picture.lit} alt="" /><img className="edge__lit" src={picture.lit} alt="" /></div>
      {picture.front && <img className="edge__front" src={picture.front} alt="" />}
    </figure>
  );
}

/** Staub im Licht, von Hand gesetzt: Ort in Prozent, Größe, Dauer und Beginn (s) */
const DUST = [[22, 58, 3, 17, 0], [31, 40, 2, 23, -8], [38, 66, 2, 19, -3], [44, 30, 3, 27, -14], [52, 52, 2, 21, -6], [57, 69, 4, 18, -11], [63, 37, 2, 25, -2], [69, 60, 3, 22, -17], [76, 47, 2, 20, -9], [83, 63, 3, 26, -5]] as const;
const Dust = () => <div className="edge__dust">{DUST.map(([x, y, size, sec, from]) => <i key={x} style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationDuration: `${sec}s`, animationDelay: `${from}s` }} />)}</div>;

/** Zählt die Räume weiter, ab dem ersten Bild und nur, solange geladen wird */
function useBeat(since: number | undefined, progress: number, rooms: number): Beat {
  const [beat, setBeat] = useState<Beat>({ turn: 0, closing: false, next: false });
  useEffect(() => {
    if (since === undefined || progress >= 1) return;
    const timer = setInterval(() => setBeat((b) => beatAt(b, (performance.now() - since) / 1000, progress, rooms)), 200);
    return () => clearInterval(timer);
  }, [since, progress, rooms]);
  return beat;
}

type Props = { occasion: Occasion; progress: number; stage: Stage; /** Störung: Es bleibt dunkel */ broken: boolean };
/** Nur Schmuck: Name, Linie und Ladestand stehen im Titel darüber (title/Title.tsx). */
export function EdgeScreen({ occasion: { pictures }, progress, stage, broken }: Props) {
  const [since, setSince] = useState<number>(), { turn, closing, next } = useBeat(since, progress, pictures.length), light = lightAt(since !== undefined, progress);
  // Der nächste Raum steht schon vorher im Dokument, damit er entziffert ist, bevor er dran ist.
  const rooms = next ? [turn, turn + 1] : [turn], dark = closing || broken || stage !== "room";
  return (
    <div className="edge" data-dark={dark || undefined} data-dawn={light <= DAWN || undefined} data-leaving={stage === "fading" || undefined} style={{ "--light": light } as CSSProperties} aria-hidden="true">
      {rooms.map((n) => <Room key={n} picture={pictures[n % pictures.length]!} shown={n === turn} onArrive={() => setSince((s) => s ?? performance.now())} />)}
      <Dust />
      <div className="edge__veil" /><div className="edge__slit" /><div className="edge__ground" />
    </div>
  );
}
