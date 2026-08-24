import type { ErrorRequestHandler } from "express";
import { logSync } from "../db";

export function createApiErrorHandler(writeLog:typeof logSync=logSync):ErrorRequestHandler{return(error, _req, res, _next) => {
  const candidate = isErrorRecord(error) ? error : {};
  const explicitStatus = Number(candidate.status || 0);
  const status = [400, 404, 409, 422, 500].includes(explicitStatus)
    ? explicitStatus
    : candidate.name === "ZodError" ? 422 : 400;
  const code = typeof candidate.code === "string" && candidate.code.trim()
    ? candidate.code.trim().slice(0, 80)
    : status === 422 ? "VALIDATION_ERROR" : "REQUEST_FAILED";
  const message = safeErrorMessage(error);
  if (candidate.name !== "DigitalTransformationRuntimeError" && candidate.name !== "DigitalTransformationGovernanceError" && candidate.name !== "DigitalTransformationPromotionError" && candidate.name !== "DigitalTransformationInoFitAdoptionError" && candidate.name !== "DigitalTransformationProposalAdoptionError" && candidate.name !== "DigitalTransformationProposalCompatibilityError" && candidate.name !== "DigitalTransformationLeadEntryInoFitAdoptionError") writeLog("api.error", "error", message);
  res.status(status).json({
    ok: false,
    error: {
      code,
      message,
      details: status === 422 ? safeValidationIssues(candidate.issues) : undefined
    }
  });
};}
export const apiErrorHandler=createApiErrorHandler();

function isErrorRecord(value: unknown): value is Record<string, unknown> & { name?: unknown; message?: unknown; issues?: unknown } {
  return Boolean(value && typeof value === "object");
}

function safeValidationIssues(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  return value.slice(0, 20).map((issue) => {
    const item = isErrorRecord(issue) ? issue : {};
    const path = "path" in item && Array.isArray(item.path) ? item.path.map(String).slice(0, 8) : [];
    return { path, message: safeText(item.message, "Invalid value") };
  });
}

function safeErrorMessage(error: unknown) {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "The request could not be completed.";
  return safeText(raw, "The request could not be completed.");
}

function safeText(value: unknown, fallback: string) {
  const text = String(value || "")
    .replace(/\b(api[-_ ]?key|access[-_ ]?token|refresh[-_ ]?token|client[-_ ]?secret|authorization|password)\s*[:=]\s*\S+/gi, "$1=hidden")
    .replace(/\bBearer\s+[A-Za-z0-9._~+\/-]+/gi, "Bearer hidden")
    .replace(/\bA[KS]IA[0-9A-Z]{16}\b/g, "credential hidden")
    .replace(/(?:\/Users\/|\/home\/)[^\s"']+|[A-Za-z]:\\[^\s"']+/g, "local path hidden")
    .replace(/https?:\/\/[^\s"']+/g, "external service")
    .replace(/\n\s*at\s+[^\n]+/g, "")
    .replace(/\[object Object\]/gi, "")
    .trim();
  return (text || fallback).slice(0, 600);
}
