// Ein Türflügel des Kabinetts: dunkles Holz, Messingbeschläge, dahinter im Gegenlicht die Exponate als Scherenschnitt.
// Das Licht in der Vitrine folgt dem Ladestand (`--light`). Alles gezeichnet, nichts geladen.
import type { ReactNode } from "react";

const DARK = "#1c1013", MID = "#2e1c22";

function gearPath(x: number, y: number, r: number, teeth: number): string {
  const step = (2 * Math.PI) / teeth, at = (a: number, q: number) => `${(x + q * Math.cos(a)).toFixed(1)},${(y + q * Math.sin(a)).toFixed(1)}`;
  const points = Array.from({ length: teeth }, (_, i) => [at(i * step, r * 0.86), at((i + 0.12) * step, r), at((i + 0.42) * step, r), at((i + 0.54) * step, r * 0.86)]).flat();
  const hole = (cx: number, cy: number, q: number) => `M${cx - q},${cy}a${q},${q} 0 1 0 ${2 * q},0a${q},${q} 0 1 0 ${-2 * q},0Z`;
  const spokes = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 2 * Math.PI + 0.3; return hole(x + r * 0.5 * Math.cos(a), y + r * 0.5 * Math.sin(a), r * 0.2); }).join("");
  return `M${points.join("L")}Z${spokes}${hole(x, y, r * 0.09)}`;
}

/** Linker Flügel: großes Zahnrad auf Ständer, Uhrwerkvogel, Sanduhr */
const Left = () => (
  <>
    <path d={gearPath(300, 262, 122, 22)} fill={DARK} fillRule="evenodd" className="cab-gear" />
    <path d="M288,262L262,424H338L312,262Z" fill={MID} />
    <circle cx="300" cy="262" r="9" fill="#c9824a" />
    <path d="M500,424V330h18v-22h-10v-14h64v14h-10v22h18v94Z" fill={DARK} /><path d="M520,350h50M520,372h50M520,394h50" stroke="#6a3e42" strokeWidth="3" />
    <g fill={DARK}>
      <path d="M176,664C186,622 226,600 272,604C284,586 306,578 324,588C334,594 338,602 338,610L368,618L338,624C334,652 306,684 262,686C226,688 206,680 190,672L132,694L128,676L166,662L122,658L124,642Z" />
      <path d="M240,684l-10,42h12l12,-42zM276,682l2,44h12l0,-46z" /><path d="M168,724h176v26h-176z" />
      <path d="M196,612l-16,-34M180,578m-20,-8a14,14 0 1 0 28,-4M180,578m20,8a14,14 0 1 1 -28,-4" fill="none" stroke={DARK} strokeWidth="7" strokeLinecap="round" />
    </g>
    <circle cx="318" cy="604" r="5" fill="#ffcf6b" />
    <path d="M462,750v-14h112v14zM462,566h112v14h-112z" fill={DARK} /><path d="M474,580v156M562,580v156" stroke={DARK} strokeWidth="7" />
    <path d="M488,580h60c0,44 -26,58 -26,78c0,20 26,34 26,78h-60c0,-44 26,-58 26,-78c0,-20 -26,-34 -26,-78Z" fill={MID} opacity=".72" /><path d="M496,736c6,-26 18,-34 22,-34s16,8 22,34Z" fill="#c9824a" />
  </>
);
/** Rechter Flügel: Kristall unter der Glasglocke, Waage, kleine Siegelpresse, Kolben */
const Right = () => (
  <>
    <path d="M676,424v-16h150v16z" fill={DARK} /><path d="M692,408V268a59,59 0 0 1 118,0V408" fill="#fff2c4" fillOpacity=".1" stroke={DARK} strokeWidth="6" /><circle cx="751" cy="200" r="9" fill={DARK} />
    <path d="M751,290l26,40l-14,66h-26l-12,-62z" fill="#ffe46b" /><path d="M751,290l4,46l-6,60h-12l-12,-62z" fill="#d9a441" /><path d="M751,290l26,40l-22,6z" fill="#fff6cf" />
    <g fill={DARK}><path d="M486,424v-14h38V240h12v170h38v14z" /><circle cx="530" cy="232" r="11" /></g>
    <path d="M436,268L624,244" stroke={DARK} strokeWidth="8" strokeLinecap="round" /><path d="M440,268l-34,82h68zM620,246l-34,82h68z" fill="none" stroke={DARK} strokeWidth="3" />
    <path d="M400,350h80c-6,24 -24,30 -40,30s-34,-6 -40,-30ZM580,328h80c-6,24 -24,30 -40,30s-34,-6 -40,-30Z" fill={DARK} />
    <g fill={DARK}><path d="M660,750v-34h176v34zM676,716V540h26V716zM794,716V540h26V716zM664,512h168v34h-168z" /><path d="M740,546h16v64h-16zM716,610h64v26h-64zM706,698h84v18h-84z" /></g>
    <path d="M690,512h116M748,512v-34M716,478h64" stroke={DARK} strokeWidth="9" strokeLinecap="round" /><circle cx="716" cy="478" r="9" fill="#c9824a" /><circle cx="780" cy="478" r="9" fill="#c9824a" />
    <path d="M478,564h44v12h-8v54l50,96c8,16 0,24 -14,24H450c-14,0 -22,-8 -14,-24l50,-96v-54h-8z" fill={MID} opacity=".86" /><path d="M468,676h64l28,52c4,10 0,14 -8,14H448c-8,0 -12,-4 -8,-14z" fill="#7dffb0" opacity=".7" />
  </>
);

export function CabinetDoor({ side }: { side: "left" | "right" }) {
  const id = (name: string) => `cab-${name}-${side}`, left = side === "left";
  // Der Mittelfries steht zur Fuge hin, deshalb sind die Flügel nicht einfach gespiegelt.
  const x0 = left ? 96 : 150, x1 = left ? 810 : 864, w = x1 - x0, seam = left ? 960 : 0;
  const exhibits: ReactNode = left ? <Left /> : <Right />;
  return (
    <svg className={`cab-door cab-door--${side}`} viewBox="0 0 960 1080" preserveAspectRatio={left ? "xMaxYMid slice" : "xMinYMid slice"} aria-hidden="true">
      <defs>
        <filter id={id("grain")} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".16 .006" numOctaves="4" seed={left ? 7 : 19} /><feColorMatrix values="0 0 0 0 .05  0 0 0 0 .02  0 0 0 0 .02  1.5 0 0 0 -.42" /><feComposite in2="SourceGraphic" operator="in" /></filter>
        <linearGradient id={id("wood")} x1={left ? 0 : 1} x2={left ? 1 : 0} y1="0" y2=".3"><stop offset="0" stopColor="#24130f" /><stop offset=".7" stopColor="#4b2a1f" /><stop offset="1" stopColor="#5e3626" /></linearGradient>
        <linearGradient id={id("dusk")} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#9a4e44" /><stop offset=".45" stopColor="#e8a16a" /><stop offset=".8" stopColor="#ffd592" /><stop offset="1" stopColor="#f29a5e" /></linearGradient>
        <linearGradient id={id("brass")} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#f3d494" /><stop offset=".4" stopColor="#c9924a" /><stop offset="1" stopColor="#7a4c24" /></linearGradient>
        <radialGradient id={id("edge")} cx={left ? 1 : 0} cy=".45" r="1.1"><stop offset=".35" stopColor="#0a0506" stopOpacity="0" /><stop offset="1" stopColor="#0a0506" stopOpacity=".6" /></radialGradient>
      </defs>
      <rect width="960" height="1080" fill={`url(#${id("wood")})`} /><rect width="960" height="1080" filter={`url(#${id("grain")})`} />
      <rect x={x0} y="96" width={w} height="664" fill="#1a0f12" />
      <g className="cab-light">
        <rect x={x0} y="96" width={w} height="664" fill={`url(#${id("dusk")})`} />
        {exhibits}
        {/* Einlegeboden */}
        <rect x={x0} y="424" width={w} height="15" fill={MID} /><rect x={x0} y="424" width={w} height="2.5" fill="#d98a62" />
        <path d={`M${x0 + 40},96l120,0l-300,664l-60,0z`} transform={`translate(${left ? 300 : 260},0)`} fill="#fff8e0" opacity=".07" />
      </g>
      {/* Rahmen der Scheibe und Beschläge */}
      <rect x={x0 - 7} y="89" width={w + 14} height="678" fill="none" stroke="#1a0d0b" strokeWidth="14" />
      <rect x={x0 - 1} y="95" width={w + 2} height="666" fill="none" stroke={`url(#${id("brass")})`} strokeWidth="5" />
      <path d={`M${x0 - 13},84H${x1 + 13}`} stroke="#d98a62" strokeOpacity=".5" strokeWidth="2" />
      <g><rect x={x0} y="838" width={w} height="168" fill="#2f1813" stroke="#170b0a" strokeWidth="7" /><path d={`M${x0 + 34},866H${x1 - 34}V978H${x0 + 34}Z`} fill={`url(#${id("wood")})`} stroke="#8a5a3a" strokeOpacity=".55" strokeWidth="2.5" /></g>
      <rect x={left ? 954 : 0} y="0" width="6" height="1080" fill="#0c0606" /><rect x={left ? 948 : 6} y="0" width="6" height="1080" fill="#d98a62" opacity=".35" />
      <g transform={`translate(${left ? seam - 62 : seam + 62},850)`}><rect x="-15" y="-46" width="30" height="104" rx="13" fill={`url(#${id("brass")})`} stroke="#3a2010" strokeWidth="2" /><circle r="25" fill={`url(#${id("brass")})`} stroke="#3a2010" strokeWidth="2" cy="-12" /><circle cx="-7" cy="-20" r="7" fill="#fff0c4" opacity=".7" /><path d="M0,28a6,6 0 0 1 3,11l2,12h-10l2,-12a6,6 0 0 1 3,-11Z" fill="#180b08" /></g>
      <rect width="960" height="1080" fill={`url(#${id("edge")})`} />
    </svg>
  );
}
