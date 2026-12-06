// Figuren und Gegenstände im Raum (FA-E-04, FA-E-10). Position und Skalierung kommen aus dem Kern. Der Anker wird erst
// nach dem Einhängen gemessen, damit Transforms in der Figur (z. B. an der Ansichtsgruppe) richtig mitzählen.
import type { ContentIndex } from "../core/content/load.ts";
import type { Actor } from "../core/scene/actors.ts";
import type { ContentError, Room } from "../core/schema/index.ts";
import { animatorOf, type ActorAnimator } from "./actorAnimation.ts";
import { actorPlacer, type Pose } from "./actorPose.ts";
import { parseSvg, prefixIds, SVG_NS, viewBoxOf } from "./svgEmbed.ts";

/** `place` setzt Position, Skalierung und Ansicht neu, z. B. bei jeder Bewegung (FA-E-07). */
export type BuiltActor = { element?: SVGGElement; errors: ContentError[]; layout: () => void; place?: (pose: Pose) => void;
  /** nur bei Figuren: spielt die Animation des Zustands (FA-E-12) */
  animator?: ActorAnimator };

const VIEW_OF = { left: "view-side", right: "view-side", front: "view-front", back: "view-back" } as const;
const VIEWS = Object.values(VIEW_OF);

type Source = { svg: string; /** Raumeinheiten je Einheit der viewBox bei Skalierung 1 */ unit: (vbHeight: number) => number };

// Fehlende SVG, Ansicht oder Anker meldet der Validator (NF-V-01). Hier wird der Akteur dann nur nicht gezeichnet.
function sourceOf(actor: Actor, content: ContentIndex): Source | undefined {
  if (actor.kind === "item") return { svg: content.items.get(actor.ref)!.worldSvg!, unit: () => 1 };
  const c = content.characters.get(actor.ref)!;
  return c.svg === undefined ? undefined : { svg: c.svg, unit: (h) => c.def.height / h };
}

/** Zeigt nur die Ansicht der Blickrichtung. */
function selectView(root: Element, actor: Actor): Element | undefined {
  if (actor.kind === "item") return root;
  const wanted = VIEW_OF[actor.facing];
  const views = [...root.children].filter((c) => VIEWS.includes(c.id as (typeof VIEWS)[number]));
  for (const v of views) if (v.id !== wanted) v.setAttribute("display", "none");
  return views.find((v) => v.id === wanted);
}

const none = (): BuiltActor => ({ errors: [], layout: () => {} });

export function buildActor(actor: Actor, content: ContentIndex, room: Room): BuiltActor {
  const source = sourceOf(actor, content);
  const root = source && parseSvg(source.svg);
  const view = root && selectView(root, actor);
  const anchor = view?.querySelector<SVGGraphicsElement>('[data-part="anchor"]');
  if (!source || !root || !anchor) return none();

  anchor.setAttribute("data-active-anchor", "");
  const outer = document.createElementNS(SVG_NS, "g");
  outer.setAttribute("data-actor", actor.key);
  outer.setAttribute(`data-${actor.kind}`, actor.ref);
  const body = document.createElementNS(SVG_NS, "g");
  body.append(...[...root.childNodes].map((n) => document.importNode(n, true)));
  outer.append(body);
  prefixIds(body, actor.key);

  const unit = source.unit(viewBoxOf(root)?.height ?? 1);
  const animator = animatorOf(actor.kind, outer, content.characters.get(actor.ref));
  const place = actorPlacer({ outer, body, key: actor.key, kind: actor.kind, depth: room.depth, unit, onView: animator?.setView });
  return { element: outer, errors: [], layout: () => place(actor), place, animator };
}
