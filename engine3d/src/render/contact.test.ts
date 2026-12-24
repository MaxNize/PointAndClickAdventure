import assert from "node:assert/strict";
import test from "node:test";
import { DirectionalLight, Matrix4, PerspectiveCamera, RenderTarget, Texture, Vector3, type TextureNode } from "three/webgpu";
import { texture, vec3 } from "three/tsl";
import { ContactNode, type ContactSource } from "./contact.ts";

const node = (source: () => ContactSource | undefined) => { const image = texture(new Texture()) as TextureNode; return new ContactNode({ depth: image, color: image, normal: vec3(0, 1, 0), camera: new PerspectiveCamera(), source, moving: true }); };

test("FA-E-33: Ohne Hauptlicht, bei dunklem Hauptlicht und ohne Schattenkarte zeichnen Kontaktschatten nichts, beim Aufwärmen immer", () => {
  const lamp = new DirectionalLight(0xffffff, 3), glow = new DirectionalLight(0xffffff, 3), box = { toWorld: new Matrix4(), min: new Vector3(), max: new Vector3(1, 1, 1) };
  const now: { source?: ContactSource } = {};
  const contact = node(() => now.source);
  assert.equal(contact.active, false);
  now.source = { lamp, glow, ...box };
  assert.equal(contact.active, false, "ohne Karte");
  lamp.shadow.map = new RenderTarget(1, 1) as unknown as typeof lamp.shadow.map;
  assert.equal(contact.active, true);
  glow.intensity = 0;
  assert.equal(contact.active, false, "Die Stärke steht am Platz, nicht an der Lampe");
  contact.warm = true;
  assert.equal(contact.active, true);
  contact.dispose();
});
