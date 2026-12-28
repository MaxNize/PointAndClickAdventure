// Prüft Bewegungen, die ein Wert des Kerns stellt (`gauge`), und ob ein Antrieb zur Art der Bewegung passt.
import type { ContentIndex } from "@engine/core/content/load.ts";
import { gaugeNames } from "@engine/core/state/gauges.ts";
import { suggest, type Issue } from "./issues.ts";
import type { Motion, MotionOf } from "./motionSchema.ts";
import type { ComposedRoom } from "./room3d.ts";

/** Satz, wenn der Antrieb `does` nicht zur Bewegung `name` passt */
export function driveMismatch(does: "motion" | "pose", name: string, type: Motion["type"] | undefined): string | undefined {
  if (type === "gauge") return `„${name}“ vom Typ „gauge“ folgt immer seinem Wert und braucht keinen Antrieb. Eintrag weglassen`;
  const wanted = type === "pose" ? "pose" : "motion";
  return type === undefined || wanted === does ? undefined : `„do“: „${does}“ passt nicht zur Bewegung „${name}“ vom Typ „${type}“, erwartet „${wanted}“`;
}

function stopsFault({ stops }: MotionOf<"gauge">): string | undefined {
  if (stops.length < 2) return `braucht mindestens zwei Stufen, gefunden ${stops.length}`;
  const i = stops.findIndex(([at], n) => n > 0 && at <= stops[n - 1]![0]);
  return i < 0 ? undefined : `die Werte müssen von Stufe zu Stufe wachsen, auf ${stops[i - 1]![0]} folgt ${stops[i]![0]}`;
}

/** Jedes `gauge` liest etwas, das es gibt, und seine Stufen wachsen. */
export function checkGauges({ room, origins }: ComposedRoom, content: Pick<ContentIndex, "counters" | "scales">): Issue[] {
  const known = gaugeNames(content);
  return Object.entries(room.motions).flatMap(([name, m]) => {
    if (m.type !== "gauge") return [];
    const at = { level: "error", file: origins.get(`motions.${name}`) ?? `world3d/${room.id}/base.json` } as const, fault = stopsFault(m), out: Issue[] = [];
    if (!known.includes(m.read)) out.push({ ...at, code: "room3d.gauge-unknown", path: `motions.${name}.read`, message: `den Wert „${m.read}“ kennt der Kern nicht. ${suggest(m.read, known)}` });
    if (fault) out.push({ ...at, code: "room3d.gauge-stops", path: `motions.${name}.stops`, message: fault });
    return out;
  });
}
