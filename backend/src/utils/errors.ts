import type { ErrorRequestHandler } from "express";
import { logSync } from "../db";

export const apiErrorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const anyError = error as any;
  const message = error instanceof Error ? error.message : String(error);
  const status = anyError?.name === "ZodError" ? 422 : 400;
  logSync("api.error", "error", message);
  res.status(status).json({
    ok: false,
    error: {
      code: status === 422 ? "VALIDATION_ERROR" : "REQUEST_FAILED",
      message,
      details: anyError?.issues || undefined
    }
  });
};
