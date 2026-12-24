import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh } from "three";
import { hotspotParts, visibleMeshes } from "./parts.ts";

const box = (size: number, x: number, target?: string) => { const m = new Mesh(new BoxGeometry(size, size, size)); m.position.x = x; if (target) m.userData.target = target; return m; };

test("FA-E-38: Zum Klickkörper gehört, was in ihm liegt, nicht das ganze Modell und nie der Körper selbst", () => {
  const asset = new Group(), a = box(0.2, 0), b = box(0.2, 1), body = box(0.3, 0, "hotspot-hebel-a"), other = box(0.3, 1, "hotspot-hebel-b");
  asset.add(a, b, body, other);
  asset.position.set(5, 0, 2);
  asset.rotation.y = 0.7;
  assert.deepEqual(hotspotParts(body, asset, asset), { meshes: [a], clip: body });
  assert.deepEqual(visibleMeshes(asset), [a, b]);
});

test("FA-E-38: Ein leerer Klickkörper greift auf den Raum zurück, Beschriftung zählt nicht", () => {
  const room = new Group(), asset = new Group(), body = box(0.3, 3, "hotspot-lampen"), near = box(0.2, 3), label = box(0.2, 3);
  label.name = "beschriftung";
  asset.add(body);
  room.add(asset, near, label);
  assert.deepEqual(hotspotParts(body, asset, room).meshes, [near]);
});
