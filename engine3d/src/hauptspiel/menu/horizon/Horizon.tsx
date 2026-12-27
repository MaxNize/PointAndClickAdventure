// Richtung „Horizont“: Der Name steht wie ein Monument auf der Lichtlinie. Dahinter geht ein Licht auf, sein Schatten läuft auf den
// Betrachter zu. Das Licht wandert zum gewählten Menüpunkt, die Schatten drehen sich wie an einer Sonnenuhr.
import { useEffect, useRef } from "react";
import { calmMotion } from "../../../app/motion.ts";
import { Wordmark } from "../../brand/Wordmark.tsx";
import type { BackdropProps } from "../types.ts";
import { LitName } from "./LitName.tsx";
import { Sky } from "./Sky.tsx";
import { createStage, type Stage } from "./stage.ts";
import "./horizon.css";
import "./sky.css";

/** Sekunden bis zum Ziel: Aufgang, Weg zum nächsten Menüpunkt, Untergang */
const RISE = 2.6, MOVE = 0.9, SET = 1.1;

export function Horizon({ power, x, view }: BackdropProps) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<Stage>(null), before = useRef(0);
  useEffect(() => { const s = stage.current = createStage(root.current!, calmMotion()); return () => s.dispose(); }, []);
  useEffect(() => { const sec = power === before.current ? MOVE : power > before.current ? RISE : SET; before.current = power; stage.current?.aim({ x, power }, sec); }, [x, power]);
  return (
    <div ref={root} className="hz" data-view={view} aria-hidden>
      <div className="hz__sky"><Sky /></div>
      <div className="hz__ground"><div data-power><div className="hz__pool" data-follows /><div className="hz__grain" /><div className="hz__mirror"><Wordmark quiet /></div><div className="hz__shadow"><Wordmark quiet /></div></div><div className="hz__calm" /></div>
      <div className="hz__name"><LitName /></div>
      <div className="hz__track"><div data-power><i className="hz__spark" data-follows /></div></div>
    </div>
  );
}
