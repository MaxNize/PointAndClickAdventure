// content/props/<kategorie>/<prop-id>/prop.json (Asset-Vertrag: Prop, FA-E-25). Wiederverwendbare Deko ohne Verben und
// ohne Inventar. Die Kategorie steht nur im Pfad, nicht in der Datei.
import { z } from "zod";
import { id, schemaVersion, text } from "./common.ts";

export const prop = z.strictObject({
  schemaVersion,
  id,
  /** erscheint im Spiel nicht, dient der Übersicht und der Asset-Galerie (FA-DEV-25) */
  name: text,
  /** Suchbegriffe, z. B. Ort, Material, Kapitel. Das Spiel wertet sie nicht aus. */
  tags: z.array(text).optional(),
});

export type Prop = z.infer<typeof prop>;
