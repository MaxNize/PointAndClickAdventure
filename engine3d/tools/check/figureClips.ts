// Regeln für die Clips einer Figur: vollständig, so lang wie versprochen, Zeiten aufsteigend (docs/vertrag/figur.md, „Clips“).
import type { FigureSpec } from "../../src/world/characterRig.ts";
import type { Figure } from "./figure.ts";
import { report, type Findings } from "./figureFindings.ts";

/** `clips` in den Angaben ist nur für Clips da, die animations.json nicht kennt. Sonst ließe sich ihre Länge dort überstimmen. */
export function checkTwice(animations: object, { clips = {} }: FigureSpec): Findings {
  const twice = Object.keys(clips).filter((name) => Object.hasOwn(animations, name));
  return report({ errors: twice.length ? [`figure.clip-twice: ${twice.join(", ")} steht in animations.json und unter clips in world3d/figuren, dort streichen`] : [] });
}

/** Diese Clips braucht jede Figur (docs/vertrag/figur.md). */
const REQUIRED_CLIPS = ["idle", "walk", "talk"];
/** Clips gegen den Steckbrief: animations.json entsteht aus derselben GLB und merkt nicht, wenn dort einer fehlt. */
export function checkPromised({ clips }: Figure, promised: Record<string, number>): Findings {
  const has = new Map(clips.map((c) => [c.name, c.duration])), lost = [...new Set([...REQUIRED_CLIPS, ...Object.keys(promised)])].filter((name) => !has.has(name));
  const off = Object.entries(promised).filter(([name, seconds]) => Math.abs((has.get(name) ?? seconds) - seconds) > 0.002).map(([name, seconds]) => `${name} ${has.get(name)!.toFixed(3)} s statt ${seconds}`);
  return report({ errors: lost.length ? [`figure.clip-missing: Der GLB fehlt ${lost.join(", ")}`] : [], warnings: off.length ? [`figure.clip-length: Anders als im Steckbrief dauert ${off.join(", ")}`] : [] });
}

/** glTF verlangt aufsteigende Zeiten. Springt eine Spur zurück, stimmt weder ihre Bewegung an dieser Stelle noch die Länge des Clips. */
export function checkTimes({ clips }: Figure): Findings {
  const off = clips.flatMap((clip) => clip.tracks.flatMap(({ name, times }) => {
    const at = times.findIndex((t, i) => i > 0 && t <= times[i - 1]);
    return at < 0 ? [] : [`${clip.name} ${name} (nach ${times[at - 1].toFixed(3)} s kommt ${times[at].toFixed(3)} s)`];
  }));
  return report({ warnings: off.length ? [`figure.clip-times: Zeiten steigen nicht auf in ${off.join(", ")}`] : [] });
}
