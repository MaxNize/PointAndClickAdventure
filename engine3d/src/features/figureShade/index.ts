// Verbirgt Figuren im Schatten und zeigt sie wieder, je Raum nach `shades` in effekte.json (docs/vertrag/figur-im-schatten.md). Gezählt
// wird Spielzeit. Wie es aussieht, steht in src/materials/shade.ts, welche Netze es trifft, in src/world/figureShade.ts.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { calmMotion } from "../../app/motion.ts";
import { SHADE_TIME } from "../../materials/shade.ts";
import { createShadeRun, type ShadeRun } from "../../materials/shadeState.ts";
import { shadow } from "../../materials/switches.ts";
import type { Feature } from "../../world/context.ts";
import type { FigureShade } from "../../world/figureShade.ts";
import type { ShadeDef } from "../../world/shadeSchema.ts";

/** Eine Figur in einem Raum. Ihre Einträge gelten nie zugleich (shadeChecks.ts), deshalb genügt ein Stand. */
type Post = { key: string; entries: readonly ShadeDef[]; run: ShadeRun; /** Eintrag, der zuletzt galt: Er sagt, ob es aus Angst endet. */ last: ShadeDef | undefined; /** Nächste Auswertung springt ans Ziel */ fresh: boolean; body: FigureShade | undefined };

const figureShade: Feature = ({ stage, events, host, actor }) => {
  const worn = new Set<FigureShade>(), posts = new Set<Post>();
  /** Die Spielfigur fuhr durch eine Tür hinaus, das Ende läuft im nächsten Raum weiter. Bei Blende und Schnitt (`passage`) endet es sofort. */
  let leaving: ShadeRun | undefined;
  const wear = (body: FigureShade, run: ShadeRun) => {
    if (body.dissolving) run.aim(false, { fear: false, calm: false, snap: true }); // Der Staub zeigt ihren Stoff, darüber stünde nur noch Ruß.
    if (run.worn) { body.show(run.levels); worn.add(body); } else if (worn.delete(body)) body.rest();
    shadow.shown = worn.size > 0;
  };
  const drop = (body: FigureShade | undefined) => { if (body && worn.delete(body)) body.rest(); shadow.shown = worn.size > 0; };
  const end = () => { if (leaving) drop(actor(PLAYER)?.shade); leaving = undefined; };

  /** Wer gerade hier zu sehen ist. Die Spielfigur steht nur im aktiven Raum, alle anderen in ihrem. */
  const bodyOf = ({ key }: Post, room: string) => { const who = key !== PLAYER ? actor(key, room) : stage.active.id === room ? actor(key) : undefined; return who?.root.visible ? who.shade : undefined; };
  /** Einer Figur, die geht, bleibt nichts. Kommt sie wieder, steht sie sofort am Ziel. */
  const away = (post: Post) => { if (post.key !== PLAYER || !leaving) drop(post.body); post.body = undefined; post.fresh = true; };
  const follow = (post: Post, body: FigureShade, dt: number) => {
    const { state } = host.runtime, now = post.entries.find((e) => evalCondition(e.when, state)), calm = calmMotion();
    if (post.body !== body) { drop(post.body); post.body = body; post.fresh = true; }
    post.run.aim(now !== undefined, { fear: post.last?.fear !== undefined && evalCondition(post.last.fear, state), calm, snap: post.fresh });
    post.last = now ?? post.last; post.fresh = false;
    post.run.advance(dt, calm);
    if (post.key === PLAYER && leaving) { if (!post.run.worn) return; leaving = undefined; } // Hier ist sie wieder verborgen, das Ende von nebenan entfällt.
    wear(body, post.run);
  };

  const offs = [
    events.on("transit", ({ phase, from, to, passage }) => {
      if (phase !== "threshold" || from === to) return;
      end();
      const post = [...posts].find((p) => p.key === PLAYER && p.body);
      if (!post) return;
      if (!passage && post.run.worn) { leaving = post.run; leaving.aim(false, { fear: false, calm: calmMotion(), snap: false }); post.run = createShadeRun(); post.body = undefined; post.fresh = true; } else away(post);
    }),
    events.on("caughtUp", () => { end(); for (const post of posts) post.fresh = true; }),
  ];
  return {
    room(room) {
      const all = Object.values(room.world.shades);
      if (!all.length) return undefined;
      const own = [...Map.groupBy(all, (e) => e.actor)].map(([who, entries]): Post => ({ key: who === PLAYER ? PLAYER : `figur-${who}`, entries, run: createShadeRun(), last: undefined, fresh: true, body: undefined }));
      for (const post of own) posts.add(post);
      return {
        update({ dt }) { for (const post of own) { const body = room.group.visible ? bodyOf(post, room.id) : undefined; if (body) follow(post, body, dt); else away(post); } },
        dispose() { for (const post of own) { away(post); posts.delete(post); } },
      };
    },
    update({ dt }) {
      if (worn.size) SHADE_TIME.value += dt;
      const body = leaving && actor(PLAYER)?.shade;
      if (!leaving || !body) return;
      leaving.advance(dt, calmMotion());
      wear(body, leaving);
      if (!leaving.worn) leaving = undefined;
    },
    dispose() { for (const off of offs) off(); for (const body of [...worn]) drop(body); },
  };
};
export default figureShade;
