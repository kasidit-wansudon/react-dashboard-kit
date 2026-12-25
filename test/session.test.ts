import { afterEach, expect, test, vi } from 'vitest'
import type { Page, User } from '../src/types/api.ts'
import { ana, ben, connect, gate, offline, openTab } from './browserLike.ts'

const REFRESH = '/auth/refresh'

// Tabs of an earlier test must not hear the next one.
const channels: BroadcastChannel[] = []
globalThis.BroadcastChannel = class extends BroadcastChannel {
  constructor(name: string) {
    super(name)
    channels.push(this)
  }
}
afterEach(() => channels.splice(0).forEach((channel) => channel.close()))

test('a reload continues the session, and the access token is never stored', async () => {
  connect()
  const first = await openTab()
  await first.auth().login(...ana)
  expect(first.auth()).toMatchObject({ isAuthenticated: true, user: { name: 'Ana Arun' } })
  expect(JSON.stringify({ ...localStorage })).not.toContain(first.auth().token!)

  const reloaded = await openTab()
  expect(reloaded.auth().status).toBe('starting')
  await reloaded.startSession()
  expect(reloaded.auth().user?.name).toBe('Ana Arun')
})

test('a wrong password says so and signs nobody in', async () => {
  connect()
  const { auth } = await openTab()
  await expect(auth().login('ana@example.com', 'wrong')).rejects.toMatchObject({ status: 401, message: 'E-mail or password is wrong.' })
  expect(auth().isAuthenticated).toBe(false)
})

test('ten requests with an expired token cause one refresh and all succeed', async () => {
  const world = connect()
  const { api, auth } = await openTab()
  await auth().login(...ana)
  world.expireTokens()
  const users = await Promise.all(Array.from({ length: 10 }, (_, id) => api.get<User>(`/users/${id + 1}`)))
  expect(users.map((user) => user.id)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])
  expect(world.count(REFRESH)).toBe(1)
})

test('a 401 that arrives after the token was renewed is repeated without another refresh', async () => {
  const world = connect()
  const { api, auth } = await openTab()
  await auth().login(...ana)
  world.expireTokens()
  const slow = gate()
  let held = false
  world.intercept = async (path, send) => {
    const response = await send()
    if (path.endsWith('/users/1') && !held) {
      held = true
      await slow.opened
    }
    return response
  }
  const late = api.get<User>('/users/1')
  await api.get('/users/2')
  slow.release()
  expect((await late).id).toBe('1')
  expect(world.count(REFRESH)).toBe(1)
})

test('a request that stays forbidden is sent twice at most', async () => {
  const world = connect()
  const { api, auth } = await openTab()
  await auth().login(...ana)
  world.intercept = (path, send) =>
    path.includes('/users') ? Promise.resolve(Response.json({ message: 'no' }, { status: 401 })) : send()
  await expect(api.get('/users')).rejects.toMatchObject({ status: 401 })
  expect(world.count('/users')).toBe(2)
})

test('losing the network does not sign out; the next request after it works', async () => {
  const world = connect()
  const { api, auth } = await openTab()
  await auth().login(...ana)
  world.expireTokens()
  world.intercept = (path, send) => (path.endsWith(REFRESH) ? offline() : send())
  await expect(api.get('/users/1')).rejects.toMatchObject({ status: 0 })
  expect(auth().isAuthenticated).toBe(true)
  world.intercept = undefined
  expect((await api.get<User>('/users/1')).id).toBe('1')
})

test('without an answer at the start the session is unknown, not over', async () => {
  const world = connect()
  await (await openTab()).auth().login(...ana)
  const { auth, startSession } = await openTab()
  world.intercept = offline
  await startSession()
  expect(auth().status).toBe('unreachable')
  world.intercept = undefined
  await auth().refreshToken()
  expect(auth().status).toBe('signed-in')
})

test('a web page in place of the session is an error, not an endless start', async () => {
  const world = connect()
  world.intercept = async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })
  const { auth, startSession } = await openTab()
  await startSession()
  expect(auth().status).toBe('unreachable')
  await expect(auth().login(...ana)).rejects.toThrow('did not answer with a session')
})

test('a session that the server has ended signs out', async () => {
  const world = connect()
  const { api, auth } = await openTab()
  await auth().login(...ana)
  world.expireTokens()
  world.cookie = 'refresh=unknown.token'
  await expect(api.get('/users/1')).rejects.toMatchObject({ status: 401 })
  expect(auth()).toMatchObject({ status: 'guest', user: null, token: null })
})

test('a refresh that is answered after the logout does not sign in again', async () => {
  const world = connect()
  const { auth } = await openTab()
  await auth().login(...ana)
  world.latency = 200
  const refresh = auth().refreshToken()
  await vi.waitFor(() => expect(world.count(REFRESH)).toBe(1))
  world.latency = 0
  const logout = auth().logout()
  expect(auth().isAuthenticated).toBe(false)
  await Promise.all([refresh, logout])
  expect(auth().isAuthenticated).toBe(false)
  // the cookie of the late refresh is gone as well
  expect(world.cookie).toBe('refresh=')
})

test('a logout without network is finished at the next start instead of signing in again', async () => {
  const world = connect()
  const before = await openTab()
  await before.auth().login(...ana)
  const oldCookie = world.cookie
  world.intercept = offline
  await before.auth().logout()

  const later = await openTab()
  await later.startSession()
  expect(later.auth().status).toBe('guest')

  world.intercept = undefined
  const online = await openTab()
  await online.startSession()
  expect(online.auth().status).toBe('guest')
  world.cookie = oldCookie
  await expect(online.auth().refreshToken()).resolves.toBeUndefined()
  expect(online.auth().status).toBe('guest')
})

test('a login after a logout without network lasts', async () => {
  const world = connect()
  const { auth } = await openTab()
  await auth().login(...ana)
  world.intercept = offline
  await auth().logout()
  world.intercept = undefined
  await auth().login(...ana)
  const again = await openTab()
  await again.startSession()
  expect(again.auth().status).toBe('signed-in')
})

test('two tabs that refresh at the same moment both keep the session', async () => {
  const world = connect()
  const one = await openTab()
  await one.auth().login(...ana)
  const two = await openTab()
  await two.startSession()
  world.expireTokens()
  world.latency = 10
  await Promise.all([one.api.get('/users/1'), two.api.get('/users/2'), one.api.get('/users/3')])
  expect(one.auth().isAuthenticated).toBe(true)
  expect(two.auth().isAuthenticated).toBe(true)
  expect(world.count(REFRESH)).toBe(3) // one at the start of the second tab, then one for each
})

test('signing out in one tab signs out the others', async () => {
  connect()
  const one = await openTab()
  await one.auth().login(...ana)
  const two = await openTab()
  await two.startSession()
  await one.auth().logout()
  await vi.waitFor(() => expect(two.auth()).toMatchObject({ status: 'guest', token: null }))
})

test('a login that is answered after another tab signed out does not count', async () => {
  const world = connect()
  const one = await openTab()
  const two = await openTab()
  const slow = gate()
  world.intercept = (_, send) => send().then((response) => slow.opened.then(() => response))
  const login = one.auth().login(...ana)
  const logout = two.auth().logout()
  await vi.waitFor(() => expect(one.auth().status).toBe('guest'))
  slow.release()
  await Promise.all([login, logout])
  expect(one.auth()).toMatchObject({ status: 'guest', token: null })
  expect(world.cookie).toBe('refresh=')
})

test('when another tab signs in as somebody else, this one follows', async () => {
  connect()
  const one = await openTab()
  await one.auth().login(...ana)
  const two = await openTab()
  await two.auth().login(...ben)
  await vi.waitFor(() => expect(one.auth().user?.name).toBe('Ben Holm'))
})

test('a request of one person is never repeated in the name of another', async () => {
  const world = connect()
  const { api, auth } = await openTab()
  await auth().login(...ben)
  const benCookie = world.cookie
  await auth().login(...ana)
  world.expireTokens()
  world.cookie = benCookie // what a login in another browser window leaves behind
  await expect(api.patch('/users/3', { name: 'X', version: 1 })).rejects.toMatchObject({ status: 401 })
  expect(world.count('PATCH')).toBe(1)
})

test('the demo API ends the session when a refresh token is used twice', async () => {
  const world = connect()
  const { auth } = await openTab()
  await auth().login(...ana)
  const stolen = world.cookie
  await auth().refreshToken()
  const current = world.cookie
  world.cookie = stolen
  await auth().refreshToken()
  expect(auth().status).toBe('guest')
  world.cookie = current
  await auth().refreshToken()
  expect(auth().status).toBe('guest')
})

test('the demo API lets an account sign in with its new address, and survives odd bodies', async () => {
  connect()
  const { auth, api } = await openTab()
  await auth().login(...ana)
  await api.patch('/users/2', { email: 'benno@example.com', version: 1 })
  await expect(api.patch('/users/1', { status: 'suspended', version: 1 })).rejects.toMatchObject({ status: 422 }) // herself
  await auth().login('benno@example.com', ben[1])
  expect(auth().user?.id).toBe('2')
  for (const body of ['null', '[]', '"x"', '{']) {
    expect((await fetch('/api/auth/login', { method: 'POST', body })).status).toBe(body === '{' ? 400 : 401)
  }
})

test('the demo API refuses a token that was changed or is unsigned', async () => {
  connect()
  const { auth, api } = await openTab()
  await auth().login(...ben)
  const [header, payload, signature] = auth().token!.split('.')
  const claims = JSON.parse(atob(payload!))
  const forged = btoa(JSON.stringify({ ...claims, sub: '1' })).replace(/=+$/, '')
  const none = btoa(JSON.stringify({ alg: 'none' })).replace(/=+$/, '')
  for (const token of [`${header}.${forged}.${signature}`, `${none}.${forged}.`, `${none}.${payload}.x`]) {
    const answer = await fetch('/api/users/1', { method: 'GET', headers: { authorization: `Bearer ${token}` } })
    expect(answer.status).toBe(401)
  }
  await expect(api.patch('/users/3', { name: 'X', version: 1 })).rejects.toMatchObject({ status: 403 })
  expect((await api.get<Page<User>>('/users')).total).toBe(137)
})
