import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

// jsdom has neither of these
window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} })) as never
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.scrollIntoView ??= () => {}

let last: Promise<unknown> = Promise.resolve()
Object.defineProperty(navigator, 'locks', {
  configurable: true,
  value: {
    // One holder at a time, in the order of asking: what the Web Locks API promises for all tabs.
    request: (_name: string, run: () => Promise<unknown>) => {
      const result = last.then(run)
      last = result.catch(() => {})
      return result
    },
  },
})

beforeEach(() => localStorage.clear())
afterEach(cleanup)
