// Helfer der E2E-Tests zum Werkzeug „Animation auslösen“ des Testraums (FA-DEV-19): Fälle aus den animations.json der
// Testfiguren, Knöpfe des Felds und Messungen im Browser je Frame. Keine Spec-Datei, damit Playwright hier keine Tests
// sucht. Die Spielfigur heißt auf der Bühne `player`, `data-animation` nennt die laufende Animation,
// `data-animation-forced` die erzwungene Schleife.
import fs from "node:fs";
import type { Page } from "@playwright/test";
import { fixtureCharacters, playerActor } from "./testraum";
import { fixturePath } from "./raumwechsel";

export type View = "side" | "front" | "back";
type FileAnimation = { loop: boolean; duration: number; views: Partial<Record<View, { tracks: unknown[] }>> };
/** Eine Animation einer Testfigur mit den Ansichten, die animations.json für sie definiert, und deren Spurenzahl. */
export type AnimationCase = { character: string; name: string; duration: number; views: { view: View; tracks: number }[] };

const VIEWS: readonly View[] = ["side", "front", "back"];
/** Blickrichtung, die die Ansicht zeigt (für `at=<x>,<y>,<blick>`). */
export const FACING_OF: Record<View, string> = { side: "right", front: "front", back: "back" };

/** animations.json einer Testfigur, `{}` ohne Datei. */
export function fixtureAnimations(character: string): Record<string, FileAnimation> {
  const file = fixturePath(`content/characters/${character}/animations.json`);
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, FileAnimation>) : {};
}

/** Alle Fälle: je Testfigur und Animation, mit jeder definierten Ansicht, berechnet aus den Dateien. */
export function animationCases(): AnimationCase[] {
  return fixtureCharacters().flatMap((character) =>
    Object.entries(fixtureAnimations(character)).map(([name, a]) => ({
      character, name, duration: a.duration,
      views: VIEWS.filter((view) => a.views[view] !== undefined).map((view) => ({ view, tracks: a.views[view]!.tracks.length })),
    })),
  );
}

export const animationPanel = (page: Page) => page.locator('[data-tool="animation"]');
export const animationRow = (page: Page, name: string) => animationPanel(page).locator(`[data-animation-row="${name}"]`);
/** Ansichtsgruppe der Spielfigur, z. B. `player--view-back`. */
export const playerView = (page: Page, view: View) => playerActor(page).locator(`[id="player--view-${view}"]`);

/**
 * Klickt „Einmal“ im Browser und zeichnet jeden Wert von `data-animation` an der Spielfigur auf (MutationObserver, so
 * entgeht auch eine kurze Animation nicht). Endet, sobald nach `durationS` wieder `idle` läuft, spätestens 3 s danach.
 */
export function playOnceAndRecord(page: Page, name: string, durationS: number): Promise<string[]> {
  return playerActor(page).evaluate(
    (outer, { name, ms }) =>
      new Promise<string[]>((resolve) => {
        const seen = [outer.getAttribute("data-animation") ?? ""];
        const note = () => {
          const now = outer.getAttribute("data-animation");
          if (now !== null && now !== seen.at(-1)) seen.push(now);
        };
        const observer = new MutationObserver(note);
        observer.observe(outer, { attributes: true, attributeFilter: ["data-animation"] });
        const start = performance.now();
        document.querySelector<HTMLButtonElement>(`[data-tool="animation"] [data-animation-row="${name}"] [data-action="once"]`)!.click();
        const frame = () => {
          const elapsed = performance.now() - start;
          if ((elapsed > ms && seen.at(-1) === "idle") || elapsed > ms + 3000) {
            observer.disconnect();
            return resolve(seen);
          }
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
    { name, ms: durationS * 1000 },
  );
}

/**
 * `steady`: `data-animation` war die ganze Wartezeit `name`. `ms`: Zeit nach der Wartezeit bis zur ersten Änderung
 * von transform oder opacity eines Teils von Frame zu Frame, -1 ohne Änderung im Fenster. `animation`:
 * `data-animation` in diesem Moment.
 */
export type StillRunning = { steady: boolean; ms: number; animation: string | null };

/**
 * Wartet im Browser `waitS` Sekunden (das Kriterium misst diese Zeit) und prüft dann je Frame, ob sich ein Teil der
 * sichtbaren Ansicht noch bewegt, höchstens `windowS` Sekunden lang (mindestens 1 s). Verglichen wird mit dem vorigen Frame: Eine Schleife steht nach ganzen Durchläufen
 * wieder in der Startpose, ein Vergleich mit der Ruhepose bewiese nichts.
 */
export function stillRunningAfter(page: Page, name: string, waitS: number, windowS = 1): Promise<StillRunning> {
  return playerActor(page).evaluate(
    (outer, { name, waitMs, windowMs }) =>
      new Promise<StillRunning>((resolve) => {
        const parts = () =>
          [...outer.querySelectorAll('[id^="player--view-"]:not([display="none"]) [data-part]')].filter(
            (p) => p.getAttribute("data-part") !== "anchor",
          );
        const pose = () => parts().map((p) => `${p.getAttribute("transform")};${p.getAttribute("opacity")}`).join("|");
        const start = performance.now();
        let steady = true;
        let previous: string | undefined;
        const frame = () => {
          const now = performance.now();
          const animation = outer.getAttribute("data-animation");
          if (now - start < waitMs) steady &&= animation === name;
          else {
            const current = pose();
            if (previous !== undefined && current !== previous) return resolve({ steady, ms: now - start - waitMs, animation });
            if (now - start - waitMs > windowMs) return resolve({ steady, ms: -1, animation });
            previous = current;
          }
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
    { name, waitMs: waitS * 1000, windowMs: Math.max(1, windowS) * 1000 },
  );
}
