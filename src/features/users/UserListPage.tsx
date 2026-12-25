import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { DataTable, type Column } from '@/components/DataTable'
import { selectClass } from '@/components/Field'
import { PageTitle } from '@/components/layout/PageTitle'
import { LoadError } from '@/components/LoadError'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAuthStore } from '@/features/auth/authStore'
import { useTable } from '@/hooks/useTable'
import { ApiError } from '@/lib/http'
import type { User } from '@/types/api'
import { useCreateUser, useUsers } from './queries'
import { readUser, roles, statuses, UserFields } from './UserFields'

type ColumnName = 'name' | 'email' | 'role' | 'status' | 'createdAt'

const columns: Column<User, ColumnName>[] = [
  {
    name: 'name',
    title: 'Name',
    sortable: true,
    cell: (user) => (
      <Link to={`/users/${user.id}`} className="font-medium underline-offset-4 hover:underline">
        {user.name}
      </Link>
    ),
  },
  { name: 'email', title: 'E-mail', sortable: true, cell: (user) => user.email },
  { name: 'role', title: 'Role', sortable: true, cell: (user) => roles[user.role] },
  {
    name: 'status',
    title: 'Status',
    sortable: true,
    cell: (user) => <Badge variant={user.status === 'active' ? 'secondary' : 'destructive'}>{statuses[user.status]}</Badge>,
  },
  {
    name: 'createdAt',
    title: 'Since',
    sortable: true,
    className: 'tabular-nums',
    cell: (user) => new Date(user.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' }),
  },
]

export function UserListPage() {
  const isAdmin = useAuthStore((auth) => auth.user?.role === 'admin')
  const table = useTable<ColumnName>({
    sortable: ['name', 'email', 'role', 'status', 'createdAt'],
    defaultSort: 'name',
    filters: ['q', 'role'],
  })
  const users = useUsers(table.params)

  return (
    <>
      <PageTitle actions={isAdmin && <NewUser />}>Users</PageTitle>
      <div className="mb-4 flex flex-wrap gap-2">
        <Search value={table.filters.q!} onChange={(value) => table.setFilter('q', value)} />
        <select
          aria-label="Role"
          className={selectClass}
          value={table.filters.role}
          onChange={(event) => table.setFilter('role', event.target.value)}
        >
          <option value="">All roles</option>
          {Object.entries(roles).map(([role, name]) => (
            <option key={role} value={role}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {users.isError && !users.data ? (
        <LoadError error={users.error} onRetry={() => void users.refetch()} />
      ) : (
        <DataTable
          caption="Users"
          columns={columns}
          data={users.data}
          updating={users.isPlaceholderData}
          state={table}
          empty="Nobody matches this filter."
        />
      )}
    </>
  )
}

/** Waits for a pause in typing, and still follows the address when the back button changes it. */
function Search({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value)
  const known = useRef(value)
  // The onChange of the latest render: an older one would undo a filter that was set during the pause.
  const report = useEffectEvent(onChange)
  useEffect(() => {
    if (value === known.current) return
    known.current = value
    setText(value)
  }, [value])
  useEffect(() => {
    if (text === known.current) return
    const timer = setTimeout(() => {
      known.current = text
      report(text)
    }, 300)
    return () => clearTimeout(timer)
  }, [text])
  return (
    <Input
      type="search"
      aria-label="Search by name or e-mail"
      placeholder="Search by name or e-mail"
      className="max-w-xs"
      value={text}
      onChange={(event) => setText(event.target.value)}
    />
  )
}

function NewUser() {
  const [open, setOpen] = useState(false)
  const create = useCreateUser()
  const errors = create.error instanceof ApiError ? create.error.fields : {}

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    create.mutate(readUser(event.currentTarget), { onSuccess: () => setOpen(false) })
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        create.reset()
      }}
    >
      <DialogTrigger asChild>
        <Button size="lg">New user</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>New user</DialogTitle>
        <DialogDescription>A viewer can see everything, an administrator can also change it.</DialogDescription>
        <form onSubmit={submit} noValidate className="grid gap-4">
          <UserFields errors={errors} />
          <p role="alert" className="text-sm text-destructive empty:hidden">
            {create.error?.message}
          </p>
          <Button type="submit" size="lg" disabled={create.isPending}>
            {create.isPending ? 'Creating' : 'Create user'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
