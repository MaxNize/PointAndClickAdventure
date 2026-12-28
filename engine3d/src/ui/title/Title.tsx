// Titel beim Start: das verschlossene Kabinett mit Schild. Ladestand, „Eintreten“ und Störung stehen auf dem Schild.
import { useSyncExternalStore, type CSSProperties } from "react";
import type { TitleProps } from "../../world/gameExtras.ts";
import { FreshGame } from "../saving/FreshGame.tsx";
import { graphicsMenu } from "../grafik/open.ts";
import { CabinetDoor } from "./CabinetDoor.tsx";
import { PlayerChoice } from "./PlayerChoice.tsx";
import "./title.css";

const Tagline = ({ text }: { text: string | undefined }) => (text ? <p className="title__rooms">{text}</p> : null);

/** Mit Stand steht „Fortsetzen“ vorn. Lädt er nicht, sagt der Titel es und bietet nur das neue Spiel an. */
function Ways({ gate, saved, load }: Pick<TitleProps, "gate" | "saved" | "load">) {
  const busy = gate.view.phase !== "ready";
  const more = load && <button type="button" className="title__fresh" data-testid="title-load" disabled={busy} onClick={load}>Laden</button>;
  if (!saved) return <button type="button" autoFocus data-testid="title-enter" disabled={busy} onClick={() => gate.enter()}>Eintreten</button>;
  if ("problem" in saved) return <><p className="title__saved" role="alert" data-testid="title-problem">{saved.problem}</p><FreshGame fresh={saved.fresh} ask={false} autoFocus disabled={busy} />{more}</>;
  return (
    <>
      <button type="button" autoFocus data-testid="title-resume" disabled={busy} onClick={() => { saved.resume(); gate.enter(); }}>Fortsetzen</button>
      <p className="title__saved">{saved.place}</p>
      {saved.note && <p className="title__saved" role="status" data-testid="title-changed">{saved.note}</p>}
      <FreshGame fresh={saved.fresh} className="title__fresh" isShort={saved.isShort} replaces={saved.replaces} disabled={busy} />
      {more}
    </>
  );
}

const Failed = ({ text, saved }: { text: string } & Pick<TitleProps, "saved">) => (
  <div className="title__failed" role="alert"><strong>Heute geschlossen</strong><p>Das Spiel startet nicht: {text}</p>{saved && <FreshGame fresh={saved.fresh} ask={!("problem" in saved)} {...("problem" in saved ? {} : { isShort: saved.isShort, replaces: saved.replaces })} />}</div>
);
/** Ein Stand gehört zu seiner Spielfigur, dann gibt es nichts zu wählen. */
const facesFor = ({ faces, saved }: Pick<TitleProps, "faces" | "saved">) => (saved && "resume" in saved ? [] : faces);

/** Fuß des Schilds: Ladebalken, Eintreten oder Störung */
function Foot({ gate, saved, chosen, load }: Pick<TitleProps, "gate" | "saved" | "chosen" | "load">) {
  const { phase, progress, text } = gate.view, ready = phase === "ready";
  return (
    <div className="title__foot">
      {phase === "loading" && (
        <div className="title__load" role="progressbar" aria-label={text} aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}><span className="title__bar" /><span>{text} …</span></div>
      )}
      {(ready || phase === "opening") && <Ways gate={gate} saved={saved} load={load} />}
      {ready && !chosen && <button type="button" className="title__more" data-testid="title-graphics" title="Grafik (G)" onClick={() => graphicsMenu.set(true)}>Grafik</button>}
      {phase === "failed" && <Failed text={text} saved={saved} />}
    </div>
  );
}

export function Title({ gate, title, tagline, player, faces, saved, chosen, load }: TitleProps) {
  const { phase, progress, note, opening } = useSyncExternalStore(gate.subscribe, () => gate.view);
  if (phase === "gone") return null;
  const failed = phase === "failed";
  const [first, ...rest] = title.split(/ (?=der )/);
  return (
    <section className="title" data-testid="title" data-phase={phase} data-opening={opening} style={{ "--light": failed ? 0 : progress } as CSSProperties} aria-label={title}>
      <div className="title__doors"><CabinetDoor side="left" /><CabinetDoor side="right" /></div>
      <div className="title__sign">
        <span className="title__chain" /><span className="title__chain" />
        <div className="title__plate">
          <h1><span>{first}</span> {rest.length > 0 && <span>{rest.join(" ")}</span>}</h1>
          <Tagline text={tagline} />
          <PlayerChoice faces={facesFor({ faces, saved })} player={player} phase={phase} />
          <Foot gate={gate} saved={saved} chosen={chosen} load={load} />
          {note && !failed && <p className="title__note">{note}</p>}
        </div>
      </div>
    </section>
  );
}
