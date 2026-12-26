// Abbildung einer Buchseite: ein Glaskolben als Holzschnitt im gezeichneten Rahmen. Für jedes Rezept derselbe, damit ein neues
// Rezept keine Zeichnung braucht (NF-W-01). Er ist gefüllt, solange etwas im Inventar liegt, und füllt sich beim Herstellen neu.
import { BOXES, place } from "./layout.ts";

const { w: W, h: H } = BOXES.picture;
const GLASS = "M118 62v70L60 236c-9 17 1 35 21 35h116c20 0 30-18 21-35L160 132V62";
const TABLE = 262;

/** Schnittlinien: `count` Striche ab `y`, im Abstand `gap`. Länge und Lage schwanken nach festem Muster wie von Hand. */
const strokes = (count: number, y: number, gap: number, from: number, to: number) =>
  Array.from({ length: count }, (_, i) => {
    const wobble = (k: number) => Math.sin(i * 12.9898 + k * 78.233) * 9;
    return `M${(from + wobble(1)).toFixed(1)} ${y + i * gap}L${(to + wobble(2)).toFixed(1)} ${(y + i * gap + wobble(3) * 0.14).toFixed(1)}`;
  }).join("");
/** Schräge Schraffur im Schatten der rechten Glaswand */
const SHADE = Array.from({ length: 15 }, (_, i) => `M${166 + i * 4.4} ${150 + i * 8}l-${15 + (i % 3) * 6} ${17 + (i % 4) * 5}`).join("");

const SKY = strokes(20, 22, 11.5, 14, W - 14), BOARD = strokes(7, TABLE + 14, 8, 12, W - 12), DEPTH = strokes(13, 186, 7.5, 40, 240);

export function Vessel({ full, crafted }: { full: boolean; crafted: number }) {
  return (
    <svg className="recipe-picture" style={place(BOXES.picture)} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" data-full={full || undefined}>
      <defs>
        <clipPath id="rezeptbuch-glas"><path d={`${GLASS}z`} /></clipPath>
        <filter id="rezeptbuch-hand" x="-4%" y="-4%" width="108%" height="108%">
          <feTurbulence type="fractalNoise" baseFrequency="0.026" numOctaves="2" seed="5" />
          <feDisplacementMap in="SourceGraphic" scale="6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g filter="url(#rezeptbuch-hand)">
        <rect className="recipe-picture__ground" x="7" y="7" width={W - 14} height={H - 14} />
        <path className="recipe-picture__cut" d={SKY} />
        <path className="recipe-picture__halo" d={`${GLASS}z`} />
        <path className="recipe-picture__line" d={`M10 ${TABLE}H${W - 10}`} />
        <path className="recipe-picture__cut" d={BOARD} />
        <path className="recipe-picture__shadow" d="M196 271c34-4 58 0 66 9-22 10-120 13-176 2z" />
        <path className="recipe-picture__glass" d={`${GLASS}z`} />
        <g clipPath="url(#rezeptbuch-glas)">
          <g key={crafted} className="recipe-picture__liquid" data-crafted={crafted > 0 || undefined}>
            <path className="recipe-picture__fill" d="M30 184c36-9 72-9 108 0s72 9 108 0v96H30z" />
            <path className="recipe-picture__cut" d={DEPTH} />
            <path className="recipe-picture__line" d="M30 184c36-9 72-9 108 0s72 9 108 0" />
            <path className="recipe-picture__bubbles" d="M112 214a6 6 0 1 0 .1 0M148 232a8 8 0 1 0 .1 0M134 200a4 4 0 1 0 .1 0" />
          </g>
          <path className="recipe-picture__cut" d={SHADE} />
        </g>
        <path className="recipe-picture__outline" d={`${GLASS}M104 60c0-7 6-9 14-9h42c8 0 14 2 14 9s-6 9-14 9h-42c-8 0-14-2-14-9zM128 78v44M82 232l26-48`} />
        <rect className="recipe-picture__frame" x="7" y="7" width={W - 14} height={H - 14} />
        <rect className="recipe-picture__inner" x="17" y="17" width={W - 34} height={H - 34} />
      </g>
    </svg>
  );
}
