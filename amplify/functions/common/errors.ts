/** Error whose message is a JSON document `{ code, ...details }` so clients can map it to a specific outcome. */
export class AppError extends Error {
  readonly code: string;
  readonly details: Record<string, unknown>;
  constructor(code: string, details: Record<string, unknown> = {}) {
    super(JSON.stringify({ code, ...details }));
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }
}
