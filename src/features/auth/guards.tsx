import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAuthStore } from './authStore'

/** Only a path on this site may follow a login; `?next=//evil.example` must not lead away. */
export function safeNext(next: string | null): string {
  if (!next?.startsWith('/')) return '/'
  try {
    const url = new URL(next, location.origin)
    // `/.//evil.example` is on this site, but its path alone, `//evil.example`, is not.
    return url.origin === location.origin && !url.pathname.startsWith('//') ? url.pathname + url.search + url.hash : '/'
  } catch {
    return '/'
  }
}

/** Waits until it is known whether there is a session; without this a reload would flash the login page. */
function Unknown() {
  const status = useAuthStore((auth) => auth.status)
  const refreshToken = useAuthStore((auth) => auth.refreshToken)
  return (
    <main className="grid min-h-svh place-content-center justify-items-center gap-4 p-6 text-center" aria-busy={status === 'starting'}>
      {status === 'starting' ? (
        <p className="text-muted-foreground">Loading</p>
      ) : (
        <>
          <p>The server cannot be reached.</p>
          <Button onClick={() => void refreshToken().catch(() => {})}>Try again</Button>
        </>
      )}
    </main>
  )
}

export function RequireAuth() {
  const status = useAuthStore((auth) => auth.status)
  const { pathname, search } = useLocation()
  if (status === 'starting' || status === 'unreachable') return <Unknown />
  if (status === 'guest') {
    const next = pathname + search
    return <Navigate to={next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`} replace />
  }
  return <Outlet />
}

export function GuestOnly() {
  const status = useAuthStore((auth) => auth.status)
  const [params] = useSearchParams()
  if (status === 'starting' || status === 'unreachable') return <Unknown />
  return status === 'signed-in' ? <Navigate to={safeNext(params.get('next'))} replace /> : <Outlet />
}
