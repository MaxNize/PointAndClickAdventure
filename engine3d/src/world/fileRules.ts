// Zwei Dateien eines Raums zählen nicht zu seinem gebackenen Licht (tools/licht/key.mjs): effekte.json und szenen.json. Hier steht,
// was sie enthalten dürfen. Umgekehrt stehen Szenen und Zeitspiele nur in szenen.json und `covers`, `dissolves` und `shades` nur in effekte.json.
import type { Issue } from "./issues.ts";

const EFFECTS = "effekte.json", EFFECT_DRIVES = ["mood", "change", "liquid", "dissolve"], OWN = ["covers", "dissolves", "shades"], EFFECT_KEYS = ["schemaVersion", "mood", "floor", "changes", ...OWN, "liquids", "signals", "emitters"];
/** Emitter ohne eigenes Licht */
const UNLIT = ["heat", "snow"];
const SCENES = "szenen.json", SCENE_KEYS = ["scenes", "gives", "boards", "epilogs", "timings"], SCENE_DRIVES = ["light", "glow"], ALL_KEYS = ["schemaVersion", ...SCENE_KEYS, "signals"];

type Signals = Record<string, { drives: { do: string; emitter?: string }[] }> | undefined;
type Part = { signals?: Signals; parts?: Signals; emitters?: Record<string, { effect: string }> | undefined };

/** Alle Antriebe unter `signals` mit ihrer Fundstelle */
const drivesOf = (signals: Signals, section = "signals") => Object.entries(signals ?? {}).flatMap(([name, s]) => s.drives.map((d, i) => ({ d, path: `${section}.${name}.drives[${i}]` })));
const others = (part: object, own: readonly string[]) => Object.keys(part).filter((k) => !own.includes(k));

/** Was in dieser Datei steht, aber dort nicht hingehört. `file`: `world3d/<raum>/<name>.json` */
export function misplaced(file: string, part: Part): Issue[] {
  const name = file.split("/").at(-1);
  if (name === SCENES) return inScenes(file, part);
  const scenes = SCENE_KEYS.filter((k) => k in part).map((k): Issue => ({ level: "error", code: "room3d.scenes-only", file, path: k, message: `gehört nach ${SCENES}, daneben in denselben Ordner` }));
  if (name === EFFECTS) return [...scenes, ...inEffects(file, part)];
  const away = [...OWN.filter((k) => k in part), ...[...drivesOf(part.signals), ...drivesOf(part.parts, "parts")].filter(({ d }) => d.do === "dissolve").map(({ path }) => `${path}.do`), ...Object.entries(part.emitters ?? {}).flatMap(([id, e]) => (e.effect === "snow" ? [`emitters.${id}.effect`] : []))];
  return [...scenes, ...away.map((path): Issue => ({ level: "error", code: "room3d.effects-only", file, path, message: `gehört nach ${EFFECTS}, daneben in denselben Ordner` }))];
}

function inScenes(file: string, part: Part): Issue[] {
  const add = (path: string, message: string): Issue => ({ level: "error", code: "room3d.scenes-only", file, path, message: `${message}. Sonst passte das gerechnete Licht nicht mehr zum Raum, ohne dass es auffällt` });
  return [
    ...others(part, ALL_KEYS).map((k) => add(k, `gehört in eine andere Datei des Raums, hier stehen nur ${ALL_KEYS.slice(1).join(", ")}`)),
    ...drivesOf(part.signals).filter(({ d }) => !SCENE_DRIVES.includes(d.do)).map(({ d, path }) => add(`${path}.do`, `„${d.do}“ gehört in eine andere Datei des Raums, hier gehen nur ${SCENE_DRIVES.join(" und ")}`)),
  ];
}

function inEffects(file: string, part: Part): Issue[] {
  const add = (path: string, message: string): Issue => ({ level: "error", code: "room3d.effects-only", file, path, message: `${message}. Sonst passte das gerechnete Licht nicht mehr zum Raum, ohne dass es auffällt` });
  const drives = drivesOf(part.signals), known = part.emitters ?? {};
  return [
    ...others(part, [...EFFECT_KEYS, ...SCENE_KEYS]).map((k) => add(k, `gehört in eine andere Datei des Raums, hier stehen nur ${EFFECT_KEYS.slice(1).join(", ")}`)),
    // Heiße Luft und Schnee leuchten nicht. Jeder andere Emitter kann eine Lampe mitbringen.
    ...Object.entries(known).flatMap(([name, e]) => (UNLIT.includes(e.effect) ? [] : [add(`emitters.${name}.effect`, `„${e.effect}“ gehört nach emitters.json, hier gehen nur ${UNLIT.join(" und ")}`)])),
    ...drives.filter(({ d }) => d.do === "emit" && !known[d.emitter!]).map(({ d, path }) => add(`${path}.emitter`, `„${d.emitter}“ steht nicht unter „emitters“ dieser Datei`)),
    ...drives.filter(({ d }) => d.do !== "emit" && !EFFECT_DRIVES.includes(d.do)).map(({ d, path }) => add(`${path}.do`, `„${d.do}“ gehört in eine andere Datei des Raums, hier gehen nur ${EFFECT_DRIVES.join(", ")} und emit für ${UNLIT.join(" und ")}`)),
  ];
}
