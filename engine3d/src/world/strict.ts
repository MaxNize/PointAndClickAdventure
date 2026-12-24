// Objekt ohne unbekannte Schlüssel. Liegt neben den Schemas, damit schema.ts und greySchema.ts es teilen.
import { z } from "zod";

/** Wie z.strictObject, nennt bei einem unbekannten Schlüssel aber die erlaubten. */
export function strict<S extends z.ZodRawShape>(shape: S) {
  return z.strictObject(shape, {
    error: (issue) => issue.code === "unrecognized_keys"
      ? `unbekannter Schlüssel ${(issue.keys as string[]).map((k) => `„${k}“`).join(", ")}, erlaubt: ${Object.keys(shape).join(", ")}`
      : undefined,
  });
}
