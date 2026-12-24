// Berechnet Klangbausteine neben dem Bild, damit das Spiel dabei nicht stockt.
import { renderBlock } from "./blocks/index.ts";

export type Job = { id: number; name: string; variant: number };
const post = self.postMessage as (message: unknown, transfer: Transferable[]) => void;
self.onmessage = ({ data }: MessageEvent<Job>) => {
  const clip = renderBlock(data.name, data.variant);
  post({ id: data.id, clip }, clip.channels.map((c) => c.buffer));
};
