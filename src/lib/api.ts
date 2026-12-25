import { useAuthStore } from '@/features/auth/authStore'
import { ApiError, request, type RequestOptions } from './http'

type Options = Omit<RequestOptions, 'token' | 'body'>

/** A request with the access token. When the token has expired, it is renewed and the request sent once more. */
async function authorized<T>(method: string, path: string, options: RequestOptions): Promise<T> {
  const { token, user } = useAuthStore.getState()
  try {
    return await request<T>(method, path, { ...options, token })
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error
    // A slow answer may arrive after another request has renewed the token already.
    if (useAuthStore.getState().token === token) await useAuthStore.getState().refreshToken()
    const now = useAuthStore.getState()
    // Another tab may have signed in as somebody else. This request was not theirs.
    if (!now.token || now.user?.id !== user?.id) throw error
    return request<T>(method, path, { ...options, token: now.token })
  }
}

export const api = {
  get: <T>(path: string, options: Options = {}) => authorized<T>('GET', path, options),
  post: <T>(path: string, body: object, options: Options = {}) => authorized<T>('POST', path, { ...options, body }),
  patch: <T>(path: string, body: object, options: Options = {}) => authorized<T>('PATCH', path, { ...options, body }),
  delete: <T = void>(path: string, options: Options = {}) => authorized<T>('DELETE', path, options),
}
