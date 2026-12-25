import { Field } from '@/components/Field'
import type { Role, User, UserInput, UserStatus } from '@/types/api'

export const roles: Record<Role, string> = { admin: 'Administrator', viewer: 'Viewer' }
export const statuses: Record<UserStatus, string> = { active: 'Active', suspended: 'Suspended' }

export function UserFields({ user, errors = {} }: { user?: User; errors?: Record<string, string> }) {
  return (
    <>
      <Field label="Name" name="name" defaultValue={user?.name} error={errors.name} autoComplete="off" />
      {/* type=text: the server decides what an address is, and its answer is shown here */}
      <Field label="E-mail" name="email" inputMode="email" defaultValue={user?.email} error={errors.email} autoComplete="off" />
      <Field label="Role" name="role" choices={roles} defaultValue={user?.role ?? 'viewer'} error={errors.role} />
      <Field label="Status" name="status" choices={statuses} defaultValue={user?.status ?? 'active'} error={errors.status} />
    </>
  )
}

export function readUser(form: HTMLFormElement): UserInput {
  const data = new FormData(form)
  return {
    name: String(data.get('name')).trim(),
    email: String(data.get('email')).trim(),
    role: data.get('role') as Role,
    status: data.get('status') as UserStatus,
  }
}
