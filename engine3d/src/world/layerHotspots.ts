// Klickziele, die ein Raum des Grundspiels und die Schicht beide nennen: Was die Schicht ändern darf und wie es zusammenkommt.
import { z } from "zod";
import { id } from "@engine/core/schema/common.ts";
import { condition } from "@engine/core/schema/condition.ts";
import { effectList } from "@engine/core/schema/effect.ts";
import { contentSchemas, type Hotspot } from "@engine/core/schema/index.ts";
import { either, fail, invalid, isRecord, only, swap, withoutShape, type Ctx } from "./layerRules.ts";
import { strict } from "./strict.ts";

const verbNames = ["look", "take", "use", "open", "talk"] as const;
/** Ort, Name und Ziel eines Hotspots kommen immer vom Grundspiel. */
const HOTSPOT_SHAPE = ["name", "walkTo", "facing", "lookFromAfar"], EXIT_SHAPE = ["room", "spawn"];
/** Hotspot, den es auf beiden Seiten gibt */
const sharedSchema = strict({
  visibleIf: condition.optional(),
  verbs: strict(Object.fromEntries(verbNames.map((v) => [v, effectList.optional()])) as Record<(typeof verbNames)[number], z.ZodOptional<typeof effectList>>).optional(),
  exit: strict({ if: condition.optional(), else: effectList.optional() }).optional(),
  /** je Gegenstand, die nicht genannten bleiben */
  useItem: z.record(id, effectList).optional(),
});
type Shared = z.infer<typeof sharedSchema>;
type Hotspots = Record<string, Hotspot>;

function readShared(ctx: Ctx, name: string, json: Record<string, unknown>, base: Hotspot): Shared {
  const at = `hotspots.${name}`, rest = withoutShape(ctx, json, base.exit ? HOTSPOT_SHAPE : [...HOTSPOT_SHAPE, "exit"], `${at}.`);
  if (isRecord(rest.exit)) rest.exit = withoutShape(ctx, rest.exit, EXIT_SHAPE, `${at}.exit.`);
  const { data, error } = sharedSchema.safeParse(rest);
  if (!data) { ctx.errors.push(...invalid("content.schema", ctx.file, error, rest).map((e) => ({ ...e, message: `${at}.${e.message}` }))); return {}; }
  const [mine, theirs] = [data.verbs, base.verbs].map((verbs) => verbNames.filter((v) => verbs?.[v]).join(", "));
  if (!data.verbs || mine === theirs) return data;
  ctx.errors.push(fail("layer.verbs-differ", ctx.file, `${at}.verbs: nennt ${mine || "nichts"}, im Grundspiel stehen ${theirs}. Beide brauchen dieselben, sonst stünde ein leeres Verb im Menü`));
  return { ...data, verbs: undefined };
}

/** Was die Schicht nicht nennt, gilt vor und nach `since` wie im Grundspiel. */
function joinHotspot(ctx: Ctx, base: Hotspot, { visibleIf, verbs, exit, useItem }: Shared): Hotspot {
  const out: Hotspot = { ...base };
  if (visibleIf) out.visibleIf = either(ctx, visibleIf, base.visibleIf);
  if (verbs) out.verbs = Object.fromEntries(Object.entries(base.verbs).map(([v, old]) => [v, swap(ctx, verbs[v as keyof typeof verbs]!, old)])) as Hotspot["verbs"];
  if (base.exit && exit) out.exit = { ...base.exit, ...(exit.if && { if: either(ctx, exit.if, base.exit.if) }), ...(exit.else && { else: swap(ctx, exit.else, base.exit.else) }) };
  // Ohne alten Eintrag gälte vor dem Kapitel gar kein Satz mehr, denn der Kern nimmt den Standardsatz nur, wenn nichts dasteht.
  if (useItem) out.useItem = { ...base.useItem, ...Object.fromEntries(Object.entries(useItem).map(([item, now]) => [item, swap(ctx, now, base.useItem?.[item] ?? ctx.useItem)])) };
  return out;
}

export function joinHotspots(ctx: Ctx, base: Hotspots, own: Record<string, Record<string, unknown>>): Hotspots {
  const out: Hotspots = {};
  for (const [name, h] of Object.entries(base)) out[name] = own[name] ? joinHotspot(ctx, h, readShared(ctx, name, own[name], h)) : only(ctx.before, h);
  const fresh = Object.fromEntries(Object.entries(own).filter(([name]) => !base[name])), { data, error } = contentSchemas.room.shape.hotspots.safeParse(fresh);
  if (error) ctx.errors.push(...invalid("content.schema", ctx.file, error, fresh).map((e) => ({ ...e, message: `hotspots.${e.message}` })));
  for (const [name, h] of Object.entries(data ?? {})) out[name] = only(ctx.since, h);
  return out;
}
