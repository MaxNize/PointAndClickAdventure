// Figuren, Gegenstände und Props im Raum (FA-E-04, FA-E-10, FA-E-28). Position und Skalierung kommen aus dem Kern. Der Anker wird erst
// nach dem Einhängen gemessen, damit Transforms in der Figur (z. B. an der Ansichtsgruppe) richtig mitzählen.
import type { ContentIndex } from "../core/content/load.ts";
import type { Actor } from "../core/scene/actors.ts";
import type { ContentError, Room } from "../core/schema/index.ts";
import { animatorOf, type ActorAnimator } from "./actorAnimation.ts";
import { actorPlacer, type Pose } from "./actorPose.ts";
import { makeInert } from "./props/roomProps.ts";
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
  if (actor.kind === "prop") return { svg: content.props.get(actor.ref)!.svg!, unit: () => 1 };
  const c = content.characters.get(actor.ref)!;
  return c.svg === undefined ? undefined : { svg: c.svg, unit: (h) => c.def.height / h };
}

/** Zeigt nur die Ansicht der Blickrichtung. Gegenstände und Props haben keine Ansichten. */
function selectView(root: Element, actor: Actor): Element | undefined {
  if (actor.kind !== "character") return root;
  const wanted = VIEW_OF[actor.facing];
  const views = [...root.children].filter((c) => VIEWS.includes(c.id as (typeof VIEWS)[number]));
  for (const v of views) if (v.id !== wanted) v.setAttribute("display", "none");
  return views.find((v) => v.id === wanted);
}

const none = (): BuiltActor => ({ errors: [], layout: () => {} });

/**
 * Äußere Gruppe mit `data-actor` und `data-<art>` um die eingebettete Kopie `body`. Props fangen keine Klicks ab, sie
 * haben keine Verben (FA-E-28).
 */
function outerGroup(actor: Actor, body: SVGGElement): SVGGElement {
  const outer = document.createElementNS(SVG_NS, "g");
  outer.setAttribute("data-actor", actor.key);
  outer.setAttribute(`data-${actor.kind}`, actor.ref);
  outer.append(body);
  if (actor.kind === "prop") makeInert(outer);
  return outer;
}

/** Nur Figuren bekommen einen Animator (FA-E-12), Gegenstände und Props nicht. */
const animatorFor = (actor: Actor, outer: Element, content: ContentIndex) =>
  actor.kind === "prop" ? undefined : animatorOf(actor.kind, outer, content.characters.get(actor.ref));

export function buildActor(actor: Actor, content: ContentIndex, room: Room): BuiltActor {
  const source = sourceOf(actor, content);
  const root = source && parseSvg(source.svg);
  const view = root && selectView(root, actor);
  const anchor = view?.querySelector<SVGGraphicsElement>('[data-part="anchor"]');
  if (!source || !root || !anchor) return none();

  anchor.setAttribute("data-active-anchor", "");
  const body = document.createElementNS(SVG_NS, "g");
  body.append(...[...root.childNodes].map((n) => document.importNode(n, true)));
  const outer = outerGroup(actor, body);
  prefixIds(body, actor.key);

  const unit = source.unit(viewBoxOf(root)?.height ?? 1);
  const animator = animatorFor(actor, outer, content);
  const place = actorPlacer({ outer, body, key: actor.key, kind: actor.kind, depth: room.depth, unit, flip: actor.flip, onView: animator?.setView });
  return { element: outer, errors: [], layout: () => place(actor), place, animator };
}
