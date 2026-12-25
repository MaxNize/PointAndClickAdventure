// Lächelnde Augen (assets-src/kit/figur/smile.ts): Im Spiel stellt `smile_*` das Lid (src/world/blink.ts). Ohne Spur dafür bliebe das Auge
// in diesem Clip offen, die Figur blinzelte nie.
import type { Figure } from "./figure.ts";

const JOINTS = ["smile_l", "smile_r"], KEYS = ["scale", "position"];

/** Verstöße als Text. Figuren ohne diese Gelenke sind in Ordnung. */
export function smileFaults({ bones, clips }: Pick<Figure, "bones" | "clips">): string[] {
  const there = JOINTS.filter((n) => bones.includes(n)), lost = JOINTS.filter((n) => !there.includes(n));
  if (!there.length) return [];
  const bare = clips.flatMap(({ name, tracks }) => {
    const off = there.flatMap((n) => KEYS.map((k) => `${n}.${k}`)).filter((n) => !tracks.some((t) => t.name === n));
    return off.length ? [`${name} (${off.join(", ")})`] : [];
  });
  return [
    ...(lost.length ? [`figure.smile-tracks: Es fehlt das Gelenk ${lost.join(", ")}, lächelnde Augen brauchen beide`] : []),
    ...(bare.length ? [`figure.smile-tracks: Ohne Spur für das Lid bliebe das Auge offen: ${bare.join(", ")}`] : []),
  ];
}
