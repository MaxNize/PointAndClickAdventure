// Endbildschirm der Engine, dazu ein Weg zurück an den Anfang. Geht es mit einem weiteren Kapitel weiter, steht dort statt „Ende“ nur ein
// schwarzer Schleier, bis die Seite neu lädt (docs/vertrag/kapitelwechsel.md, FA-E-94).
import { useSyncExternalStore } from "react";
import { EndScreen } from "@engine/render/EndScreen/index.ts";
import { useGameEnded } from "@engine/render/EndScreen/useGameEnded.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { calmMotion } from "../app/motion.ts";
import type { HandOver, HandOverView } from "../app/saving/handOver.ts";

const PLAYING: HandOverView = { phase: "playing" }, never = () => () => {};
type Props = { runtime: Runtime; /** Beginnt neu. Der Stand vor dem Ende bleibt, bis das neue Spiel sichert. */ fresh(): void; /** fehlt in einem einzelnen Spiel */ handOver?: HandOver | undefined };

const Failed = ({ reason, retry }: { reason: string; retry(): void }) => (
  <>
    <section className="end-screen chapter-failed" role="alert" data-testid="chapter-failed"><h1>Es geht noch nicht weiter</h1><p>{reason}</p></section>
    <button type="button" className="brass-button end-again" data-testid="chapter-retry" autoFocus onClick={retry}>Noch einmal versuchen</button>
  </>
);

export function EndCard3D({ runtime, fresh, handOver }: Props) {
  const ended = useGameEnded(runtime), view = useSyncExternalStore(handOver?.subscribe ?? never, () => handOver?.view ?? PLAYING);
  if (view.phase === "leaving") return <div className="chapter-veil" data-calm={calmMotion() || undefined} data-testid="chapter-veil" />;
  if (view.phase === "failed") return <Failed reason={view.error.message} retry={() => handOver?.retry()} />;
  return (
    <>
      <EndScreen runtime={runtime} content={runtime.content} />
      {ended && <button type="button" className="brass-button end-again" data-testid="end-again" onClick={fresh}>Noch einmal von vorn</button>}
    </>
  );
}
