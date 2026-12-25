import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'system' | 'light' | 'dark'

interface UiStore {
  theme: Theme
  sidebarCollapsed: boolean
  setTheme: (theme: Theme) => void
  toggleSidebar: () => void
}

/** What a person has set for this browser. public/theme.js reads the same entry before React starts. */
export const useUiStore = create<UiStore>()(
  persist(
    (set) => ({
      theme: 'system',
      sidebarCollapsed: false,
      setTheme: (theme) => set({ theme }),
      toggleSidebar: () => set((ui) => ({ sidebarCollapsed: !ui.sidebarCollapsed })),
    }),
    { name: 'dashboard-kit:ui' },
  ),
)

/** Keeps the page in the chosen theme, also when the system switches at sunset. */
export function followTheme() {
  const system = matchMedia('(prefers-color-scheme: dark)')
  const update = () => {
    const { theme } = useUiStore.getState()
    document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && system.matches))
  }
  update()
  system.addEventListener('change', update)
  return useUiStore.subscribe(update)
}
