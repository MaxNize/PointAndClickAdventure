// Normale und feine Fassung der gewählten Figur: umschalten, dazu je Fassung Dreiecke und Grenze.
import { limitFor, type Detail } from "../../../assets-src/kit/figur/limits.ts";
import type { View } from "../address.ts";
import type { Versions as Loaded } from "../hero.ts";
import type { Entry } from "../roster.ts";

type Props = { entry: Entry; loaded: Loaded | undefined; view: View; change(part: Partial<View>): void };
const NAMES: Record<Detail, string> = { normal: "Normal", fein: "Fein" };
const number = (n: number) => n.toLocaleString("de-DE");

/** Dreiecke und was die Rolle der Figur erlaubt. Warum eine Fassung fehlt, steht an derselben Stelle. */
function Size({ detail, entry, loaded }: Pick<Props, "entry" | "loaded"> & { detail: Detail }) {
  const body = detail === "fein" ? loaded?.fine : loaded?.normal, most = limitFor(entry.spec.role, detail);
  if (!body) return <small>{detail === "fein" && !entry.fine ? "gibt es für diese Figur nicht" : "ließ sich nicht laden"}</small>;
  return <><small>{number(body.triangles)} Dreiecke</small><small className={body.triangles > most ? "over" : undefined}>{body.triangles > most ? "zu viele, " : ""}höchstens {number(most)}</small></>;
}

export function Versions({ entry, loaded, view, change }: Props) {
  const shown: Detail = view.detail === "fein" && loaded?.fine ? "fein" : "normal";
  return (
    <>
      <div className="versions" role="group" aria-label="Fassung">
        {(["normal", "fein"] as const).map((detail) => (
          <button type="button" key={detail} aria-pressed={detail === shown} disabled={detail === "fein" && !loaded?.fine} onClick={() => change({ detail })} data-modell={detail}>
            <span>{NAMES[detail]}</span><Size detail={detail} entry={entry} loaded={loaded} />
          </button>
        ))}
      </div>
      {loaded?.fine && <p className="hint">Beim Umschalten bleibt alles andere stehen. Am besten vergleichst du in der Pause und nah dran.</p>}
    </>
  );
}
