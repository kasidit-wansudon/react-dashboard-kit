# react-dashboard-kit

A small starting point for an admin site in React 19: sign-in, an overview with one chart, a users table and a form. It runs without a backend, because a strict little API is included for development.

Most dashboard templates look finished and leave out the hard part, which is the session. Here that part is written out and tested:

- The access token is kept in memory and the refresh token in an HttpOnly cookie, so no script can read a stored token.
- When the token expires, all waiting requests share one refresh and are then repeated. This also holds across tabs: they take turns through the Web Locks API, so a server that accepts each refresh token only once does not take the second tab for a thief.
- Losing the network does not sign anybody out. Signing out without network is remembered and finished at the next start.
- Signing out in one tab signs out all of them and empties the query cache. If another tab signs in as somebody else, open pages switch over, and no request is repeated in the wrong name.

## Quick start

Needs Node 22.22 or newer.

```bash
git clone https://github.com/kasidit-wansudon/react-dashboard-kit
cd react-dashboard-kit
npm install
npm run dev
```

Sign in with one of the two demo accounts from [`mock/data.ts`](mock/data.ts):

| E-mail | Password | |
|---|---|---|
| `ana@example.com` | `demo-admin` | may change users |
| `ben@example.com` | `demo-viewer` | may only look |

The people and numbers are generated, and changes last until the server restarts. Access tokens of the demo API expire after 60 seconds; keep the network panel open and you can watch them being renewed. `DEMO_TOKEN_SECONDS=5 npm run dev` makes that faster.

## Connect your backend

```bash
cp .env.example .env
```

| Variable | Meaning |
|---|---|
| `VITE_API_URL` | Address of your API. Once it is set, the demo API is not started. |
| `VITE_APP_NAME` | Name in the sidebar and the browser tab |

The site expects these routes. [`mock/api.ts`](mock/api.ts) implements all of them, [`src/types/api.ts`](src/types/api.ts) has the types.

| Request | Answer |
|---|---|
| `POST /auth/login` with `email`, `password` | `{ user, token }` and the refresh cookie |
| `POST /auth/refresh` | the same, or 401 when the session is over |
| `POST /auth/logout` | removes session and cookie |
| `GET /stats?weeks=12` | figures and sign-ups per week |
| `GET /users?page&pageSize&sort=-name&q&role` | `{ rows, total }` |
| `GET /users/:id`, `POST /users`, `PATCH /users/:id` | the user |

Errors are `{ message, fields? }`; `fields` puts messages next to inputs. A `PATCH` names the `version` it is based on, and the server answers 409 when that is not the current one. The form then keeps what was typed, takes over the other changes, and sends only the fields that were edited.

If the API is on another origin, it has to allow credentials for your site (CORS), and the cookie needs `SameSite=None; Secure` when it is another site altogether.

## Where things are

```
mock/                  demo API, started by Vite in dev and preview
src/app/               routes, query client, theme and sidebar settings
src/features/auth/     authStore.ts holds the session, guards.tsx protects routes
src/features/users/    list, detail page, queries
src/features/dashboard/
src/lib/api.ts         api.get / post / patch / delete, with the renewal of the token
src/hooks/useTable.ts  page, sorting and filters of a table, kept in the address
src/components/ui/     components from shadcn/ui, yours to change
```

In a feature you write a query, and the session is taken care of:

```ts
const { data } = useQuery({
  queryKey: ['invoices', page],
  queryFn: ({ signal }) => api.get<Page<Invoice>>('/invoices', { params: { page }, signal }),
})
```

A page is added in `src/app/App.tsx`, its link in `src/components/layout/AppShell.tsx`, and more components with `npx shadcn add`.

Built with Vite, React Router, TanStack Query, Zustand, Tailwind CSS 4, shadcn/ui (Radix) and Recharts.

## Publish

`npm run build` writes a static site to `dist/`. Serve `index.html` for unknown paths. The demo API is not part of the build, so set `VITE_API_URL`, or let your web server pass `/api` on to your backend. `npm run preview` shows the build together with the demo API.

## Limits

- Hiding a button is not protection. Roles have to be checked on the server, as the demo API does.
- The demo API is for development only: memory, plain passwords, no limit on login attempts.
- Web Locks exist only on HTTPS and localhost. On plain HTTP each tab refreshes by itself.
- If the answer to a refresh gets lost, because the page was closed or the network broke at that moment, a server without any grace period ends the session.
- No registration, no password reset, no deleting of users. English only.
- Tried in Chrome only, not in Safari or Firefox and not with a real screen reader.

## Tests

```bash
npm test               # session and pages against the demo API, with a cookie jar and several tabs
npm run test:browser   # the build in Chrome or Chromium (CHROME_PATH=/path/to/chrome names one): two tabs, expired tokens, theme, phone
npm run typecheck
```

Related: [react-kanban-board](https://github.com/kasidit-wansudon/react-kanban-board).

## License

[MIT](LICENSE). The components in `src/components/ui` come from [shadcn/ui](https://ui.shadcn.com), also MIT.
