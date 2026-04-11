# react-dashboard-kit

Production-ready React 18 dashboard starter. shadcn/ui components, Zustand state management, JWT auth, responsive sidebar layout, and dark mode.

[![React](https://img.shields.io/badge/React-18-blue)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://typescriptlang.org)
[![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-latest-black)](https://ui.shadcn.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Features

- React 18 + Vite + TypeScript
- shadcn/ui component library
- Tailwind CSS 3
- Zustand for global state
- TanStack Query (React Query) for data fetching
- JWT auth: login, logout, auto-refresh
- Protected routes via React Router 6
- Responsive sidebar (collapsible)
- Dark/light mode toggle
- Recharts for data visualization

## Quick Start

```bash
git clone https://github.com/kasidit-wansudon/react-dashboard-kit
cd react-dashboard-kit
cp .env.example .env
npm install
npm run dev
```

## Project Structure

```
react-dashboard-kit/
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   └── providers.tsx       # QueryClient, Theme, Router providers
│   ├── features/
│   │   ├── auth/
│   │   │   ├── LoginPage.tsx
│   │   │   ├── useAuth.ts      # Login/logout/refresh logic
│   │   │   └── authStore.ts    # Zustand auth store
│   │   ├── dashboard/
│   │   │   └── DashboardPage.tsx
│   │   └── users/
│   │       ├── UserListPage.tsx
│   │       └── UserDetailPage.tsx
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppShell.tsx    # Main layout wrapper
│   │   │   ├── Sidebar.tsx     # Collapsible sidebar + nav
│   │   │   └── TopBar.tsx      # User menu + theme toggle
│   │   ├── ui/                 # shadcn/ui re-exports
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── dialog.tsx
│   │   │   └── data-table.tsx  # TanStack Table wrapper
│   │   └── charts/
│   │       ├── LineChart.tsx   # Recharts wrapper
│   │       └── KpiCard.tsx
│   ├── lib/
│   │   ├── api.ts              # Axios + interceptors
│   │   └── utils.ts            # cn(), formatters
│   ├── hooks/
│   │   ├── useTable.ts         # Reusable table + pagination hook
│   │   └── useToast.ts
│   └── types/
│       └── api.ts
├── tailwind.config.ts
└── components.json             # shadcn/ui config
```

## Auth Store (Zustand)

```typescript
interface AuthStore {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  refreshToken: () => Promise<void>
}

const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      login: async (email, password) => {
        const res = await api.post('/auth/login', { email, password })
        set({ user: res.data.user, token: res.data.token })
      },
      logout: () => set({ user: null, token: null }),
      // ...
    }),
    { name: 'auth-store' }
  )
)
```

## API Integration (TanStack Query)

```typescript
// Fetch with caching + auto-refetch
const { data: users, isLoading } = useQuery({
  queryKey: ['users', page, filters],
  queryFn: () => api.get('/users', { params: { page, ...filters } }).then(r => r.data),
})

// Mutation with optimistic update
const createUser = useMutation({
  mutationFn: (data) => api.post('/users', data),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
})
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `VITE_API_URL` | Backend API URL |
| `VITE_APP_NAME` | Application name |

## Routes

| Path | Component | Guard |
|------|-----------|-------|
| `/login` | LoginPage | guest |
| `/` | DashboardPage | auth |
| `/users` | UserListPage | auth |
| `/users/:id` | UserDetailPage | auth |

## Related Projects

- [react-kanban-board](https://github.com/kasidit-wansudon/react-kanban-board)
- [ui-component-lab](https://github.com/kasidit-wansudon/ui-component-lab)

## License

MIT
