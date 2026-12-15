/** Backend rejections carry a JSON message such as `{"code":"DUPLICATE","featureId":"SHARE"}`. */
export class ApiError extends Error {
  readonly code: string;
  readonly details: Record<string, unknown>;
  constructor(code: string, details: Record<string, unknown> = {}) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
  }
}

export const NETWORK_ERROR = 'NETWORK_ERROR';

function parseMessage(message: unknown): ApiError | null {
  if (typeof message !== 'string') return null;
  const start = message.indexOf('{');
  if (start < 0) return null;
  try {
    const parsed = JSON.parse(message.slice(start)) as { code?: unknown } & Record<string, unknown>;
    if (typeof parsed.code !== 'string') return null;
    const { code, ...details } = parsed;
    return new ApiError(code, details);
  } catch {
    return null;
  }
}

/** Converts any thrown value (GraphQL error list, Error, ApiError) into an ApiError. Unknown failures become NETWORK_ERROR. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const list = (error as { errors?: { message?: unknown }[] } | null)?.errors;
  if (Array.isArray(list)) {
    for (const e of list) {
      const parsed = parseMessage(e?.message);
      if (parsed) return parsed;
    }
    if (list.length > 0) return new ApiError('REQUEST_FAILED');
  }
  const parsed = parseMessage((error as { message?: unknown } | null)?.message);
  return parsed ?? new ApiError(NETWORK_ERROR);
}
