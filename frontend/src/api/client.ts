import { ApiError, type ApiErrorPayload } from "../types/api";

export const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:4100/api";

type ApiOptions = Omit<RequestInit, "body"> & { body?: unknown; raw?: boolean };

export async function api<T = any>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const body = options.body
    ? options.raw || options.body instanceof FormData || typeof options.body === "string"
      ? options.body as BodyInit
      : JSON.stringify(options.body)
    : undefined;
  if (body && !(body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    const { raw: _raw, ...requestOptions } = options;
    response = await fetch(`${API_BASE}${path}`, { ...requestOptions, body, headers });
  } catch {
    throw new ApiError("Backend is not reachable. Start InoLead and try again.", 0, "NETWORK_ERROR");
  }

  const payload = (await response.json().catch(() => ({}))) as ApiErrorPayload & T;
  if (!response.ok) {
    const error = payload?.error;
    const message = typeof error === "string" ? error : error?.message || `Request failed (${response.status})`;
    throw new ApiError(message, response.status, typeof error === "object" ? error?.code : undefined, typeof error === "object" ? error?.details : undefined);
  }
  return payload as T;
}
