// Typen für devContent.mjs, damit vite.config.ts ihn unter `strict` importieren kann (FA-DEV-10).
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

export declare const ENDPOINT: string;
export declare class DevContentError extends Error {
  constructor(code: string, status: number, message: string);
  code: string;
  status: number;
  detail: string;
}
export declare const CREATABLE: readonly string[];
export declare function resolveContentPath(contentDir: string, logical: unknown, options?: { create?: boolean }): string;
export declare function formatJson(text: string): string;
export declare function writeContentFile(contentDir: string, logical: string, text: string): string;
export declare function createHandler(contentDir: string): (req: IncomingMessage, res: ServerResponse) => void;
export declare function devContentPlugin(contentDir: string): Plugin;
