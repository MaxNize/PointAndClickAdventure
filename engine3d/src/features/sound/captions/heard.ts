// Welche Geräusche gerade als Text im Bild stehen. Ohne WebAudio und ohne Seite: Der Klang meldet, was er spielt, die Oberfläche
// (bind.ts) fragt je Bild `list`. Was im Klang verstummt, fehlt im selben Bild auch hier.
import type { Vector3 } from "three/webgpu";
import type { SoundDef } from "../../../world/schema.ts";
import type { Cue } from "../cues.ts";

export type Caption = NonNullable<SoundDef["caption"]>;
/** Ein Text im Bild. `id` bleibt gleich, solange dieselbe Quelle klingt, auch über einzelne Schläge hinweg. */
export type Heard = { id: string; room: string; caption: Caption; /** Ort des Klangs in der Welt */ at: Vector3 };

/** So lange (s) steht der Text eines Einzelgeräuschs: so lange es klingt, aber lang genug zum Lesen und nie ewig. */
export const holdOf = (seconds: number, { text }: Pick<Caption, "text">): number => Math.max(1.6 + text.length * 0.03, Math.min(seconds, 4));

/** `shows`: Gilt die Bedingung des Textes gerade? */
export function createHeard(shows: (caption: Caption) => boolean) {
  /** `left`: Sekunden, die ein Einzelgeräusch noch steht. Ein Dauerklang (`loop`) steht, solange er sich in jedem Bild meldet. */
  type Entry = Heard & { left: number; loop: boolean };
  const all = new Map<string, Entry>();
  let list: readonly Heard[] = [];
  return {
    /** `who`: wer das Geräusch macht. Zwei Figuren mit demselben Schritt haben so zwei Texte. */
    hit(room: string, { key, def, block }: Pick<Cue, "key" | "def" | "block">, at: Vector3 | undefined, who = "") {
      if (!def.caption || !at) return;
      const id = `${room}/${key}${who && `/${who}`}`, left = holdOf(block.seconds, def.caption);
      all.set(id, { id, room, caption: def.caption, at: at.clone(), left, loop: false });
    },
    /** Jedes Bild, solange der Dauerklang klingt. `at` wird nur gefragt, wenn der Text neu ist, und nennt den Ort, an dem auch der Ton steht. */
    loop(room: string, { key, def }: Pick<Cue, "key" | "def">, at: () => Vector3) {
      if (!def.caption) return;
      const id = `${room}/${key}`, known = all.get(id);
      if (known) known.left = 1; else all.set(id, { id, room, caption: def.caption, at: at(), left: 1, loop: true });
    },
    /** Einmal je Bild, nach allen Meldungen. `room`: der Raum, in dem man steht. `still`: Pause, Menü oder Tür, da steht kein Text. */
    update(dt: number, room: string, still: boolean) {
      if (still) all.clear();
      for (const e of all.values()) {
        if (e.room !== room || e.left <= 0) { all.delete(e.id); continue; }
        e.left = e.loop ? 0 : e.left - dt;
      }
      list = [...all.values()].filter((e) => shows(e.caption));
    },
    /** Nach einem Sprung: Einzelgeräusche davor gehören nicht mehr zum Bild. */
    clear() { all.clear(); list = []; },
    get list() { return list; },
  };
}
