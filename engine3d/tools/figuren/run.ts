// `npm run figur -- <ordner|zip> [id …] [--alle] [--nur-pruefen] [--bericht] [--ohne-fein]`: übernimmt gelieferte Figuren,
// baut und prüft sie. Die Lieferung wird nur gelesen, der Befehl darf beliebig oft laufen. Anleitung: docs/figuren-import.md.
import { buildAssets } from "../assets/build.mjs";
import { ROOT } from "../lib/alias.mjs";
import { fineOf, normalOf } from "../../assets-src/kit/figur/limits.ts";
import { few, inFine } from "../../assets-src/kit/import/fine.ts";
import { messageFor } from "../../src/figurenraum/lieferungTexte.ts";
import { adopt, isOwnAsset, refuseLostFine, write, type Adopted } from "./adopt.ts";
import { cm, countsOf, fineHint, fineOldHint, gaitDone, hintsOf } from "./hints.ts";
import { openInbox, type Inbox } from "./inbox.ts";
import { apartOf, buildVersions, judge } from "./report.ts";

const FLAGS = ["--alle", "--nur-pruefen", "--bericht", "--ohne-fein"], USAGE = "npm run figur -- <ordner|zip> [id …] [--alle] [--nur-pruefen] [--bericht] [--ohne-fein]";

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

const number = (n: number) => n.toLocaleString("de-DE");
/** Meldung mit Code und dem Rat, den auch der Figurenraum gibt */
const advised = (raw: string) => { const { code, text } = messageFor(raw); return `${code}: ${text}`; };
const triangleLines = (adopted: Adopted) => countsOf(adopted).flatMap(({ detail, count, most, role, over }) => [`         Dreiecke ${detail}: ${number(count)} von höchstens ${number(most)} (${role})`, ...(over ? [`         Fehler ${advised(over)}. So wird „npm run check“ rot`] : [])]);

function describe(adopted: Adopted): string {
  const { id, state, plan, changes, kept, replaced, removes, writes } = adopted, { source, nets } = plan;
  return [
    `${state.padEnd(8)} ${id}: ${source.parts.size} Teile → ${nets.length} Netze (${nets.map((n) => n.name).join(", ")}), ${source.bones.length} Gelenke, ${source.clips.length} Clips, ${writes.size} Dateien zu schreiben`,
    `         Angaben: ${adopted.specFile}`,
    ...changes.map((c) => `         ${c}`),
    ...(kept.length ? [`         von Hand geändert und behalten: ${kept.join(", ")}`] : []),
    ...(replaced.length ? [`         überschrieben: ${replaced.join(", ")}`] : []),
    ...(removes.length ? [`         wird entfernt: ${removes.join(", ")}`] : []),
    ...triangleLines(adopted),
    ...fineHint(adopted).map((hint) => `         Hinweis ${hint}`),
    ...fineOldHint(adopted).map((hint) => `         Hinweis: ${hint}`),
    ...gaitDone(plan),
    ...hintsOf(plan).map((hint) => `         Warnung ${hint}`),
    ...plan.lifts.map(({ prop, clip, by }) => `         ${prop} in ${clip} ${cm(by)} cm angehoben`),
  ].join("\n");
}

/** Baut und vergleicht, bevor etwas im Projekt steht. Nötig nur für den Bericht oder wenn es zwei Fassungen gibt. */
async function compare(adopted: Adopted, report: boolean): Promise<void> {
  if (!adopted.fine && !report) return;
  const built = await buildVersions(adopted), apart = await apartOf(built), code = "figure.fine-mismatch: ", said = inFine(code);
  if (report) console.log(`         ${await judge(ROOT, adopted, built)}`);
  if (apart.length) throw new Error(advised(said + few(apart.map((text) => text.replace(said, "")))));
}

type Options = { dry: boolean; report: boolean; withoutFine: boolean };
/** Gibt die Assets zurück, die danach zu bauen sind. Ohne Ergebnis ging etwas schief. */
async function one(inbox: Inbox, id: string, { dry, report, withoutFine }: Options): Promise<string[] | undefined> {
  try {
    const result = await adopt(ROOT, id, inbox.get(id)!(), new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }), { withoutFine });
    refuseLostFine(result);
    console.log(describe(result));
    await compare(result, report);
    if (!dry) write(ROOT, result);
    return result.fine ? [id, fineOf(id)] : [id];
  } catch (e) { const { message } = e as Error; console.error(`FEHLER   ${id}: ${message.startsWith("figure.fine-mismatch: feine") ? advised(message) : message}`); return undefined; }
}

/** Baut, was übernommen ist, und sagt, wie viele Figuren fertig sind. */
async function build(good: readonly string[][], wanted: number): Promise<number> {
  const broken = (await buildAssets(good.flat())).filter((b) => b.error), figures = new Set(broken.map(({ id }) => normalOf(id) ?? id));
  for (const { id, error } of broken) console.error(`FEHLER   ${id}: ${error}`);
  console.log(`${good.length - figures.size} von ${wanted} Figuren übernommen und gebaut. Weiter: npm run check -- assets figuren`);
  return good.length === wanted && !broken.length ? 0 : 1;
}

/** Ordner oder ZIP, genannte Figuren und Schalter */
function read(args: readonly string[]) {
  const [place, ...wanted] = args.filter((a) => !a.startsWith("--")), flags = args.filter((a) => a.startsWith("--")), on = (flag: string) => flags.includes(flag);
  if (!place || flags.some((f) => !FLAGS.includes(f))) throw new Error(USAGE);
  return { place, wanted, all: on("--alle"), options: { dry: on("--nur-pruefen"), report: on("--bericht"), withoutFine: on("--ohne-fein") } };
}

async function main(args: readonly string[]): Promise<number> {
  const { place, wanted, all, options } = read(args), inbox = openInbox(place), good: string[][] = [], ids = chosen(inbox, wanted, all);
  if (options.withoutFine && ids.length !== 1) throw new Error("--ohne-fein entfernt etwas und gilt deshalb nur für eine einzelne Figur. Nenn sie: npm run figur -- <ordner|zip> <id> --ohne-fein");
  for (const id of ids) { const assets = await one(inbox, id, options); if (assets) good.push(assets); }
  if (options.dry) return good.length === ids.length ? 0 : 1;
  return build(good, ids.length);
}

main(process.argv.slice(2)).then((code) => process.exit(code), (e: Error) => { console.error(e.message); process.exit(2); });
