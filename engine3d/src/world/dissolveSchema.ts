// Auflösen von Figuren und Modellen (FA-E-91): Stoffe aus world3d/effekte/aufloesungen.json, Einträge `dissolves` und ihr Antrieb in
// effekte.json. Was zusammenpassen muss, prüft dissolveChecks.ts. Alle Felder mit Beispiel: docs/vertrag/aufloesung.md.
import { z } from "zod";
import { color, id, positive } from "@engine/core/schema/common.ts";
import { anyNode, movable } from "./nodeSchema.ts";
import { strict } from "./strict.ts";

const number = z.number(), notNegative = number.min(0), share = number.min(0).max(1);

/** Stoff. Farben, Risse und Rand liest materials/dissolve.ts, `dust` und `cloud` sind der Staub. Längen in Metern. */
const dissolveLook = strict({
  /** Müder Stoff und Staub */ color, /** Bruch und hohle Innenseite */ dark: color,
  /** Platten je Meter, und so weit vor der Front reißt es */
  cracks: strict({ scale: positive, ahead: notNegative }),
  /** Rauer Rand, so weit franst er aus, und Anteil der Platten, die als Ganzes gehen: 0 rieselt der Rand, 1 lösen sich Schollen */
  edge: strict({ width: positive, ragged: notNegative, plates: share }),
  /** Flocken je m² Oberfläche, Größe von und bis, Endtempo (m/s), Wind nach x und z (m/s) */
  dust: strict({
    perM2: notNegative, size: z.tuple([positive, positive]).refine(([from, to]) => from <= to, "erwartet [von, bis], und „von“ ist größer als „bis“"),
    fall: positive, wind: z.tuple([number, number]),
  }),
  /** Dichte der weichen Wolken */
  cloud: share,
});
export const dissolveFile = strict({ schemaVersion: z.literal(1), looks: z.record(id, dissolveLook) });
export type DissolveStuff = z.infer<typeof dissolveLook>;

/** Wen es meint: Bei einer Figur sind die Ausgangspunkte Gelenke, sonst Knoten des Raums. */
export const dissolve = strict({
  /** Figur aus room.json oder `player` */ actor: id.optional(), /** ganzes Modell */ asset: id.optional(), /** Teil davon */ node: movable.optional(),
  /** Stoff aus world3d/effekte/aufloesungen.json */ to: id,
  from: z.union([z.enum(["oben", "unten"]), z.array(z.string().min(1)).min(1).max(4)], { error: "erwartet „oben“, „unten“ oder eine Liste mit ein bis vier Knoten, bei Figuren Gelenken" }),
  /** Dauer des ganzen Frontwegs, der Staub setzt sich danach noch */ sec: number.min(0.5).max(30),
  /** Modell, das von einer Figur zurückbleibt */ leaves: id.optional(),
})
  .refine((d) => [d.actor, d.asset, d.node].filter((t) => t !== undefined).length === 1, "braucht genau eins von „actor“, „asset“ und „node“")
  .refine((d) => d.leaves === undefined || d.actor !== undefined, { path: ["leaves"], message: "gibt es nur mit „actor“" })
  .refine((d) => d.actor !== undefined || typeof d.from === "string" || d.from.every((n) => anyNode.safeParse(n).success), { path: ["from"], message: "erwartet Knoten mit Präfix wie „anchor:deckel“. Gelenke gibt es nur mit „actor“" });
export type DissolveDef = z.infer<typeof dissolve>;

/** Eintrag aus `dissolves` dieses Raums. `share`: Anteil des Frontwegs, Vorgabe 1 (ganz) */
export const dissolveDrive = strict({ do: z.literal("dissolve"), dissolve: id, share: number.gt(0).max(1).optional() });
