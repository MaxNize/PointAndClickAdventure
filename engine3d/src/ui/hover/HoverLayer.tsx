// Emailschildchen am Zeiger und der Gegenstand in der Hand. Lage und Inhalt bestimmt hover.ts.
import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { ItemIcon } from "@engine/render/ItemIcon/index.ts";
import type { Hover } from "./hover.ts";
import "./hover.css";

export function HoverLayer({ hover, content }: { hover: Hover; content: ContentIndex }) {
  const { label, menu, hand, cursor } = useSyncExternalStore(hover.subscribe, () => hover.view);
  const sign = useRef<HTMLDivElement>(null), carried = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => hover.attach(sign.current!, carried.current!), [hover]);
  return (
    <>
      <div ref={carried} className="hand-item" data-testid="hand-item" hidden={hand === undefined} aria-hidden="true">{hand !== undefined && <ItemIcon item={hand} svg={content.items.get(hand)?.iconSvg} />}</div>
      <div ref={sign} className="hover-label" data-testid="hover-label" data-cursor={cursor} data-menu={menu} hidden={!label} aria-hidden="true">{label}</div>
    </>
  );
}
