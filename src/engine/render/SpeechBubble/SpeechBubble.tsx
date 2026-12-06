// Textblase für Sprechtext (FA-E-18). React legt nur das Element an. Text, Sichtbarkeit und Position setzt bindSpeech.ts
// aus den Ereignissen des Kerns, ohne Zustand in React und ohne Re-Render pro Frame (NF-E-02).
import { useLayoutEffect, useRef } from "react";
import type { ContentIndex } from "../../core/content/load.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { bindSpeech } from "./bindSpeech.ts";
import "./speechBubble.css";

/** `room`: das Raum-<svg>, über dessen viewBox die Blase ihre Position umrechnet. Liegt in `.game` über dem Raum. */
export function SpeechBubble({ room, runtime, content }: { room: SVGSVGElement; runtime: Runtime; content: ContentIndex }) {
  const bubble = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => (bubble.current ? bindSpeech(bubble.current, room, runtime, content) : undefined), [room, runtime, content]);
  return <div ref={bubble} className="speech-bubble" data-testid="speech-bubble" hidden />;
}
