export type Role = 'admin' | 'viewer'
export type UserStatus = 'active' | 'suspended'

export interface User {
  id: string
  name: string
  email: string
  role: Role
  status: UserStatus
  /** ISO date and time */
  createdAt: string
  /** Goes up with every change; an update must name the version it is based on. */
  version: number
}

export type UserInput = Pick<User, 'name' | 'email' | 'role' | 'status'>

export interface Session {
  user: User
  /** Short-lived access token. The refresh token never appears here: it is an HttpOnly cookie. */
  token: string
}

export interface Page<T> {
  rows: T[]
  total: number
}

export interface Stats {
  total: number
  active: number
  suspended: number
  /** One entry per week, oldest first. `week` is the first day, as YYYY-MM-DD. */
  signups: { week: string; count: number }[]
  /** Sign-ups in the same number of weeks before that. */
  signupsBefore: number
}

export interface ErrorBody {
  message: string
  /** Messages per form field, with status 422 */
  fields?: Record<string, string>
}
