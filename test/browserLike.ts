import { vi } from 'vitest'
import { createDemoApi } from '../mock/api.ts'

/**
 * Connects `fetch` to the demo API through a cookie jar, as a browser would. The clock of the API
 * is separate, so that a test can let access tokens expire. `intercept` may delay or break a request.
 */
export function connect() {
  let offset = 0
  let cookie = ''
  const api = createDemoApi({ now: () => Date.now() + offset })
  const calls: string[] = []
  const world = {
    calls,
    count: (path: string) => calls.filter((call) => call.includes(path)).length,
    expireTokens: () => void (offset += 61_000),
    get cookie() {
      return cookie
    },
    set cookie(value: string) {
      cookie = value
    },
    /** Milliseconds until an answer, and the cookie in it, arrives */
    latency: 0,
    intercept: undefined as ((path: string, send: () => Promise<Response>) => Promise<Response>) | undefined,
  }
  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    calls.push(`${init.method} ${path}`)
    const send = async () => {
      const { signal: _, headers, ...rest } = init
      const request = new Request(`http://app.test${path}`, { ...rest, headers: { ...(headers as object), cookie } })
      const { latency } = world
      const response = await api(request)
      if (latency) await new Promise((done) => setTimeout(done, latency))
      const set = response.headers.get('set-cookie')
      if (set) cookie = set.split(';')[0]!
      return response
    }
    return world.intercept ? world.intercept(path, send) : send()
  })
  return world
}

/** A new page load: modules start from the beginning, cookies and storage stay. */
export async function openTab() {
  vi.resetModules()
  const { useAuthStore, startSession } = await import('../src/features/auth/authStore.ts')
  const { api } = await import('../src/lib/api.ts')
  return { api, startSession, auth: () => useAuthStore.getState(), useAuthStore }
}

export const offline = () => Promise.reject(new TypeError('Failed to fetch'))

/** Holds an answer back until the test releases it. */
export function gate() {
  let release!: () => void
  const opened = new Promise<void>((done) => (release = done))
  return { opened, release }
}

export const ana = ['ana@example.com', 'demo-admin'] as const
export const ben = ['ben@example.com', 'demo-viewer'] as const
