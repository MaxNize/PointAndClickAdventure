// Fläche des Spiels im Fenster: 4:3 bis 21:9, mittig, außerhalb steht Holz. Einzige Quelle für Bild und Oberfläche.
// CSS nimmt `--area-x`, `--area-y`, `--area-w`, `--area-h` und die Kurzformen `--u`, `--vw`, `--vh` (ui/styles/tokens.css), TypeScript
// `playArea`. `innerWidth`, `innerHeight`, `100vw` und `100vh` gelten nur noch hier, das prüft playArea.test.ts.
/** Schirme mit „21:9“ haben 2,37 (2560 × 1080) oder 2,39 (3440 × 1440). Genau 21/9 ließe dort Ränder stehen. */
export const NARROWEST = 4 / 3, WIDEST = 2.4;

export type Area = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
type Point = { x: number; y: number };

/** Größte erlaubte Fläche in einem Fenster aus ganzen Bildpunkten, wieder in ganzen Bildpunkten */
export function fitArea(width: number, height: number): Area {
  const w = Math.min(width, Math.round(height * WIDEST)), h = Math.min(height, Math.round(width / NARROWEST));
  return { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), width: w, height: h };
}

let now: Area = { x: 0, y: 0, width: 1, height: 1 };
const listeners = new Set<() => void>();

export const playArea = {
  /** Lage im Fenster, in CSS-Punkten */
  get now() { return now; },
  /** Punkt des Fensters (`clientX`, `toScreen`) → Punkt in der Fläche, so wie `left` und `top` der Oberfläche zählen */
  toLocal: ({ x, y }: Point): Point => ({ x: x - now.x, y: y - now.y }),
  /** Mitte, als Punkt des Fensters */
  get middle(): Point { return { x: now.x + now.width / 2, y: now.y + now.height / 2 }; },
  subscribe(listener: () => void): () => void { listeners.add(listener); return () => void listeners.delete(listener); },
};

/** Ein Druck auf den Rand tut nichts. Loslassen kommt durch, damit ein Zug aus dem Bild heraus endet. */
const PRESSES = ["pointerdown", "mousedown", "click", "dblclick", "auxclick", "contextmenu", "wheel"] as const;

/** Vor allem anderen aufrufen: Der Rand schluckt seine Klicks nur, solange niemand vorher zuhört. */
export function installPlayArea(root: HTMLElement): void {
  const measure = () => {
    // In Bildpunkten des Schirms gerechnet, sonst läge die Zeichenfläche bei 125 % zwischen zweien und würde unscharf.
    const box = root.getBoundingClientRect(), ratio = devicePixelRatio, fit = fitArea(Math.round(box.width * ratio), Math.round(box.height * ratio));
    now = { x: fit.x / ratio, y: fit.y / ratio, width: fit.width / ratio, height: fit.height / ratio };
    for (const [name, value] of [["x", now.x], ["y", now.y], ["w", now.width], ["h", now.height]] as const) root.style.setProperty(`--area-${name}`, `${value}px`);
    for (const listener of [...listeners]) listener();
  };
  measure();
  window.addEventListener("resize", measure);
  for (const type of PRESSES) window.addEventListener(type, (e) => { if (e.target === root) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
}
