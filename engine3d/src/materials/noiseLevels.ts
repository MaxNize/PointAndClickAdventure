// Verkleinerungsstufen für die 3D-Rauschtexturen. three 0.188 legt sie für 3D-Texturen zwar an, füllt sie aber nicht, deshalb
// kommen sie hier von Hand auf die Grafikeinheit. Greift dafür in Interna ein (`backend.get(texture)`).
import type { Data3DTexture, WebGPURenderer } from "three/webgpu";
import { packPairs, sideBySide, WIDE } from "./noisePacked.ts";

export type Level = { data: Uint8Array; width: number; height: number; depth: number };

/** Halbiert einen Würfel, bis 4 Punkte je Kante übrig sind. Jeder Punkt ist das Mittel aus acht. Stufe 0 ist das Original. */
export function levelsOf(data: Uint8Array, size: number): Level[] {
  const out: Level[] = [{ data, width: size, height: size, depth: size }];
  for (let from = data, n = size / 2; n >= 4; n /= 2) {
    const half = new Uint8Array(n ** 3 * 4), wide = n * 2;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += from[(((z * 2 + (i >> 2)) * wide + y * 2 + ((i >> 1) & 1)) * wide + x * 2 + (i & 1)) * 4 + c];
      half[((z * n + y) * n + x) * 4 + c] = Math.round(sum / 8);
    }
    out.push({ data: half, width: n, height: n, depth: n });
    from = half;
  }
  return out;
}

/** `GPUTextureUsage.TEXTURE_BINDING | COPY_DST`. Als Zahl, weil die Tests ohne Grafikeinheit laufen. */
const READ_ONLY = 4 | 2;

type Made = { texture: GPUTexture; textureGPU: WebGLTexture };
type Backend = { device?: GPUDevice; gl?: WebGL2RenderingContext; get(of: object): Made; state?: { bindTexture(type: number, texture: WebGLTexture): void; unbindTexture(): void } };

/**
 * three legt jede Textur auch als Ziel zum Zeichnen an (`RENDER_ATTACHMENT`). 3D-Texturen liegen damit im Speicher Ebene für Ebene statt in kleinen Würfeln,
 * und ein Griff quer dazu lädt mehr nach. Diese hier wird nur gelesen und ersetzt die von three, bevor ein Material sie bindet. `pack`: als BC5, siehe noisePacked.ts.
 */
function replaceTexture(device: GPUDevice, made: Made, name: string, levels: Level[], pack: boolean): void {
  const { width, height, depth } = levels[0]!, wide = pack ? WIDE : 1;
  const texture = device.createTexture({ label: name, size: [width * wide, height, depth], dimension: "3d", mipLevelCount: levels.length, format: pack ? "bc5-rg-unorm" : "rgba8unorm", usage: READ_ONLY });
  levels.forEach((level, mipLevel) => {
    const n = level.width, x = n * wide, data = pack ? packPairs(sideBySide(level), x, n, n) : (level.data as Uint8Array<ArrayBuffer>);
    device.queue.writeTexture({ texture, mipLevel }, data, { bytesPerRow: x * 4, rowsPerImage: pack ? n / 4 : n }, [x, n, n]); // 4 Byte je Punkt, bei BC5 je Spalte aus vier
  });
  made.texture.destroy();
  made.texture = texture;
}

/** Vor dem ersten Bild aufrufen. Sonst sind die kleineren Stufen leer, und ferne Flächen verlieren ihre Farbe. */
export function uploadLevels(renderer: WebGPURenderer, texture: Data3DTexture, pack = false): void {
  renderer.initTexture(texture);
  const backend = renderer.backend as unknown as Backend, made = backend.get(texture), { gl, device } = backend, levels = texture.mipmaps as unknown as Level[];
  if (device) return replaceTexture(device, made, texture.name, levels, pack);
  if (!gl) return;
  levels.forEach(({ data, width, height, depth }, level) => {
    if (level === 0) return;
    backend.state!.bindTexture(gl.TEXTURE_3D, made.textureGPU);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage3D(gl.TEXTURE_3D, level, 0, 0, 0, width, height, depth, gl.RGBA, gl.UNSIGNED_BYTE, data);
    backend.state!.unbindTexture();
  });
}
