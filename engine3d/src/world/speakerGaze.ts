// Wer spricht, den sehen alle Anwesenden an. Ausnahme: Ein Satz der Spielfigur aus dem Ansehen aus der Ferne (FA-E-89) gilt niemandem,
// da blickt keiner zu ihr hin. Der Kern meldet den Satz, bevor feststeht, woher er kommt (`faceTarget`). Deshalb nimmt `ignore` den Blick zurück.
import type { Vector3 } from "three/webgpu";
import { PLAYER, type Runtime } from "@engine/core/runtime/runtime.ts";
import type { Entry } from "./actorTypes.ts";

type Deps = { runtime: Runtime; find(key: string): Entry | undefined; /** Alle, die im Raum stehen, auch die Spielfigur */ present(): Entry[]; eyesOf(e: Entry): Vector3 };

export type SpeakerGaze = {
  /** Die laufende Effektliste ist ein Ansehen aus der Ferne: Blicke von eben zurück, und bis zu ihrem Ende keine neuen */
  ignore(): void;
  /** Einmal je Bild */
  update(): void;
  dispose(): void;
};

export function createSpeakerGaze({ runtime, find, present, eyesOf }: Deps): SpeakerGaze {
  /** Wer seit dem letzten Bild zur Spielfigur blickt, und wohin er vorher sah */
  let turned: { who: Entry; before: Vector3 | undefined }[] = [], ignoring = false;
  const heed = () => { ignoring = false; };
  const offs = [
    runtime.events.on("say", ({ actor }) => {
      const speaker = find(actor), own = actor === PLAYER;
      if (!speaker || (own && ignoring)) return;
      const others = present().filter((e) => e !== speaker);
      if (own) turned = others.map((who) => ({ who, before: who.look }));
      for (const other of others) other.lookAt(eyesOf(speaker));
    }),
    // Beides kann im selben Schritt beginnen, in dem die Liste endet, etwa wenn ein Wächter sie nach dem Satz entdeckt.
    runtime.events.on("cutsceneStarted", heed),
    runtime.events.on("dialogOpened", heed),
  ];
  return {
    ignore() {
      for (const { who, before } of turned) who.lookAt(before);
      turned = [];
      ignoring = runtime.busy;
    },
    update() {
      turned = [];
      if (!runtime.busy) heed();
    },
    dispose: () => offs.forEach((off) => off()),
  };
}
