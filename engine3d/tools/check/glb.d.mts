export type GlbCheck = { errors: string[]; /** Zu wissen, aber kein Verstoß: `asset.heavy` */ hints: string[]; triangles: number; size?: number[] };
export function checkGlb(bytes: Uint8Array, budget?: { triangles: number; size: readonly number[]; tolerance?: number }): GlbCheck;
export type Accessor = { data: Float32Array | Uint8Array | Int8Array | Uint16Array | Int16Array | Uint32Array; size: number; count: number; normalized: boolean; type: number };
/** Liest Kopf und Zahlen einer GLB ohne three. */
export function readGlb(bytes: Uint8Array): { json: unknown; read(accessor: number): Accessor };
