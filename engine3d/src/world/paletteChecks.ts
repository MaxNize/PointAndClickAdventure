// Prüft einen Raum gegen die Farbwelten seines Spiels (palettes.ts): Lampen, Schichten, Bildstimmungen, gemalte Fassungen. Fehler in
// farbwelten.json selbst meldet composePalettes. Regeln: docs/vertrag/farbwelten.md.
import type { Effects, Mood } from "./effects.ts";
import type { Issue } from "./issues.ts";
import { factorOf, linearOf, ROLES, unknownPalette, versionOf, type Palettes, type Rgb, type Role } from "./palettes.ts";
import { allDrives } from "./roomChecks.ts";
import type { ComposedRoom } from "./room3d.ts";
import type { Light } from "./schema.ts";

/** Asset → Teil → Farbwelten seiner Fassungen (`palettes` im Bericht des Assets). Das Teil heißt "", wenn die Fassung unter keinem hängt. */
export type PaintedVersions = ReadonlyMap<string, Readonly<Record<string, readonly string[]>>>;
/** `known`: Farbwelten aller Spiele. Ein Asset gehört allen, im Prolog darf es schon die Fassung für Kapitel 1 tragen. */
export type PaletteOptions = { painted?: PaintedVersions; known?: Iterable<string> };

const lampsFile = (id: string) => `world3d/${id}/lights.json`;
const error = (code: string, file: string, path: string | undefined, message: string): Issue => ({ level: "error", code, file, ...(path !== undefined && { path }), message });

/** Lampen, die gebacken werden, je Schicht. Der Rechenschritt liest nur `lights.json` und wählt ebenso (tools/licht/bake.ts). */
function bakedLayers({ room, origins }: ComposedRoom): Map<string, [string, Light][]> {
  const layers = new Map<string, [string, Light][]>();
  for (const [name, l] of Object.entries(room.lights)) {
    if (l.figures || l.bake === "none" || origins.get(`lights.${name}`) !== lampsFile(room.id)) continue;
    layers.set(l.layer ?? "", [...(layers.get(l.layer ?? "") ?? []), [name, l]]);
  }
  return layers;
}

function checkLamps(composed: ComposedRoom, { palettes }: Palettes): Issue[] {
  const { room, origins } = composed, home = room.look?.palette, lamps = Object.entries(room.lights).filter(([, l]) => l.role !== undefined);
  const lost = home === undefined || palettes.has(home) ? [] : [unknownPalette(origins.get("look") ?? lampsFile(room.id), "look.palette", home, palettes.keys())];
  const homeless = home === undefined ? lamps.map(([name, l]) => error("palette.home-missing", origins.get(`lights.${name}`) ?? lampsFile(room.id), `lights.${name}.role`, `„${l.role}“ wirkt erst, wenn „look.palette“ nennt, in welcher Farbwelt die Lampen geschrieben sind`)) : [];
  const mixed = [...bakedLayers(composed)].flatMap(([layer, members]) => {
    const roles = [...new Set(members.map(([, l]) => l.role))];
    if (roles.length < 2) return [];
    const groups = roles.map((role) => `${role ? `„${role}“` : "ohne Rolle"} (${members.filter(([, l]) => l.role === role).map(([name]) => name).join(", ")})`);
    return [error("palette.layer-mixed", lampsFile(room.id), "lights", `${layer ? `Die Schicht „${layer}“` : "Die Schicht der Lampen ohne „layer“"} ist ein einziges gebackenes Licht, ihre Lampen haben aber verschiedene Rollen: ${groups.join(", ")}`)];
  });
  return [...lost, ...homeless, ...mixed];
}

const colorsOf = (m: Mood): string[] => [...(["tint", "shadows", "lights"] as const).filter((k) => m[k] !== undefined), ...(m.saturation !== undefined && m.saturation !== 1 ? ["saturation"] : [])];

/** Stimmungen, die der Raum benutzt oder die in jedem Raum gelten, mit ihrer ersten Fundstelle */
function usedMoods({ room, origins }: ComposedRoom, { rules }: Effects): Map<string, { file: string; path: string }> {
  const base = `world3d/${room.id}/base.json`, used = new Map<string, { file: string; path: string }>(), note = (name: string, file: string, path: string) => { if (!used.has(name)) used.set(name, { file, path }); };
  if (room.mood !== undefined) note(room.mood, origins.get("mood") ?? base, "mood");
  for (const { drive, key, path } of allDrives(room)) if (drive.do === "mood") note(drive.mood, origins.get(key) ?? base, `${path}.mood`);
  rules.forEach((r, i) => note(r.mood, "world3d/effekte/stimmungen.json", `rules[${i}].mood`));
  return used;
}

function checkMoods(composed: ComposedRoom, effects: Effects): Issue[] {
  if (composed.room.look?.palette === undefined) return [];
  return [...usedMoods(composed, effects)].flatMap(([name, { file, path }]) => {
    const found = colorsOf(effects.moods.get(name) ?? {});
    return found.length ? [error("palette.mood-tint", file, path, `Die Stimmung „${name}“ färbt mit ${found.map((f) => `„${f}“`).join(", ")} das ganze Bild, auch Leuchtfarben. „${composed.room.id}“ hat eine Farbwelt, dort sind nur Belichtung und Kontrast erlaubt`)] : [];
  });
}

function checkVersions({ room, origins }: ComposedRoom, { palettes, rules }: Palettes, { painted = new Map(), known = palettes.keys() }: PaletteOptions): Issue[] {
  const shown = new Set(allDrives(room).flatMap(({ drive }) => (drive.do === "show" ? [drive.node as string] : []))), names = new Set(known), wanted = [...new Set(rules.map((r) => r.palette))].filter((p) => palettes.has(p));
  const homeless = room.look?.palette === undefined, always = rules.some((r) => r.when === undefined);
  return room.assets.flatMap(({ id }) => Object.entries(painted.get(id) ?? {}).flatMap(([part, versions]) => {
    const unknown = versions.filter((v) => !names.has(v)).map((v) => unknownPalette(`${id}.glb`, part || undefined, v, names));
    // Ein gemeinsames Asset darf in einem Raum stehen, der noch keine Farbwelt hat. Erst wer das Teil schaltet, braucht eine.
    if (homeless) return [...unknown, ...(shown.has(part) ? [error("palette.home-missing", origins.get("look") ?? lampsFile(room.id), "look.palette", `Der Raum schaltet „${part}“ aus „${id}“, das Fassungen je Farbwelt hat. Welche gilt, steht erst fest, wenn „look.palette“ eine Farbwelt nennt`)] : [])];
    const say = (message: string) => error("palette.node-missing", `${id}.glb`, part || undefined, message), gaps = wanted.filter((p) => versionOf(p, palettes, versions) === undefined);
    return [
      ...unknown,
      ...(shown.has(part) ? [] : [say(`${versions.map((v) => `„palette:${v}“`).join(", ")} braucht darüber ein Teil, das der Raum „${room.id}“ mit „show“ schaltet`)]),
      ...(gaps.length ? [say(`Es fehlt die Fassung für ${gaps.map((p) => `„${p}“`).join(", ")}, dort stünde die erste gemalte`)] : []),
      ...(always ? [] : [say("Keine Regel in farbwelten.json gilt ohne „when“. Ist keine erfüllt, gibt es keine Farbwelt, und zu sehen ist die erste gemalte Fassung")]),
    ];
  }));
}

/** `palettes` und `effects` aus denselben Dateien wie der Raum */
export const checkPalettes = (composed: ComposedRoom, palettes: Palettes, effects: Effects, options: PaletteOptions = {}): Issue[] =>
  [...checkLamps(composed, palettes), ...checkMoods(composed, effects), ...checkVersions(composed, palettes, options)];

/** So viel darf ein Farbanteil wachsen. Die Lichtdatei speichert ihn in 255 Stufen (codec.ts), aus einer Stufe werden sonst sichtbare Streifen. */
const COARSE = 4;
const CHANNELS = ["Rot", "Grün", "Blau"], shareOf = (c: Rgb, i: number) => c[i]! / (c[0] + c[1] + c[2] || 1);

/** Der Kanal, dessen Anteil am Licht am stärksten wächst, wenn `color` mit `factor` malgenommen wird */
function liftOf(color: Rgb, factor: Rgb): { channel: string; by: number } {
  const after: Rgb = [color[0] * factor[0], color[1] * factor[1], color[2] * factor[2]];
  return CHANNELS.map((channel, i) => ({ channel, by: color[i] ? shareOf(after, i) / shareOf(color, i) : 1 })).reduce((a, b) => (b.by > a.by ? b : a));
}

/** Hinweise je Raum, Rolle und Farbwelt aus den Regeln: Hier drohen Streifen auf großen Flächen. Abhilfe ist eine blassere gebackene Farbe. */
export function coarsePalettes(composed: ComposedRoom, { palettes, rules }: Palettes): string[] {
  const { room } = composed, home = palettes.get(room.look?.palette ?? "");
  if (!home || !room.look) return [];
  const { sky, ground } = room.look.baked?.ambient ?? room.look.ambient;
  const colors: [Role, Rgb][] = [["schatten", linearOf(sky)], ["schatten", linearOf(ground)], ...[...bakedLayers(composed).values()].flat().flatMap(([, l]): [Role, Rgb][] => (l.role ? [[l.role, linearOf(l.color)]] : []))];
  return [...new Set(rules.map((r) => r.palette))].flatMap((name) => ROLES.flatMap((role) => {
    const now = palettes.get(name), lifts = now ? colors.filter(([r]) => r === role).map(([, color]) => liftOf(color, factorOf(now, home, role))) : [];
    const worst = lifts.reduce((a, b) => (b.by > a.by ? b : a), { channel: "", by: 0 });
    return worst.by > COARSE ? [`${room.id}: „${name}“ hebt ${worst.channel} bei „${role}“ auf das ${worst.by.toFixed(1).replace(".", ",")}-Fache, es drohen Streifen (palette.coarse)`] : [];
  }));
}
