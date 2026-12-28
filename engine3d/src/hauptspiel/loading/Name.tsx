// Der Name steht auf der Ladelinie. Wo sie hinreicht, leuchtet sein Buchstabe auf: von der Mitte nach außen, der letzte kurz vor dem Ende.
// Jeder Buchstabe ist ein eigenes Element, denn nur so blendet der Browser ihn auf, ohne neu zu zeichnen.
import { NAME, Wordmark } from "../brand/Wordmark.tsx";
import { WORDMARK } from "../brand/wordmark.ts";
import type { Occasion } from "./occasion.ts";
import { litFrom } from "./reach.ts";

const { width, height, letters } = WORDMARK;
/** Die runden Buchstaben ragen über ihr Maß hinaus. */
const PAD = 12;

export const Name = ({ progress }: { progress: number }) => (
  <h1 className="load__name" aria-label={NAME}>
    <Wordmark className="load__shade" quiet /><Wordmark className="load__stone" quiet />
    {letters.map(({ from, to, d }, i) => (
      <svg key={i} className="load__letter" viewBox={`${from - PAD} 0 ${to - from + 2 * PAD} ${height}`} data-lit={progress >= litFrom((from + to) / 2 / width) || undefined} style={{ left: `${((from - PAD) / width) * 100}%`, width: `${((to - from + 2 * PAD) / width) * 100}%` }} aria-hidden="true"><path fill="currentColor" d={d} /></svg>
    ))}
  </h1>
);

/** Karte eines Kapitels, gleich der im Abschied des Prologs (ui/sceneText.css) */
export const ChapterCard = ({ name, below }: NonNullable<Occasion["chapter"]>) => <header className="load__card"><h1>{name}</h1><p>{below}</p></header>;
