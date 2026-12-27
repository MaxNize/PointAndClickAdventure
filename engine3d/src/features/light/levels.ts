// Pegel der Lampen: Was der Spielstand schaltet (`do: light` in world3d), gibt der Schicht in der Lichtdatei und den
// Lampen in Echtzeit dieselbe Stärke. Es ändern sich nur Zahlen, nie die Lampenliste, sonst müsste three Programme bauen.
import { Color, HemisphereLight, MathUtils, Vector3, type Light } from "three/webgpu";
import type { RoomDrives } from "../../world/drives.ts";
import type { Mixer } from "../../render/baked/mixer.ts";
import { ink } from "./palette.ts";
import { partnerOf, seatOf } from "./shared.ts";
import { HANDOVER, sharedStands, standLevel, standPlace, sunOf } from "./stands.ts";
import type { LightSpec, RoomLight } from "./values.ts";

/** Schicht mit allem Ruhenden aus tools/licht/write.ts */
const CALM = "ruhe";
/** Höchstens so oft je Sekunde wird neu gemischt, kleinere Schritte als STEP sieht niemand. */
const RATE = 30, STEP = 1 / 256;

/** Stärke einer Lampe, 1 = wie in `lights.json`. Bei `look.dim` gehen die ruhenden zurück, während die genannte an ist. */
export function lampLevel({ dim, lights = [] }: Pick<RoomLight, "dim"> & Partial<Pick<RoomLight, "lights">>, drives: Pick<RoomDrives, "lightLevel">, spec: Pick<LightSpec, "name" | "layer">): number {
  const { name, layer } = spec, sun = sunOf({ lights }, spec), next = lights.find((l) => seatOf(l) === name);
  if (sun) return standLevel({ lights }, drives, sun, name);
  let own = drives.lightLevel(name);
  if (seatOf(spec) !== undefined) own = Math.max(0, own - HANDOVER) / (1 - HANDOVER);
  if (next) own *= Math.max(0, 1 - drives.lightLevel(next.name) / HANDOVER);
  return dim && layer === undefined && name !== dim.by ? own * calmLevel({ dim }, drives) : own;
}
const calmLevel = ({ dim }: Pick<RoomLight, "dim">, drives: Pick<RoomDrives, "lightLevel">) => (dim ? MathUtils.lerp(1, dim.to, Math.min(1, drives.lightLevel(dim.by))) : 1);

/** Lampen einer Schicht schalten zusammen. Es gilt die hellste, damit auch eine Lampe ohne Schalter die Schicht hält. Zwei Stände einer Sonne zählen zusammen. */
export function layerWeights(values: RoomLight, drives: Pick<RoomDrives, "lightLevel">, out = new Map<string, number>()): Map<string, number> {
  out.clear();
  out.set(CALM, calmLevel(values, drives));
  for (const l of values.lights) if (l.layer !== undefined && l.bake !== "none") out.set(l.layer, Math.max(out.get(l.layer) ?? 0, sharedStands(values, drives, l) ?? lampLevel(values, drives, l)));
  return out;
}

/**
 * Farbe und Stärke am Platz einer Lampe: sie selbst und alle, die mit ihr scheinen (`with`). Licht aus derselben Richtung
 * addiert sich. Ist keine an, ist die Stärke 0 und der Shader überspringt den Platz.
 */
export function sharedLight(values: RoomLight, drives: Pick<RoomDrives, "lightLevel">, host: LightSpec, color: Color, tint = new Color(), /** Ohne Lampen, die nur dem Raum gelten */ figures = false): number {
  let total = 0;
  let r = 0, g = 0, b = 0;
  for (const s of values.lights) if ((s === host || partnerOf(s) === host.name) && !(figures && s.roomOnly)) {
    const power = s.intensity * lampLevel(values, drives, s);
    ink(tint, s.color, s); total += power;
    r += tint.r * power; g += tint.g * power; b += tint.b * power;
  }
  if (total > 0) color.setRGB(r / total, g / total, b / total);
  return total;
}

export type RoomLevels = { /** Wandert gerade eine Sonne von einem Stand zum nächsten? */ gliding(): boolean; /** `force`: auch wenn der Raum nicht zu sehen ist, für den Anfang */ update(dtSec: number, force?: boolean): void; /** Die Farbwelt hat gewechselt: Dieselben Lampen bekommen neue Farben. */ paint(): void };

export function createLevels(values: RoomLight, drives: Pick<RoomDrives, "lightLevel">, { lights, mixer, layers = [], shown, night, seat, move }: { /** Neuer Ort einer Sonne mit Ständen, raumlokal */ move?: (host: string, position: Vector3, target: Vector3) => void; /** Setzt eine andere Lampe auf den Platz von `host`, statt `before` */ seat?: (host: string, before: string, spec: LightSpec) => void; /** Echtzeitlampen des Raums, am Namen erkannt */ lights: readonly Light[]; mixer?: Pick<Mixer, "set">; /** Schichten der Lichtdatei. Eine ältere kennt neue Schalter noch nicht. */ layers?: readonly string[]; shown: () => boolean; /** Wie weit es Nacht ist, 0 bis 1: die Lampe aus `look.dim`. Für den Himmel. */ night?: (level: number) => void }): RoomLevels {
  const lamps = lights.flatMap((light) => { const spec = values.lights.find((l) => l.name === light.name); return spec ? [{ light, spec, full: light.intensity, joined: values.lights.some((l) => partnerOf(l) === spec.name), next: values.lights.find((l) => seatOf(l) === spec.name), sits: spec }] : []; }), set = new Map<string, number>(), weights = new Map<string, number>();
  const suns = values.lights.filter((l) => sunOf(values, l)?.name === l.name).map((spec) => ({ spec, at: new Vector3(...spec.position), glides: false })), place = { position: new Vector3(), target: new Vector3() };
  /** Jedes Bild, nicht im Takt der Mischung: Ein Schatten, der in Stufen wandert, fällt auf. */
  const glide = (force: boolean) => {
    if (force || shown()) for (const sun of suns) {
      sun.glides = standPlace(values, drives, sun.spec, place, sun.at) && place.position.distanceToSquared(sun.at) > 1e-10;
      if (sun.glides) { sun.at.copy(place.position); move?.(sun.spec.name, place.position, place.target); }
    }
  };
  let wait = 0;
  const levels: RoomLevels = {
    gliding: () => suns.some((s) => s.glides),
    paint() {
      for (const { light, sits } of lamps) ink(light.color, sits.color, sits);
      // Nur ohne Lichtdatei: Auf festen Plätzen steht das Grundlicht in der Datei.
      for (const l of lights) if (l instanceof HemisphereLight && l.intensity > 0) { ink(l.color, values.ambient.sky, values.ambient); ink(l.groundColor, values.ambient.ground, values.ambient); }
      levels.update(0, true); // Partnerinnen am selben Platz mischen ihre Farbe dort
    },
    update(dtSec, force = false) {
      wait -= dtSec;
      glide(force);
      if (!force && (wait > 0 || !shown())) return;
      wait = 1 / RATE;
      for (const lamp of lamps) {
        const { light, spec, full, joined, next } = lamp;
        if (next) {
          const now = lampLevel(values, drives, next) > 0 ? next : spec;
          if (now !== lamp.sits) { seat?.(spec.name, lamp.sits.name, now); lamp.sits = now; }
          light.intensity = now.intensity * lampLevel(values, drives, now);
        } else light.intensity = joined ? sharedLight(values, drives, spec, light.color) : full * lampLevel(values, drives, spec);
      }
      if (night && values.dim) night(Math.min(1, drives.lightLevel(values.dim.by)));
      if (mixer) for (const [layer, weight] of layerWeights(values, drives, weights)) {
        if (!layers.includes(layer)) continue;
        const before = set.get(layer), end = weight === 0 || weight === 1;
        if (before !== undefined && (end ? before === weight : Math.abs(before - weight) < STEP)) continue;
        set.set(layer, weight); mixer.set(layer, weight);
      }
    },
  };
  return levels;
}
