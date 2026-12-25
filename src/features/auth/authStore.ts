import { create } from 'zustand'
import { ApiError, request } from '@/lib/http'
import type { Session, User } from '@/types/api'

interface AuthStore {
  /** `unreachable`: we do not know yet whether there is a session, the server did not answer. */
  status: 'starting' | 'unreachable' | 'guest' | 'signed-in'
  user: User | null
  /** The access token lives in memory only, where a reload or another site cannot find it. */
  token: string | null
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshToken: () => Promise<void>
}

/** Set while the server has not confirmed a logout. The cookie cannot be deleted from here. */
const PENDING_LOGOUT = 'dashboard-kit:pending-logout'

type Message = { type: 'signed-out' } | { type: 'signed-in'; userId: string }
const otherTabs = new BroadcastChannel('dashboard-kit:session')

/**
 * All tabs share one refresh cookie, and a careful server accepts each refresh token only once.
 * Two tabs that refresh at the same moment would look like a stolen token, so everything that
 * changes the cookie takes this lock. (Without HTTPS browsers have no locks; localhost is fine.)
 */
const exclusive = <T>(run: () => Promise<T>): Promise<T> =>
  navigator.locks ? navigator.locks.request('dashboard-kit:session', run) : run()

/** Goes up with every login and logout. An answer that belongs to an earlier number is ignored. */
let generation = 0
let refreshing: Promise<void> | null = null

/** A web server that answers unknown addresses with index.html says 200 as well. */
async function askForSession(action: 'login' | 'refresh', body?: object): Promise<Session> {
  const session = await request<Partial<Session> | undefined>('POST', `/auth/${action}`, { body })
  if (!session?.token || !session.user) throw new ApiError(0, 'The server did not answer with a session.')
  return { token: session.token, user: session.user }
}

export const useAuthStore = create<AuthStore>()((set, get) => {
  const open = ({ user, token }: Session) => set({ status: 'signed-in', user, token, isAuthenticated: true })
  const close = () => set({ status: 'guest', user: null, token: null, isAuthenticated: false })

  async function refresh() {
    const started = generation
    try {
      const session = await exclusive(async () => {
        if (started !== generation) return null
        return askForSession('refresh')
      })
      if (session && started === generation) open(session)
    } catch (error) {
      if (started !== generation) return
      if (error instanceof ApiError && error.status === 401) return close()
      // No answer says nothing about the session: losing the network must not sign anybody out.
      if (get().status === 'starting') set({ status: 'unreachable' })
      throw error
    }
  }

  otherTabs.onmessage = ({ data }: MessageEvent<Message>) => {
    if (data.type === 'signed-out') {
      generation++
      close()
    } else if (data.userId !== get().user?.id) {
      generation++
      set({ status: 'starting', user: null, token: null, isAuthenticated: false })
      void Promise.resolve(refreshing)
        .catch(() => {})
        .then(() => get().refreshToken())
        .catch(() => {}) // the status says it
    }
  }

  return {
    status: 'starting',
    user: null,
    token: null,
    isAuthenticated: false,

    login: async (email, password) => {
      const started = ++generation
      const session = await exclusive(() => askForSession('login', { email, password }))
      if (started !== generation) return
      localStorage.removeItem(PENDING_LOGOUT)
      open(session)
      otherTabs.postMessage({ type: 'signed-in', userId: session.user.id } satisfies Message)
    },

    logout: async () => {
      generation++
      localStorage.setItem(PENDING_LOGOUT, '1')
      close()
      otherTabs.postMessage({ type: 'signed-out' } satisfies Message)
      await endSession()
    },

    /** Any number of callers share one request. */
    refreshToken: () =>
      (refreshing ??= refresh().finally(() => {
        refreshing = null
      })),
  }
})

async function endSession() {
  try {
    await exclusive(() => request('POST', '/auth/logout'))
    localStorage.removeItem(PENDING_LOGOUT)
  } catch {
    // Offline. The mark stays, and startSession tries again instead of signing in by itself.
  }
}

/** Call once when the page loads: continues the session of the cookie, if there is one. */
export async function startSession() {
  if (localStorage.getItem(PENDING_LOGOUT)) {
    useAuthStore.setState({ status: 'guest' })
    await endSession()
  } else {
    await useAuthStore.getState().refreshToken().catch(() => {})
  }
}
