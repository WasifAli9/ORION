import { API_URL, REQUEST_TIMEOUT_MS } from '../config/env';
import type { StaffSession } from '../types/staff';

type FetchOptions = RequestInit & { token?: string };

let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function parseBody(response: Response) {
  if (response.status === 204) return null;
  return response.json().catch(() => ({}));
}

export async function apiFetch<T = unknown>(
  path: string,
  options: FetchOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  const isForm =
    typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (options.body && !isForm && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    if (response.status === 401 && !path.endsWith('/login')) {
      onUnauthorized?.();
    }

    const body = await parseBody(response);
    if (!response.ok) {
      const detail =
        typeof body?.detail === 'string' ? body.detail : 'Request failed';
      throw new Error(detail);
    }
    return body as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function staffLogin(email: string, password: string) {
  return apiFetch<StaffSession>('/api/staff/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function staffApi(token: string) {
  return {
    get: <T>(path: string) => apiFetch<T>(path, { token }),
    post: <T>(path: string, body?: unknown) =>
      apiFetch<T>(path, {
        method: 'POST',
        token,
        body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
      }),
    patch: <T>(path: string, body: unknown) =>
      apiFetch<T>(path, {
        method: 'PATCH',
        token,
        body: JSON.stringify(body),
      }),
    del: <T>(path: string) => apiFetch<T>(path, { method: 'DELETE', token }),
  };
}
