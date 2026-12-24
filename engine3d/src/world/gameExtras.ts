// Was ein Spiel an eigenem Code mitbringt. Die Engine importiert es über `@game` (tools/lib/games.mjs, `extras`) und kennt kein
// Spiel beim Namen. Alles ist freiwillig: Ein Spiel nur aus Daten hat nichts davon (noExtras.ts).
import type { ComponentType } from "react";
import type { ContentFiles } from "@engine/core/content/load.ts";
import type { PlayerStore } from "../app/playerStore.ts";
import type { Desk } from "../features/director/desk.ts";
import type { SceneCamera } from "../features/director/scene.ts";
import type { TitleGate } from "../ui/title/gate.ts";
import type { WorldContext } from "./context.ts";
import type { CameraGoal } from "./viewCamera.ts";

/** Eine Figur zur Wahl auf dem Titel. `svg`: Zeichnung, aus der das Bildnis kommt, `box`: Ausschnitt von Kopf und Schultern */
export type PlayerFace = { id: string; name: string; role: string; svg: string; view: string; box: string };

/**
 * Eröffnung: alles zwischen dem Klick auf dem Titel und dem ersten Bild, in dem man spielt. Sie hängt sich beim Bauen mit
 * `titleGate.openWith` an den Titel und führt die Kamera über das Pult (`desk.claim`): Ort, Schärfe, Belichtung und Balken. Der Kern
 * läuft erst los, wenn das Versprechen aus `openWith` erfüllt ist. Bis dahin nimmt er keine Befehle an, Knöpfe und Inventar sind
 * ausgeblendet. Was die Eröffnung selbst zeigt, etwa ein Zitat, legt sie als eigenes Element über das Bild.
 */
export type Opening = {
  /** Vor dem Kamerapult: Zeit weiterdrehen */ update(dtSec: number): void;
  /** Nach dem Kamerapult, die Kamera dieses Bildes steht fest: eigenes Bild darüberlegen */ draw?(): void;
  /** false: Weitere Räume dürfen schon während der Eröffnung übersetzen. Ohne Angabe warten sie bis zu ihrem Ende, sonst stockte die Fahrt. */ readonly moving?: boolean;
  /** true: Knöpfe und Inventar bleiben stehen, weil die Eröffnung sie mit eigenem Bild verdeckt */ readonly keepsUi?: boolean;
  /** Räumt alles ab, was sie zeigt und womit sie zuhört. Nach einem Fehler in `update` oder `draw` kommt das mitten in der Fahrt. */ dispose(): void;
};
/** `home`: Bild der Folgekamera, mit dem das Spiel beginnt und bei dem die Eröffnung endet */
export type CreateOpening = (ctx: WorldContext, desk: Desk, home: () => CameraGoal) => Opening;
/** Kameraszene wie die in features/director: `update` jedes Bild außer während eines Raumwechsels, `reset` an dessen Anfang und Ende, dann sind alte Plätze am Pult verbraucht. */
export type CreateScene = (ctx: WorldContext, desk: Desk) => SceneCamera;

export type TitleProps = { gate: TitleGate; title: string; tagline?: string | undefined; player: PlayerStore; faces?: readonly PlayerFace[] | undefined };

export type GameExtras = {
  /** Spielfiguren zur Wahl, die erste ist die Vorgabe. Ohne: genau eine, `player` aus game.json */
  players?: {
    faces: readonly PlayerFace[];
    /** Inhalt je Spielfigur. `ready`: Gibt es Modell und Angaben zu dieser Figur? */
    files(all: ContentFiles, ready: (figure: string) => boolean): Readonly<Record<string, ContentFiles>>;
  };
  /** Satz unter dem Namen auf dem Titel */
  tagline?: string;
  /** Eigener Titel statt des Kabinetts. Er zeigt `gate.view` (Ladestand, Störung) und ruft `gate.enter()`. */
  Title?: ComponentType<TitleProps>;
  opening?: CreateOpening;
  /** Eigene Kameraszenen, z. B. zu den Zwischensequenzen des Spiels */
  scenes?: readonly CreateScene[];
};
