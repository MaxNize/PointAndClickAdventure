// `npm run figurenraum`: prüft, ob alles da ist, baut fehlende Assets und öffnet den Figurenraum im Browser.
// Schalter: --ohne-licht (auch ohne die Lichtdateien aus Git LFS), --ohne-browser (nur die Adresse nennen).
// Alles, was neues Node oder installierte Pakete braucht, lädt erst nach der Prüfung.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { obstacle } from "./preflight.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url)), PAGE = "/figuren.html", PORT = 5301;
/** Assets nur für Prüfseiten. In keinem Raum und an keiner Figur zu sehen. Die `stilprobe` fehlt hier: Sie ist die Hülle der Figurenbühne. */
export const BENCHES = ["materialproben", "materialwand", "probe", "stoffprobe", "testfigur"];

const say = (text) => console.log(text);
const seconds = (since) => Math.round((performance.now() - since) / 1000);

/** Baut, was fehlt. Bricht ein Bau ab, etwa weil der Speicher knapp war, folgt ein zweiter Versuch. */
export async function buildMissing({ assetIds, isFresh, buildAssets }, { sources, log = say } = {}) {
  const missing = assetIds().filter((id) => !BENCHES.includes(id) && !isFresh(id, { sources })), start = performance.now();
  if (!missing.length) return [];
  log(`${missing.length} Modelle müssen gebaut werden. Beim ersten Start dauert das einige Minuten, danach geht es schnell.`);
  let done = 0;
  const onDone = ({ id, error }) => { if (!error) log(`  ${String(++done).padStart(String(missing.length).length)} von ${missing.length}  ${id}`); };
  const failed = (await buildAssets(missing, { onDone })).filter((r) => r.error).map((r) => r.id);
  const broken = failed.length ? (await buildAssets(failed, { onDone })).filter((r) => r.error) : [];
  for (const { id, error } of broken) log(`\n${id} ließ sich nicht bauen, im Raum fehlt es oder steht grau da. Gib der Entwicklung Bescheid:\n${error}\n`);
  log(`Gebaut in ${seconds(start)} s.`);
  return broken;
}

/** Vite auf dem ersten freien Port ab 5301 */
async function serve(open) {
  const { createServer } = await import("vite");
  const server = await createServer({ root: ROOT, configFile: path.join(ROOT, "vite.config.ts"), logLevel: "warn", server: { port: Number(process.env.PORT || PORT), strictPort: false, open: open && PAGE } });
  await server.listen();
  return new URL(PAGE, server.resolvedUrls.local[0]).href;
}

async function main(args) {
  const stop = obstacle(ROOT, { light: !args.includes("--ohne-licht") });
  if (stop) { console.error(`\n${stop}\n`); return 1; }
  const { openSources } = await import("../lib/sources.mjs");
  await buildMissing(await import("../assets/build.mjs"), { sources: openSources() });
  const url = await serve(!args.includes("--ohne-browser"));
  say(`\nDer Figurenraum läuft: ${url}\nLass dieses Fenster offen, solange du ihn benutzt. Beenden: Strg + C\n`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => { if (code) process.exit(code); }, (e) => { console.error(`\nDer Figurenraum ließ sich nicht starten. Gib der Entwicklung Bescheid:\n${e.stack || e}\n`); process.exit(1); });
}
