import type { GlbTree } from "../../src/world/extraChecks.ts";
import type { Issue } from "../../src/world/issues.ts";
import type { ExtraOrigins } from "../../src/world/room3d.ts";

export function duplicateKeys(text: string): Array<{ path: string; line: number }>;
/** `world`: Ordner des Spiels ab `root` oder voller Pfad, Vorgabe `world3d`. Die Schlüssel beginnen immer mit `world3d/`. `over`: Grundspiel einer Schicht. */
export function readWorld(root: string, options?: { world?: string; over?: string }): {
  files: Record<string, unknown>; issues: Issue[];
  /** Räume mit eigener `base.json`, ohne die des Grundspiels */ own: ReadonlySet<string>;
  /** Raum des Grundspiels → Assets, die eine Beigabe hineinstellt */ extras: ReadonlyMap<string, ReadonlySet<string>>;
  /** Raum → was dort aus einer Beigabe kommt, für `composeRooms` */ origins: ExtraOrigins;
  /** Dateien aus dem Ordner des Spiels allein, ohne Vorrat und Grundspiel */ ownFiles: Record<string, unknown>;
};
export function readAssetTree(root: string, asset: string): GlbTree | undefined;
export function readAssetNodes(root: string): { nodes: Map<string, string[]>; clips: Map<string, string[]>; materials: Map<string, string[]>; /** Asset → Teil → Farbwelten seiner Fassungen */ painted: Map<string, Record<string, string[]>>; issues: Issue[] };
