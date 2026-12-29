// Zeit für ein offenes Zeitspiel (FA-E-63, FA-E-64), ohne React. Der Kern wertet jede Zeit, die er bekommt. Nach Pause, verdecktem Tab,
// Fokusverlust oder einem langen Ruck konnte niemand handeln: Dann beginnt der Versuch mit `recueTiming` neu, und nur ein kurzes Stück zählt.
import { AFTER_HIDDEN_MS } from "../../adapters/hiddenTab.ts";
import type { Clock } from "../../core/runtime/clock.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";

/** Ein längeres Bild (ms) ist bei offenem Zeitspiel ein Ruck. Ein Klick, der so spät kommt, gehört ihm und zählt nicht. */
export const JOLT_MS = 250;
/** Grenzen des Befehls: Weiter weg vom letzten Bild liegt kein echter Klick. */
const EARLIEST = -100, LATEST = 300;

/** `after` in den Befehlen `hit` und `call`. `lagMs`: So lange braucht das Bild auf den Schirm, um so viel zählt der Klick früher. */
export const afterOf = (stamp: number, frameAt: number, lagMs = 0): number => Math.min(LATEST, Math.max(EARLIEST, stamp - frameAt)) - lagMs;

export type TimingPace = {
  /** Einmal je Bild. `give` bekommt die Zeit, die der Kern sehen soll, bei einer Unterbrechung gar nichts. */
  frame(ms: number, give: (ms: number) => void): void;
  /** `event.timeStamp` eines Klicks → `after`. `undefined`: Er fiel in eine Unterbrechung und zählt nicht. */
  after(stamp: number, lagMs?: number): number | undefined;
  /** Achtet auf Tab und Fenster. Die Rückgabe hört damit auf. */
  watch(): () => void;
};
type Window = Pick<EventTarget, "addEventListener" | "removeEventListener">;
type Deps = {
  runtime: Pick<Runtime, "state" | "dispatch">;
  /** Steht die Uhr des Spiels, etwa im Pausenmenü? */ held?(): boolean;
  /** Zeitpunkt des laufenden Bildes, auf der Uhr von `event.timeStamp` */ now?(): number;
  page?: Window & Pick<Document, "visibilityState">; view?: Window;
};

export function createTimingPace({ runtime, held = () => false, now = () => Number(document.timeline.currentTime), page = document, view = window }: Deps): TimingPace {
  /** `away`: Das Fenster ist zu sehen, hat aber den Fokus nicht. `broken`: Seit dem letzten Bild des Spiels gab es eine Unterbrechung. */
  let frameAt = 0, away = false, broken = false;
  const give = (ms: number, to: (ms: number) => void) => { to(ms); if (ms > 0) frameAt = now(); };
  return {
    frame(ms, to) {
      const { timing } = runtime.state;
      if (!timing) { broken = false; return give(ms, to); }
      if (held() || away) { broken = true; return; }
      const late = broken || ms > JOLT_MS;
      if (late && timing.phase === "play") runtime.dispatch({ type: "recueTiming" });
      broken = false;
      give(late ? Math.min(ms, AFTER_HIDDEN_MS) : ms, to);
    },
    after: (stamp, lagMs) => (broken || away || held() || stamp - frameAt > JOLT_MS ? undefined : afterOf(stamp, frameAt, lagMs)),
    watch() {
      const leave = () => { away = true; }, back = () => { away = false; }, hide = () => { broken ||= page.visibilityState === "hidden"; };
      view.addEventListener("blur", leave);
      // Drücken heißt: Das Fenster ist wieder da, auch wenn der Browser `focus` schuldig bleibt.
      for (const type of ["focus", "pointerdown", "keydown"]) view.addEventListener(type, back, { capture: true });
      page.addEventListener("visibilitychange", hide);
      return () => {
        view.removeEventListener("blur", leave);
        for (const type of ["focus", "pointerdown", "keydown"]) view.removeEventListener(type, back, { capture: true });
        page.removeEventListener("visibilitychange", hide);
      };
    },
  };
}

/** Uhr der 2D-Fassung, die sich an `pace` hält */
export const pacedClock = (pace: TimingPace, clock: Clock): Clock => ({
  start(onFrame) {
    const offs = [pace.watch(), clock.start((ms) => pace.frame(ms, onFrame))];
    return () => offs.forEach((off) => off());
  },
});

const paces = new WeakMap<object, TimingPace>();
/** Dieselbe Uhr für Bildschleife und Bedienung einer Laufzeit. */
export function paceOf(runtime: Runtime): TimingPace {
  const pace = paces.get(runtime) ?? createTimingPace({ runtime });
  paces.set(runtime, pace);
  return pace;
}
