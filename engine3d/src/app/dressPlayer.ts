// Zieht den Inhalt des Kerns und den Körper in der Szene nach, wenn auf dem Titel eine andere Spielfigur gewählt wird.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import type { Actors } from "../world/actors.ts";
import type { PlayerStore } from "./playerStore.ts";
import type { PlayerId } from "./variants.ts";

type Deps = { player: PlayerStore; variants: ReadonlyMap<PlayerId, ContentIndex>; runtime: Runtime; actors: Actors };

/**
 * Solange der Titel steht, wechselt mit der Wahl sofort alles: „Eintreten“ findet die Figur und ihre Texte fertig vor. Die Bühne
 * behält Lios Grundriss samt Vita als Gast. Wer Vita spielt, hat sie nicht im Inhalt, dann bleibt der Gast unsichtbar.
 */
export function keepPlayerDressed({ player, variants, runtime, actors }: Deps): void {
  const dress = () => {
    const next = variants.get(player.value)!;
    if (runtime.content !== next) runtime.replaceContent(next);
    actors.setPlayer(player.value);
    actors.refresh();
  };
  dress();
  player.subscribe(dress);
}
