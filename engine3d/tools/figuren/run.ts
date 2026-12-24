// `npm run figur -- <ordner|zip> [id …] [--alle] [--nur-pruefen]`: übernimmt gelieferte Figuren, baut und prüft sie. Die
// Lieferung wird nur gelesen, der Befehl darf beliebig oft laufen. Anleitung: docs/figuren-import.md.
import { buildAssets } from "../assets/build.mjs";
import { ROOT } from "../lib/alias.mjs";
import { adopt, isOwnAsset, write, type Adopted } from "./adopt.ts";
import { cm, gaitDone, hintsOf } from "./hints.ts";
import { openInbox, type Inbox } from "./inbox.ts";
import { judge } from "./report.ts";

const FLAGS = ["--alle", "--nur-pruefen", "--bericht"], USAGE = "npm run figur -- <ordner|zip> [id …] [--alle] [--nur-pruefen] [--bericht]";

/** Mit `--alle` hält ein eigenes Asset die übrigen Figuren nicht auf. Einzeln genannt ist es ein Fehler. */
function skipped(id: string): boolean {
  const own = isOwnAsset(ROOT, id);
  if (own) console.log(`übergangen ${id}: assets-src/${id} ist ein eigenes Asset`);
  return own;
}

function chosen(inbox: Inbox, wanted: readonly string[], all: boolean): string[] {
  const known = [...inbox.keys()], unknown = wanted.filter((id) => !known.includes(id));
  if (unknown.length) throw new Error(`figure.source-missing: ${unknown.join(", ")} ist nicht in der Lieferung. Es gibt: ${known.join(", ")}`);
  if (all) return known.filter((id) => !skipped(id));
  if (known.length === 1 && !wanted.length) return known;
  if (!wanted.length) throw new Error(`Welche Figur? ${known.join(", ")}\nAlle: --alle. ${USAGE}`);
  return [...wanted];
}

function describe({ id, state, plan, changes, kept, replaced, writes }: Adopted): string {
  const { source, nets } = plan;
  return [
    `${state.padEnd(8)} ${id}: ${source.parts.size} Teile → ${nets.length} Netze (${nets.map((n) => n.name).join(", ")}), ${source.bones.length} Gelenke, ${source.clips.length} Clips, ${writes.size} Dateien zu schreiben`,
    ...changes.map((c) => `         ${c}`),
    ...(kept.length ? [`         von Hand geändert und behalten: ${kept.join(", ")}`] : []),
    ...(replaced.length ? [`         überschrieben: ${replaced.join(", ")}`] : []),
    ...gaitDone(plan),
    ...hintsOf(plan).map((hint) => `         Warnung ${hint}`),
    ...plan.lifts.map(({ prop, clip, by }) => `         ${prop} in ${clip} ${cm(by)} cm angehoben`),
  ].join("\n");
}

async function one(inbox: Inbox, id: string, { dry, report }: { dry: boolean; report: boolean }): Promise<boolean> {
  try {
    const result = await adopt(ROOT, id, inbox.get(id)!(), new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }));
    console.log(describe(result));
    if (!dry) write(ROOT, result);
    if (report) console.log(`         ${await judge(ROOT, result)}`);
    return true;
  } catch (e) { console.error(`FEHLER   ${id}: ${(e as Error).message}`); return false; }
}

async function main(args: readonly string[]): Promise<number> {
  const [place, ...wanted] = args.filter((a) => !a.startsWith("--")), unknown = args.filter((a) => a.startsWith("--") && !FLAGS.includes(a)), dry = args.includes("--nur-pruefen"), report = args.includes("--bericht");
  if (!place || unknown.length) throw new Error(USAGE);
  const inbox = openInbox(place), good: string[] = [], ids = chosen(inbox, wanted, args.includes("--alle"));
  for (const id of ids) if (await one(inbox, id, { dry, report })) good.push(id);
  if (dry) return good.length === ids.length ? 0 : 1;
  const built = await buildAssets(good), broken = built.filter((b) => b.error);
  for (const { id, error } of broken) console.error(`FEHLER   ${id}: ${error}`);
  console.log(`${good.length - broken.length} von ${ids.length} Figuren übernommen und gebaut. Weiter: npm run check -- assets figuren`);
  return good.length === ids.length && !broken.length ? 0 : 1;
}

main(process.argv.slice(2)).then((code) => process.exit(code), (e: Error) => { console.error(e.message); process.exit(2); });
