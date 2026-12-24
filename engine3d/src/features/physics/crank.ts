// Ablauf am Spender: spielt `kurbeln` oder `klonk` und sagt, was die Schüttung dabei erlebt. Ohne Rechenfaden, prüfbar in Node.
import { AnimationMixer, type AnimationAction } from "three/webgpu";
import type { LoadedAsset } from "../../world/assets.ts";
import type { ToWorker } from "./messages.ts";

/** Sekunden im Clip `kurbeln` (assets-src/spender/works.ts): Rad fällt durchs Loch, Klappe schwingt auf */
const DROP = 0.56, FLAP = 0.8;
/** Das alte Rad geht aus der Schale in Lios Tasche, bevor das neue kommt. */
const TAKEN = [0.12, 0.3] as const;
/** Rasten der Kurbel, die das Gehäuse und die Räder erzittern lassen */
const CLICKS = [0.14, 0.28, 0.42] as const;
/** Anschlag der Sperre im Clip `klonk` */
const JAM = 0.1;

export type Crank = {
  start(clip: "kurbeln" | "klonk"): void;
  /** Größe des Rads in der Schale, 1 außer beim Wechsel */
  readonly tray: number;
  update(dt: number): void;
};

export function createCrank(asset: LoadedAsset, send: (m: ToWorker) => void): Crank | undefined {
  const plate = asset.node("teller-dreh"), mixer = new AnimationMixer(asset.root), actions = new Map<string, AnimationAction>();
  for (const name of ["kurbeln", "klonk"]) { const clip = asset.clips.find((c) => c.name === name); if (clip) actions.set(name, mixer.clipAction(clip)); }
  if (!plate || actions.size < 2) { console.error("physics.spender-clips: Dem Spender fehlen „kurbeln“, „klonk“ oder „teller-dreh“"); return undefined; }
  const angleNow = () => 2 * Math.atan2(plate.quaternion.z, plate.quaternion.w);
  let playing: AnimationAction | undefined, name = "", t = 0, angle = 0, tray = 1;
  return {
    get tray() { return tray; },
    start(next) {
      playing?.stop();
      [name, t, tray] = [next, 0, 1];
      playing = actions.get(next)!.reset().play();
      mixer.update(0);
      angle = angleNow();
    },
    update(dt) {
      if (!playing || dt <= 0) return;
      const before = t, passed = (at: number) => before < at && t >= at;
      t += dt;
      playing.time = Math.min(t, playing.getClip().duration);
      mixer.update(0);
      // Die Tellerachse zeigt nach unten, deshalb dreht der Boden der Kugel von oben gesehen andersherum.
      const now = angleNow();
      if (now !== angle) send({ do: "turn", angle: angle - now });
      angle = now;
      if (name === "kurbeln") {
        if (CLICKS.some(passed)) send({ do: "jolt", speed: 0.2 });
        if (passed(DROP)) { send({ do: "release" }); send({ do: "jolt", speed: 0.4 }); }
        if (passed(FLAP)) send({ do: "deliver" });
        tray = t < TAKEN[0] || t >= FLAP ? 1 : Math.max(0, 1 - (t - TAKEN[0]) / (TAKEN[1] - TAKEN[0]));
      } else if (passed(JAM)) send({ do: "jolt", speed: 0.55 });
      if (t < playing.getClip().duration) return;
      // Eine Tasche weiter sieht der Teller aus wie am Anfang, das Zurücksetzen fällt also nicht auf.
      playing.stop();
      playing = undefined;
    },
  };
}
