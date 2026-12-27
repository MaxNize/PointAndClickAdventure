// Richtung 1, „Die Kante“: Ein Raum füllt das Bild, und seine Kante zwischen Wand und Boden ist die Ladelinie. Aus ihr heraus geht das
// Licht auf. Dauert es länger, zieht es sich auf die Linie zurück, und aus derselben Linie öffnet sich der nächste Raum.
import type { CSSProperties } from "react";
import { Caption, Foot, LoadLine, type LoadingProps, useBeat, useGate } from "./parts.tsx";
import type { Picture } from "./pictures.ts";
import "./edge.css";

function Room({ picture, shown }: { picture: Picture; shown: boolean }) {
  return (
    <figure className="edge__room" data-shown={shown || undefined} aria-hidden="true">
      <div className="edge__far"><img src={picture.dark} alt="" /><img className="edge__first" src={picture.lit} alt="" /><img className="edge__lit" src={picture.lit} alt="" /></div>
      {picture.front && <img className="edge__front" src={picture.front} alt="" />}
    </figure>
  );
}

/** Staub im Licht, von Hand gesetzt: Ort in Prozent, Größe, Dauer und Beginn (s) */
const DUST = [[22, 58, 3, 17, 0], [31, 40, 2, 23, -8], [38, 66, 2, 19, -3], [44, 30, 3, 27, -14], [52, 52, 2, 21, -6], [57, 69, 4, 18, -11], [63, 37, 2, 25, -2], [69, 60, 3, 22, -17], [76, 47, 2, 20, -9], [83, 63, 3, 26, -5]] as const;
const Dust = () => <div className="edge__dust" aria-hidden="true">{DUST.map(([x, y, size, sec, from]) => <i key={x} style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationDuration: `${sec}s`, animationDelay: `${from}s` }} />)}</div>;

export function EdgeScreen({ gate, occasion, title }: LoadingProps) {
  const view = useGate(gate), { pictures } = occasion, { turn, closing, light } = useBeat(view.progress, pictures.length);
  if (view.phase === "gone") return null;
  // Der nächste Raum steht schon im Dokument, damit er entziffert ist, bevor er dran ist.
  const rooms = pictures.length > 1 ? [turn, turn + 1] : [turn];
  return (
    <section className="load edge" data-testid="title" data-phase={view.phase} data-closing={closing || undefined} style={{ "--share": view.progress, "--light": light } as CSSProperties} aria-label={title}>
      {rooms.map((n) => <Room key={n} picture={pictures[n % pictures.length]!} shown={n === turn} />)}
      <Dust />
      <div className="edge__veil" /><div className="edge__slit" />
      <div className="edge__ground" />
      <LoadLine {...view} />
      <Caption occasion={occasion} title={title} />
      <Foot gate={gate} view={view} />
    </section>
  );
}
