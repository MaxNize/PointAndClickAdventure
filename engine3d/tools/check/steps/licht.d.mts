declare const step: { name: string; order: number; run(ctx: { root: string; ci?: boolean }): Promise<{ errors: string[]; info: string }> };
export default step;
