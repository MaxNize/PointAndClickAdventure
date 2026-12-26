// Inventar-Anzeige (FA-G-10): ein Eintrag je Gegenstand im Inventar mit seinem Icon, dem Namen als zugänglichem Text
// und der Anzahl ab 2. Liegt außerhalb des Raum-SVG. Der Bestand kommt aus dem Kern (`inventorySource`), React zeichnet
// nur. Splitter stehen mit ihrer Anzahl in einem eigenen Feld daneben, nicht in der Liste (FA-G-16). Rechtsklick auf einen Eintrag (Ansehen, Kombinieren, Benutzen: FA-E-14, FA-E-15) dockt über
// `onItemContextMenu` an, `held` markiert den Gegenstand in der Hand (`render/ItemActions/`).
import { useLayoutEffect, useMemo, useRef, useSyncExternalStore, type ComponentType, type MouseEvent } from "react";
import type { ContentIndex, ItemEntry } from "../../core/content/load.ts";
import { isSplitter } from "../../core/interaction/items/held.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { inventorySource, type InventoryEntry } from "./inventorySource.ts";
import { buildItemIcon } from "./itemIcon.ts";
import "./inventory.css";

export type ItemContextMenuHandler = (item: string, event: MouseEvent<HTMLLIElement>) => void;

export type SplitterFieldProps = {
  runtime: Runtime;
  content: ContentIndex;
  onItemContextMenu?: ItemContextMenuHandler | undefined;
  held?: string | undefined;
};

type Props = {
  /** Ohne Laufzeit (Startraum nie betretbar, NF-V-04) zeigt das Inventar nichts. */
  runtime?: Runtime;
  /** Aktueller Inhalt für Name und Icon, nach Hot Reload der neue (FA-DEV-08). */
  content: ContentIndex;
  /** Rechtsklick auf einen Eintrag. Ohne Handler passiert nichts Eigenes. */
  onItemContextMenu?: ItemContextMenuHandler;
  /** Gegenstand in der Hand (FA-E-14), sein Eintrag trägt `data-held`. */
  held?: string | undefined;
  /** Eigene Anzeige der Splitter statt des schlichten Fachs, z. B. in der 3D-Fassung. Sie hängt auch ohne Splitter da und entscheidet selbst, was sie zeigt. */
  splitterField?: ComponentType<SplitterFieldProps>;
};

export function Inventory({ runtime, ...rest }: Props) {
  return runtime ? <InventoryList runtime={runtime} {...rest} /> : null;
}

function InventoryList({ runtime, content, onItemContextMenu, held, splitterField: SplitterField }: Props & { runtime: Runtime }) {
  const source = useMemo(() => inventorySource(runtime), [runtime]);
  const entries = useSyncExternalStore(source.subscribe, source.getSnapshot);
  const slot = ({ item, count }: InventoryEntry) => (
    <Entry key={item} item={item} count={count} entry={content.items.get(item)} onContextMenu={onItemContextMenu} held={item === held} />
  );
  const splitters = entries.filter((e) => isSplitter(content, e.item));
  return (
    <>
      <ul className="inventory" aria-label="Inventar" data-testid="inventory">
        {entries.filter((e) => !splitters.includes(e)).map(slot)}
      </ul>
      {SplitterField ? (
        <SplitterField runtime={runtime} content={content} onItemContextMenu={onItemContextMenu} held={held} />
      ) : (
        splitters.length > 0 && (
          <ul className="inventory inventory--splitter" aria-label="Splitter" data-testid="splitter">
            {splitters.map(slot)}
          </ul>
        )
      )}
    </>
  );
}

type EntryProps = { item: string; count: number; entry?: ItemEntry; onContextMenu?: ItemContextMenuHandler; held: boolean };

/** Unbekannte Gegenstände (ohne item.json) erscheinen mit ihrer ID und ohne Icon. */
function Entry({ item, count, entry, onContextMenu, held }: EntryProps) {
  const host = useRef<HTMLSpanElement>(null);
  const iconSvg = entry?.iconSvg;
  useLayoutEffect(() => {
    const icon = buildItemIcon(iconSvg, item);
    host.current?.replaceChildren(...(icon ? [icon] : []));
  }, [iconSvg, item]);
  const name = entry?.def.name ?? item;
  return (
    <li
      className="inventory__entry"
      data-inventory-item={item}
      data-count={count}
      data-held={held || undefined}
      title={name}
      onContextMenu={onContextMenu && ((event) => onContextMenu(item, event))}
    >
      <span ref={host} className="inventory__icon" />
      <span className="inventory__name">{name}</span>
      {(count > 1 || entry?.def.type === "splitter") && <span className="inventory__count">{count}</span>}
    </li>
  );
}
