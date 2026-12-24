declare const step: { name: string; order: number; run(ctx: { root: string }): { errors: string[]; warnings: string[]; info: string } };
export default step;
