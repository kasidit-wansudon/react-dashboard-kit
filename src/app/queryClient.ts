import { QueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth/authStore'
import { ApiError } from '@/lib/http'

export function createQueryClient() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Asking again helps when the server was away, not when it said no.
        retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  })
  // Nothing of one person may stay in memory for the next one at this computer.
  useAuthStore.subscribe((now, before) => {
    if (now.user?.id !== before.user?.id) queryClient.clear()
  })
  return queryClient
}
