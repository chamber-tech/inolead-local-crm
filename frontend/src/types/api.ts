export type ApiErrorPayload = {
  ok?: false;
  error?: string | { code?: string; message?: string; details?: unknown };
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code = "REQUEST_FAILED",
    readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}
