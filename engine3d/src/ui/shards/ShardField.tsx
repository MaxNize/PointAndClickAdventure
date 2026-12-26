// Das Feld der Splitter oben rechts (FA-G-16): eine kleine Vitrine aus Holz und Messing, darin schwebt der Splitter über einer
// Schale. Bis zu drei stehen hintereinander, die Zahl auf dem Emailleschild gilt immer. Das Bild des Splitters zeichnet
// items/studio.ts wie bei jedem Gegenstand, was sich wann bewegt, entscheidet shardView.ts, wie es aussieht, steht in shards.css.
// Schein und Schale stehen still: Er soll fremd wirken, sonst nichts (docs/assets-materialien.md, `glas-splitter`).
import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { isSplitter } from "@engine/core/interaction/items/held.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { buildItemIcon, type SplitterFieldProps } from "@engine/render/Inventory/index.ts";
import { calmMotion } from "../../app/motion.ts";
import { createShardViews, placesOf, type ShardView, type Stock } from "./shardView.ts";

const stockOf = ({ state: { inventory } }: Pick<Runtime, "state">, content: ContentIndex): Stock => {
  for (const [item, count] of inventory) if (isSplitter(content, item)) return { item, count };
  return { count: 0 };
};

/** Attribute an `<html>`, die Eröffnung und Szenen setzen, solange die Oberfläche weg ist (ui/game3d.css) */
const HIDDEN = ["data-hide-ui", "data-scene-no-ui"], uiShown = () => !HIDDEN.some((name) => document.documentElement.hasAttribute(name));

function useShardView(runtime: Runtime, content: ContentIndex) {
  const views = useMemo(() => createShardViews(stockOf(runtime, content), uiShown()), [runtime, content]);
  useEffect(() => {
    const now = () => stockOf(runtime, content), watch = new MutationObserver(() => views.shown(uiShown()));
    watch.observe(document.documentElement, { attributeFilter: HIDDEN });
    views.shown(uiShown());
    views.settle(now());
    const offs = [runtime.events.on("inventoryChanged", () => views.stock(now())), runtime.events.on("roomEntered", () => views.settle(now()))];
    return () => { watch.disconnect(); offs.forEach((off) => off()); };
  }, [views, runtime, content]);
  return useSyncExternalStore(views.subscribe, () => views.view);
}

/** Ein Splitter. Das Bildchen der Engine bleibt der Ersatz, bis das gedrehte Modell daneben steht. */
function Shard({ item, svg, name, at, moving }: { item: string; svg: string | undefined; name: string; at: number; moving: boolean }) {
  const host = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const icon = buildItemIcon(svg, item, `splitter-${name}`);
    host.current?.replaceChildren(...(icon ? [icon] : []));
  }, [svg, item, name]);
  return <span className="shard" data-at={at} data-moving={moving || undefined}><span ref={host} className="inventory__icon" /></span>;
}

/** Der Innenraum mit bis zu drei Splittern */
function Case({ view, item, svg }: { view: ShardView; item: string; svg: string | undefined }) {
  return (
    <span className="shard-case" aria-hidden="true">
      {view.move && <span key={view.move.key} className="shard-flare" />}
      {placesOf(view).map(({ at, moving }, i) => { const key = moving ? `${at}-${view.move!.key}` : `${at}`; return <Shard key={key} name={`${i}-${key}`} item={item} svg={svg} at={at} moving={moving} />; })}
    </span>
  );
}

/** Das Schild. Geht der letzte, bleibt seine Zahl, bis die Vitrine verlischt. */
function Plaque({ count, move }: ShardView) {
  if (count === 0) return <span className="inventory__count">{move?.before}</span>;
  return <span key={move?.key ?? 0} className="inventory__count" data-was={move?.before || undefined}><span className="shard-number">{count}</span></span>;
}

/** Schalter für shards.css: Richtung, ob die ganze Vitrine kommt oder geht, und „Bewegung verringern“ */
const stateOf = ({ count, move }: ShardView) => ({ "data-move": move?.way, "data-whole": (move && (move.before === 0 || count === 0)) || undefined, "data-calm": calmMotion() || undefined });

export function ShardField({ runtime, content, onItemContextMenu, held }: SplitterFieldProps) {
  const view = useShardView(runtime, content), { item, count, move } = view;
  if (item === undefined || (count === 0 && !move)) return null;
  const entry = content.items.get(item);
  return (
    <ul className="inventory inventory--splitter" aria-label="Splitter" data-testid="splitter" {...stateOf(view)}>
      <li className="inventory__entry" data-inventory-item={item} data-count={count} data-held={item === held || undefined} onContextMenu={onItemContextMenu && ((event) => onItemContextMenu(item, event))}>
        <Case view={view} item={item} svg={entry?.iconSvg} />
        <span className="inventory__name">{entry?.def.name ?? item}</span>
        <Plaque {...view} />
      </li>
    </ul>
  );
}
