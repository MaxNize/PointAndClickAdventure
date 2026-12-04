// Inventar mit Menü und Hand (FA-G-10, FA-E-14, FA-E-15): zeigt das Inventar, öffnet bei Rechtsklick auf einen
// Eintrag das Inventar-Menü und markiert den Gegenstand in der Hand. Ohne Laufzeit zeigt es nichts, wie das Inventar.
import type { ContentIndex } from "../../core/content/load.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { ContextMenu } from "../ContextMenu/index.ts";
import { Inventory } from "../Inventory/index.ts";
import { useHeldItem } from "./useHeldItem.ts";
import { useItemActions } from "./useItemActions.ts";

type Props = {
  /** Ohne Laufzeit (Startraum nie betretbar, NF-V-04) zeigt es nichts. */
  runtime?: Runtime | undefined;
  /** Aktueller Inhalt für Name und Icon, nach Hot Reload der neue (FA-DEV-08). */
  content: ContentIndex;
};

export function ItemActions({ runtime, content }: Props) {
  return runtime ? <ItemActionsFor runtime={runtime} content={content} /> : null;
}

function ItemActionsFor({ runtime, content }: Props & { runtime: Runtime }) {
  const hand = useHeldItem(runtime);
  const actions = useItemActions(runtime, hand.hold);
  return (
    <>
      <Inventory runtime={runtime} content={content} onItemContextMenu={actions.open} held={hand.held} />
      {actions.menu && <ContextMenu menu={actions.menu} onSelect={actions.select} onClose={actions.close} />}
    </>
  );
}
