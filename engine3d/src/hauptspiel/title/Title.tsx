// Titel und Laden in einem: Beim Laden steht ein Raum im Bild (loading/), sein Licht geht aus der Linie auf. Danach zieht es sich auf die
// Linie zurück, und dahinter steht der Titel. Nach „Beginnen“ bleibt die Linie stehen und wird zur Kante, auf der das Gefährt läuft (opening/).
// Name und Linie liegen über allem und bewegen sich dabei nie. Das Hauptmenü ersetzt später `Entrance`, sobald der Raum weg ist.
import { useEffect, useState, useSyncExternalStore, type ComponentType, type CSSProperties } from "react";
import { calmMotion } from "../../app/motion.ts";
import type { TitleGate, TitlePhase, TitleView } from "../../ui/title/gate.ts";
import type { TitleProps } from "../../world/gameExtras.ts";
import { NAME } from "../brand/Wordmark.tsx";
import { EdgeScreen } from "../loading/EdgeScreen.tsx";
import { ChapterCard, Name } from "../loading/Name.tsx";
import type { Occasion } from "../loading/occasion.ts";
import { LEAVE, LEAVE_CHAPTER, type Stage, stageAt } from "../loading/pace.ts";
import { Entrance } from "./Entrance.tsx";
import "./title.css";
import "../loading/loading.css";

/** Ab `leaving` läuft der Abschied vom Raum ab, Schritt für Schritt */
function useStage(leaving: boolean, times: typeof LEAVE | typeof LEAVE_CHAPTER): Stage {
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
const Failed = ({ text }: { text: string }) => <div className="load__failed" role="alert"><strong>Es bleibt dunkel.</strong><p>Das Spiel startet nicht: {text}</p></div>;

/** Was unter der Linie steht: Knöpfe und Hinweis, oder die Störung */
function Foot({ gate, view: { phase, text, note }, shown }: { gate: TitleGate; view: TitleView; shown: boolean }) {
  if (phase === "failed") return <Failed text={text} />;
  return <><Entrance gate={gate} phase={phase} shown={shown} />{note && <p className="load__note" data-shown={shown || undefined}>{note}</p>}</>;
}

/** `shown`: Die Knöpfe sind zu sehen. `still`: Es bewegt sich nichts mehr, siehe `data-open` in loading.css. Vor einem Kapitel bleibt der Raum hell, bis man beginnt, beim Start des Spiels geht das Licht von selbst. */
const WAYS = {
  start: { times: LEAVE, leaves: (phase: TitlePhase) => phase === "ready" || phase === "opening", shown: (stage: Stage) => stage === "fading" || stage === "over", still: (_: TitlePhase, stage: Stage) => stage === "over" },
  chapter: { times: LEAVE_CHAPTER, leaves: (phase: TitlePhase) => phase === "opening", shown: () => true, still: (phase: TitlePhase) => phase === "ready" },
} as const;

/** Titel eines Spiels, das mit diesem Anlass lädt */
export function titleFor(occasion: Occasion): ComponentType<TitleProps> {
  const { chapter } = occasion, way = chapter ? WAYS.chapter : WAYS.start, label = chapter ? `${chapter.name}, ${chapter.below}` : NAME;
  return function Title({ gate }: TitleProps) {
    const view = useSyncExternalStore(gate.subscribe, () => gate.view), { phase, progress } = view, stage = useStage(way.leaves(phase), way.times);
    if (phase === "gone") return null;
    return (
      <section className="dusk load" data-testid="title" data-phase={phase} data-opening={view.opening} data-open={way.still(phase, stage) || undefined} data-calm={calmMotion() || undefined} style={{ "--share": progress, "--close": `${way.times.close}ms` } as CSSProperties} aria-label={label}>
        {stage !== "over" && <EdgeScreen occasion={occasion} progress={progress} stage={stage} broken={phase === "failed"} />}
        {chapter ? <ChapterCard {...chapter} /> : <Name progress={progress} />}
        <LoadLine {...view} />
        <Foot gate={gate} view={view} shown={way.shown(stage)} />
      </section>
    );
  };
}
