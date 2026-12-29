// Führt eine Phase des Raums nach dem Spiel (FA-E-63): Blase, Schlag und Wertung haben so dieselbe Uhr. Ein eigenes Tempo hat sie nur, um
// einen angefangenen Durchgang zu Ende zu bringen. Danach schweigt sie, bis die nächste Runde beginnt.
import type { PhaseLead } from "../../world/leads.ts";
import type { OpenTiming } from "./source.ts";

const NEAR = 1e-6;
/** Nächste ganze Zahl, von einer ganzen aus sie selbst */
const whole = (turns: number) => Math.ceil(turns - NEAR);

/** `clock`: Spieluhr (ms), sie steht in jeder Pause. `turnMs`: Dauer einer freien Umdrehung, `from`: Stand bei der Übernahme. `now`: Runde, die gerade auf dieser Phase läuft */
export function createPassage({ clock, turnMs, from, now }: { clock(): number; turnMs: number; from: number; now(): OpenTiming | undefined }) {
  let last = { at: clock(), turns: from }, rate = 1 / turnMs, stop = whole(from), epoch = 0, run: { id: number; base: number; pass: number } | undefined;
  /** Neue Runde: ab dem nächsten vollen Durchgang. Der Rest des alten fällt weg, dazwischen schlägt nichts. */
  const begin = (id: number) => {
    const base = whole(last.turns);
    if (base - last.turns > NEAR) epoch++;
    run = { id, base, pass: 0 };
  };
  const follow = (id: number, pass: number) => {
    if (run?.id !== id) begin(id);
    const gone = clock() - last.at;
    if (gone > 0 && pass > run!.pass) rate = (pass - run!.pass) / gone;
    run!.pass = pass;
    last = { at: clock(), turns: Math.max(last.turns, run!.base + pass) };
    stop = whole(last.turns);
  };
  return (): PhaseLead => {
    const open = now();
    if (open?.phase === "play" && open.beat) follow(open.run, open.beat.pass);
    else last = { at: clock(), turns: Math.min(stop, last.turns + (clock() - last.at) * rate) };
    return { turns: last.turns, epoch };
  };
}
