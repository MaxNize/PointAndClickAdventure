// Inventar mit Menü und Hand. Wie `ItemActions` der Engine, nur mit `useHeldItem3D`.
import { useEffect, type MouseEvent } from "react";
import { ContextMenu } from "@engine/render/ContextMenu/index.ts";
import { Inventory } from "@engine/render/Inventory/index.ts";
import { useItemActions } from "@engine/render/ItemActions/useItemActions.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { PickAt } from "../input/pick.ts";
import { MenuFrame } from "./MenuFrame.tsx";
import { ShardField } from "./shards/ShardField.tsx";
import { useHeldItem3D } from "./useHeldItem3D.ts";

type Props = { host: RuntimeHost; pickAt: PickAt; canvas: HTMLCanvasElement; onHeldClick?: () => void; /** Meldet den Gegenstand in der Hand, für Zeiger und Schild */ onHand?: (item: string | undefined) => void };

export function ItemActions3D({ host, pickAt, canvas, onHeldClick, onHand }: Props) {
  const { runtime } = host;
  const hand = useHeldItem3D(host, pickAt, canvas);
  useEffect(() => onHand?.(hand.held), [onHand, hand.held]);
  const actions = useItemActions(runtime, hand.hold);
  const open = (item: string, event: MouseEvent) => {
    if (!host.held) return actions.open(item, event);
    event.preventDefault();
    onHeldClick?.();
  };
  return (
    <>
      <Inventory runtime={runtime} content={runtime.content} onItemContextMenu={open} held={hand.held} splitterField={ShardField} />
      {actions.menu && <MenuFrame><ContextMenu menu={actions.menu} onSelect={actions.select} onClose={actions.close} /></MenuFrame>}
    </>
  );
}
