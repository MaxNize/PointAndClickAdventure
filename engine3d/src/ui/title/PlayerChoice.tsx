// „Wer tritt ein?“: zwei Bildnisse als Kameen auf dem Titelschild. Die Köpfe kommen aus den gezeichneten Figuren, hinter dem
// gewählten geht das Licht an, wie in der Vitrine dahinter. Wählbar, während noch geladen wird, mit Maus und Pfeiltasten.
import { useEffect, useRef, useSyncExternalStore } from "react";
import lio from "../../../content3d/characters/lio/character.svg?raw";
import vita from "../../../content3d/characters/vita/character.svg?raw";
import { PLAYERS, type PlayerStore } from "../../app/playerStore.ts";
import type { PlayerId } from "../../app/variants.ts";
import { nextIndex } from "../useKeys.ts";
import type { TitlePhase } from "./gate.ts";

/** Ausschnitt der Vorlage: Kopf und Schultern, bei beiden der Kopf gleich groß */
const WHO: Record<PlayerId, { name: string; role: string; svg: string; view: string; box: string }> = {
  lio: { name: "Lio", role: "Volontär", svg: lio, view: "view-front", box: "70 30 260 300" },
  vita: { name: "Vita", role: "Alchemistin", svg: vita, view: "view-front", box: "92 40 216 249" },
};

/** Eine Ansicht der Figur als Bild. Als `img`, damit sich die Namen der Verläufe nicht in die Quere kommen. */
function portrait({ svg, view, box }: (typeof WHO)[PlayerId]): string {
  const root = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
  for (const e of [...root.children]) if (e.id.startsWith("view-") && e.id !== view) e.remove();
  root.setAttribute("viewBox", box);
  return `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(root))}`;
}
const PORTRAITS = Object.fromEntries(PLAYERS.map((id) => [id, portrait(WHO[id])])) as Record<PlayerId, string>;
const STEPS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Nach einer Störung gibt es nichts zu wählen, beim Öffnen steht die Wahl fest. */
export function PlayerChoice({ player, phase }: { player: PlayerStore; phase: TitlePhase }) {
  return phase === "failed" ? null : <Choice player={player} locked={phase === "opening"} />;
}

function Choice({ player, locked }: { player: PlayerStore; locked: boolean }) {
  const chosen = useSyncExternalStore(player.subscribe, () => player.value), box = useRef<HTMLFieldSetElement>(null);
  // Die Pfeile gelten auf dem ganzen Titel, auch wenn „Eintreten“ den Fokus hat: Dann bleibt er dort, und Eingabe tritt ein.
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      const step = STEPS[e.key];
      if (!step || e.ctrlKey || e.altKey || e.metaKey || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      const next = PLAYERS[nextIndex(PLAYERS.indexOf(player.value), step, PLAYERS.length)]!, inside = box.current?.contains(document.activeElement);
      player.choose(next);
      if (inside) box.current!.querySelector<HTMLInputElement>(`[value=${next}]`)?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [player, locked]);
  return (
    <fieldset ref={box} className="title__who" disabled={locked}>
      <legend>Wer tritt ein?</legend>
      {PLAYERS.map((id) => (
        <label key={id} data-testid={`title-player-${id}`} data-chosen={id === chosen}>
          <input type="radio" name="spielfigur" value={id} checked={id === chosen} onChange={() => player.choose(id)} />
          <span className="title__cameo"><img src={PORTRAITS[id]} alt="" draggable={false} /></span>
          <span><strong>{WHO[id].name}</strong>, {WHO[id].role}</span>
        </label>
      ))}
    </fieldset>
  );
}
