// Der Strahl des Scheinwerfers trifft in Ruhe Kolbens Platz auf der Bühne. Licht, Kegel und Nachführen bauen darauf.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, Ray, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { lamp, TARGET } from "./kopf.ts";

test("FA-E-32: light:spot zeigt in Ruhe auf das Ziel, die Linse steht senkrecht", () => {
  const root = lamp(createKit("scheinwerfer").kit), spot = root.getObjectByName("light:spot")!;
  root.updateWorldMatrix(true, true);
  const turn = spot.getWorldQuaternion(new Quaternion()), ray = new Ray(spot.getWorldPosition(new Vector3()), new Vector3(0, 0, 1).applyQuaternion(turn)), miss = ray.distanceToPoint(new Vector3(...TARGET));
  assert.ok(miss < 0.02, `Der Strahl geht ${(miss * 100).toFixed(1)} cm am Ziel vorbei`);
  assert.ok(ray.direction.x < -0.5 && ray.direction.y < -0.3, "er zeigt nach links unten");
  assert.ok(Math.abs(new Vector3(1, 0, 0).applyQuaternion(turn).y) < 1e-6, "der Kopf hängt nicht schief");
});
