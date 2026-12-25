import type { User } from '../src/types/api.ts'

/** Accounts of the demo API. They exist only in its memory. */
export const demoAccounts = [
  { email: 'ana@example.com', password: 'demo-admin', role: 'admin' },
  { email: 'ben@example.com', password: 'demo-viewer', role: 'viewer' },
] as const

const first = ['Ana', 'Ben', 'Chai', 'Dara', 'Emil', 'Fah', 'Gita', 'Hugo', 'Ines', 'Jon', 'Kai', 'Lena', 'Mali', 'Nils', 'Olga', 'Pim']
const last = ['Arun', 'Berg', 'Castro', 'Diaz', 'Engel', 'Flores', 'Grau', 'Holm', 'Ito', 'Jansen', 'Klein', 'Lopez', 'Meyer', 'Novak', 'Ortiz']

const DAY = 86_400_000

/** The same made-up people after every start, more of them in recent weeks. */
export function makeUsers(now: number, count = 137): User[] {
  let seed = 7
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  return Array.from({ length: count }, (_, index) => {
    const account = demoAccounts[index]
    const name = `${first[index % first.length]} ${last[(index * 7) % last.length]}`
    return {
      id: String(index + 1),
      name,
      email: account?.email ?? `${name.toLowerCase().replace(' ', '.')}.${index}@example.com`,
      role: account?.role ?? (random() < 0.15 ? 'admin' : 'viewer'),
      status: account || random() > 0.12 ? 'active' : 'suspended',
      createdAt: new Date(now - (account ? 364 * DAY : random() ** 1.6 * 363 * DAY)).toISOString(),
      version: 1,
    }
  })
}
