// Zeichen der Oberfläche, einmal gezeichnet und zweimal benutzt: als Maske im Menü (`--icon-look`) und als Mauszeiger.
// Raster 24 × 24, nur Striche mit runden Enden und Flächen, damit sie wie aus Blech geschnitten wirken.
import { playArea } from "../app/playArea.ts";

export type IconName = "look" | "take" | "use" | "open" | "talk" | "exit" | "walk" | "skip" | "wait" | "pointer" | "give" | "combine" | "lock" | "read";
/** `lines`: [Pfad, Strichbreite]. `spot`: der Punkt des Zeigers, der trifft. */
export type Icon = { lines?: readonly (readonly [string, number])[]; fills?: readonly string[]; spot: readonly [number, number] };

const circle = (x: number, y: number, r: number) => `M${x - r},${y}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`;

export const ICONS: Record<IconName, Icon> = {
  look: { lines: [[circle(10, 10, 6), 2.2], ["M14.8,14.8L20.5,20.5", 3.4]], spot: [10, 10] },
  take: { lines: [["M8.2,13V6.4", 2.5], ["M11.3,12V4", 2.5], ["M14.4,12V4.8", 2.5], ["M17.4,13V7.6", 2.4], ["M8.6,17.4L4.4,12.8", 2.6]], fills: ["M6.9,11.5H18.6V15.5C18.6,19 16.4,21 12.9,21C9.8,21 8.4,19.6 6.9,17Z"], spot: [12, 11] },
  use: { lines: [["M5,19L13.2,10.8", 3.8], ["M20.4,7.2A4.6,4.6 0 1 1 16.8,3.6", 2.8]], spot: [16, 8] },
  open: { lines: [[circle(6.6, 12, 3.6), 2.4], ["M10.4,12H21", 2.4], ["M20,12.6V16.2M16.4,12.6V15.2", 2.2]], spot: [20, 12] },
  talk: { fills: ["M5.4,4H18.6C20.2,4 21,5 21,6.4V13C21,14.5 20.1,15.4 18.6,15.4H12.2L7.2,20.4V15.4H5.4C3.9,15.4 3,14.5 3,13V6.4C3,5 3.9,4 5.4,4Z"], spot: [12, 10] },
  exit: { lines: [["M10.5,3.4H4.4V20.6H10.5", 2.2], ["M9.4,12H20", 2.6], ["M15.8,7.6L20.4,12L15.8,16.4", 2.6]], spot: [20, 12] },
  walk: { fills: ["M6.6,3.4C9,3.2 10.2,5.4 10,8.2C9.9,10.4 9.4,11.6 9.2,13.2L5.2,13.6C4.8,11.8 4,10.4 3.9,8C3.8,5.4 4.8,3.6 6.6,3.4Z", "M5.4,15L9.2,14.6C9.6,16.8 8.9,18.2 7.6,18.3C6.2,18.4 5.4,17 5.4,15Z", "M17.2,6.2C19,6.4 20,8.2 19.9,10.8C19.8,13.2 19,14.6 18.6,16.4L14.6,16C14.4,14.4 13.9,13.2 13.8,11C13.6,8.2 14.8,6 17.2,6.2Z", "M14.6,17.4L18.4,17.8C18.4,19.8 17.6,21.2 16.2,21.1C14.9,21 14.2,19.6 14.6,17.4Z"], spot: [12, 13] },
  skip: { lines: [["M5,5.4L11.4,12L5,18.6", 2.8], ["M12.4,5.4L18.8,12L12.4,18.6", 2.8]], spot: [12, 12] },
  wait: { lines: [["M7,3.6H17M7,20.4H17", 2.4]], fills: ["M8,5H16C16,8.4 13.4,10 12.7,12C13.4,14 16,15.6 16,19H8C8,15.6 10.6,14 11.3,12C10.6,10 8,8.4 8,5Z"], spot: [12, 12] },
  pointer: { fills: ["M4,2.4L18.6,12.4L12.2,13.6L15.6,20.4L12.4,21.8L9.2,15L4.6,19.4Z"], spot: [4, 2.4] },
  give: { lines: [["M12,12.6V4M8.4,7.2L12,3.6L15.6,7.2", 2.4]], fills: ["M3.4,15C6,14.2 8,14.6 10,15.8H14.6C16.2,15.8 16.2,17.6 14.6,17.8H11.6L15.4,18L19.4,15.2C20.8,14.4 22,15.8 20.8,17L16.6,20.8H9L3.4,19.6Z"], spot: [12, 4] },
  read: { lines: [["M12,7Q8,4.4 3,5.4V18.2Q8,17.2 12,19.8Q16,17.2 21,18.2V5.4Q16,4.4 12,7Z", 2.2], ["M12,7V19.4", 2]], spot: [12, 12] },
  combine: { lines: [[circle(8.6, 12, 5), 2.4], [circle(15.4, 12, 5), 2.4]], spot: [12, 12] },
  lock: { lines: [["M8,11V8A4,4 0 0 1 16,8V11", 2.4]], fills: ["M6.4,10.8H17.6C18.4,10.8 18.8,11.2 18.8,12V19C18.8,20 18.2,20.6 17.2,20.6H6.8C5.8,20.6 5.2,20 5.2,19V12C5.2,11.2 5.6,10.8 6.4,10.8Z"], spot: [12, 14] },
};

const url = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const drawn = ({ lines = [], fills = [] }: Icon, color: string, grow = 0) =>
  fills.map((d) => `<path d="${d}" fill="${color}" stroke="${color}" stroke-width="${0.6 + grow}"/>`).join("") + lines.map(([d, w]) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w + grow}"/>`).join("");
const svg = (size: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

export const iconMask = (name: IconName) => url(svg(24, drawn(ICONS[name], "#000")));
/** Gezeichneter Zeiger: helles Zeichen mit dunklem Rand, auf Wand, Metall und Silhouetten zu erkennen. */
export const cursorSvg = (name: IconName, size: number) => svg(size, drawn(ICONS[name], "#140e10", 2.6) + drawn(ICONS[name], name === "wait" ? "#c9a06a" : "#ffe9bf"));
export const cursorCss = (name: IconName, size: number) => `${url(cursorSvg(name, size))} ${ICONS[name].spot.map((v) => Math.round((v / 24) * size)).join(" ")}, auto`;

/** Zeichen und Zeiger als CSS-Variablen, damit auch die übernommenen Teile der Engine sie bekommen. */
export function installIcons(root: HTMLElement): () => void {
  for (const name of Object.keys(ICONS) as IconName[]) root.style.setProperty(`--icon-${name}`, iconMask(name));
  let last = 0;
  const resize = () => {
    const size = cursorSize(playArea.now.height);
    if (size === last) return;
    last = size;
    for (const name of Object.keys(ICONS) as IconName[]) root.style.setProperty(`--cursor-${name}`, cursorCss(name, size));
  };
  resize();
  return playArea.subscribe(resize);
}
/** Größe des Zeigers in Bildpunkten. Über 64 zeigen manche Browser am Rand keinen eigenen Zeiger mehr. */
export const cursorSize = (height: number) => Math.round(Math.min(56, Math.max(32, height / 30)) / 2) * 2;
