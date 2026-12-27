// Der Name als Körper im Licht: je Buchstabe eine dunkle Grundform und drei Lagen Flanken, die das Licht von links, rechts und unten
// fangen. Licht addiert sich, deshalb sind die Lagen schwarz mit Gold darauf (`mix-blend-mode`). Wie hell jede ist, setzt stage.ts über `opacity`.
import { memo } from "react";
import { WORDMARK } from "../../brand/wordmark.ts";
import { catches, SIDES, type Side } from "./light.ts";

const PAD = 24, STEPS = 20;
/** Schatten, Glut, Gold: Je steiler das Licht auf eine Flanke trifft, desto heller. Blass wird sie erst, wo sich zwei Lagen Licht addieren. */
const TONES = [[0, 0, 0], [122, 58, 20], [224, 138, 54], [255, 206, 116]] as const;
export function tone(k: number): string {
  const at = Math.min(TONES.length - 1.001, k * (TONES.length - 1)), i = Math.floor(at), [a, b] = [TONES[i]!, TONES[i + 1]!];
  return `rgb(${a.map((v, c) => Math.round(v + (b[c]! - v) * (at - i))).join(" ")})`;
}
type Letter = (typeof WORDMARK.letters)[number];
/** Flanken gleicher Helligkeit in einem Pfad, damit wenige Elemente genügen */
function lit(letter: Letter, side: Side): [number, string][] {
  const rows = new Map<number, string>();
  for (const [turn, d] of letter.faces) { const step = Math.round(catches(turn, side) * STEPS); if (step) rows.set(step, (rows.get(step) ?? "") + d); }
  return [...rows].sort(([a], [b]) => a - b).map(([step, d]) => [step / STEPS, d]);
}
const LETTERS = WORDMARK.letters.map((l) => ({ ...l, x: ((l.from + l.to) / 2 / WORDMARK.width) - 0.5, layers: SIDES.map((side) => ({ side, rows: lit(l, side) })) }));

export const LitName = memo(function LitName() {
  return (
    <div className="lit" aria-hidden style={{ aspectRatio: `${WORDMARK.width} / ${WORDMARK.base}` }}>
      {LETTERS.map((l, i) => {
        const from = l.from - PAD, wide = l.to - l.from + 2 * PAD, box = `${from} ${-PAD} ${wide} ${WORDMARK.height + 2 * PAD}`;
        return (
          <span key={i} className="lit__letter" data-at={l.x} style={{ left: `${(from / WORDMARK.width) * 100}%`, width: `${(wide / WORDMARK.width) * 100}%` }}>
            <svg viewBox={box} className="lit__body"><path d={l.d} /></svg>
            {l.layers.map(({ side, rows }) => <svg key={side} viewBox={box} className="lit__face" data-side={side}>{rows.map(([k, d]) => <path key={k} fill={tone(k)} stroke={tone(k)} d={d} />)}</svg>)}
          </span>
        );
      })}
    </div>
  );
});
