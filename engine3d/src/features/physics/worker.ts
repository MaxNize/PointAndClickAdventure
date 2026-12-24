// Rechenfaden der Physik. Rapier braucht für 54 Räder je Bild mehrere Millisekunden, hier stört das kein Bild.
import type { FromWorker, ToWorker } from "./messages.ts";
import { loadRapier } from "./rapier.ts";
import { createSimulation } from "./simulate.ts";

type Port = { onmessage: ((e: MessageEvent<ToWorker>) => void) | null; postMessage(m: FromWorker, transfer: Transferable[]): void };
const port = globalThis as unknown as Port, ready = loadRapier().then(createSimulation);
port.onmessage = ({ data }) => void ready.then((run) => {
  const out = run(data);
  if (out) port.postMessage(out, [out.dispenser, out.chain].flatMap((a) => (a ? [a.buffer] : [])));
});
