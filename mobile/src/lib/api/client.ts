import { randomUUID } from 'expo-crypto';


/**
 * Typed fetch wrapper for the OrderFit API, ported from web/lib/orderfit-api.ts.
 *
 * Differences from the web client:
 * - Auth is `Authorization: Bearer <token>` from SecureStore, not an HttpOnly cookie.
 * - No CSRF round-trip. CSRF only defends cookie sessions; the backend must accept Bearer
 *   writes without it (task BE-01). Until BE-01 lands, live writes fail with CSRF_REJECTED.
 *
 * Kept from the web client: every write carries an Idempotency-Key, and a write whose
 * response was lost reuses the same key on retry (pass `idempotencyKey` back in).
 */
export type ErrorEnvelope = { error?: { code?: string; message?: string } };

export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

/** No HTTP answer (offline, DNS, reset, timeout). The outcome of a write is unknown. */
export class NetworkError extends Error {
  constructor(message = 'The network request did not complete.') {
    super(message);
    this.name = 'NetworkError';
  }
}

type SessionExpiredListener = () => void;
const listeners = new Set<SessionExpiredListener>();

/** The session provider subscribes here to sign the user out on 401. */
export function onSessionExpired(listener: SessionExpiredListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  decode?: (response: Response) => Promise<T>,
): Promise<T> {
  void path; void init; void decode;
  throw new ApiError('This standalone build uses local mock data.', 'MOCK_ONLY', 0);
}

export function get<T>(path: string, signal?: AbortSignal, headers?: Record<string, string>): Promise<T> {
  return request<T>(path, { signal, headers });
}

export function getPdf(path: string, headers: Record<string, string>): Promise<ArrayBuffer> {
  return request(path, { headers, cache: 'no-store' }, (response) => {
    if (!response.headers.get('content-type')?.startsWith('application/pdf')) {
      throw new ApiError('The report is temporarily unavailable.', 'REPORT_UNAVAILABLE', 502);
    }
    return response.arrayBuffer();
  });
}

export type WriteOptions = { idempotencyKey?: string; headers?: Record<string, string> };

export function newIdempotencyKey(): string {
  return randomUUID();
}

export function mutate<T>(
  path: string,
  method: 'POST' | 'PATCH',
  body: unknown,
  { idempotencyKey = newIdempotencyKey(), headers }: WriteOptions = {},
): Promise<T> {
  return request<T>(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      'Idempotency-Key': idempotencyKey,
      ...headers,
    },
  });
}
