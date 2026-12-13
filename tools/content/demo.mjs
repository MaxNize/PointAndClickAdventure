// Start-Skript für das Demo-Inhaltspaket (FA-DEV-16): startet Vite mit `CONTENT_DIR=demo`, ohne Shell und damit unter
// Windows, macOS und Linux gleich. Aufruf: `node tools/content/demo.mjs [dev|build|preview] [weitere Vite-Argumente]`,
// Vorgabe `dev`. `build` schreibt nach dist/demo, `preview` zeigt dist/demo. Der Exit-Code von Vite wird weitergegeben.
import { spawn } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const CONTENT_DIR = "demo";
export const OUT_DIR = "dist/demo";
export const VITE_BIN = path.resolve(import.meta.dirname, "../../node_modules/vite/bin/vite.js");

/** Modus → Vite-Argumente vor den durchgereichten. */
const MODES = {
  dev: [],
  build: ["build", "--outDir", OUT_DIR],
  preview: ["preview", "--outDir", OUT_DIR],
};

/** Vite-Argumente für `mode` samt durchgereichten `rest`. Unbekannter Modus: Fehler mit Code `demo.mode-unknown`. */
export function viteArgs(mode = "dev", rest = []) {
  if (!Object.hasOwn(MODES, mode)) {
    throw Object.assign(new Error(`demo.mode-unknown: Modus „${mode}“ gibt es nicht, erlaubt: ${Object.keys(MODES).join(", ")}`), {
      code: "demo.mode-unknown",
    });
  }
  return [...MODES[mode], ...rest];
}

/** Kommandozeile → Modus und Rest. Ohne Modus oder mit einer Option vorne (`--port 5174`) gilt `dev`. */
export function parseArgs(argv) {
  const [first, ...rest] = argv;
  if (first === undefined || first.startsWith("-")) return { mode: "dev", rest: argv };
  return { mode: first, rest };
}

/** Umgebung für Vite: wie `env`, dazu `CONTENT_DIR=demo` (vite.config.ts). */
export const demoEnv = (env = process.env) => ({ ...env, CONTENT_DIR });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { mode, rest } = parseArgs(process.argv.slice(2));
  let args;
  try {
    args = viteArgs(mode, rest);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  const root = path.resolve(import.meta.dirname, "../..");
  const child = spawn(process.execPath, [VITE_BIN, ...args], { cwd: root, env: demoEnv(), stdio: "inherit" });
  child.on("error", (e) => {
    console.error(`demo.start-failed: Vite nicht startbar (${e.message})`);
    process.exit(1);
  });
  child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
}
