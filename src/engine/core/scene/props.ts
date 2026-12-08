// Props im Raum (FA-E-28, Asset-Vertrag: Prop). Jede Platzierung wird ein eigener Akteur, auch wenn derselbe Prop
// mehrfach im Raum steht. Gezeichnet werden alle, sichtbar sind die mit erfüllter Bedingung `visibleIf`. Die
// Sichtbarkeit folgt dem Spielzustand ohne Neuaufbau, wie bei Raumteilen.
import type { Room } from "../schema/index.ts";
import { isVisible, type WorldState } from "../state/conditions.ts";

/** Schlüssel des Akteurs zur Platzierung `props[index]`, zugleich ID-Präfix beim Einbetten. */
export const propKey = (index: number) => `prop-${index}`;

/** Sichtbarkeit je Platzierung, Schlüssel wie `propKey`. Ohne `visibleIf` immer sichtbar. */
export function propVisibility(room: Pick<Room, "props">, state: WorldState): Map<string, boolean> {
  return new Map((room.props ?? []).map((p, i) => [propKey(i), isVisible(p.visibleIf, state)]));
}
