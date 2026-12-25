import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { PageTitle } from '@/components/layout/PageTitle'
import { LoadError } from '@/components/LoadError'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/authStore'
import { ApiError } from '@/lib/http'
import type { User, UserInput } from '@/types/api'
import { useLatestUser, useUpdateUser, useUser } from './queries'
import { readUser, UserFields } from './UserFields'

export function UserDetailPage() {
  const { id = '' } = useParams()
  const { data: user, error, refetch } = useUser(id)
  return (
    <>
      <Link to="/users" className="mb-2 inline-block text-sm text-muted-foreground underline-offset-4 hover:underline">
        Users
      </Link>
      <PageTitle>{user?.name ?? 'User'}</PageTitle>
      {user ? (
        <UserForm key={id} user={user} />
      ) : error ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : (
        <p className="text-muted-foreground">Loading</p>
      )}
    </>
  )
}

function UserForm({ user }: { user: User }) {
  const isAdmin = useAuthStore((auth) => auth.user?.role === 'admin')
  const update = useUpdateUser(user.id)
  const latestUser = useLatestUser(user.id)
  // The state of the server that the form is based on. Only fields that differ from it are sent,
  // so that saving a new name does not also bring back an old e-mail address.
  const [base, setBase] = useState(user)
  const [unchanged, setUnchanged] = useState(false)
  const conflict = update.error instanceof ApiError && update.error.status === 409

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const input = readUser(form)
    const change = Object.fromEntries(
      Object.entries(input).filter(([name, value]) => value !== base[name as keyof UserInput]),
    ) as Partial<UserInput>
    setUnchanged(Object.keys(change).length === 0)
    if (Object.keys(change).length === 0) return update.reset()
    update.mutate(
      { ...change, version: base.version },
      {
        onSuccess: (saved) => rebase(form, input, saved),
        onError: (error) => {
          if (!(error instanceof ApiError && error.status === 409)) return
          // Without an answer the base stays old, and the next attempt ends here again.
          latestUser().then((latest) => rebase(form, base, latest), () => {})
        },
      },
    )
  }

  /** Continues from `next`. Fields that still show what `before` has follow it, newer input stays. */
  function rebase(form: HTMLFormElement, before: UserInput, next: User) {
    const shown = readUser(form)
    for (const name of Object.keys(shown) as (keyof UserInput)[]) {
      const field = form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement
      if (shown[name] === before[name]) field.value = next[name]
    }
    setBase(next)
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-md">
      <fieldset disabled={!isAdmin} className="grid gap-4">
        {!isAdmin && <p className="text-sm text-muted-foreground">Only administrators can change users.</p>}
        <UserFields user={base} errors={update.error instanceof ApiError ? update.error.fields : {}} />
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <Button type="submit" size="lg" disabled={update.isPending}>
              {update.isPending ? 'Saving' : 'Save'}
            </Button>
          )}
          <p role="status" className="text-sm text-muted-foreground">
            {unchanged ? 'Nothing has changed.' : update.isSuccess ? 'Saved.' : ''}
          </p>
        </div>
        <p role="alert" className="text-sm text-destructive empty:hidden">
          {update.error?.message}
          {conflict && ' Your input is still here. Save again to keep it.'}
        </p>
      </fieldset>
    </form>
  )
}
