import type { FigureSpec } from "../../src/world/characterRig.ts";
import type { Issue } from "../../src/world/issues.ts";
export function readFigure(file: string, json: unknown): { data: FigureSpec | undefined; issues: Issue[] };
export function stockErrors(files: Record<string, unknown>): string[];
export function ownStock(files: Record<string, unknown>, root: string, world: string): Record<string, unknown>;
