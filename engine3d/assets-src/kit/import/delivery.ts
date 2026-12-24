// Die vier Dateien einer gelieferten Figur und was wir von Hand daran ändern. Kennt weder three noch die GLB.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { z } from "zod";
import { isMaterialName, type MaterialName } from "../../../src/materials/names.ts";
import { fail } from "./read.ts";

const hex = z.string().regex(/^#[0-9a-f]{6}$/, "Farbe ist #rrggbb"), flag = z.number().optional();
const materialEntry = z.looseObject({ color: hex, metal: flag, game: z.enum(["figur", "figur-hell", "glas", "leuchten"]).optional(), leucht: hex.optional(), only: flag, eigen: flag, glow: flag, light: flag, klar: flag, alpha: flag });
export type MaterialEntry = z.infer<typeof materialEntry>;

const profile = z.looseObject({ id: z.string(), name: z.string(), leuchtfarbe: hex });
export type Profile = z.infer<typeof profile>;

const material = z.string().refine(isMaterialName, "unbekanntes Material").transform((name) => name as MaterialName);
const partChange = z.strictObject({ material: material.optional(), dark: z.union([z.literal(""), material]).optional(), /** Bleibt ein Netz für sich */ separate: z.boolean().optional(), /** Begründung */ why: z.string().min(1) });
const share = z.number().min(0).max(1).optional(), why = z.string().min(1);
/** Zeiten des Gangs als Anteil der Runde (gait.ts). Was fehlt, sucht gaitSearch.ts. */
const gaitChange = z.strictObject({ timing: z.strictObject({ release: share, rise: share, clear: share, until: share, home: share, calm: z.number().positive().optional() }).optional(), /** So weit darf der Fuß rutschen, in Metern, wenn keine Korrektur gelingt */ accept: z.number().positive().optional(), why });
const changes = z.strictObject({
  schemaVersion: z.literal(1),
  /** Rolle einzelner Teile, Schlüssel ist der Materialname der Quelle */ parts: z.record(z.string(), partChange).default({}),
  gait: gaitChange.optional(),
  /** Stoff oder Zopf darf in diesem Clip so tief daneben liegen, in Metern, wenn es sich nicht besser einstellen lässt */ cloth: z.array(z.strictObject({ chain: z.string(), clip: z.string(), accept: z.number().positive(), why })).optional(),
  /** Stiel in der Hand, der im Boden steckt: Er darf höchstens so weit durch die Faust nach oben (props.ts). Schlüssel ist das Gelenk. */ props: z.record(z.string(), z.strictObject({ max: z.number().positive(), why })).optional(),
  /** Hand, mit der sie greift. Der Clip `reach` muss dieselbe vorstrecken. */ reach: z.enum(["l", "r"]).optional(),
});
export type PartChange = Partial<z.infer<typeof partChange>> & { why: string };
export type Changes = z.infer<typeof changes>;

export const CHANGES_FILE = "anpassung.json", ORIGIN_FILE = "HERKUNFT.md";
/** Dateien, die zu jeder Lieferung gehören. */
export const deliveryFiles = (id: string) => [`${id}.glb`, "figur.json", "materialien.json", "steckbrief.json"] as const;
export type Files = Readonly<Record<string, Uint8Array>>;

export type Delivery = { id: string; glb: Uint8Array; figure: Record<string, unknown>; materials: Record<string, MaterialEntry>; profile: Profile };

function parse<T>(files: Files, name: string, schema: z.ZodType<T>): T {
  const result = schema.safeParse(JSON.parse(new TextDecoder().decode(files[name])));
  return result.success ? result.data : fail("figure.source-invalid", `${name}: ${result.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
}

export function readDelivery(id: string, files: Files): Delivery {
  const lost = deliveryFiles(id).filter((name) => !files[name]);
  if (lost.length) fail("figure.source-missing", `${id}: es fehlen ${lost.join(", ")}`);
  const found = parse(files, "steckbrief.json", profile);
  if (found.id !== id) fail("figure.source-invalid", `steckbrief.json gehört zu „${found.id}“, der Ordner heißt „${id}“`);
  return { id, glb: files[`${id}.glb`], figure: parse(files, "figur.json", z.record(z.string(), z.unknown())), materials: parse(files, "materialien.json", z.record(z.string(), materialEntry)), profile: found };
}

/** Ohne Datei: nichts von Hand geändert. */
export const readChanges = (bytes?: Uint8Array): Changes => (bytes ? parse({ [CHANGES_FILE]: bytes }, CHANGES_FILE, changes) : { schemaVersion: 1, parts: {} });

export const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
/** Zeilen `| datei | summe |` aus HERKUNFT.md. */
export const sumsOf = (origin: string): Map<string, string> => new Map([...origin.matchAll(/^\| `([^`]+)` \| `([0-9a-f]{64})` \|$/gm)].map(([, name, sum]) => [name, sum]));

const readIf = (file: URL): Uint8Array | undefined => (fs.existsSync(file) ? fs.readFileSync(file) : undefined);

/** Übernommene Lieferung aus `quelle/`. Eine andere Datei als in HERKUNFT.md bricht ab, damit niemand sie unbemerkt austauscht. */
export function readAdopted(id: string, folder: URL): { delivery: Delivery; changes: Changes } {
  const source = new URL("quelle/", folder), names = deliveryFiles(id), files = Object.fromEntries(names.flatMap((name) => { const bytes = readIf(new URL(name, source)); return bytes ? [[name, bytes]] : []; }));
  const delivery = readDelivery(id, files), sums = sumsOf(new TextDecoder().decode(readIf(new URL(ORIGIN_FILE, source))));
  for (const name of names) if (sums.get(name) !== sha256(files[name])) fail("figure.source-changed", `${id}: ${name} passt nicht zur Summe in ${ORIGIN_FILE}. Neue Fassungen kommen mit „npm run figur“ herein.`);
  return { delivery, changes: readChanges(readIf(new URL(CHANGES_FILE, folder))) };
}
