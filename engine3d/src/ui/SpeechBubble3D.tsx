// Textblase für Sprechtext. React legt nur das Element an, alles andere setzt bindSpeech3D.ts.
import { useLayoutEffect, useRef } from "react";
import "@engine/render/SpeechBubble/speechBubble.css";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import { bindSpeech3D, type SpeechScene } from "./bindSpeech3D.ts";

export function SpeechBubble3D({ host, scene }: { host: RuntimeHost; scene: SpeechScene }) {
  const bubble = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => (bubble.current ? bindSpeech3D(bubble.current, host, scene) : undefined), [host, scene]);
  return <div ref={bubble} className="speech-bubble" data-testid="speech-bubble" hidden />;
}
