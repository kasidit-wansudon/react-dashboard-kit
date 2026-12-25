import { QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { createBrowserRouter, isRouteErrorResponse, Link, useRouteError, type RouteObject } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { AppShell } from '@/components/layout/AppShell'
import { PageTitle } from '@/components/layout/PageTitle'
import { Button } from '@/components/ui/button'
import { GuestOnly, RequireAuth } from '@/features/auth/guards'
import { LoginPage } from '@/features/auth/LoginPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { UserDetailPage } from '@/features/users/UserDetailPage'
import { UserListPage } from '@/features/users/UserListPage'
import { createQueryClient } from './queryClient'

export const routes: RouteObject[] = [
  {
    ErrorBoundary: Crash,
    children: [
      { Component: GuestOnly, children: [{ path: '/login', Component: LoginPage }] },
      {
        Component: RequireAuth,
        children: [
          {
            Component: AppShell,
            children: [
              {
                // Inside the shell, so that the navigation survives a page that breaks.
                ErrorBoundary: Crash,
                children: [
                  { path: '/', Component: DashboardPage },
                  { path: '/users', Component: UserListPage },
                  { path: '/users/:id', Component: UserDetailPage },
                  { path: '*', Component: NotFound },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]

export function App() {
  const [queryClient] = useState(createQueryClient)
  const [router] = useState(() => createBrowserRouter(routes))
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}

function NotFound() {
  return (
    <>
      <PageTitle>Page not found</PageTitle>
      <Button asChild variant="outline">
        <Link to="/">Go to the overview</Link>
      </Button>
    </>
  )
}

function Crash() {
  const error = useRouteError()
  const reason = isRouteErrorResponse(error) ? error.statusText : error instanceof Error ? error.message : String(error)
  return (
    <div role="alert" className="grid justify-items-start gap-3 p-4">
      <h1 className="text-xl font-semibold">This page has a problem</h1>
      <p className="text-muted-foreground">{reason}</p>
      <Button onClick={() => location.reload()}>Reload</Button>
    </div>
  )
}
