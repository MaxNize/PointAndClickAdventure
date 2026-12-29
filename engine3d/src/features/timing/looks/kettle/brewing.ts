// Brauen am Kessel (FA-E-66): Der Sud zeigt seine Hitze mit Ring, Perlen, Schaum und Dampf, das Feuer brennt je Stufe, Zutaten fallen hinein.
// Gerechnet wird nichts davon hier, es folgt nur dem Kern. Welche Emitter, Knoten und Formen das sind, sagt `brew` in den Daten.
import type { Mesh, Object3D } from "three/webgpu";
import type { OpenHeat, OpenTiming } from "../../source.ts";
import type { LookFrame, LookRoom } from "../look.ts";
import type { createBrew } from "./brew.ts";
import { createBubbles } from "./bubbles.ts";
import { createDrops, type DropKind } from "./drops.ts";
import type { BrewView } from "../../../../world/timingSchema.ts";
import { createFlames } from "./flames.ts";
import { heatLook, type HeatLook } from "./heatLook.ts";

/** So schnell ziehen die Schlieren, wenn der Sud ruhig liegt und wenn er wallt (rad/s) */
const SLOW = 0.12, FAST = 2.2;
/** So lange leuchtet der fertige Trank auf (s). */
const SHINE = 1.5;
/** Der Kern lässt die Hitze beim Überkochen stehen, wo sie war. Zu sehen ist ein Sud, der wallt. */
const seen = (heat: OpenHeat, over: boolean, warn: number) => heatLook(over ? { ...heat, heat: heat.max, fits: false } : heat, warn);
/** Schaum als Warnung in Stufen */
const frothOf = ({ foam }: HeatLook) => (foam > 0.6 ? 2 : foam > 0.15 ? 1 : 0);
type Brew = ReturnType<typeof createBrew>;

/** `brew`: Haut und Schlieren des Suds, `pale`: Schlieren des Assets */
export function createBrewing(room: LookRoom, brew: Brew, pale: Mesh) {
  const { drives, node, library } = room, bubbles = createBubbles(pale), drops = createDrops(library, (x, z) => brew.burst(x, z, 0)), flames = createFlames(room);
  let steam: string | undefined, on = false, clear = false;
  /** Was in der nahen Ansicht fehlt, samt Zustand davor */
  const away = new Map<Object3D, boolean>();
  const hide = (names: readonly string[]) => { for (const name of names) { const o = node(name); if (!o) continue; if (!away.has(o)) away.set(o, o.visible); o.visible = false; } };
  const show = () => { for (const [o, was] of away) o.visible = was; away.clear(); };
  /** Im selben Bild wieder alles wie im Raum, auch wenn die Uhr steht */
  const rest = () => {
    if (!on) return;
    on = clear = false;
    flames.rest(); drops.clear(); bubbles.rest(); brew.drag(0); brew.still(0); brew.clear(); show();
    if (steam !== undefined) drives.thin.delete(steam);
    steam = undefined;
  };
  /** Die nahe Ansicht: Feuer, Dampf und was im Weg ist */
  const near = ({ playedSec, still }: LookFrame, data: BrewView, heat: OpenHeat, look: HeatLook) => {
    flames.update(playedSec, data, heat.flame, still ? 0 : heat.sway);
    steam = data.steam;
    if (steam !== undefined) drives.thin.set(steam, look.steam);
    hide(data.unseen ?? []);
  };
  const pot = (now: LookFrame, phase: OpenTiming["phase"], data: BrewView, heat: OpenHeat, faults: number) => {
    const over = phase === "boiled", done = now.last === true && phase === "solved", look = seen(heat, over, data.warn), froth = over ? 0 : frothOf(look);
    on = true;
    if (now.near) near(now, data, heat, look);
    if (done && !clear) brew.shine(SHINE);
    clear = done;
    bubbles.update(now.playedSec, now.near && !done ? look : undefined, Math.min(2, Math.ceil(Math.max(faults, froth))));
    drops.update(now.playedSec, heat.pulls, now.still);
    brew.still(done ? 1 : look.still); brew.drag(SLOW + (FAST - SLOW) * look.roll);
    return froth;
  };
  return {
    meshes: [...bubbles.meshes, drops.group],
    /** Liefert die Stufe des Schaums (0 bis 2), der vor zu viel Hitze warnt. `faults`: Stufe, bis zu der ihn die Fehler heben */
    update(now: LookFrame, faults: number): number {
      const { open, spec, heat } = now;
      if (!open || !heat || !spec?.brew) { rest(); return 0; }
      return pot(now, open.phase, spec.brew, heat, faults);
    },
    drop(item: string, kind: DropKind, spec: LookFrame["spec"]) { const form = spec?.brew?.drops[item]; if (form) drops.fall(item, form, kind); },
    rest,
    dispose() { rest(); bubbles.dispose(); drops.dispose(); },
  };
}
