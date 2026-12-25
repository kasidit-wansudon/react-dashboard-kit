import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { createDemoApi } from './api.ts'

/** Serves the demo API at /api, in `npm run dev` and `npm run preview`. */
export function demoApi(): Plugin {
  const tokenSeconds = Number(process.env.DEMO_TOKEN_SECONDS) || undefined
  const api = createDemoApi({ tokenSeconds })

  async function listen(request: IncomingMessage, response: ServerResponse, next: (error?: unknown) => void) {
    if (!request.url?.startsWith('/api/')) return next()
    try {
      let body = ''
      for await (const chunk of request) body += chunk
      const answer = await api(
        new Request(new URL(request.url, 'http://localhost'), {
          method: request.method,
          headers: { cookie: request.headers.cookie ?? '', authorization: request.headers.authorization ?? '' },
          body: body || undefined,
        }),
      )
      response.writeHead(answer.status, Object.fromEntries(answer.headers))
      response.end(await answer.text())
    } catch (error) {
      next(error)
    }
  }
  return {
    name: 'demo-api',
    configureServer: (server) => void server.middlewares.use(listen),
    configurePreviewServer: (server) => void server.middlewares.use(listen),
  }
}
