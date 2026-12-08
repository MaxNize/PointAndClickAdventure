// GSAP an der Uhr des Testraums (FA-DEV-20, Architektur: Testraum). Figuren- und Raumanimationen laufen auf der
// GSAP-Wurzelzeitleiste, die sonst der GSAP-Ticker je requestAnimationFrame treibt. Solange die Uhr des Testraums läuft,
// nimmt `acquireGsap` `gsap.updateRoot` vom Ticker und treibt die Wurzel selbst mit der Spielzeit der Zeitsteuerung:
// Pause hält jede Animation an, Tempo skaliert sie, ein Einzelschritt rückt sie um genau einen Frame vor.
// Start aus `globalTimeline.startTime() + rawTime()`, damit die Wurzel ohne Sprung weiterläuft. `release` gibt sie an den
// Ticker zurück: Ein Tick von Hand holt die Tickerzeit auf jetzt, `globalTimeline.totalTime(rawTime())` richtet den
// Start der Wurzel darauf aus, dann treibt wieder der Ticker. Gestoppt wird bei jedem Wechsel der Laufzeit, beim
// Verlassen der Seite und bei Fast Refresh. Nebenwirkungen im Testraum: GSAP glättet lange Frames nicht mehr
// (`lagSmoothing`), Ausnahmen aus GSAP-Callbacks fallen in den Frame der Uhr und kommen als `render.frame-failed`.
// Es treibt immer höchstens eine Uhr: Eine zweite Übernahme meldet `testraum.zeit-gsap-busy` und treibt nichts, ihre
// Rückgabe gibt die erste nicht frei.
import gsap from "gsap";
import type { RuntimeError } from "../../../../../core/runtime/events.ts";
import type { AnimationDriver } from "./zeit.ts";

/** Die laufende Übernahme, `undefined`, solange der Ticker die Wurzel treibt. */
let owner: AnimationDriver | undefined;

const idle: AnimationDriver = { advance() {}, release() {} };

export function acquireGsap(report: (error: RuntimeError) => void): AnimationDriver {
  if (owner) {
    report({ code: "testraum.zeit-gsap-busy", message: "Zeitsteuerung: GSAP hängt schon an einer Uhr, die zweite Uhr treibt keine Animation." });
    return idle;
  }
  const root = gsap.globalTimeline;
  // updateRoot(t) zeichnet die Wurzel bei t − Start (Zeitskala der Wurzel ist 1). So geht sie ohne Sprung weiter.
  let time = root.startTime() + root.rawTime();
  gsap.ticker.remove(gsap.updateRoot);
  const driver: AnimationDriver = {
    advance(ms) {
      time += ms / 1000;
      gsap.updateRoot(time);
    },
    release() {
      if (owner !== driver) return;
      owner = undefined;
      // totalTime richtet die Wurzel an der Zeit des letzten Ticks aus. Ein Tick von Hand holt sie auf jetzt, sonst
      // spränge die Wurzel beim nächsten Tick um die Zeit seit dem letzten (updateRoot hängt hier noch nicht am Ticker).
      gsap.ticker.tick();
      root.totalTime(root.rawTime());
      gsap.ticker.add(gsap.updateRoot);
    },
  };
  owner = driver;
  return driver;
}
