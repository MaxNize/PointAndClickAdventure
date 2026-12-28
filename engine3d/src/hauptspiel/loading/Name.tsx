// Der Name steht auf der Ladelinie. Wo sie hinreicht, leuchtet sein Buchstabe auf: von der Mitte nach außen, der letzte kurz vor dem Ende.
// Jeder Buchstabe ist ein eigenes Element, denn nur so blendet der Browser ihn auf, ohne neu zu zeichnen.
import { Wordmark } from "../brand/Wordmark.tsx";
import { WORDMARK } from "../brand/wordmark.ts";
import type { Occasion } from "./occasion.ts";
import { litFrom } from "./reach.ts";

const { width, height, letters } = WORDMARK;
/** Die runden Buchstaben ragen über ihr Maß hinaus. */
const PAD = 12;
/** Derselbe Name in Gold, von der Linie her beleuchtet. Er liegt unter der hellen Schrift und kommt hervor, wenn der Horizont aufgeht. */
const Gold = () => (
  <svg className="load__gold" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
    <linearGradient id="load-gold" x2="0" y2="1"><stop stopColor="#b86a2c" /><stop offset="0.55" stopColor="#e9a04a" /><stop offset="1" stopColor="#ffd98f" /></linearGradient>
    <path fill="url(#load-gold)" d={letters.map((l) => l.d).join("")} />
  </svg>
);

export const Name = ({ progress }: { progress: number }) => (
  <div className="load__name" aria-hidden="true">
    <Wordmark className="load__shade" quiet /><Wordmark className="load__stone" quiet /><Gold />
    <div className="load__bright">{letters.map(({ from, to, d }, i) => (
      <svg key={i} className="load__letter" viewBox={`${from - PAD} 0 ${to - from + 2 * PAD} ${height}`} data-lit={progress >= litFrom((from + to) / 2 / width) || undefined} style={{ left: `${((from - PAD) / width) * 100}%`, width: `${((to - from + 2 * PAD) / width) * 100}%` }} aria-hidden="true"><path fill="currentColor" d={d} /></svg>
    ))}</div>
  </div>
);

/** Karte eines Kapitels, gleich der im Abschied des Prologs (ui/sceneText.css) */
export const ChapterCard = ({ name, below }: NonNullable<Occasion["chapter"]>) => <header className="load__card"><h2>{name}</h2><p>{below}</p></header>;
