import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Page, User, UserInput } from '@/types/api'

export const userKeys = {
  all: ['users'] as const,
  list: (params: object) => ['users', 'list', params] as const,
  detail: (id: string) => ['users', 'detail', id] as const,
}

export function useUsers(params: Record<string, string | number>) {
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: ({ signal }) => api.get<Page<User>>('/users', { params, signal }),
    placeholderData: keepPreviousData,
  })
}

const detailQuery = (id: string) => ({
  queryKey: userKeys.detail(id),
  queryFn: ({ signal }: { signal: AbortSignal }) => api.get<User>(`/users/${encodeURIComponent(id)}`, { signal }),
})

export const useUser = (id: string) => useQuery(detailQuery(id))

/** The user as the server has it now, past every cache. */
export function useLatestUser(id: string) {
  const queryClient = useQueryClient()
  return () => queryClient.fetchQuery({ ...detailQuery(id), staleTime: 0 })
}

function useRefetchUsers() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: userKeys.all })
    void queryClient.invalidateQueries({ queryKey: ['stats'] })
  }
}

export function useCreateUser() {
  const refetch = useRefetchUsers()
  return useMutation({
    mutationFn: (input: UserInput) => api.post<User>('/users', input),
    onSuccess: refetch,
  })
}

/** Shows the change at once and takes it back when the server refuses it. */
export function useUpdateUser(id: string) {
  const queryClient = useQueryClient()
  const refetch = useRefetchUsers()
  const queryKey = userKeys.detail(id)
  return useMutation({
    mutationFn: (change: Partial<UserInput> & { version: number }) =>
      api.patch<User>(`/users/${encodeURIComponent(id)}`, change),
    onMutate: async ({ version: _, ...change }) => {
      await queryClient.cancelQueries({ queryKey })
      const before = queryClient.getQueryData<User>(queryKey)
      if (before) queryClient.setQueryData(queryKey, { ...before, ...change })
      return before
    },
    // Only what is still cached is replaced: after a logout a late answer must not fill the cache again.
    onError: (_error, _change, before) => queryClient.setQueryData<User>(queryKey, (cached) => cached && before),
    onSuccess: (user) => {
      queryClient.setQueryData<User>(queryKey, (cached) => cached && user)
      refetch()
    },
  })
}
