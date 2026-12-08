// GSAP an der Uhr des Testraums (FA-DEV-20, Architektur: Testraum). Figuren- und Raumanimationen laufen auf der
// GSAP-Wurzelzeitleiste, die sonst der GSAP-Ticker je requestAnimationFrame treibt. Solange die Uhr des Testraums läuft,
// nimmt `acquireGsap` `gsap.updateRoot` vom Ticker und treibt die Wurzel selbst mit der Spielzeit der Zeitsteuerung:
// Pause hält jede Animation an, Tempo skaliert sie, ein Einzelschritt rückt sie um genau einen Frame vor.
// `release` gibt die Wurzel an den Ticker zurück, ohne Sprung (`globalTimeline.totalTime` richtet ihren Start auf die
// Tickerzeit aus). Gestoppt wird bei jedem Wechsel der Laufzeit, beim Verlassen der Seite und bei Fast Refresh.
import gsap from "gsap";
import type { AnimationDriver } from "./zeit.ts";

export function acquireGsap(): AnimationDriver {
  const root = gsap.globalTimeline;
  // updateRoot(t) zeichnet die Wurzel bei t − Start (Zeitskala der Wurzel ist 1). So geht sie ohne Sprung weiter.
  let time = root.startTime() + root.rawTime();
  gsap.ticker.remove(gsap.updateRoot);
  return {
    advance(ms) {
      time += ms / 1000;
      gsap.updateRoot(time);
    },
    release() {
      root.totalTime(root.rawTime());
      gsap.ticker.add(gsap.updateRoot);
    },
  };
}
