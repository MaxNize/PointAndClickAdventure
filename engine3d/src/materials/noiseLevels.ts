// Verkleinerungsstufen für die 3D-Rauschtexturen. three 0.188 legt sie für 3D-Texturen zwar an, füllt sie aber nicht, deshalb
// kommen sie hier von Hand auf die Grafikeinheit. Greift dafür in Interna ein (`backend.get(texture)`).
import type { Data3DTexture, WebGPURenderer } from "three/webgpu";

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

/** Vor dem ersten Bild aufrufen. Sonst sind die kleineren Stufen leer, und ferne Flächen verlieren ihre Farbe. */
export function uploadLevels(renderer: WebGPURenderer, texture: Data3DTexture): void {
  renderer.initTexture(texture);
  const backend = renderer.backend as unknown as { device?: GPUDevice; gl?: WebGL2RenderingContext; get(of: object): { texture: GPUTexture; textureGPU: WebGLTexture }; state?: { bindTexture(type: number, texture: WebGLTexture): void; unbindTexture(): void } };
  const made = backend.get(texture), { gl, device } = backend;
  (texture.mipmaps as unknown as Level[]).forEach(({ data, width, height, depth }, level) => {
    if (level === 0) return;
    if (device) device.queue.writeTexture({ texture: made.texture, mipLevel: level }, data as Uint8Array<ArrayBuffer>, { bytesPerRow: width * 4, rowsPerImage: height }, [width, height, depth]);
    else if (gl) {
      backend.state!.bindTexture(gl.TEXTURE_3D, made.textureGPU);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage3D(gl.TEXTURE_3D, level, 0, 0, 0, width, height, depth, gl.RGBA, gl.UNSIGNED_BYTE, data);
      backend.state!.unbindTexture();
    }
  });
}
