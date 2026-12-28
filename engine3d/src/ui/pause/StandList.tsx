// Die Spielstände als Liste: zum Laden alle, zum Speichern die drei Plätze.
import { isLoadable, type Stand } from "../../app/saving/shelf.ts";
import { playedOf, whenOf } from "./words.ts";

/** `any`: Auch leere und unlesbare lassen sich wählen, nämlich zum Überschreiben. */
type Props = { stands: readonly Stand[]; any?: boolean; onPick(stand: Stand): void };

function About({ about, problem }: Stand) {
  if (!about && !problem) return <em>leer</em>;
  return <><span>{about?.where}{problem && <small>{problem}</small>}</span>{about && <span className="stand__when">{whenOf(about.savedAt)}<small>{playedOf(about.playedMs)}</small></span>}</>;
}
export const StandList = ({ stands, any = false, onPick }: Props) => (
  <ul className="stands">
    {stands.map((stand) => (
      <li key={stand.slot}>
        <button type="button" className="stand" data-key={stand.slot} data-testid={`stand-${stand.slot}`} disabled={!any && !isLoadable(stand)} onClick={() => onPick(stand)}>
          <b>{stand.name}</b><About {...stand} />
        </button>
      </li>
    ))}
  </ul>
);
