// Alle Ziele des Raums und der Inhalt des Inventars als unsichtbare Knöpfe: Tab geht von links nach rechts durch den Raum,
// Eingabe öffnet das Menü, Leertaste geht hin. Zu sehen ist dabei der Saum am Ziel und sein Schild (hover.ts).
import { useEffect, useMemo, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Vector3 } from "three";
import { findTarget } from "@engine/core/interaction/targets.ts";
import { isSplitter } from "@engine/core/interaction/items/held.ts";
import { inventorySource } from "@engine/render/Inventory/inventorySource.ts";
import type { Game } from "../../app/startGame.ts";
import type { Hover } from "./hover.ts";

type Entry = { id: string; name: string };

function targetsOf(game: Game): Entry[] {
  const { ctx: { stage, host: { runtime } }, actors } = game, at = new Vector3();
  return [...actors.targets(), ...stage.active.targets].flatMap((o) => {
    const id = o.userData.target as string, found = findTarget(runtime.content, runtime.state, id);
    return found ? [{ id, name: found.name, x: stage.active.group.worldToLocal(o.getWorldPosition(at)).x }] : [];
  }).sort((a, b) => a.x - b.x);
}

const slotOf = (item: string) => document.querySelector<HTMLElement>(`.inventory [data-inventory-item="${CSS.escape(item)}"]`);

export function TargetList({ game, hover }: { game: Game; hover: Hover }) {
  const { runtime } = game.ctx.host;
  const [targets, setTargets] = useState<Entry[]>([]);
  const source = useMemo(() => inventorySource(runtime), [runtime]), items = useSyncExternalStore(source.subscribe, source.getSnapshot);
  useEffect(() => {
    // Erst im nächsten Bild: Dann haben auch Bühne und Akteure den neuen Stand.
    let frame = 0;
    const refresh = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => setTargets(targetsOf(game))); };
    const offs = [...(["roomEntered", "flagChanged", "inventoryChanged"] as const).map((type) => runtime.events.on(type, refresh)), game.ctx.events.on("transit", refresh)];
    refresh();
    return () => { cancelAnimationFrame(frame); offs.forEach((off) => off()); };
  }, [game, runtime]);

  const onTarget = (id: string) => (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (!e.repeat) hover.act(id, e.key === "Enter" && hover.view.hand === undefined ? "menu" : "go");
  };
  const openItem = (item: string) => {
    const slot = slotOf(item), r = slot?.getBoundingClientRect();
    if (slot && r) slot.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: r.left + r.width / 2, clientY: r.bottom }));
  };
  return (
    <nav className="seen-only-by-readers" aria-label="Ziele im Raum" data-testid="target-list">
      {targets.map(({ id, name }) => <button key={id} type="button" data-own-keys data-goal={id} onFocus={() => hover.focus(id)} onBlur={() => hover.focus(undefined)} onKeyDown={onTarget(id)} onClick={() => hover.act(id, "menu")}>{name}</button>)}
      {items.map(({ item, count }) => (
        <button key={`inventar-${item}`} type="button" data-own-keys data-goal-item={item} onFocus={() => slotOf(item)?.setAttribute("data-focus", "")} onBlur={() => slotOf(item)?.removeAttribute("data-focus")} onClick={() => openItem(item)}>
          {runtime.content.items.get(item)?.def.name ?? item} {isSplitter(runtime.content, item) ? `(Anzahl ${count})` : "im Inventar"}
        </button>
      ))}
    </nav>
  );
}
