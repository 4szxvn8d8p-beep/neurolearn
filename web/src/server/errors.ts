/** Errors with a stable code, an i18n message key and HTTP status (spec page 10). */
export class AppError extends Error {
  constructor(
    public code: string,
    public status: number,
    public retryable = false,
    public fieldErrors?: Record<string, string>,
    public extra?: Record<string, unknown>,
  ) {
    super(code);
  }
  get messageKey() {
    return `error.${this.code}`;
  }
}

export const notFound = (what = "not_found") => new AppError(what, 404);
export const conflict = (code = "conflict") => new AppError(code, 409);
