// Titel des Hauptspiels, noch ohne Namen: Dunkel und eine Linie aus Licht. Ihre Länge ist der Ladebalken. Nach „Beginnen“
// bleibt sie stehen und wird zur Kante, auf der das Gefährt läuft (opening/).
import { useSyncExternalStore, type CSSProperties } from "react";
import { graphicsMenu } from "../../ui/grafik/open.ts";
import { FreshGame } from "../../ui/saving/FreshGame.tsx";
import type { SavedOffer, TitleProps } from "../../world/gameExtras.ts";
import "./title.css";

type Menu = Pick<TitleProps, "gate" | "saved" | "chosen">;

const Begin = ({ gate }: Menu) => <button type="button" autoFocus data-testid="title-enter" disabled={gate.view.phase !== "ready"} onClick={() => gate.enter()}>Beginnen</button>;

/** Mit Stand steht „Fortsetzen“ vorn. Lädt er nicht, sagt der Titel es und bietet nur das neue Spiel an. */
function Ways({ gate, saved }: Menu) {
  if (!saved) return <Begin gate={gate} />;
  const busy = gate.view.phase !== "ready";
  if ("problem" in saved) return <><p className="dusk__saved" role="alert" data-testid="title-problem">{saved.problem}</p><FreshGame fresh={saved.fresh} ask={false} autoFocus disabled={busy} /></>;
  return (
    <>
      <button type="button" autoFocus data-testid="title-resume" disabled={busy} onClick={() => { saved.resume(); gate.enter(); }}>Fortsetzen</button>
      <p className="dusk__saved">{[saved.chapter, saved.place].filter(Boolean).join(" · ")}</p>
      {saved.note && <p className="dusk__saved" role="status" data-testid="title-changed">{saved.note}</p>}
      <FreshGame fresh={saved.fresh} className="dusk__more" disabled={busy} />
    </>
  );
}

const Failed = ({ text, saved }: { text: string; saved: SavedOffer | undefined }) => (
  <div className="dusk__failed" role="alert"><p>Das Spiel startet nicht: {text}</p>{saved && <FreshGame fresh={saved.fresh} ask={!("problem" in saved)} />}</div>
);

const Line = ({ gate }: Pick<TitleProps, "gate">) => {
  const { phase, progress, text } = gate.view;
  return <div className="dusk__line" {...(phase === "loading" && { role: "progressbar", "aria-label": text, "aria-valuenow": Math.round(progress * 100), "aria-valuemin": 0, "aria-valuemax": 100 })} />;
};
const Graphics = () => <button type="button" className="dusk__more" data-testid="title-graphics" title="Grafik (G)" onClick={() => graphicsMenu.set(true)}>Grafik</button>;
const resumes = (saved: SavedOffer | undefined) => (saved && "resume" in saved) || undefined;

export function Title({ gate, saved, chosen }: TitleProps) {
  const { phase, progress, text, note } = useSyncExternalStore(gate.subscribe, () => gate.view);
  if (phase === "gone") return null;
  return (
    <section className="dusk" data-testid="title" data-phase={phase} data-resumed={resumes(saved)} style={{ "--share": progress } as CSSProperties} aria-label="Titel">
      <Line gate={gate} />
      {phase === "failed" ? <Failed text={text} saved={saved} /> : (
        <nav className="dusk__menu" data-shown={phase === "ready" || undefined}>
          {phase !== "loading" && <Ways gate={gate} saved={saved} />}
          {phase === "ready" && !chosen && <Graphics />}
        </nav>
      )}
      {note && phase !== "failed" && <p className="dusk__note">{note}</p>}
    </section>
  );
}
