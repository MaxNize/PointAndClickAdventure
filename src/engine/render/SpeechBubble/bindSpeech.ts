// Textblase über der sprechenden Figur (FA-E-18, Engine-Konzept: Zeitmodell). Zeigt den Sprechtext von `say` bis
// `sayEnded`. Dauer und Ende kommen nur aus dem Kern, hier läuft kein Timer. Die Position kommt aus `speechPoint` im
// Kern und wird bei `say`, `actorMoved` und Größenänderung direkt gesetzt, ohne React-Re-Render (NF-E-02).
import type { ContentIndex } from "../../core/content/load.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import type { Point } from "../../core/schema/index.ts";
import { speechPoint, type SpeechLine } from "../../core/speech/speech.ts";

/** Maße der Blase in viewBox-Einheiten des Raums, sie wächst und schrumpft mit dem Raum. */
const FONT = 36;
const MAX_WIDTH = 760;
/** Abstand zwischen Kopf und Unterkante der Blase */
const GAP = 16;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

/**
 * Setzt die Blase mittig über `point` (Raumeinheiten) und hält sie im sichtbaren Bereich des Raums, also in der
 * viewBox ohne Letterbox. Ohne Punkt bleibt sie, wo sie ist.
 */
function placeBubble(bubble: HTMLElement, svg: SVGSVGElement, point: Point | undefined): void {
  const ctm = svg.getScreenCTM();
  const host = bubble.offsetParent?.getBoundingClientRect();
  if (!ctm || !host || !point) return;
  const vb = svg.viewBox.baseVal;
  const screen = (x: number, y: number) => new DOMPoint(x, y).matrixTransform(ctm);
  const min = screen(vb.x, vb.y);
  const max = screen(vb.x + vb.width, vb.y + vb.height);
  const head = screen(point[0], point[1]);
  bubble.style.fontSize = `${FONT * ctm.a}px`;
  bubble.style.maxWidth = `${MAX_WIDTH * ctm.a}px`;
  const { width, height } = bubble.getBoundingClientRect();
  const left = clamp(head.x - width / 2, min.x, max.x - width);
  const top = clamp(head.y - GAP * ctm.a - height, min.y, max.y - height);
  bubble.style.transform = `translate(${left - host.left}px, ${top - host.top}px)`;
}

/** Zeigt `line` in der Blase oder blendet sie ohne `line` aus. `data-speech-actor` nennt den Sprecher wie `data-actor`. */
function showLine(bubble: HTMLElement, line: SpeechLine | undefined): void {
  bubble.hidden = !line;
  bubble.textContent = line?.text ?? "";
  bubble.style.color = line?.textColor ?? "";
  if (line) {
    bubble.setAttribute("data-speech-actor", line.actor);
    bubble.setAttribute("data-speech-character", line.character);
  } else {
    bubble.removeAttribute("data-speech-actor");
    bubble.removeAttribute("data-speech-character");
  }
}

/**
 * Verbindet die Blase mit der Laufzeit. Übernimmt einen schon laufenden Sprechtext (`state.speech`), z. B. nach
 * erneutem Einhängen. Die Rückgabe meldet ab und blendet die Blase aus.
 */
export function bindSpeech(bubble: HTMLElement, svg: SVGSVGElement, runtime: Runtime, content: ContentIndex): () => void {
  let line: SpeechLine | undefined;
  const place = () => line && placeBubble(bubble, svg, speechPoint(content, runtime.state, line));
  const show = (next: SpeechLine | undefined) => {
    line = next;
    showLine(bubble, next);
    place();
  };
  const offs = [
    runtime.events.on("say", show),
    runtime.events.on("sayEnded", (e) => e.actor === line?.actor && show(undefined)),
    runtime.events.on("actorMoved", (e) => e.actor === line?.actor && place()),
  ];
  window.addEventListener("resize", place);
  show(runtime.state.speech);
  return () => {
    for (const off of offs) off();
    window.removeEventListener("resize", place);
    show(undefined);
  };
}
