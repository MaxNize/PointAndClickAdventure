// Titel, Laden und Hauptmenü in einem. Beim Laden steht ein Raum im Bild (loading/). Danach zieht sich sein Licht auf die Linie zurück, und
// aus ihr geht der Horizont mit dem Menü auf (menu/). Beginnt ein Spiel, geht das Licht unter, bis nur die Linie bleibt: Auf ihr beginnt die
// Eröffnung (opening/). Mit einem Stand folgt keine Eröffnung, dann blendet das ganze Bild ins Spiel aus (ways.ts).
import { useEffect, useState, useSyncExternalStore, type ComponentType, type CSSProperties } from "react";
import { calmMotion } from "../../app/motion.ts";
import type { TitleGate, TitleView } from "../../ui/title/gate.ts";
import type { SavedOffer, TitleProps } from "../../world/gameExtras.ts";
import { NAME } from "../brand/Wordmark.tsx";
import { EdgeScreen } from "../loading/EdgeScreen.tsx";
import { ChapterCard, Name } from "../loading/Name.tsx";
import { occasionOf, type Occasion, type Occasions } from "../loading/occasion.ts";
import { AWAY_MS, LEAVE, nextOf, type Stage } from "../loading/pace.ts";
import { Horizon } from "../menu/horizon/Horizon.tsx";
import { MenuFoot } from "../menu/Menu.tsx";
import { SPAN } from "../menu/types.ts";
import { useMenu, type Menu } from "../menu/useMenu.ts";
import { leaves, lookOf } from "./ways.ts";
import "./title.css";
import "../loading/loading.css";

/**
 * Ab `leaving` läuft der Abschied vom Raum ab. Jeder Abschnitt zählt erst, wenn der davor zu sehen war: Beim ersten Einbinden der Leinwand steht
 * die Seite bis zu drei Sekunden, und Uhren ab dem Anfang wären dann alle zugleich fällig.
 */
function useStage(leaving: boolean): Stage {
  const [stage, setStage] = useState<Stage>("room");
  useEffect(() => {
    const step = leaving ? nextOf(stage) : undefined;
    if (!step) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => { timer = setTimeout(() => setStage(step.next), step.ms); });
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [leaving, stage]);
  return stage;
}

/** Die Linie aus Licht, ihre Länge ist der Ladestand. Ihre volle Breite ist die der Eröffnung (`LINE` in opening/ride.ts), im Menü trägt sie den ganzen Namen. */
function LoadLine({ phase, progress, text }: TitleView) {
  const bar = { role: "progressbar", "aria-label": text, "aria-valuenow": Math.round(progress * 100), "aria-valuemin": 0, "aria-valuemax": 100 };
  return <div className="load__line" {...(phase === "loading" && bar)}><i /><b /></div>;
}
const Failed = ({ text }: { text: string }) => <div className="load__failed" role="alert"><strong>Es bleibt dunkel.</strong><p>Das Spiel startet nicht: {text}</p></div>;

/** Der Raum mit dem Namen des Spiels oder der Karte des Kapitels, bis er ganz dem Horizont gewichen ist */
const Room = ({ occasion, progress, room, broken }: { occasion: Occasion; progress: number; room: Stage; broken: boolean }) => room === "over" ? null : (
  <>
    <EdgeScreen occasion={occasion} progress={progress} stage={room} broken={broken} />
    {occasion.chapter ? <ChapterCard {...occasion.chapter} /> : <Name progress={progress} />}
  </>
);

const resumes = (saved: SavedOffer | undefined): saved is Extract<SavedOffer, { resume(): void }> => saved !== undefined && "resume" in saved;

/**
 * Hat ein anderer Tab weitergespielt, lädt `resume()` die Seite neu, und `gate.enter()` läuft trotzdem. Ohne `away` blendete der Titel kurz auf
 * den überholten Raum aus, bevor die Seite verschwindet. So bleibt er stehen, sein Licht geht aus, und der neue Ladebildschirm beginnt im Dunkeln.
 */
function useResume(gate: TitleGate, saved: SavedOffer | undefined) {
  const [away, setAway] = useState(false);
  const resume = () => {
    const leave = () => setAway(true);
    addEventListener("beforeunload", leave);
    void gate.entered.then(() => removeEventListener("beforeunload", leave));
    if (resumes(saved)) saved.resume();
  };
  return { away, resume };
}

/** Merkmale für die Stile und die Browsertests */
const marksOf = ({ phase, opening }: TitleView, own: { resumed: boolean; away: boolean; lit: boolean; view: string; room: Stage }) => {
  const flag = (on: boolean) => on || undefined;
  return { "data-phase": phase, "data-opening": opening, "data-view": own.view, "data-resumed": flag(own.resumed), "data-away": flag(own.away), "data-lit": flag(own.lit), "data-gone": flag(own.room === "fading"), "data-open": flag(phase === "ready"), "data-calm": flag(calmMotion()) };
};
/** Die Linie des Menüs ist so breit wie der Name, die des Ladens so breit wie in der Eröffnung. */
const WIDTHS = { "--span": `${SPAN * 100}%`, "--rest": `${(1 - SPAN) * 50}%`, "--grow": SPAN / 0.6 };

/** Alles, was über der Linie liegt oder auf ihr steht */
const Picture = ({ occasion, now, room, lit, menu }: { occasion: Occasion; now: TitleView; room: Stage; lit: boolean; menu: Menu }) => (
  <>
    {leaves(now.phase) && <Horizon power={lit ? 1 : 0} x={lit ? menu.x : 0} view={menu.view} />}
    <Room occasion={occasion} progress={now.progress} room={room} broken={now.phase === "failed"} />
    <LoadLine {...now} />
  </>
);
/** Hinweis zu WebGL2 oder der Grund der Störung */
function Words({ now: { phase, text, note }, shown }: { now: TitleView; shown: boolean }) {
  if (phase === "failed") return <Failed text={text} />;
  return note ? <p className="load__note" data-shown={shown || undefined}>{note}</p> : null;
}
const styleOf = (progress: number, hurried: boolean) => ({ ...WIDTHS, "--share": progress, "--close": `${hurried ? AWAY_MS : LEAVE.close}ms` }) as CSSProperties;

/** Titel eines Spiels, das mit diesem Anlass lädt. Ein durchgehendes Spiel nennt einen je Kapitel, es gilt der des Stands. */
export function titleFor(...occasions: Occasions): ComponentType<TitleProps> {
  return function Title({ gate, chapter, saved, chosen, sound, load }: TitleProps) {
    const now = useSyncExternalStore(gate.subscribe, () => gate.view), { phase } = now, failed = phase === "failed", active = failed || phase === "ready";
    const occasion = occasionOf(occasions, chapter), { away, resume } = useResume(gate, saved), resumed = resumes(saved), { room, lit, shown } = lookOf({ phase, stage: useStage(leaves(phase)), resumes: resumed, away });
    const menu = useMenu({ gate, saved, chosen, active, failed, sound, load, resume });
    if (phase === "gone" && !away) return null;
    return (
      <section className="dusk load menu" data-testid="title" {...marksOf(now, { resumed, away, lit, view: menu.view, room })} style={styleOf(now.progress, away || phase === "opening")} aria-label={NAME}>
        <h1 className="menu__name">{NAME}</h1>
        <Picture occasion={occasion} now={now} room={room} lit={lit} menu={menu} />
        {phase !== "loading" && <MenuFoot menu={menu} active={active} shown={shown} saved={saved} sound={sound} />}
        <Words now={now} shown={shown} />
      </section>
    );
  };
}
