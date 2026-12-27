// Lichtkante der sitzenden Umrisse (FA-E-34): Sie sitzt an Kopf und Schultern zum Fenster hin und sonst nirgends.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import type { V3 } from "../kit/solid.ts";
import { rimAt } from "./klasse.ts";

const HEAD = new Vector3(0, 1.15, 0), onHead = ([x, y, z]: V3, own: V3 = [0, 0, -1]) => rimAt([x * 0.12, 1.15 + y * 0.12, z * 0.12], own, HEAD);

test("FA-E-34: Die silberne Kante läuft über Scheitel und Seiten des Kopfs, Hinterkopf und Gesicht bleiben dunkel", () => {
  for (const at of [[0, 1, 0], [1, 0.3, 0.2], [-1, 0.3, 0.2]] as V3[]) assert.ok(onHead(at) > 0.6, `${at}: ${onHead(at)}`);
  for (const at of [[0, 0, -1], [0, 0.2, 1], [0, -1, 0.2]] as V3[]) assert.ok(onHead(at) < 0.05, `${at}: ${onHead(at)}`);
});

test("FA-E-34: Am Kopf zählt die runde Gestalt: Eine Strähne, deren Innenseite zum Fenster zeigt, leuchtet im Nacken nicht", () => {
  assert.equal(onHead([0, -0.4, -1], [0, 0.2, 0.7]), 0);
  assert.ok(rimAt([0, 1.1, -0.1], [0, 0.6, 0.4]) > 0.6, "ohne Mitte zählt die eigene Normale");
});

test("FA-E-34: Am Körper bekommen nur die Schultern eine Kante, nicht Arme, Hände und Beine auf Tischhöhe", () => {
  assert.ok(rimAt([0.12, 0.98, 0], [0.3, 0.9, 0.1]) > 0.6);
  for (const y of [0.79, 0.6, 0.1]) assert.equal(rimAt([0.12, y, 0.2], [0, 1, 0]), 0);
});
