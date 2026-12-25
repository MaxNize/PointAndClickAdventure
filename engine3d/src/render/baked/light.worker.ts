// Entpackt Lichtdateien neben dem Bild: Bei 8 bis 15 MB hielte das Rechnen das Spiel sonst rund eine Sekunde an.
import { plainLight } from "./plainLight.ts";

export type LightJob = { id: number; json: unknown; bin: ArrayBuffer };
export type LightAnswer = { id: number; bin?: ArrayBuffer; error?: string };
const post = self.postMessage as (message: LightAnswer, transfer: Transferable[]) => void;
self.onmessage = async ({ data: { id, json, bin } }: MessageEvent<LightJob>) => {
  try { const plain = await plainLight(json, bin); post({ id, bin: plain }, [plain]); } catch (e) { post({ id, error: String(e) }, []); }
};
