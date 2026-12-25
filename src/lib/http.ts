import type { ErrorBody } from '@/types/api'

const baseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')
const TIMEOUT_MS = 15_000

export class ApiError extends Error {
  constructor(
    /** HTTP status, or 0 when there was no answer */
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export interface RequestOptions {
  params?: Record<string, string | number | undefined>
  body?: object
  token?: string | null
  signal?: AbortSignal
}

/** One JSON request. It knows nothing about sessions; use `api` from lib/api.ts in features. */
export async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const { params = {}, body, token, signal } = options
  const query = new URLSearchParams(
    Object.entries(params).flatMap(([key, value]) => (value === undefined || value === '' ? [] : [[key, String(value)]])),
  )
  // A request that never ends would also block the session for every other tab, see authStore.ts.
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  let response: Response
  let text: string
  try {
    response = await fetch(`${baseUrl}${path}${query.size ? `?${query}` : ''}`, {
      method,
      credentials: 'include', // the refresh cookie, also when the API is on another origin
      headers: {
        accept: 'application/json',
        ...(body && { 'content-type': 'application/json' }),
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    text = await response.text()
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, 'The server cannot be reached.')
  }
  const isJson = response.headers.get('content-type')?.includes('json')
  const data = isJson && text ? JSON.parse(text) : undefined
  if (!response.ok) {
    const { message, fields } = (data ?? {}) as Partial<ErrorBody>
    throw new ApiError(response.status, message ?? `The server answered with status ${response.status}.`, fields)
  }
  return data as T
}
