// Wo die Bedingung eines Signals wirklich steht. Hat eine Schicht sie neu gesetzt (layerSignals.ts), stecken neue und alte Bedingung
// ineinander. Eine Meldung soll die Datei nennen, in der jemand den Fehler beheben kann, und den Pfad darin.
import type { Condition } from "@engine/core/schema/index.ts";
import type { Origins } from "./room3d.ts";

const PREFIX = "inheritedSignals.";
/** Schlüssel in `Origins`: Die Schicht mit diesem `since` hat das Signal neu gesetzt. */
export const inheritedKey = (name: string, since: string): string => `${PREFIX}${name}.${since}`;
export const isInheritedKey = (key: string): boolean => key.startsWith(PREFIX);

/** `at`: Stelle in der zusammengeführten Bedingung, `path`: Stelle in `file` */
export type SignalPlace = { when: Condition; at: string; file: string; path: string };

/** `any: [all: [since, neu], all: [not since, alt]]`, die Form aus `either` in layer.ts */
function split(when: Condition): { since: string; now: Condition; old: Condition } | undefined {
  const [first, second] = "any" in when ? when.any : [], [since, now] = first && "all" in first ? first.all : [], old = second && "all" in second ? second.all[1] : undefined;
  return since && "flag" in since && now && old ? { since: since.flag, now, old } : undefined;
}

/** Alle Bedingungen eines Signals: je Schicht, die es neu setzt, eine, die oberste zuerst, zuletzt die des Grundspiels. `home`: dessen Datei */
export function signalPlaces(origins: Origins, name: string, when: Condition, home: string): SignalPlace[] {
  const places: SignalPlace[] = [];
  let at = `signals.${name}.when`, rest = when;
  for (let parts = split(rest); parts; parts = split(rest)) {
    const file = origins.get(inheritedKey(name, parts.since));
    if (file === undefined) break;
    places.push({ when: parts.now, at: `${at}.any[0].all[1]`, file, path: `${PREFIX}${name}.when` });
    at += ".any[1].all[1]";
    rest = parts.old;
  }
  return [...places, { when: rest, at, file: origins.get(`signals.${name}`) ?? home, path: `signals.${name}.when` }];
}
