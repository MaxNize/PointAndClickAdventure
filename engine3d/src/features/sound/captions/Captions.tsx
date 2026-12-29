// Geräusche als Text über der Szene. React legt nur die Elemente an, alles andere setzt bind.ts.
import { useLayoutEffect, useRef } from "react";
import type { Game } from "../../../app/game.ts";
import { bindCaptions } from "./bind.ts";
import "./captions.css";

export function Captions({ game }: { game: Game }) {
  const layer = useRef<HTMLDivElement>(null), voice = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => bindCaptions(layer.current!, voice.current!, game), [game]);
  return (
    <>
      <div ref={layer} className="sound-captions" data-testid="sound-captions" aria-hidden="true" />
      <p ref={voice} className="sound-captions__voice" role="status" aria-live="polite" />
    </>
  );
}
