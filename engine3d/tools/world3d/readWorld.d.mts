import type { GlbTree } from "../../src/world/extraChecks.ts";
import type { Issue } from "../../src/world/issues.ts";
import type { ExtraOrigins } from "../../src/world/room3d.ts";

export function duplicateKeys(text: string): Array<{ path: string; line: number }>;
/** `world`: Ordner des Spiels ab `root` oder voller Pfad, Vorgabe `world3d`. Die Schlüssel beginnen immer mit `world3d/`. `over`: Grundspiel einer Schicht. `content`: Ordner des Inhalts, neben ihm steht die `schicht.json`. */
export function readWorld(root: string, options?: { content?: string; world?: string; over?: string }): {
  files: Record<string, unknown>; issues: Issue[];
  /** Räume mit eigener `base.json`, ohne die des Grundspiels */ own: ReadonlySet<string>;
  /** Raum des Grundspiels → Assets, die eine Beigabe hineinstellt */ extras: ReadonlyMap<string, ReadonlySet<string>>;
  /** Raum → was dort aus einer Beigabe kommt und welche Schicht ein Signal neu setzt, für `composeRooms` */ origins: ExtraOrigins;
  /** Dateien aus dem Ordner des Spiels allein, ohne Vorrat und Grundspiel */ ownFiles: Record<string, unknown>;
  /** Ab welchem Flag jede Schicht gilt, die unterste zuerst. `undefined` bei einer kaputten `schicht.json` */ sinces: (string | undefined)[];
};
export function readAssetTree(root: string, asset: string): GlbTree | undefined;
export function readAssetNodes(root: string): { nodes: Map<string, string[]>; clips: Map<string, string[]>; materials: Map<string, string[]>; /** Asset → Teil → Farbwelten seiner Fassungen */ painted: Map<string, Record<string, string[]>>; issues: Issue[] };
