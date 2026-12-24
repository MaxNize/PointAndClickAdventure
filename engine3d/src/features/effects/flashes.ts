// Lichtblitze der Effekte. Jeder Raum hat eine Punktlampe dafür, Figuren teilen sich eine. Leuchten mehrere Effekte
// zugleich, gilt der hellste. Die Lampen sind immer da und nur dunkel, denn jede neue Lampe hieße, alle Programme des Raums
// neu zu übersetzen. Räume mit festen Plätzen (features/light/seats.ts) bringen sie schon mit, sonst kommt sie hier dazu.
import { Color, PointLight, Vector3 } from "three/webgpu";
import type { LightGroup, Stage } from "../../world/stage.ts";
import type { Light as LightDef } from "../../world/schema.ts";
import { FLASH } from "../light/slots.ts";

/** Was ein Effekt gerade leuchtet, raumlokal */
export type Flash = { group: LightGroup; peak: number; position: Vector3; color: Color; intensity: number; distance: number };

const DEFAULT = { color: "#ffb765", intensity: 16, range: 5 }, FIGURES = "shared";

export function createFlashes(stage: Stage) {
  const all: Flash[] = [], groups = new Set<LightGroup>(), own: PointLight[] = [];
  let used = 0;
  const lampOf = (group: LightGroup) => stage.lights(group).find((l) => l.name === FLASH) as PointLight | undefined;
  /** features/light setzt beim Laden ganze Lichtgruppen neu, danach muss jede wieder ihre Lampe haben. */
  const ensure = () => {
    if (!all.length) return;
    for (const group of [...groups, FIGURES]) {
      if (lampOf(group)) continue;
      const lamp = new PointLight(DEFAULT.color, 0, DEFAULT.range, 2);
      lamp.name = FLASH;
      own.push(lamp);
      stage.setLights(group, [...stage.lights(group), lamp]);
    }
  };
  const brightest = (group?: LightGroup) => { let best: Flash | undefined; for (const f of all) if ((group === undefined || f.group === group) && f.intensity > (best?.intensity ?? 0)) best = f; return best; };
  const show = (lamp: PointLight, flash: Flash | undefined) => {
    lamp.intensity = flash?.intensity ?? 0;
    if (!flash) return;
    lamp.position.copy(flash.position); lamp.color.copy(flash.color); lamp.distance = flash.distance;
  };
  return {
    ensure,
    /** Vor dem Neuaufbau derselben Effekte: `add` gibt dann der Reihe nach die alten Blitze wieder her. */
    reuse() { used = 0; },
    add(group: LightGroup, def: LightDef | undefined): Flash {
      const old = all[used++];
      if (old) {
        if (old.group !== group) throw new Error(`flash.order: Blitz ${used} gehört zu „${old.group}“, nicht zu „${group}“`);
        old.intensity = 0;
        return old;
      }
      const { color, intensity, range } = { ...DEFAULT, ...def }, flash: Flash = { group, peak: intensity, position: new Vector3(), color: new Color(color), intensity: 0, distance: range };
      all.push(flash); groups.add(group);
      return flash;
    },
    /** Nach allen `intensity`: Der hellste Blitz im Raum leuchtet dort, der hellste von allen auf den Figuren. */
    update() {
      ensure();
      for (const group of groups) show(lampOf(group)!, brightest(group));
      const lamp = lampOf(FIGURES), best = brightest();
      if (!lamp) return;
      show(lamp, best);
      // Figurenlampen gelten in Weltachsen, der Blitz steht in denen seines Raums.
      if (best) lampOf(best.group)!.getWorldPosition(lamp.position);
    },
    dispose() {
      for (const f of all) f.intensity = 0;
      for (const group of all.length ? [...groups, FIGURES] : []) {
        const lamp = lampOf(group);
        if (!lamp) continue;
        lamp.intensity = 0;
        if (own.includes(lamp)) stage.setLights(group, stage.lights(group).filter((l) => l !== lamp));
      }
    },
  };
}
