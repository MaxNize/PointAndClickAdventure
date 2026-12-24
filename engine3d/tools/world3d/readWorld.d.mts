import type { Issue } from "../../src/world/issues.ts";

export function duplicateKeys(text: string): Array<{ path: string; line: number }>;
/** `world`: Ordner des Spiels ab `root` oder voller Pfad, Vorgabe `world3d`. Die Schlüssel beginnen immer mit `world3d/`. */
export function readWorld(root: string, options?: { world?: string }): { files: Record<string, unknown>; issues: Issue[] };
export function readAssetNodes(root: string): { nodes: Map<string, string[]>; clips: Map<string, string[]>; materials: Map<string, string[]>; issues: Issue[] };
