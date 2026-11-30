// config
import { API_BASE_URL } from "../config/env";

// utils
import { reportApiRefusal } from "./api-refusals";
import { session } from "./session";

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

type ApiRequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
  headers?: Record<string, string>;
  /** Cancels the request (TanStack Query passes one to every query function). */
  signal?: AbortSignal;
  /** Sent as the body as it is, its type the Content-Type (an image upload), in place of `body`. */
  file?: Blob;
  /** "blob": a successful answer is read as a Blob (an image), not parsed as JSON. */
  responseType?: "json" | "blob";
};

export const SERVER_UNAVAILABLE_MESSAGE = "Can't reach the server right now. Please try again.";
export const REQUEST_TIMEOUT_MESSAGE = "The server took too long to respond. Please try again.";
export const REQUEST_ABORTED_MESSAGE = "The request was cancelled.";

/** A hung request gives up after this long instead of leaving spinners up forever. */
export const REQUEST_TIMEOUT_MS = 20_000;

/** True only when the server has definitively rejected the session (not for outages). */
export function isSessionExpiredError(error: unknown) {
  return error instanceof ApiError && error.status === 401;
}

/**
 * One AbortSignal for a request: aborts on the default timeout or when the caller's signal
 * aborts. Built by hand because AbortSignal.any/timeout are missing on older iOS Safari.
 */
function createRequestSignal(callerSignal?: AbortSignal) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const abortFromCaller = () => controller.abort();

  if (callerSignal?.aborted) {
    controller.abort();
  } else {
    callerSignal?.addEventListener("abort", abortFromCaller, { once: true });
  }

  return {
    signal: controller.signal,
    hasTimedOut: () => timedOut,
    dispose: () => {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", abortFromCaller);
    },
  };
}

type RefreshOutcome =
  | { kind: "refreshed"; access: string }
  | { kind: "invalid" }
  // Network failure, timeout, 5xx or 429: the session may still be valid, so keep the tokens.
  | { kind: "unavailable"; status: number };

let refreshPromise: Promise<RefreshOutcome> | null = null;

/** `POST /auth/refresh/`'s answer; `refresh` comes only from a server that rotates them. */
type RefreshAnswer = { access?: string; refresh?: string };

async function requestNewAccessToken(refreshToken: string): Promise<RefreshOutcome> {
  // Shared by every waiting request, so only the timeout (never one caller) may abort it.
  const request = createRequestSignal();
  let response: Response;
  let data: RefreshAnswer | null = null;
  try {
    response = await fetch(`${API_BASE_URL}/auth/refresh/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh: refreshToken }),
      signal: request.signal,
    });
    if (response.ok) {
      data = (await response.json().catch(() => null)) as RefreshAnswer | null;
    }
  } catch {
    return { kind: "unavailable", status: 0 };
  } finally {
    request.dispose();
  }

  if (response.status === 400 || response.status === 401) {
    session.end();
    return { kind: "invalid" };
  }
  if (!response.ok) {
    return { kind: "unavailable", status: response.status };
  }

  if (!data?.access) {
    return { kind: "unavailable", status: response.status };
  }
  // A server that rotates refresh tokens (pass 6's sessions) sends a new one: keep it, or the
  // next refresh would offer a stale one (decision 4, AUTH-TWEAK-03).
  session.setTokens({ access: data.access, refresh: data.refresh });
  return { kind: "refreshed", access: data.access };
}

function refreshAccessToken(refreshToken: string) {
  if (!refreshPromise) {
    refreshPromise = requestNewAccessToken(refreshToken).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

/**
 * Swaps an expired access token for a new one through the shared single-flight refresh, for
 * callers that authenticate outside apiRequest (realtime channel auth). True when one was stored.
 */
export async function refreshSession() {
  const refreshToken = session.refreshToken();
  if (!refreshToken) {
    return false;
  }
  const outcome = await refreshAccessToken(refreshToken);
  return outcome.kind === "refreshed";
}

/**
 * Sends the request and reads the body (a successful one as a Blob when asked), turning a timeout
 * or abort into ApiError status 0.
 */
async function sendRequest(
  url: string,
  init: RequestInit,
  callerSignal?: AbortSignal,
  asBlob = false
) {
  const request = createRequestSignal(callerSignal);
  try {
    const response = await fetch(url, { ...init, signal: request.signal });
    if (asBlob && response.ok) {
      return { response, text: "", blob: await response.blob() };
    }
    const text = await response.text();
    return { response, text, blob: null };
  } catch (error) {
    if (request.signal.aborted) {
      const message = request.hasTimedOut() ? REQUEST_TIMEOUT_MESSAGE : REQUEST_ABORTED_MESSAGE;
      throw new ApiError(message, 0, null);
    }
    throw error;
  } finally {
    request.dispose();
  }
}

/** A response body: JSON when it parses, else the text itself; null when empty. */
function parseBody(text: string): unknown {
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** An error body's own message: its `error`, its `detail`, or its first field's first message. */
function bodyMessage(data: unknown): string | undefined {
  if (!data || typeof data !== "object") {
    return undefined;
  }
  if ("error" in data) {
    return String((data as { error?: string }).error);
  }
  if ("detail" in data) {
    return String((data as { detail?: string }).detail);
  }
  const firstValue = Object.values(data as Record<string, unknown>)[0];
  if (Array.isArray(firstValue)) {
    return String(firstValue[0]);
  }
  return typeof firstValue === "string" ? firstValue : undefined;
}

async function apiRequestInternal<T>(
  path: string,
  options: ApiRequestOptions,
  hasRetried = false
): Promise<T> {
  const { method = "GET", body, token, headers: customHeaders, signal, file } = options;
  const headers: Record<string, string> = {
    "Content-Type": file ? file.type || "application/octet-stream" : "application/json",
    ...customHeaders,
  };

  const resolvedToken = token === undefined ? session.accessToken() : token;
  if (resolvedToken) {
    headers.Authorization = `Bearer ${resolvedToken}`;
  }

  const { response, text, blob } = await sendRequest(
    `${API_BASE_URL}${path}`,
    {
      method,
      headers,
      body: file ?? (body ? JSON.stringify(body) : undefined),
    },
    signal,
    options.responseType === "blob"
  );

  const data = blob ?? parseBody(text);

  if (!response.ok) {
    const refreshToken = session.refreshToken();
    if (response.status === 401 && !hasRetried && token !== null && refreshToken) {
      // Sent with a token another request has refreshed since: retry with the stored one. The
      // shared refresh may have finished before this 401 landed (BUG-158).
      const storedToken = session.accessToken();
      const outcome: RefreshOutcome =
        storedToken && storedToken !== resolvedToken
          ? { kind: "refreshed", access: storedToken }
          : await refreshAccessToken(refreshToken);
      if (outcome.kind === "refreshed") {
        return apiRequestInternal(path, { ...options, token: outcome.access }, true);
      }
      if (outcome.kind === "unavailable") {
        throw new ApiError(SERVER_UNAVAILABLE_MESSAGE, outcome.status, null);
      }
    }
    if (response.status === 401 && hasRetried && session.accessToken() === resolvedToken) {
      // Even the freshly refreshed token is refused: the server has ended the session (the user
      // is gone or inactive). Sign out rather than refresh and retry on every request (BUG-141).
      session.end();
    }

    const message = bodyMessage(data) || `Request failed (${response.status})`;
    throw new ApiError(message, response.status, data);
  }

  return data as T;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  try {
    return await apiRequestInternal<T>(path, options);
  } catch (error) {
    reportApiRefusal(error);
    throw error;
  }
}
