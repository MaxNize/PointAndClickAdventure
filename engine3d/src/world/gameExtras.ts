// Was ein Spiel an eigenem Code mitbringt. Die Engine importiert es über `@game` (tools/lib/games.mjs, `extras`) und kennt kein
// Spiel beim Namen. Alles ist freiwillig: Ein Spiel nur aus Daten hat nichts davon (noExtras.ts).
import type { ComponentType } from "react";
import type { Group, Object3D } from "three/webgpu";
import type { ContentFiles } from "@engine/core/content/load.ts";
import type { PlayerStore } from "../app/playerStore.ts";
import type { SettingsValues } from "../app/settings.ts";
import type { Desk } from "../features/director/desk.ts";
import type { SceneCamera } from "../features/director/scene.ts";
import type { TitleGate } from "../ui/title/gate.ts";
import type { BlockSpecs } from "./blockSpec.ts";
import type { WorldContext } from "./context.ts";
import type { RoomPlan } from "./stageTypes.ts";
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

/** Was ein eigener Baustein einer Szene bekommt: seine Gruppe im Raum (raumlokale Meter), Lage und Maße, und `prepare`, das ein Netz an die Lampen des Raums hängt */
export type BlockRoom = { group: Group; plan: RoomPlan; prepare(root: Object3D): void };
/** `values`: je angemeldeter Kurve eine Zahl im erlaubten Bereich. `dt` und `t` zählen auf der Uhr des Spielkerns. Netze in der Gruppe gibt die Engine frei, alles andere `dispose`. */
export type Block = { update(dt: number, values: Readonly<Record<string, number>>, now: { t: number; exposure: number }): void; dispose(): void };
export type CreateBlock = (room: BlockRoom) => Block;
/** `specs`: dieselben Angaben wie in `blocks.ts` des Spiels, die Prüfung liest sie dort. `create`: je Baustein sein Code */
export type GameBlocks = { specs: BlockSpecs; create: Readonly<Record<string, CreateBlock>> };

/**
 * Was der Titel zum Speichern anbietet (app/saving/session.ts). Mit `chapter` und `place` gibt es einen Stand: `resume()` kehrt sofort zurück,
 * danach ruft der Titel `gate.enter()`. `note` sagt, was dem Stand fehlt, `isShort`, dass er zu kurz ist, um nach einem neuen Spiel als
 * „Vorheriges Spiel“ liegen zu bleiben, `replaces`, dass er dort ein anderes ersetzt. Mit `problem` lädt der Stand nicht. In beiden Fällen ruft „Neues Spiel“ `fresh()` statt `gate.enter()`, auch nach einer Störung: Sonst säße man mit einem Stand fest, an dem der Start scheitert.
 */
export type SavedOffer = { chapter: string; place: string; note?: string; isShort?: boolean; replaces?: boolean; resume(): void; fresh(): void } | { problem: string; fresh(): void };

/** Der Ton des Spiels zum Stellen im Titel, `values` ändert sich mit jeder Meldung. Gemerkt wird er wie in der Tafel des Spiels (features/sound/store.ts). */
export type SoundValues = Pick<SettingsValues, "volume" | "music" | "muted">;
export type SoundStore = { readonly values: Readonly<SoundValues>; subscribe(listener: () => void): () => void; set(change: Partial<SoundValues>): void };

/** Kapitel und Ort in einer Zeile. Am Anfang eines Kapitels heißen beide gleich. */
export const whereOf = ({ chapter, place }: { chapter: string; place: string }): string => [...new Set([chapter, place])].filter(Boolean).join(", ");

/** `sound` kommt mit dem fertigen Spiel, vor `ready`. Beim Laden und nach einer Störung fehlt es. */
export type TitleProps = { gate: TitleGate; title: string; /** Kapitel des Stands in einem durchgehenden Spiel, ab 0 (docs/vertrag/kapitelwechsel.md) */ chapter?: number | undefined; tagline?: string | undefined; player: PlayerStore; faces?: readonly PlayerFace[] | undefined; saved?: SavedOffer | undefined; sound?: SoundStore | undefined; /** Öffnet die Liste der Spielstände (ui/pause). Fehlt, wenn es außer dem automatischen keinen gibt. */ load?: (() => void) | undefined; /** „Neues Spiel“ ist schon bestätigt: nur noch „Beginnen“ zeigen */ chosen?: boolean | undefined };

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
  /** Schreibt die Wörter im Pausenmenü, z. B. im Schriftzug des Spiels. Ohne: die Schrift der Seite. Der Knopf trägt den Text schon als `aria-label`. */
  MenuWord?: ComponentType<{ text: string }>;
  opening?: CreateOpening;
  /** Eigene Kameraszenen, z. B. zu den Zwischensequenzen des Spiels */
  scenes?: readonly CreateScene[];
  /** Eigene Bausteine der Szenen (`own` in szenen.json, docs/vertrag/szene.md) */
  blocks?: GameBlocks;
};
