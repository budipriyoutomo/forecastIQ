// ─────────────────────────────────────────────────────────────────────────────
// API client — the single place the frontend talks to the backend.
//
// If NEXT_PUBLIC_API_URL is set it makes real HTTP calls to the FastAPI backend.
// Otherwise it routes to the in-memory mock backend (src/lib/mock). Either way it
// unwraps the { success, data } envelope and throws ApiRequestError on failure,
// so callers (services / hooks) only ever see plain data or a typed error.
// ─────────────────────────────────────────────────────────────────────────────

import { ApiRequestError, type ApiResponse } from '@/types/ApiResponse'
import { handleMockRequest } from '@/lib/mock/mockBackend'

const API_URL = process.env.NEXT_PUBLIC_API_URL
const USE_MOCK = !API_URL

const TOKEN_KEY = 'forecastiq_token'

export const authToken = {
  get: (): string | null =>
    typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let payload: ApiResponse<T>

  if (USE_MOCK) {
    payload = await handleMockRequest<T>({ method, path, body })
  } else {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(authToken.get() ? { Authorization: `Bearer ${authToken.get()}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    payload = (await res.json()) as ApiResponse<T>
  }

  if (!payload.success) {
    throw new ApiRequestError(payload.error.code, payload.error.message)
  }
  return payload.data
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
  isMock: USE_MOCK,
}
