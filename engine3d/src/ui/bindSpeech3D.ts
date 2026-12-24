// Sprechblase über der 3D-Szene. Text, Farbe und Ende kommen aus dem Kern wie im Original (bindSpeech.ts der Engine),
// die Lage aus dem Kopf der Figur, neu in jedem Bild, weil sich auch die Kamera bewegt. Solange die Uhr steht, wartet sie.
import type { SpeechLine } from "@engine/core/speech/speech.ts";
import { playArea } from "../app/playArea.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import { BUBBLE, bubblePlace, bubbleScale, clearOf, overHeads, tailAt } from "./project.ts";

export type SpeechScene = {
  /** Punkt über dem Kopf des Akteurs im Fenster. Fehlt er, weil der Kopf hinter der Kamera ist, bleibt eine schon gezeigte Blase stehen. Eine neue steht unten in der Mitte und bleibt dort bis zum Ende des Satzes, auch wenn die Kamera weiterfährt. */
  headAt(actor: string): { x: number; y: number } | undefined;
  /** Dasselbe für die Köpfe aller anderen Figuren im Bild. Die Blase hält sie frei. */
  headsBeside?(actor: string): { x: number; y: number }[];
  onFrame(listener: () => void): () => void;
};

function showLine(bubble: HTMLElement, line: SpeechLine | undefined, name: string | undefined): void {
  bubble.hidden = !line;
  bubble.textContent = line?.text ?? "";
  bubble.style.color = line?.textColor ?? "";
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

/** Knöpfe und Inventar, die gerade zu sehen sind, in Punkten der Spielfläche */
function blocksIn(root: Element | null) {
  return [...(root?.querySelectorAll(".toolbar, .help-button, .inventory") ?? [])].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => {
    const { left, right, top, bottom } = e.getBoundingClientRect(), a = playArea.toLocal({ x: left, y: top }), b = playArea.toLocal({ x: right, y: bottom });
    return { left: a.x, top: a.y, right: b.x, bottom: b.y };
  });
}

export function bindSpeech3D(bubble: HTMLElement, host: RuntimeHost, scene: SpeechScene): () => void {
  const { runtime } = host;
  let line: SpeechLine | undefined, size = { width: 0, height: 0 }, sized = "", below: SpeechLine | undefined, blocks: ReturnType<typeof blocksIn> = [];
  const place = () => {
    if (!line || bubble.hidden) return;
    const view = playArea.now, key = `${view.width}x${view.height} ${line.text}`, seen = line === below ? undefined : scene.headAt(line.actor);
    if (!seen && key === sized) return;
    if (!seen && !sized) below = line;
    const head = seen ? playArea.toLocal(seen) : { x: view.width / 2, y: view.height };
    // Messen nur bei neuem Text oder neuer Größe der Fläche, sonst müsste der Browser in jedem Bild neu umbrechen.
    if (key !== sized) {
      const scale = bubbleScale(view);
      bubble.style.fontSize = `${BUBBLE.font * scale}px`;
      bubble.style.maxWidth = `${BUBBLE.maxWidth * scale}px`;
      size = { width: bubble.offsetWidth, height: bubble.offsetHeight };
      blocks = blocksIn(bubble.parentElement);
      sized = key;
    }
    // Rand ringsum, oben etwas mehr für das Namensschild
    const edge = 14 * bubbleScale(view) + 6, roof = edge + 22 * bubbleScale(view);
    const at = bubblePlace({ x: head.x - edge, y: head.y - roof }, size, { width: view.width - 2 * edge, height: view.height - edge - roof });
    const beside = (seen && scene.headsBeside?.(line.actor).map(playArea.toLocal)) || [], above = overHeads({ left: at.left + edge, top: at.top + roof }, size, beside, view);
    const { left, top } = clearOf({ left: above.left, top: Math.max(roof, above.top) }, size, blocks, view);
    bubble.style.transform = `translate(${left}px, ${top}px)`;
    // Die Spitze zeigt auf den Kopf. Steht er außerhalb des Fensters oder neben der Blase, zeigt sie nirgendwohin.
    const tail = seen && tailAt(head, { left, top }, size);
    bubble.style.setProperty("--tail", `${tail ?? 0}px`);
    if (tail === undefined) bubble.dataset.tail = "off"; else delete bubble.dataset.tail;
  };
  const refresh = () => {
    showLine(bubble, host.held ? undefined : line, line && runtime.content.characters.get(line.character)?.def.name);
    sized = "";
    place();
  };
  const show = (next: SpeechLine | undefined) => { line = next; refresh(); };
  const offs = [
    runtime.events.on("say", show),
    runtime.events.on("sayEnded", (e) => e.actor === line?.actor && show(undefined)),
    host.onHeld(refresh),
    scene.onFrame(place),
  ];
  show(runtime.state.speech);
  return () => { for (const off of offs) off(); show(undefined); };
}
