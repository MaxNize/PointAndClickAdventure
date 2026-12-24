// Titel beim Start: das verschlossene Kabinett mit Schild. Ladestand, „Eintreten“ und Störung stehen auf dem Schild.
import { useSyncExternalStore, type CSSProperties } from "react";
import type { TitleProps } from "../../world/gameExtras.ts";
import { graphicsMenu } from "../grafik/open.ts";
import { CabinetDoor } from "./CabinetDoor.tsx";
import { PlayerChoice } from "./PlayerChoice.tsx";
import "./title.css";

const Tagline = ({ text }: { text: string | undefined }) => (text ? <p className="title__rooms">{text}</p> : null);

export function Title({ gate, title, tagline, player, faces }: TitleProps) {
  const { phase, progress, text, note, opening } = useSyncExternalStore(gate.subscribe, () => gate.view);
  if (phase === "gone") return null;
  const failed = phase === "failed", percent = Math.round(progress * 100);
  const [first, ...rest] = title.split(/ (?=der )/);
  return (
    <section className="title" data-testid="title" data-phase={phase} data-opening={opening} style={{ "--light": failed ? 0 : progress } as CSSProperties} aria-label={title}>
      <div className="title__doors"><CabinetDoor side="left" /><CabinetDoor side="right" /></div>
      <div className="title__sign">
        <span className="title__chain" /><span className="title__chain" />
        <div className="title__plate">
          <h1><span>{first}</span> {rest.length > 0 && <span>{rest.join(" ")}</span>}</h1>
          <Tagline text={tagline} />
          <PlayerChoice faces={faces} player={player} phase={phase} />
          <div className="title__foot">
            {phase === "loading" && (
              <div className="title__load" role="progressbar" aria-label={text} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span className="title__bar" /><span>{text} …</span></div>
            )}
            {(phase === "ready" || phase === "opening") && <button type="button" autoFocus data-testid="title-enter" disabled={phase === "opening"} onClick={() => gate.enter()}>Eintreten</button>}
            {phase === "ready" && <button type="button" className="title__more" data-testid="title-graphics" title="Grafik (G)" onClick={() => graphicsMenu.set(true)}>Grafik</button>}
            {failed && <div className="title__failed" role="alert"><strong>Heute geschlossen</strong><p>Das Spiel startet nicht: {text}</p></div>}
          </div>
          {note && !failed && <p className="title__note">{note}</p>}
        </div>
      </div>
    </section>
  );
}
