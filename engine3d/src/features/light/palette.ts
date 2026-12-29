// Farbwelten im Spiel (world/palettes.ts, docs/vertrag/farbwelten.md): Welche gerade gilt, und womit sie das Licht eines Raums malnimmt.
//
// Jeder Raum mit `look.palette` hat je Rolle einen Faktor. Lampen, Grundlicht und Dunst zeigen mit `by` auf den ihrer Rolle, `ink`
// rechnet ihn beim Setzen einer Farbe ein. Beim Wechsel ändern sich nur die Zahlen darin: Wer eine Farbe danach neu setzt, bekommt
// die richtige, keine Lampe und keine Liste entsteht neu. Räume ohne `look.palette` und Lampen ohne Rolle haben kein `by`.
import type { Color, Object3D } from "three/webgpu";
import type { WorldState } from "@engine/core/state/conditions.ts";
import type { Mixer } from "../../render/baked/mixer.ts";
import type { LightFile } from "../../render/baked/lightFile.ts";
import { tintProbes } from "../../render/baked/tint.ts";
import { afterStart } from "../../world/layer.ts";
import { paintedUnder, showVersions } from "../../world/paintedVersions.ts";
import { factorOf, paletteNow, ROLES, type Palettes, type Rgb, type Role } from "../../world/palettes.ts";
import type { LightSpec, RoomLight } from "./values.ts";

/** Faktor je Kanal, linear. Er darf über 1 liegen und wird nie auf 8 Bit gerundet. */
type Inked = { by?: Rgb };
type RoomTint = { /** `look.palette` */ home: string; by: Record<Role, [number, number, number]> };
type Tinted = RoomLight & { tint?: RoomTint };

const tintOf = (values: RoomLight) => (values as Tinted).tint;
const byOf = (owner: object) => (owner as Inked).by;

/** Setzt eine Farbe aus den Lichtwerten, samt Faktor der Farbwelt. `owner`: Lampe, Grundlicht, Lichtbahn oder `picture`, wo sie steht */
export function ink(out: Color, hex: number, owner: object): Color {
  const by = byOf(owner);
  out.set(hex);
  if (by) { out.r *= by[0]; out.g *= by[1]; out.b *= by[2]; }
  return out;
}

/** Hängt den Werten eines Raums die Faktoren seiner Rollen an. Ohne `home` (`look.palette`) bleibt es dasselbe Objekt. */
export function withPalette(values: RoomLight, home: string | undefined): RoomLight {
  if (home === undefined) return values;
  const by = Object.fromEntries(ROLES.map((role) => [role, [1, 1, 1]])) as unknown as RoomTint["by"];
  const lamp = (l: LightSpec): LightSpec => { const { role } = l as { role?: Role }; return role === undefined ? l : Object.assign({ ...l }, { by: by[role] }); };
  const tinted: Tinted = {
    ...values, lights: values.lights.map(lamp), figures: values.figures.map(lamp), ambient: Object.assign({ ...values.ambient }, { by: by.schatten }), picture: Object.assign({ ...values.picture }, { by: by.dunst }),
    ...(values.shaft && { shaft: Object.assign({ ...values.shaft }, { by: by.dunst }) }), tint: { home, by },
  };
  return tinted;
}
export const hasPalette = (values: RoomLight): boolean => tintOf(values) !== undefined;

/** Schreibt die Faktoren für die Farbwelt `now`. Gilt keine, bleibt das Licht, wie es im Raum steht. */
function setTint({ home, by }: RoomTint, { palettes }: Palettes, now: string | undefined): void {
  const from = palettes.get(home), to = palettes.get(now ?? "");
  for (const role of ROLES) Object.assign(by[role], from && to ? factorOf(to, from, role) : [1, 1, 1]);
}

export type PaletteSwitch = {
  /** Name der geltenden Farbwelt */
  readonly now: string | undefined;
  /** Lichtkante der geltenden Farbwelt (`kante`), linear. Ohne Angabe die Vorgabe der Materialien. */
  readonly edge: Rgb | undefined;
  /** Zählt mit jedem Wechsel hoch */
  readonly version: number;
  /** Fragt die Regeln, höchstens einmal je Bild rufen. `true`: Es gilt eine andere, die Faktoren aller Räume sind neu und wer folgt, ist umgefärbt. */
  update(): boolean;
  /** `paint` färbt einen stehenden Raum nach jedem Wechsel neu. `since`: `version` zu Beginn seines Aufbaus, wechselte sie schon dabei, färbt es sofort. Räume ohne Farbwelt folgen nicht. */
  follow(values: RoomLight, since: number, paint: () => void): () => void;
  /** Zeigt unter `root` die gemalten Fassungen der geltenden Farbwelt, auch in Räumen ohne `look.palette` */
  followPainted(root: Object3D): () => void;
  /**
   * Tönt den Putz eines Raums mit `look.palette` nach der geltenden Farbwelt (`putz`). `tint`: Regler des Materials auf seinem Platz, erst
   * geholt, wenn eine Farbwelt ihn braucht. Die Rückgabe stellt ihn zurück, denn auf den Platz setzt sich der nächste Raum.
   */
  followPlaster(values: RoomLight, tint: () => Color): () => void;
  /** Zählung für die Spiegelung eines Raums, ohne Farbwelt immer 0 */
  countOf(values: RoomLight): number;
};

/** Eine für alle Räume, auch für die, die erst noch laden. So haben zwei Räume an einer Tür nie verschiedene Farbwelten. */
export function createPaletteSwitch(all: Palettes, rooms: readonly RoomLight[], state: () => WorldState & { readonly room?: string }): PaletteSwitch {
  const tints = rooms.flatMap((r) => tintOf(r) ?? []);
  const painters = new Set<() => void>(), join = (paint: () => void) => { painters.add(paint); return () => void painters.delete(paint); };
  let now: string | undefined, version = 0;
  return {
    get now() { return now; },
    get edge() { return all.palettes.get(now ?? "")?.edge; },
    get version() { return version; },
    update() {
      const next = all.rules.length ? paletteNow(all.rules, afterStart(all.opening, state())) : undefined;
      if (next === now) return false;
      now = next; version++;
      for (const tint of tints) setTint(tint, all, now);
      for (const paint of painters) paint();
      return true;
    },
    follow(values, since, paint) {
      if (!hasPalette(values)) return () => {};
      if (since !== version) paint();
      return join(paint);
    },
    followPainted(root) {
      const painted = paintedUnder(root), paint = () => showVersions(painted, now, all.palettes);
      paint();
      return painted.length ? join(paint) : () => {};
    },
    followPlaster(values, tint) {
      if (!hasPalette(values)) return () => {};
      let toned: Color | undefined;
      const paint = () => {
        const by = all.palettes.get(now ?? "")?.plaster;
        if (by) (toned ??= tint()).setRGB(...by); else toned?.setRGB(1, 1, 1);
      };
      paint();
      const leave = join(paint);
      return () => { leave(); toned?.setRGB(1, 1, 1); };
    },
    countOf: (values) => (hasPalette(values) ? version : 0),
  };
}

/** Schichten aus tools/licht/write.ts: das Grundlicht und alle Lampen ohne `layer` */
const GROUND = "grund", CALM = "ruhe";
/** Faktor je gebackener Schicht. Alle Lampen einer Schicht haben dieselbe Rolle (`palette.layer-mixed`), eine genügt. */
export function layerTints(values: RoomLight, layers: readonly string[]): Map<string, Rgb> {
  const ofLamps = (layer: string) => values.lights.filter((l) => l.bake !== "none" && (l.layer ?? CALM) === layer).map(byOf).find((by) => by !== undefined);
  return new Map(layers.flatMap((layer): [string, Rgb][] => { const by = layer === GROUND ? byOf(values.ambient) : ofLamps(layer); return by ? [[layer, by]] : []; }));
}

/** Färbt das gebackene Licht eines Raums: Schichten im Mischer, Messpunkte und Türlicht. Die Rückgabe tut es nach jedem Wechsel wieder. */
export function dyeBaked(values: RoomLight, mixer: Pick<Mixer, "tint">, file: Pick<LightFile, "layers" | "probeData" | "doors">): () => void {
  if (!hasPalette(values)) return () => {};
  const tints = layerTints(values, file.layers), points = tintProbes(file);
  const dye = () => { for (const [layer, by] of tints) { points(layer, by); mixer.tint(layer, by); } };
  dye();
  return dye;
}
