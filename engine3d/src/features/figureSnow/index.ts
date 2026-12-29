// Schnee bleibt auf Figuren liegen, wo `snow` ein `figures` nennt (docs/vertrag/effekte.md, „Schnee auf Figuren“): Wer dort steht, trägt
// nach einer Minute so viel. Gezählt wird Spielzeit, Menü und Titel halten es an. Wie er aussieht, steht in src/materials/settled.ts.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { castOf } from "@engine/core/scene/placement.ts";
import type { Feature } from "../../world/context.ts";
import type { Room3D } from "../../world/schema.ts";

/** So lange (s) dauert es im Freien bis zur vollen Menge, und so lange fällt eine Menge von 1 ab, wenn man durch eine Tür hineingeht, weniger entsprechend schneller */
export const GROW_SEC = 60, FALL_SEC = 1.5;

type Place = { emitter: string; most: number; from: readonly [number, number]; to: readonly [number, number] };
/** Flächen eines Raums, in denen Schnee liegen bleibt, in Einheiten des Grundrisses */
const placesOf = ({ emitters }: Pick<Room3D, "emitters">): Place[] =>
  Object.entries(emitters).flatMap(([emitter, { figures = 0, area }]) => (figures > 0 && area ? [{ emitter, most: figures, from: area[0], to: area[1] }] : []));

const figureSnow: Feature = ({ stage, events, host, actor, resumed = false }) => {
  // Wer mit einem Spielstand im Schnee beginnt, steht dort schon länger.
  let full = resumed, clock = host.clock, falling = false;
  const clear = () => { actor(PLAYER)?.snow?.clear(); falling = false; };
  const offs = [events.on("transit", ({ phase, from, to, passage }) => {
    if (phase !== "threshold" || from === to) return;
    if (passage) clear(); else falling = true;
  }), events.on("caughtUp", () => { if (falling) clear(); })];
  return {
    room(room) {
      const places = placesOf(room.world), keys = [PLAYER, ...castOf(room.def).map((id) => `figur-${id}`)];
      if (!places.length) return undefined;
      const mostAt = ([x, y]: readonly [number, number]) => places.reduce((most, p) => (p.most > most && x >= p.from[0] && x <= p.to[0] && y >= p.from[1] && y <= p.to[1] && room.drives.isOn("emitters", p.emitter) ? p.most : most), 0);
      /** Wer gerade hier zu sehen ist. Die Spielfigur steht nur im aktiven Raum, alle anderen in ihrem. */
      const here = (key: string) => { const who = key !== PLAYER ? actor(key, room.id) : stage.active.id === room.id ? actor(key) : undefined; return who?.root.visible ? who : undefined; };
      return {
        update() {
          if (!room.group.visible) return;
          const share = full ? 1 : (host.clock - clock) / 1000 / GROW_SEC;
          for (const key of keys) {
            const who = here(key);
            if (!who?.snow) continue;
            const { snow } = who, most = mostAt(room.frame.toPlan(who.root.position));
            // Wer hinausgeht, behält seinen, und Ausschalten lässt ihn liegen.
            if (share > 0 && most > snow.amount) snow.set(Math.min(most, snow.amount + most * share));
          }
        },
        dispose() {},
      };
    },
    update({ dt }) {
      clock = host.clock; full = false;
      if (!falling) return;
      const snow = actor(PLAYER)?.snow, left = (snow?.amount ?? 0) - dt / FALL_SEC;
      if (left > 1e-6) snow!.set(left); else clear(); // ein Rest aus dem Runden hielte sonst ein Bild länger
    },
    dispose() { for (const off of offs) off(); },
  };
};
export default figureSnow;
