import { LayoutDashboard, LogOut, Menu, Monitor, Moon, PanelLeft, Sun, Users, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { appName } from '@/app/config'
import { useUiStore, type Theme } from '@/app/uiStore'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useAuthStore } from '@/features/auth/authStore'
import { cn } from '@/lib/utils'

const pages: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/users', label: 'Users', icon: Users },
]

function Navigation({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="grid gap-1 p-2">
      {pages.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          title={collapsed ? label : undefined}
          className={({ isActive }) =>
            cn(
              'flex h-10 items-center gap-3 rounded-lg px-3 text-sm outline-none hover:bg-sidebar-accent focus-visible:ring-3 focus-visible:ring-ring/50',
              isActive && 'bg-sidebar-accent font-medium',
            )
          }
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          <span className={collapsed ? 'sr-only' : 'truncate'}>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

const themes: Record<Theme, { next: Theme; icon: LucideIcon }> = {
  system: { next: 'light', icon: Monitor },
  light: { next: 'dark', icon: Sun },
  dark: { next: 'system', icon: Moon },
}

function ThemeButton() {
  const { theme, setTheme } = useUiStore()
  const { next, icon: Icon } = themes[theme]
  const label = `Theme: ${theme}. Switch to ${next}.`
  return (
    <Button variant="ghost" size="icon-lg" onClick={() => setTheme(next)} aria-label={label} title={label}>
      <Icon />
    </Button>
  )
}

/** Sidebar, top bar and the current page. It is rebuilt when somebody else signs in. */
export function AppShell() {
  const user = useAuthStore((auth) => auth.user)
  return <Shell key={user?.id} />
}

function Shell() {
  const user = useAuthStore((auth) => auth.user)
  const logout = useAuthStore((auth) => auth.logout)
  const collapsed = useUiStore((ui) => ui.sidebarCollapsed)
  const toggleSidebar = useUiStore((ui) => ui.toggleSidebar)
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="flex min-h-svh">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <aside
        className={cn(
          'sticky top-0 hidden h-svh shrink-0 border-r bg-sidebar text-sidebar-foreground transition-[width] motion-reduce:transition-none md:block',
          collapsed ? 'w-14' : 'w-56',
        )}
      >
        <p className="flex h-14 items-center overflow-hidden border-b px-4 font-semibold whitespace-nowrap">
          {collapsed ? <span aria-label={appName}>{appName[0]}</span> : appName}
        </p>
        <Navigation collapsed={collapsed} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background px-3 md:px-5">
          <Button
            variant="ghost"
            size="icon-lg"
            className="max-md:hidden"
            aria-expanded={!collapsed}
            aria-label="Sidebar labels"
            onClick={toggleSidebar}
          >
            <PanelLeft />
          </Button>
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-lg" className="md:hidden" aria-label="Menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="gap-0 bg-sidebar">
              <SheetTitle className="flex h-14 items-center border-b px-4">{appName}</SheetTitle>
              <SheetDescription className="sr-only">Pages of this site</SheetDescription>
              <Navigation onNavigate={() => setMenuOpen(false)} />
            </SheetContent>
          </Sheet>
          <span className="flex-1" />
          <ThemeButton />
          <span className="max-w-40 truncate text-sm">{user?.name}</span>
          <Button variant="ghost" size="icon-lg" aria-label="Sign out" title="Sign out" onClick={() => void logout()}>
            <LogOut />
          </Button>
        </div>
        <main id="content" tabIndex={-1} className="w-full max-w-6xl flex-1 p-4 outline-none md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
