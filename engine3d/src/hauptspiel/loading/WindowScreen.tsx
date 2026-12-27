// Richtung 2, „Fünf Fenster“: eine dunkle Wand, davor ein spiegelnder Boden. Seine Kante ist die Ladelinie. Wo sie hinreicht, wird es
// hinter einem Fenster hell, erst in der Mitte, dann nach außen. Hinter jedem Fenster liegt ein Raum des Spiels.
import type { CSSProperties } from "react";
import { Tracery } from "./Tracery.tsx";
import { Caption, Foot, LoadLine, type LoadingProps, useBeat, useGate } from "./parts.tsx";
import { type Picture, ROW } from "./pictures.ts";
import "./window.css";

/** Je Abstand von der Mitte: Ladestand, bei dem das Licht beginnt und voll ist */
const LIGHT = [[0, 0.3], [0.28, 0.66], [0.62, 0.97]] as const;
/** Im Kapitelwechsel steht ein einziges Fenster offen, die anderen bleiben Nacht. */
const DARK = 0.12;

function level(place: number, share: number, single: boolean): number {
  const [from, to] = LIGHT[place]!, open = Math.min(1, Math.max(0, (share - from) / (to - from)));
  return single && place > 0 ? open * DARK : open;
}

type PaneProps = { picture: Picture; place: number; light: number };
const vars = ({ picture, light }: PaneProps) => ({ "--light": light, "--glow": picture.glow, "--crop": `${picture.crop * 100}%` }) as CSSProperties;

const Pane = (props: PaneProps) => (
  <div className="pane" data-place={props.place} style={vars(props)}>
    <span className="pane__halo" />
    <div className="pane__glass"><img className="pane__dark" src={props.picture.dark} alt="" /><img className="pane__lit" src={props.picture.lit} alt="" /></div>
    <Tracery />
  </div>
);
/** Spiegelbild im Boden, ohne eigene Bewegung */
const Mirror = (props: PaneProps) => <div className="pane" data-place={props.place} style={vars(props)}><div className="pane__glass"><img className="pane__lit" src={props.picture.lit} alt="" /></div></div>;

export function WindowScreen({ gate, occasion, title }: LoadingProps) {
  const view = useGate(gate), single = occasion.name !== undefined, middle = Math.floor(ROW.length / 2), { light } = useBeat(view.progress, 1);
  if (view.phase === "gone") return null;
  const row = ROW.map((p, i) => ({ picture: single && i === middle ? occasion.pictures[0]! : p, place: Math.abs(i - middle), light: level(Math.abs(i - middle), i === middle ? light : view.progress, single) }));
  return (
    <section className="load window" data-testid="title" data-phase={view.phase} data-single={single || undefined} style={{ "--share": view.progress } as CSSProperties} aria-label={title}>
      <div className="window__hall" aria-hidden="true">
        <div className="window__wall" />
        <div className="window__row">{row.map((p, i) => <Pane key={i} {...p} />)}</div>
        <div className="window__floor"><div className="window__mirror">{row.map((p, i) => <Mirror key={i} {...p} />)}</div></div>
      </div>
      <LoadLine {...view} />
      <Caption occasion={occasion} title={title} />
      <Foot gate={gate} view={view} />
    </section>
  );
}
