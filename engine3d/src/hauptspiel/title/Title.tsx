// Titel und Laden in einem: Beim Laden steht ein Raum im Bild (loading/), sein Licht geht aus der Linie auf. Danach zieht es sich auf die
// Linie zurück, und dahinter steht der Titel. Nach „Beginnen“ bleibt die Linie stehen und wird zur Kante, auf der das Gefährt läuft (opening/).
// Name und Linie liegen über allem und bewegen sich dabei nie. Das Hauptmenü ersetzt später `Entrance`, sobald der Raum weg ist.
// Mit einem Stand folgt keine Eröffnung: Dann bleibt der Raum hell, und der ganze Titel blendet ins Spiel aus (ways.ts).
import { useEffect, useState, useSyncExternalStore, type ComponentType, type CSSProperties } from "react";
import { calmMotion } from "../../app/motion.ts";
import { FreshGame } from "../../ui/saving/FreshGame.tsx";
import type { TitleGate, TitleView } from "../../ui/title/gate.ts";
import type { SavedOffer, TitleProps } from "../../world/gameExtras.ts";
import { NAME } from "../brand/Wordmark.tsx";
import { EdgeScreen } from "../loading/EdgeScreen.tsx";
import { ChapterCard, Name } from "../loading/Name.tsx";
import type { Occasion } from "../loading/occasion.ts";
import { type Stage, stageAt } from "../loading/pace.ts";
import { Entrance, type EntranceProps } from "./Entrance.tsx";
import { type Way, wayOf } from "./ways.ts";
import "./title.css";
import "../loading/loading.css";

/** Ab `leaving` läuft der Abschied vom Raum ab, Schritt für Schritt */
function useStage(leaving: boolean, times: Way["times"]): Stage {
  const [stage, setStage] = useState<Stage>("room");
  useEffect(() => {
    if (!leaving) return;
    const ends = [times.hold, times.hold + times.close, times.hold + times.close + times.fade];
    const timers = ends.map((ms) => setTimeout(() => setStage(stageAt(ms, times)), ms));
    return () => timers.forEach(clearTimeout);
  }, [leaving, times]);
  return stage;
}

/** Die Linie aus Licht, ihre Länge ist der Ladestand. Ihre volle Breite ist die der Eröffnung (`LINE` in opening/ride.ts). */
function LoadLine({ phase, progress, text }: TitleView) {
  const bar = { role: "progressbar", "aria-label": text, "aria-valuenow": Math.round(progress * 100), "aria-valuemin": 0, "aria-valuemax": 100 };
  return <div className="load__line" {...(phase === "loading" && bar)}><i /><b /></div>;
}
/** `saved`: Scheitert der Start an diesem Stand, führt nur ein neues Spiel weiter. */
const Failed = ({ text, saved }: { text: string; saved: SavedOffer | undefined }) => (
  <div className="load__failed" role="alert"><strong>Es bleibt dunkel.</strong><p>Das Spiel startet nicht: {text}</p>{saved && <FreshGame fresh={saved.fresh} ask={!("problem" in saved)} />}</div>
);

/** Was unter der Linie steht: Knöpfe und Hinweis, oder die Störung */
function Foot({ view: { text, note }, ...entrance }: { view: TitleView } & EntranceProps) {
  if (entrance.phase === "failed") return <Failed text={text} saved={entrance.saved} />;
  return <><Entrance {...entrance} />{note && <p className="load__note" data-shown={entrance.shown || undefined}>{note}</p>}</>;
}

const resumes = (saved: SavedOffer | undefined): saved is Extract<SavedOffer, { resume(): void }> => saved !== undefined && "resume" in saved;

/**
 * Hat ein anderer Tab weitergespielt, lädt `resume()` die Seite neu, und `gate.enter()` läuft trotzdem. Ohne `away` blendete der Titel kurz auf
 * den überholten Raum aus, bevor die Seite verschwindet. So bleibt er stehen, sein Licht geht aus, und der neue Ladebildschirm beginnt im Dunkeln.
 */
function useResume(gate: TitleGate, saved: SavedOffer | undefined) {
  const [away, setAway] = useState(false);
  const onResume = () => {
    const leave = () => setAway(true);
    addEventListener("beforeunload", leave);
    void gate.entered.then(() => removeEventListener("beforeunload", leave));
    if (resumes(saved)) saved.resume();
  };
  return { away, onResume };
}
/** So schnell geht das Licht vor dem Neuladen aus (ms) */
const AWAY_MS = 400;

/** Merkmale für title.css, loading.css und die Browsertests */
const marksOf = ({ phase, opening }: TitleView, resumed: boolean, away: boolean) => ({ "data-phase": phase, "data-opening": opening, "data-resumed": resumed || undefined, "data-away": away || undefined, "data-calm": calmMotion() || undefined });

/** Titel eines Spiels, das mit diesem Anlass lädt */
export function titleFor(occasion: Occasion): ComponentType<TitleProps> {
  const { chapter } = occasion, label = chapter ? `${chapter.name}, ${chapter.below}` : NAME;
  return function Title({ gate, saved, chosen }: TitleProps) {
    const way = wayOf(chapter !== undefined, resumes(saved)), { away, onResume } = useResume(gate, saved);
    const view = useSyncExternalStore(gate.subscribe, () => gate.view), { phase, progress } = view, left = useStage(way.leaves(phase), way.times), stage = away ? "closing" : left;
    if (phase === "gone" && !away) return null;
    return (
      <section className="dusk load" data-testid="title" {...marksOf(view, resumes(saved), away)} data-open={way.still(phase, stage) || undefined} style={{ "--share": progress, "--close": `${away ? AWAY_MS : way.times.close}ms` } as CSSProperties} aria-label={label}>
        {stage !== "over" && <EdgeScreen occasion={occasion} progress={progress} stage={stage} broken={phase === "failed"} />}
        {chapter ? <ChapterCard {...chapter} /> : <Name progress={progress} />}
        <LoadLine {...view} />
        <Foot gate={gate} view={view} phase={phase} shown={way.shown(stage) && !away} saved={saved} chosen={chosen} onResume={onResume} />
      </section>
    );
  };
}
