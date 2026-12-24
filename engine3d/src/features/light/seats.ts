// Wer sitzt wo: verteilt die Lampen aus `lights.json` auf feste Plätze. Jeder Raum mit Lichtdatei hat dieselben, Figuren und
// Türen auch. Zahl und Art der Lampen stecken in jedem Programm. Sind sie überall gleich, bringt ein neuer Raum keine neuen
// Programme mit. Reine Rechnung ohne three, damit `npm run check` (room3d) volle Plätze schon vor dem Browser meldet.
import { hostOf } from "./shared.ts";
import type { LightSpec, RoomLight } from "./values.ts";

export type SlotPlan = {
  /** Für die Meldung, z. B. „Raumlampen“ */ what: string;
  /** Kegel mit eigener oder geliehener Schattenkarte, nehmen auch eine Sonne auf (slots.ts) */ shadows: number;
  /** Richtungslichter ohne Schatten */ suns: number;
  /** Kegel ohne Schatten, auch als Punktlampe */ lamps: number;
  ambient: boolean;
  /** Punktlampe für die Blitze der Effekte (effects/flashes.ts) */ flash: boolean;
};
/** `haupt`, `zweit`, `sonne-1`, `lampe-1`, `lampe-2`, `blitz`. Das Grundlicht kommt aus der Lichtdatei. */
export const ROOM_PLAN: SlotPlan = { what: "Raumlampen", shadows: 2, suns: 1, lamps: 2, ambient: false, flash: true };
export const FIGURE_PLAN: SlotPlan = { what: "Figurenlampen", shadows: 2, suns: 3, lamps: 3, ambient: true, flash: true };
/** Türen stehen in Wänden, die Blitze der Effekte erreichen sie nicht. */
export const DOOR_PLAN: SlotPlan = { ...FIGURE_PLAN, what: "Türlampen", flash: false };

/** Was in der Lichtdatei steckt, kostet im Raum keine Lampe mehr: ganz gebackene und nachgeahmte Abpraller. */
const isBaked = (s: LightSpec) => s.bake === "full" || s.standIn === true;
export const roomLamps = ({ lights }: Pick<RoomLight, "lights">, baked: boolean): LightSpec[] => lights.filter((s) => hostOf(s) === undefined && (baked ? !isBaked(s) : !s.bakedOnly));
/** Mit Lichtdatei ersetzt das Messgitter nachgeahmte Abpraller. Die ganz gebackenen Lampen behalten Figuren in Echtzeit, sie formen ihr Gesicht. */
export const figureLamps = ({ lights, figures }: Pick<RoomLight, "lights" | "figures">, baked: boolean): LightSpec[] => [...lights.filter((l) => hostOf(l) === undefined && !l.roomOnly && !l.bakedOnly && !(baked && l.layer !== undefined && l.bake === "full") && !(baked && l.standIn)), ...figures];
/** Türen stehen wie Möbel da, ohne die Säume der Figuren. Mit Lichtdatei kommt alles außer der Sonne aus dem Messgitter. */
export const doorLamps = ({ lights }: Pick<RoomLight, "lights">, baked: boolean): LightSpec[] => lights.filter((l) => hostOf(l) === undefined && !l.bakedOnly && !(baked && isBaked(l)));
/** Lampen mit Schatten in der Reihenfolge ihrer Plätze: Die erste ist das Hauptlicht, die zweite sitzt auf `zweit`. */
export const shadowNames = (specs: readonly LightSpec[]): string[] => specs.filter((s) => s.shadow).map((s) => s.name);

/**
 * Lampen je Platz, in der Reihenfolge Schatten, Sonnen, Lampen. `undefined`: Der Platz bleibt dunkel. `shadows` sind die
 * Schattenplätze des Raums: Figuren leihen die Karte vom selben Platz, auch wenn die Lampe davor nur dem Raum gilt.
 */
export function seatLamps(room: string, specs: readonly LightSpec[], plan: SlotPlan, shadows: readonly string[] = shadowNames(specs)): (LightSpec | undefined)[] {
  const fill = (some: readonly LightSpec[], count: number, kind: string, seat: (s: LightSpec, i: number) => number) => {
    const out = new Array<LightSpec | undefined>(count).fill(undefined);
    some.forEach((s, i) => { out[seat(s, i)] = s; });
    if (some.length > count || out.length > count) throw new Error(`light.slots-full: „${room}“ will ${some.length} ${plan.what} ${kind} (${some.map((s) => s.name).join(", ")}), es gibt ${count} Plätze`);
    return out;
  };
  const plain = specs.filter((s) => !s.shadow);
  return [
    ...fill(specs.filter((s) => s.shadow), plan.shadows, "mit Schatten", (s, i) => { const at = shadows.indexOf(s.name); return at < 0 ? i : at; }),
    ...fill(plain.filter((s) => s.type === "sun"), plan.suns, "vom Typ sun", (_, i) => i),
    ...fill(plain.filter((s) => s.type !== "sun"), plan.lamps, "vom Typ point oder spot", (_, i) => i),
  ];
}

/**
 * Kürzt Figuren- und Türlampen eines Raums ohne Lichtdatei auf die Plätze. Dort rechnet auch in Echtzeit, was sonst gebacken
 * ist, das können mehr Lampen sein, als es Plätze gibt. Je Art bleiben die stärksten, die erste mit Schatten immer: Sie ist das
 * Hauptlicht. Ein Raum mit Lichtdatei wird nie gekürzt, den prüft `checkSeats`.
 */
export function fitSeats(specs: readonly LightSpec[], plan: SlotPlan): { kept: LightSpec[]; dropped: string[] } {
  const kept = new Set<LightSpec>(), main = specs.find((s) => s.shadow), rank = (s: LightSpec) => (s === main ? Infinity : s.intensity);
  const keep = (some: LightSpec[], count: number) => { for (const s of some.sort((a, b) => rank(b) - rank(a)).slice(0, count)) kept.add(s); };
  keep(specs.filter((s) => s.shadow), plan.shadows);
  keep(specs.filter((s) => !s.shadow && s.type === "sun"), plan.suns);
  keep(specs.filter((s) => !s.shadow && s.type !== "sun"), plan.lamps);
  return { kept: specs.filter((s) => kept.has(s)), dropped: specs.filter((s) => !kept.has(s)).map((s) => s.name) };
}

/** Meldungen für `npm run check`: Passt jede Lampe eines Raums mit Lichtdatei auf einen Platz? */
export function checkSeats(values: RoomLight): string[] {
  const lamps = roomLamps(values, true), shadows = shadowNames(lamps), out: string[] = [];
  // Ohne Karte im Raum nähme die Lampe den Schatten einer anderen oder deren Platz, und mainLight.ts hielte sie für das Hauptlicht.
  for (const s of [...values.lights, ...values.figures]) if (s.shadow && !shadows.includes(s.name)) out.push(`light.shadow-unseated: Lampe „${s.name}“ in „${values.room}“ hat „shadow“, rechnet im Raum aber nicht in Echtzeit (bake „full“, standIn oder figures). Sie bekommt keine Schattenkarte, bitte „shadow“ weglassen oder „bake“ ändern`);
  for (const [specs, plan] of [[lamps, ROOM_PLAN], [figureLamps(values, true), FIGURE_PLAN], [doorLamps(values, true), DOOR_PLAN]] as const) {
    try { seatLamps(values.room, specs, plan, shadows); } catch (e) { out.push((e as Error).message); }
  }
  return out;
}
