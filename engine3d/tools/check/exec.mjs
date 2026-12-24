// Startet ein Node-Programm aus dem Projekt und macht aus Exit-Code und Ausgabe ein Schrittergebnis.
import { spawn } from "node:child_process";

export function runNode(root, args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { cwd: root, env: { ...process.env, FORCE_COLOR: "0" } });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (e) => resolve({ code: 1, out: String(e) }));
    child.on("close", (code) => resolve({ code: code ?? 1, out: out.trim() }));
  });
}

export const asResult = ({ code, out }) => ({ errors: code === 0 ? [] : [out || `Exit-Code ${code}`] });
