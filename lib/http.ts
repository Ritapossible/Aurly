/** A small fetch wrapper: timeouts, retries on rate limits and server errors, typed failures. */

export class HttpError extends Error {
  constructor(
    readonly status: number,
    /** The URL without query-string secrets, safe to log. */
    readonly url: string,
    readonly body: string,
  ) {
    super(`HTTP ${status} from ${url}`);
    this.name = "HttpError";
  }
}

export interface FetchJsonOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  retries?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function safeUrl(url: string): string {
  const u = new URL(url);
  return `${u.origin}${u.pathname}`;
}

export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  const { method = "GET", headers = {}, body, timeoutMs = 15_000, retries = 2 } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method,
        headers: {
          accept: "application/json",
          ...(body === undefined ? {} : { "content-type": "application/json" }),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store",
      });
      const text = await response.text();
      if (!response.ok) {
        const error = new HttpError(response.status, safeUrl(url), text.slice(0, 500));
        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt === retries) throw error;
        lastError = error;
        const retryAfter = Number(response.headers.get("retry-after"));
        await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 800 * 2 ** attempt);
        continue;
      }
      return JSON.parse(text) as T;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      lastError = error;
      if (attempt === retries) break;
      await sleep(800 * 2 ** attempt);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/** True when an outside service turned the request away for going too fast, even after retries. */
export function isRateLimited(error: unknown): boolean {
  return error instanceof HttpError && error.status === 429;
}

/** Said when a price or route service is rate-limiting us: the fix is to wait, not to change anything. */
export const BUSY_MESSAGE = "Prices are busy right now. Nothing was sent; try again in a minute.";

/** True for responses that mean "this plan or key can't use this endpoint". */
export function isAccessDenied(error: unknown): boolean {
  return error instanceof HttpError && [401, 403, 404].includes(error.status);
}
