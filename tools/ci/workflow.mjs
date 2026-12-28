// Liest einen Workflow aus .github/workflows/ so weit, wie die Tests es brauchen, und führt einzelne Schritte daraus aus.
// Kein YAML-Paket: Es versteht nur die Schreibweise dieser Dateien (zwei Leerzeichen je Ebene, `run: |`, `if: >-`).
import { execFileSync, spawn } from "node:child_process";
import path from "node:path";

/** Text ohne Kommentarzeilen und ohne Kommentar am Zeilenende */
export const ohneKommentare = (text) => text.split("\n").filter((z) => !/^\s*#/.test(z)).map((z) => z.replace(/\s#\s.*$/, "")).join("\n");

/** Der eingerückte Block unter der Zeile `schluessel:` auf Ebene `tiefe`, ohne die Zeile selbst. `undefined`: gibt es nicht */
export function block(text, schluessel, tiefe = 0) {
  const zeilen = text.split("\n"), rand = " ".repeat(tiefe), start = zeilen.findIndex((z) => z === `${rand}${schluessel}:` || z.startsWith(`${rand}${schluessel}: `));
  if (start < 0) return undefined;
  const ende = zeilen.findIndex((z, i) => i > start && z.trim() && !z.startsWith(`${rand} `) && !z.startsWith(`${rand}#`));
  return zeilen.slice(start + 1, ende < 0 ? undefined : ende).join("\n");
}

/** Wert hinter `schluessel:`, auch gefaltet (`>-`) oder als Block (`|`). */
export function wert(text, schluessel, tiefe) {
  const kopf = new RegExp(`^ {${tiefe}}${schluessel}: (.*)$`, "m").exec(text)?.[1];
  if (kopf === undefined) return undefined;
  if (kopf !== ">-" && kopf !== "|") return kopf;
  const zeilen = block(text, schluessel, tiefe).split("\n").map((z) => z.slice(tiefe + 2));
  return zeilen.join(kopf === "|" ? "\n" : " ").trim();
}

export const jobsVon = (text) => Object.fromEntries([...block(text, "jobs").matchAll(/^ {2}([\w-]+):$/gm)].map(([, name]) => [name, block(block(text, "jobs"), name, 2)]));

/** Schritte eines Jobs: Name, Bedingung, Action, Befehl, Ordner und der ganze Text */
export function schritteVon(job) {
  const teile = (block(job, "steps", 4) ?? "").split(/^ {6}- /m).slice(1).map((t) => `        ${t}`);
  return teile.map((text) => ({ text, name: wert(text, "name", 8), wenn: wert(text, "if", 8), uses: wert(text, "uses", 8), run: wert(text, "run", 8), ordner: wert(text, "working-directory", 8) }));
}

/** Unter Windows ist `bash` im Pfad oft das von WSL, gebraucht wird das von Git. */
const BASH = process.platform === "win32" ? path.join(execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim(), "../../../bin/bash.exe") : "bash";

/** Führt den Befehl eines Schritts aus wie GitHub mit `shell: bash`. `vorher` ersetzt Programme durch Funktionen. */
export const ausfuehren = (run, { env, vorher = "", ...rest }) => new Promise((fertig, scheitert) => {
  const kind = spawn(BASH, ["--noprofile", "--norc", "-eo", "pipefail", "-c", `${vorher}\n${run}`], { env: { ...process.env, ...env }, ...rest });
  let text = "";
  for (const strom of [kind.stdout, kind.stderr]) strom?.setEncoding("utf8").on("data", (stueck) => { text += stueck; });
  kind.on("error", scheitert).on("close", (status) => fertig({ status, text }));
});
