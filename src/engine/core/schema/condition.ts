// Bedingungen (Asset-Vertrag: Aktionen). Ein Objekt mit genau einem Schlüssel, beliebig verschachtelbar.
import { z } from "zod";
import { flag, id } from "./common.ts";

export type Condition =
  | { flag: string }
  | { hasItem: string }
  | { not: Condition }
  | { all: Condition[] }
  | { any: Condition[] }
  | { atLeast: { count: number; of: Condition[] } };

/** Mindestens `count` der Einträge in `of` sind erfüllt (FA-E-47). Mehr zu verlangen, als es gibt, wäre nie erfüllbar. */
const atLeast = z
  .strictObject({ count: z.number().int().min(1), of: z.array(z.lazy(() => condition)).min(1) })
  .refine(({ count, of }) => count <= of.length, { message: "atLeast ist nie erfüllbar: count ist größer als die Zahl der Einträge in of" });

export const condition: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.strictObject({ flag }),
    z.strictObject({ hasItem: id }),
    z.strictObject({ not: condition }),
    z.strictObject({ all: z.array(condition).min(1) }),
    z.strictObject({ any: z.array(condition).min(1) }),
    z.strictObject({ atLeast }),
  ], { error: "Bedingung braucht genau einen Schlüssel: flag, hasItem, not, all, any oder atLeast" }),
);
