// Schema von `epilogs` in world3d/<raum>/szenen.json (FA-E-79): wo die Schattenbilder eines Epilogs an der Wand liegen und wie seine
// Figuren aussehen. Beschreibung: docs/vertrag/schattenbild.md. Verweise prüft features/director/epilogs/check.ts. Ohne Eintrag läuft
// in diesem Raum nur der Text.
import { z } from "zod";
import { color, id, positive } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

const number = z.number();

export const epilogLook = strict({
  /** Mitte der Fläche im Raum, knapp vor der Wand */
  position: z.tuple([number, number, number]),
  /** Grad um die Senkrechte. Bei 0 zeigt die Fläche nach vorn (+z). */
  rotationY: number.optional(),
  /** Breite und Höhe */
  size: z.tuple([positive, positive]),
  /** Ansicht aus `cameras`, in der man die Bilder sieht */
  camera: id,
  /** Umrisse, je einmal: Punkte `[x, y]` in Teilen der Figurenhöhe, x um die Mitte, y vom Boden (0) bis zum Scheitel (1). Die Linie läuft weich durch und schließt sich. */
  shapes: z.record(id, z.array(z.tuple([number.min(-1.5).max(1.5), number.min(0).max(1)])).min(3).max(60)),
  /** Jede Figur des Epilogs: Umriss, Höhe an der Wand und eigene Farbe */
  figures: z.record(id, strict({ shape: id, height: positive, color })),
});
export type EpilogLook = z.infer<typeof epilogLook>;
