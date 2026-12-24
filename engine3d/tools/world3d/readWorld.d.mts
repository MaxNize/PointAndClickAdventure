import type { Issue } from "../../src/world/issues.ts";

export function duplicateKeys(text: string): Array<{ path: string; line: number }>;
export function readWorld(root: string): { files: Record<string, unknown>; issues: Issue[] };
export function readAssetNodes(root: string): { nodes: Map<string, string[]>; clips: Map<string, string[]>; materials: Map<string, string[]>; issues: Issue[] };
