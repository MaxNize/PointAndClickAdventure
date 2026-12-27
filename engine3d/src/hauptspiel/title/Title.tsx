// Titel und Laden in einem: Beim Laden steht ein Raum im Bild (loading/), sein Licht geht aus der Linie auf. Danach zieht es sich auf die
// Linie zurück, und dahinter steht der Titel. Nach „Beginnen“ bleibt die Linie stehen und wird zur Kante, auf der das Gefährt läuft (opening/).
// Name und Linie liegen über allem und bewegen sich dabei nie. Das Hauptmenü ersetzt später `Entrance`, sobald der Raum weg ist.
import { useEffect, useState, useSyncExternalStore, type ComponentType, type CSSProperties } from "react";
import { calmMotion } from "../../app/motion.ts";
import type { TitleView } from "../../ui/title/gate.ts";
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

/** Titel eines Spiels, das mit diesem Anlass lädt */
export function titleFor(occasion: Occasion): ComponentType<TitleProps> {
  const { chapter } = occasion, times = chapter ? LEAVE_CHAPTER : LEAVE;
  return function Title({ gate }: TitleProps) {
    const view = useSyncExternalStore(gate.subscribe, () => gate.view), { phase, progress, note } = view, failed = phase === "failed";
    // Vor einem Kapitel bleibt der Raum hell, bis man beginnt. Beim Start des Spiels geht das Licht von selbst.
    const stage = useStage(phase === "opening" || (!chapter && phase === "ready"), times);
    if (phase === "gone") return null;
    const open = chapter !== undefined || stage === "fading" || stage === "over", still = stage === "over" || (chapter !== undefined && phase === "ready");
    return (
      <section className="dusk load" data-testid="title" data-phase={phase} data-opening={view.opening} data-open={still || undefined} data-calm={calmMotion() || undefined} style={{ "--share": progress, "--close": `${times.close}ms` } as CSSProperties} aria-label={chapter ? `${chapter.name}, ${chapter.below}` : NAME}>
        {stage !== "over" && <EdgeScreen occasion={occasion} progress={progress} stage={stage} broken={failed} />}
        {chapter ? <ChapterCard {...chapter} /> : <Name progress={progress} />}
        <LoadLine {...view} />
        {failed ? <Failed text={view.text} /> : <Entrance gate={gate} phase={phase} shown={open} />}
        {note && !failed && <p className="load__note" data-shown={open || undefined}>{note}</p>}
      </section>
    );
  };
}
