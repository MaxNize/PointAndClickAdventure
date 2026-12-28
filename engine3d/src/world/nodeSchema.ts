// Knotennamen in world3d/<raum>/*.json, geteilt von schema.ts und motionSchema.ts.
import { z } from "zod";

const NODE_KINDS = ["part", "hotspot", "pivot", "emit", "light", "anchor"] as const;
type NodeKind = (typeof NODE_KINDS)[number];
/** Knotenname mit Präfix, wie er in `userData.name` der GLB steht. */
export const node = (...kinds: NodeKind[]) => z.string().regex(new RegExp(`^(${kinds.join("|")}):[a-z0-9]+(-[a-z0-9]+)*$`),
  `Knotenname beginnt mit ${kinds.map((k) => `„${k}:“`).join(" oder ")}, danach Kleinbuchstaben, Ziffern, Bindestrich`);
export const anyNode = node(...NODE_KINDS);
/** Was sich bewegen, zeigen und zum Leuchten bringen lässt */
export const movable = node("part", "pivot");
