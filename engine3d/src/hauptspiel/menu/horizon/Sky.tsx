// Himmel hinter dem Namen: Sterne, zwei Lagen Wolken, die das Licht von unten trifft, der Schein selbst, die Bahnen und Staub im Licht.
import type { CSSProperties } from "react";

/** Sterne von Hand gesetzt, damit keine Figur entsteht: Ort in Prozent des Himmels, Größe in Bildpunkten, Helligkeit */
const STARS = [[5, 12, 2, 0.7], [9, 31, 1, 0.5], [13, 6, 1, 0.6], [18, 22, 2, 0.45], [22, 9, 1, 0.7], [27, 17, 1, 0.4], [33, 5, 2, 0.75], [38, 14, 1, 0.45], [44, 8, 1, 0.55], [49, 3, 1, 0.6], [54, 13, 2, 0.4], [60, 6, 1, 0.7], [65, 18, 1, 0.4],
  [69, 4, 2, 0.6], [74, 12, 1, 0.55], [79, 24, 1, 0.45], [83, 7, 2, 0.8], [88, 18, 1, 0.6], [92, 34, 2, 0.45], [95, 10, 1, 0.65], [97, 26, 1, 0.5], [3, 44, 1, 0.35], [71, 29, 1, 0.3], [30, 28, 1, 0.3]] as const;
/** Staub: Abstand vom Licht und Höhe über der Linie in Prozent des Himmels, Größe, Dauer und Beginn (s) */
const DUST = [[-22, 14, 2, 21, 0], [-15, 30, 3, 26, -9], [-9, 9, 2, 18, -4], [-5, 41, 2, 29, -17], [-2, 22, 3, 23, -12], [3, 11, 2, 19, -7], [7, 34, 2, 27, -2], [12, 18, 3, 24, -15], [18, 8, 2, 20, -10], [25, 26, 2, 28, -20]] as const;

export const Sky = () => (
  <>
    <div className="hz__stars">{STARS.map(([x, y, size, light]) => <i key={x} style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, opacity: Math.min(1, light * 1.35) }} />)}</div>
    <div data-power>
      <div className="hz__sun" data-follows />
      {/* Die Maske wandert mit dem Licht, die Wolken darin wandern zurück und bleiben stehen. */}
      <div className="hz__lit" data-follows><div className="hz__held" data-stays><div className="hz__cloud" data-layer="far" /><div className="hz__cloud" data-layer="near" /></div></div>
      <canvas className="hz__rays" />
      <div className="hz__dust" data-follows>{DUST.map(([x, y, size, sec, from]) => <i key={x} style={{ left: `${50 + x}%`, bottom: `${y}%`, width: size, height: size, animationDuration: `${sec}s`, animationDelay: `${from}s` } as CSSProperties} />)}</div>
    </div>
  </>
);
