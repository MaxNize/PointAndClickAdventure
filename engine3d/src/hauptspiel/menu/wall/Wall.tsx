// Richtung „Wand“: Dahinter zeichnet die Engine Wand, Tisch und Lampe (assets-src/menue-wand). Hier liegt nur, was den Übergang trägt:
// die Nacht über dem Bild und die Lichtlinie auf der Tischkante.
import type { BackdropProps } from "../types.ts";
import "./wall.css";

export const Wall = ({ power, view }: BackdropProps) => <div className="wall" data-lit={power > 0 || undefined} data-view={view} aria-hidden><div className="wall__night" /><div className="wall__shade" /></div>;
