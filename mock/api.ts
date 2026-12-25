import { randomUUID } from 'node:crypto'
import type { ErrorBody, Session, Stats, User, UserInput } from '../src/types/api.ts'
import { demoAccounts, makeUsers } from './data.ts'
import { sign, verify } from './token.ts'

const COOKIE = 'refresh'
const WEEK = 7 * 86_400_000

interface Options {
  /** Lifetime of an access token. Short, so that you see it being renewed. */
  tokenSeconds?: number
  now?: () => number
}

class Refused extends Error {
  constructor(readonly status: number, readonly body: ErrorBody) {
    super(body.message)
  }
}

/**
 * The backend this starter expects, in memory: Request in, Response out. It is as strict as a
 * careful real one: every refresh token works once, and using one again ends the whole session,
 * because then somebody else has a copy.
 */
export function createDemoApi({ tokenSeconds = 60, now = Date.now }: Options = {}) {
  const secret = randomUUID()
  const users = makeUsers(now())
  /** user id -> password; the demo accounts are the first users */
  const passwords = new Map<string, string>(demoAccounts.map(({ password }, index) => [users[index]!.id, password]))
  /** session id -> user and the one refresh token that is valid now */
  const sessions = new Map<string, { userId: string; refresh: string }>()

  const json = (status: number, body: unknown, headers?: HeadersInit) => Response.json(body, { status, headers })
  const cookie = (value: string, maxAge: number) => ({
    'set-cookie': `${COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/api/auth; Max-Age=${maxAge}`,
  })

  function openSession(sessionId: string, user: User): Response {
    const refresh = `${sessionId}.${randomUUID()}`
    sessions.set(sessionId, { userId: user.id, refresh })
    const token = sign({ sub: user.id, sid: sessionId, exp: Math.floor(now() / 1000) + tokenSeconds }, secret)
    return json(200, { user, token } satisfies Session, cookie(refresh, 7 * 86_400))
  }

  function auth(action: string, request: Request, body: any): Response {
    const refresh = new RegExp(`(?:^|; )${COOKIE}=([^;]+)`).exec(request.headers.get('cookie') ?? '')?.[1]
    const sessionId = refresh?.split('.')[0] ?? ''
    if (action === 'login') {
      const user = users.find((candidate) => candidate.email === String(body.email).toLowerCase())
      if (!user || user.status !== 'active' || !passwords.has(user.id) || passwords.get(user.id) !== body.password) {
        throw new Refused(401, { message: 'E-mail or password is wrong.' })
      }
      return openSession(randomUUID(), user)
    }
    if (action === 'logout') {
      sessions.delete(sessionId)
      return new Response(null, { status: 204, headers: cookie('', 0) })
    }
    const session = sessions.get(sessionId)
    const user = users.find((candidate) => candidate.id === session?.userId)
    if (!session || session.refresh !== refresh || user?.status !== 'active') {
      sessions.delete(sessionId)
      return json(401, { message: 'Please sign in again.' }, cookie('', 0))
    }
    return openSession(sessionId, user)
  }

  function signedIn(request: Request): User {
    const claims = verify(request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '', secret, now())
    const user = claims && sessions.has(claims.sid) && users.find((candidate) => candidate.id === claims.sub)
    if (!user || user.status !== 'active') throw new Refused(401, { message: 'The access token is not valid.' })
    return user
  }

  function checked(body: Partial<UserInput>, id?: string): UserInput {
    const input = {
      name: String(body.name ?? '').trim(),
      email: String(body.email ?? '').trim().toLowerCase(),
      role: body.role === 'admin' ? ('admin' as const) : ('viewer' as const),
      status: body.status === 'suspended' ? ('suspended' as const) : ('active' as const),
    }
    const fields: Record<string, string> = {}
    if (!input.name) fields.name = 'Enter a name.'
    if (!/^\S+@\S+\.\S+$/.test(input.email)) fields.email = 'Enter an e-mail address.'
    else if (users.some((user) => user.email === input.email && user.id !== id)) fields.email = 'This address is already in use.'
    if (Object.keys(fields).length) throw new Refused(422, { message: 'Please check the marked fields.', fields })
    return input
  }

  function list(query: URLSearchParams): Response {
    const search = (query.get('q') ?? '').toLowerCase()
    const found = users.filter(
      (user) =>
        (!search || user.name.toLowerCase().includes(search) || user.email.includes(search)) &&
        (!query.get('role') || user.role === query.get('role')),
    )
    const [, minus, key] = /^(-?)(name|email|role|status|createdAt)$/.exec(query.get('sort') ?? '') ?? [, '', 'name']
    const sorted = found.sort((a, b) => {
      const order = a[key as keyof UserInput].localeCompare(b[key as keyof UserInput]) || Number(a.id) - Number(b.id)
      return minus ? -order : order
    })
    const size = Math.min(Math.max(Number(query.get('pageSize')) || 10, 1), 100)
    const start = (Math.max(Number(query.get('page')) || 1, 1) - 1) * size
    return json(200, { rows: sorted.slice(start, start + size), total: sorted.length })
  }

  function stats(weeks: number): Response {
    const end = now()
    const inWeek = (index: number) =>
      users.filter((user) => Math.floor((end - Date.parse(user.createdAt)) / WEEK) === index).length
    const signups = Array.from({ length: weeks }, (_, index) => {
      const ago = weeks - 1 - index
      return { week: new Date(end - (ago + 1) * WEEK + 1).toISOString().slice(0, 10), count: inWeek(ago) }
    })
    const active = users.filter((user) => user.status === 'active').length
    return json(200, {
      total: users.length,
      active,
      suspended: users.length - active,
      signups,
      signupsBefore: Array.from({ length: weeks }, (_, index) => inWeek(weeks + index)).reduce((a, b) => a + b, 0),
    } satisfies Stats)
  }

  function route(request: Request, body: any): Response {
    const url = new URL(request.url)
    const [, area = '', id] = /^\/api\/(\w+)(?:\/([\w-]+))?$/.exec(url.pathname) ?? []
    const call = `${request.method} ${area}${id ? '/:id' : ''}`
    if (request.method === 'POST' && area === 'auth' && /^(login|refresh|logout)$/.test(id ?? '')) return auth(id!, request, body)

    const me = signedIn(request)
    if (call === 'GET stats') return stats(url.searchParams.get('weeks') === '26' ? 26 : 12)
    if (call === 'GET users') return list(url.searchParams)
    if (area !== 'users') throw new Refused(404, { message: 'There is nothing at this address.' })

    const user = users.find((candidate) => candidate.id === id)
    if (id && !user) throw new Refused(404, { message: 'There is no such user.' })
    if (call === 'GET users/:id') return json(200, user)
    if (me.role !== 'admin') throw new Refused(403, { message: 'Only administrators can change users.' })
    if (call === 'POST users') {
      const created: User = { ...checked(body), id: String(users.length + 1), createdAt: new Date(now()).toISOString(), version: 1 }
      users.push(created)
      return json(201, created)
    }
    if (call === 'PATCH users/:id' && user) {
      if (body.version !== user.version) throw new Refused(409, { message: 'Somebody else changed this user in the meantime.' })
      const input = checked({ ...user, ...body }, user.id)
      if (user.id === me.id && (input.role !== 'admin' || input.status !== 'active')) {
        throw new Refused(422, { message: 'You cannot take away your own access.' })
      }
      return json(200, Object.assign(user, input, { version: user.version + 1 }))
    }
    throw new Refused(405, { message: 'This is not possible here.' })
  }

  return async (request: Request): Promise<Response> => {
    try {
      const text = await request.text()
      return route(request, text ? Object(JSON.parse(text)) : {})
    } catch (error) {
      if (error instanceof Refused) return json(error.status, error.body)
      if (error instanceof SyntaxError) return json(400, { message: 'The request is not valid JSON.' })
      throw error
    }
  }
}
