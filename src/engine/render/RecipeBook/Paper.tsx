// Altes Papier aus Rauschen: unregelmäßige, dunkle Kanten, Flecken, Körnung und der Schatten im Bund. Jede Seite bekommt mit
// `seed` ihre eigenen Flecken. Gezeichnet ist eine linke Seite, für die rechte spiegelt sie das Stylesheet.
import { memo } from "react";

type Props = { seed: number; w: number; h: number; /** Schatten zum Bund hin */ gutter?: boolean };

export const Paper = memo(function Paper({ seed, w, h, gutter = false }: Props) {
  const id = (part: string) => `papier-${seed}-${part}`, use = (part: string) => `url(#${id(part)})`;
  const sheet = { x: 5, y: 5, width: w + (gutter ? 9 : -10), height: h - 10 }, all = { x: 0, y: 0, width: w + 14, height: h };
  return (
    <svg className="recipe-paper" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id={id("rand")} x="-2%" y="-2%" width="104%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency="0.021" numOctaves="4" seed={seed} />
          <feDisplacementMap in="SourceGraphic" scale="13" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id={id("flecken")} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.0065 0.008" numOctaves="5" seed={seed + 7} />
          <feColorMatrix values="0 0 0 0 .42  0 0 0 0 .25  0 0 0 0 .09  1.6 0 0 0 -.76" />
        </filter>
        <filter id={id("korn")} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.55 0.8" numOctaves="3" seed={seed + 13} />
          <feColorMatrix values="0 0 0 0 .3  0 0 0 0 .17  0 0 0 0 .06  0 .9 0 0 -.33" />
        </filter>
        <filter id={id("weich")} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="17" /></filter>
        <linearGradient id={id("bund")}>
          <stop offset="0.8" stopColor="#5a3a18" stopOpacity="0" /><stop offset="0.93" stopColor="#5a3a18" stopOpacity="0.26" /><stop offset="1" stopColor="#1f1006" stopOpacity="0.82" />
        </linearGradient>
        <clipPath id={id("blatt")}><rect {...sheet} rx="3" /></clipPath>
      </defs>
      <g filter={use("rand")}>
        <g clipPath={use("blatt")}>
          <rect {...all} fill="#ead9b0" />
          <rect {...all} filter={use("flecken")} />
          <path d={`M0 0H${w}M0 ${h}H${w}M0 0V${h}${gutter ? "" : `M${w} 0V${h}`}`} stroke="#7b5426" strokeWidth="46" fill="none" opacity="0.72" filter={use("weich")} />
          <path d={`M5 5H${w}M5 ${h - 5}H${w}M5 5V${h - 5}`} stroke="#4c2f12" strokeWidth="5" fill="none" opacity="0.6" />
          {gutter && <rect {...all} fill={use("bund")} />}
          <rect {...all} filter={use("korn")} />
        </g>
      </g>
    </svg>
  );
});
