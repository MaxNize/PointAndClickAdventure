// Schaltet eine Zwischensequenz Raumteile hart um (`show` ohne `fadeMs`), ist das Bild neu, obwohl die Kamera steht: Der Platz am Abend zeigt so erst
// den alten Meteor, dann den leeren Krater. Die Bildkette sähe den Schnitt nicht, und die Kanten des alten Bildes blieben stehen (render/cut.ts).
// Nach einem Schnitt ist aber das ganze Bild kurz gröber. Kleines, etwa ein Zettel, meldet deshalb nichts, seine Ränder gleicht der Verlauf selbst aus.
import type { WorldContext } from "../../world/context.ts";
import { allDrives } from "../../world/roomChecks.ts";
import type { Room3D } from "../../world/schema.ts";
import { pictureShare } from "./pictureShare.ts";

/** Ab diesem Anteil am Bild ist es ein neues Bild. */
export const LARGE = 1 / 8;

/** Knoten, die nur hart kommen und gehen. Wer blendet, zieht nichts nach. */
export function hardNodes(room: Room3D): string[] {
  const shows = allDrives(room).flatMap(({ drive }) => (drive.do === "show" ? [drive] : [])), soft = new Set(shows.filter((d) => d.fadeMs).map((d) => d.node));
  return [...new Set(shows.map((d) => d.node))].filter((node) => !soft.has(node));
}

/** Einmal je Bild rufen, wenn der Raum schon steht. Außerhalb von Sequenzen gilt es nicht: Nimmt jemand etwas vom Tisch, bleibt das übrige Bild, wie es war. */
export function createHardSwitch({ host, stage, camera }: Pick<WorldContext, "host" | "stage" | "camera">): () => void {
  const { state } = host.runtime;
  let room: string | undefined, nodes: string[] = [], seen: boolean[] = [], played = false;
  return () => {
    const { id, world, drives } = stage.active, same = id === room, playing = state.cutscenes.length > 0;
    if (!same) { room = id; nodes = hardNodes(world); }
    const now = nodes.map((node) => (drives.shown.get(node) ?? 1) > 0.5);
    // Der letzte Schritt schaltet womöglich um, dann ist die Sequenz in diesem Bild schon vorbei.
    const turned = same && (playing || played) ? nodes.filter((_, i) => now[i] !== seen[i]).flatMap((node) => stage.active.node(node) ?? []) : [];
    if (turned.length && pictureShare(turned, camera) >= LARGE) camera.userData.cut = true;
    seen = now; played = playing;
  };
}
