// Sprechblase über der 3D-Szene. Text, Farbe und Ende kommen aus dem Kern wie im Original (bindSpeech.ts der Engine),
// die Lage aus dem Kopf der Figur, neu in jedem Bild, weil sich auch die Kamera bewegt. Solange die Uhr steht, wartet sie.
import { displayName } from "@engine/core/interaction/displayName.ts";
import type { SpeechLine } from "@engine/core/speech/speech.ts";
import { blocksIn, floorIn, freePlace, headsOf, widthFor } from "./bubbleRoom.ts";
import { playArea } from "../app/playArea.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { Dismissed } from "../input/dismissed.ts";
import { createGlide } from "./glide.ts";
import { BUBBLE, bubbleScale, tailAt, type Block } from "./project.ts";

export type SpeechScene = {
  /** Punkt über dem Kopf des Akteurs im Fenster. Fehlt er, weil der Kopf hinter der Kamera oder in der nahen Ansicht eines Zeitspiels außerhalb des Bildes ist, bleibt eine schon gezeigte Blase stehen. Eine neue steht unten in der Mitte und bleibt dort bis zum Ende des Satzes, auch wenn die Kamera weiterfährt. */
  headAt(actor: string): { x: number; y: number } | undefined;
  /** Dasselbe für die Köpfe aller anderen Figuren im Bild. Die Blase hält sie frei. */
  headsBeside?(actor: string): { x: number; y: number }[];
  /** Farbe des Akteurs, solange seine Leuchtfarbe nach dem Spielstand gewechselt hat. Fehlt sie, gilt `textColor`. */
  textColorOf?(actor: string): string | undefined;
  onFrame(listener: (frame?: { dt: number }) => void): () => void;
  /** Sätze, die jemand in einer Szene weggeklickt hat. Sie laufen im Kern weiter, ihre Blase kommt nicht wieder. */
  dismissed: Pick<Dismissed, "has" | "onChange">;
};

/** Mitten im Satz kann das Inventar wachsen oder die Oberfläche zurückkommen. Nur alle so viele Sekunden nachgesehen, das Messen kostet. */
const LOOK_AGAIN = 0.2;

function showLine(bubble: HTMLElement, line: SpeechLine | undefined, name: string | undefined): void {
  bubble.hidden = !line;
  bubble.textContent = line?.text ?? "";
  if (line) {
    bubble.setAttribute("data-speech-actor", line.actor);
    bubble.setAttribute("data-speech-character", line.character);
    bubble.setAttribute("data-speech-name", name ?? line.character);
  } else {
    bubble.removeAttribute("data-speech-actor");
    bubble.removeAttribute("data-speech-character");
    bubble.removeAttribute("data-speech-name");
  }
}

export function bindSpeech3D(bubble: HTMLElement, host: RuntimeHost, scene: SpeechScene): () => void {
  const { runtime } = host;
  let line: SpeechLine | undefined, size = { width: 0, height: 0 }, sized = "", painted = "", below: SpeechLine | undefined, blocks: Block[] = [], /** Im ersten Bild eines Satzes steht die Kamera beim Sprecher. Dann zeigt sich, ob die Blase über den Kopf passt, danach bricht sie nicht mehr um. */ fresh = false;
  const glide = createGlide();
  let age = 0;
  const measure = (maxWidth: number) => { bubble.style.maxWidth = `${maxWidth}px`; return (size = { width: bubble.offsetWidth, height: bubble.offsetHeight }); };
  /** Platz über `head`. Hat sich geändert, was im Weg steht, gleitet die Blase hinüber. */
  const spotOver = (head: { x: number; y: number }, heads: { x: number; y: number }[]) => {
    const over = () => freePlace(head, size, heads, blocks, playArea.now);
    if (age > LOOK_AGAIN) { const before = over(); age = 0; blocks = blocksIn(bubble.parentElement); glide.leap(before, over()); }
    return glide.of(over());
  };
  const place = () => {
    if (!line || bubble.hidden) return;
    const view = playArea.now, key = `${view.width}x${view.height} ${line.text}`, seen = line === below ? undefined : scene.headAt(line.actor);
    if (!seen && key === sized) return;
    if (!seen && !sized) below = line;
    const head = seen ? playArea.toLocal(seen) : { x: view.width / 2, y: floorIn(bubble.parentElement, view) };
    // Messen nur bei neuem Text oder neuer Größe der Fläche, sonst müsste der Browser in jedem Bild neu umbrechen.
    if (key !== sized) {
      const scale = bubbleScale(view);
      bubble.style.fontSize = `${BUBBLE.font * scale}px`;
      measure(BUBBLE.maxWidth * scale);
      blocks = blocksIn(bubble.parentElement);
      sized = key;
      fresh = true;
      age = 0;
      glide.rest();
    }
    const { left, top } = spotOver(head, headsOf(scene, line.actor, seen));
    bubble.style.transform = `translate(${left}px, ${top}px)`;
    // Die Spitze zeigt auf den Kopf. Steht er außerhalb des Fensters oder neben der Blase, zeigt sie nirgendwohin.
    const tail = seen && tailAt(head, { left, top }, size);
    bubble.style.setProperty("--tail", `${tail ?? 0}px`);
    if (tail === undefined) bubble.dataset.tail = "off"; else delete bubble.dataset.tail;
  };
  // Die Farbe läuft mit der Figur, auch mitten im Satz.
  const paint = () => {
    const color = (line && scene.textColorOf?.(line.actor)) ?? line?.textColor ?? "";
    if (color !== painted) bubble.style.color = painted = color;
  };
  const frame = ({ dt } = { dt: 0 }) => {
    paint();
    age += dt;
    glide.step(dt);
    place();
    const seen = fresh && line && !bubble.hidden && line !== below ? scene.headAt(line.actor) : undefined;
    fresh = false;
    if (!seen) return;
    measure(widthFor(measure, playArea.toLocal(seen), headsOf(scene, line!.actor, seen), blocks, playArea.now));
    place();
  };
  const refresh = () => {
    showLine(bubble, host.held || (line && scene.dismissed.has(line)) ? undefined : line, line && displayName(runtime.content, line.character, runtime.state));
    paint();
    sized = "";
    place();
  };
  const show = (next: SpeechLine | undefined) => { line = next; refresh(); };
  const offs = [
    runtime.events.on("say", show),
    runtime.events.on("sayEnded", (e) => e.actor === line?.actor && show(undefined)),
    host.onHeld(refresh),
    scene.dismissed.onChange(refresh),
    scene.onFrame(frame),
  ];
  show(runtime.state.speech);
  return () => { for (const off of offs) off(); show(undefined); };
}
