import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, expect, test } from 'vitest'
import { routes } from '../src/app/App.tsx'
import { createQueryClient } from '../src/app/queryClient.ts'
import { useAuthStore } from '../src/features/auth/authStore.ts'
import { safeNext } from '../src/features/auth/guards.tsx'
import { api } from '../src/lib/api.ts'
import type { User } from '../src/types/api.ts'
import { ana, ben, connect, gate } from './browserLike.ts'

let world: ReturnType<typeof connect>
beforeEach(() => {
  world = connect()
  useAuthStore.setState({ status: 'guest', user: null, token: null, isAuthenticated: false })
})

async function open(path: string, account?: readonly [string, string]) {
  if (account) await useAuthStore.getState().login(...account)
  const queryClient = createQueryClient()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  const address = () => router.state.location.pathname + router.state.location.search
  return { user: userEvent.setup(), queryClient, router, address }
}
const names = () => screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0]!.textContent)

test('a guest is sent to the login and then to the page that was asked for', async () => {
  const { user, address } = await open('/users?q=berg')
  expect(await screen.findByRole('heading', { name: 'Dashboard kit' })).toBeVisible()
  expect(address()).toBe('/login?next=%2Fusers%3Fq%3Dberg')
  await user.type(screen.getByLabelText('E-mail'), ana[0])
  await user.type(screen.getByLabelText('Password'), `${ana[1]}{Enter}`)
  expect(await screen.findByRole('heading', { name: 'Users' })).toBeVisible()
  expect(address()).toBe('/users?q=berg')
})

test('while the session is unknown neither login nor content is shown', async () => {
  useAuthStore.setState({ status: 'starting' })
  const { address } = await open('/users')
  expect(screen.getByText('Loading')).toBeVisible()
  expect(address()).toBe('/users')
})

test.each([
  ['/users?page=2#top', '/users?page=2#top'],
  ['https://evil.example/', '/'],
  ['//evil.example', '/'],
  ['/\\evil.example', '/'],
  ['/\t/evil.example', '/'],
  ['javascript:alert(1)', '/'],
  [null, '/'],
])('after the login %s leads to %s', (next, target) => expect(safeNext(next)).toBe(target))

test('signing out removes everything of this person from memory', async () => {
  const { user, queryClient } = await open('/users', ana)
  await screen.findByText('Ana Arun', { selector: 'a' })
  expect(queryClient.getQueryCache().getAll()).not.toHaveLength(0)
  await user.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(await screen.findByLabelText('Password')).toBeVisible()
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
})

test('sorting, searching and paging are in the address, and a new filter starts at page 1', async () => {
  const { user, address, router } = await open('/users?page=3', ana)
  expect(await screen.findByText('Page 3 of 14')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Name' }))
  expect(address()).toBe('/users?sort=-name')
  expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'descending')
  await user.click(await screen.findByRole('button', { name: 'Next page' }))
  expect(address()).toBe('/users?sort=-name&page=2')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Role' }), 'Viewer')
  expect(address()).toBe('/users?sort=-name&role=viewer')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Role' }), 'All roles')
  await user.type(screen.getByRole('searchbox'), 'BERG')
  await waitFor(() => expect(address()).toBe('/users?sort=-name&q=BERG'))
  expect(world.calls).toContain('GET /api/users?page=2&pageSize=10&sort=-name') // without empty filters
  await waitFor(() => expect(names().every((name) => name!.includes('Berg'))).toBe(true))
  await act(() => router.navigate('/users'))
  expect(screen.getByRole('searchbox')).toHaveValue('')
})

test('an address with nonsense or a page behind the end still shows users', async () => {
  const { address } = await open('/users?page=900&sort=-password&role=admin', ana)
  await waitFor(() => expect(address()).toMatch(/^\/users\?page=[1-9]\d?&/))
  await waitFor(() => expect(names().length).toBeGreaterThan(0))
  expect(names()).not.toEqual(['Loading'])
})

test('messages of the server appear at their fields, then the user is created', async () => {
  const { user } = await open('/users?q=zoe', ana)
  await screen.findByText('Nobody matches this filter.')
  await user.click(screen.getByRole('button', { name: 'New user' }))
  await user.type(screen.getByLabelText('E-mail'), 'BEN@example.com')
  await user.click(screen.getByRole('button', { name: 'Create user' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Enter a name.'))
  expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription('This address is already in use.')
  await user.type(screen.getByLabelText('Name'), 'Zoe')
  await user.clear(screen.getByLabelText('E-mail'))
  await user.type(screen.getByLabelText('E-mail'), 'zoe@example.com{Enter}')
  expect(await screen.findByText('Zoe', { selector: 'a' })).toBeVisible()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('a change shows at once and is taken back when the server refuses it', async () => {
  const { user } = await open('/users/3', ana)
  const name = await screen.findByLabelText('Name')
  const before = screen.getByRole('heading', { level: 1 }).textContent!
  const slow = gate()
  world.intercept = async (path, send) => {
    if (!path.endsWith('/users/3')) return send()
    await slow.opened
    return Response.json({ message: 'The database is read-only.' }, { status: 503 })
  }
  await user.clear(name)
  await user.type(name, 'Someone{Enter}')
  expect(await screen.findByRole('heading', { name: 'Someone' })).toBeVisible()
  slow.release()
  expect(await screen.findByText(/The database is read-only/)).toBeVisible()
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(before)
  expect(name).toHaveValue('Someone')
})

test('a conflict keeps the input, and saving again leaves the other change alone', async () => {
  const { user } = await open('/users/3', ana)
  const name = await screen.findByLabelText('Name')
  await api.patch('/users/3', { email: 'moved@example.com', version: 1 }) // somebody else
  await user.clear(name)
  await user.type(name, 'Someone{Enter}')
  expect(await screen.findByText(/Somebody else changed this user/)).toBeVisible()
  expect(name).toHaveValue('Someone')
  await waitFor(() => expect(world.calls.at(-1)).toBe('GET /api/users/3'))
  await act(async () => {})
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Saved.')).toBeVisible()
  expect(await api.get<User>('/users/3')).toMatchObject({ name: 'Someone', email: 'moved@example.com', version: 3 })
})

test('a viewer can look but not change', async () => {
  await open('/users/3', ben)
  expect(await screen.findByLabelText('Name')).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
})

test('an unknown user and an unknown page are explained inside the navigation', async () => {
  const { router } = await open('/users/9999', ana)
  expect(await screen.findByText('There is no such user.')).toBeVisible()
  expect(world.count('/users/9999')).toBe(1)
  await act(() => router.navigate('/nowhere'))
  expect(screen.getByRole('heading', { name: 'Page not found' })).toHaveFocus()
  expect(screen.getByRole('navigation', { name: 'Main' })).toBeVisible()
})

test('the figures agree with the weeks in the table', async () => {
  const { user } = await open('/?weeks=26', ana)
  const figure = await screen.findByText('New sign-ups')
  const total = Number(figure.nextElementSibling!.textContent)
  await user.click(screen.getByText('Show as table'))
  const counts = screen.getAllByRole('row').slice(1).map((row) => Number(within(row).getAllByRole('cell')[1]!.textContent))
  expect(counts).toHaveLength(26)
  expect(counts.reduce((a, b) => a + b, 0)).toBe(total)
  expect(total).toBeGreaterThan(0)
})
