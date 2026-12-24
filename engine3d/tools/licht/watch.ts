// Wacht darüber, dass der Rechenschritt vorankommt. Die Uhr läuft in einem eigenen Faden, denn wenn etwas hängt, dann der
// Hauptfaden. Ist die Zeit um, sagt sie, woran gerechnet wurde, und beendet den ganzen Lauf mit Exit-Code 1.
import fs from "node:fs";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

/** Ab jetzt läuft `what` und darf höchstens so viele Sekunden dauern. */
export type Watch = { begin(what: string, seconds: number): void; end(): void };

export function startWatch(room: string): Watch {
  const worker = new Worker(new URL("./watch.ts", import.meta.url), { workerData: { watch: room, pid: process.pid }, execArgv: [] });
  worker.unref();
  return { begin: (what, seconds) => worker.postMessage({ what, seconds }), end: () => void worker.terminate() };
}

if (!isMainThread && (workerData as { watch?: string } | null)?.watch !== undefined) {
  const { watch, pid } = workerData as { watch: string; pid: number };
  let timer: NodeJS.Timeout | undefined;
  parentPort!.on("message", ({ what, seconds }: { what: string; seconds: number }) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Direkt auf die Fehlerausgabe: console läuft über den Hauptfaden, und der steht.
      fs.writeSync(2, `FEHLER licht.stuck: „${watch}“ kommt seit ${seconds} s nicht über „${what}“ hinaus. Abgebrochen, die bisherige Lichtdatei bleibt.\n`);
      process.kill(pid, "SIGKILL");
    }, seconds * 1000);
  });
}
