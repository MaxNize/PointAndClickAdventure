// Ein Bild der Zeichnung als Textur für das Papiermodell (theatre.ts).
import { CanvasTexture, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, type Texture } from "three";

export function texture(image: ImageBitmap, repeat = false): Texture {
  const t = new CanvasTexture(image);
  t.flipY = false; // schon gewendet, siehe drawing.ts
  t.premultiplyAlpha = false;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  t.wrapS = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  t.wrapT = ClampToEdgeWrapping;
  return t;
}
