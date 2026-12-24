// Der Rechenfaden ohne den Faden: nimmt Nachrichten an und rechnet. So läuft er auch im Test.
import { createChain, type Chain } from "./chain.ts";
import { createDispenser, type Dispenser } from "./dispenser.ts";
import { pack, unpack, type FromWorker, type ToWorker } from "./messages.ts";
import type { Rapier } from "./rapier.ts";

export function createSimulation(R: Rapier) {
  let dispenser: Dispenser | undefined, chain: Chain | undefined;
  return (m: ToWorker): FromWorker | undefined => {
    switch (m.do) {
      case "dispenser": dispenser = createDispenser(R, unpack(m.gears), unpack(m.tray)[0]!); return undefined;
      case "chain": chain = createChain(R, unpack(m.links), unpack(m.hook)[0]!); return undefined;
      case "turn": dispenser?.turn(m.angle); return undefined;
      case "release": dispenser?.release(); return undefined;
      case "deliver": dispenser?.deliver(); return undefined;
      case "jolt": dispenser?.jolt(m.speed); return undefined;
      case "push": chain?.push(m.v, m.rattle); return undefined;
      case "step": {
        const out: FromWorker = {};
        if (dispenser?.update(m.dt)) out.dispenser = pack([...dispenser.gears, dispenser.tray]);
        if (chain?.update(m.dt)) out.chain = pack([...chain.links, chain.hook]);
        return out;
      }
    }
  };
}
