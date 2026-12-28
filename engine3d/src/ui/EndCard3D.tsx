// Endbildschirm der Engine, dazu ein Weg zurück an den Anfang.
import { EndScreen } from "@engine/render/EndScreen/index.ts";
import { useGameEnded } from "@engine/render/EndScreen/useGameEnded.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";

export function EndCard3D({ runtime, fresh }: { runtime: Runtime; /** Beginnt neu. Der Stand vor dem Ende bleibt, bis das neue Spiel sichert. */ fresh(): void }) {
  const ended = useGameEnded(runtime);
  return (
    <>
      <EndScreen runtime={runtime} content={runtime.content} />
      {ended && <button type="button" className="brass-button end-again" data-testid="end-again" onClick={fresh}>Noch einmal von vorn</button>}
    </>
  );
}
