import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * `npm run dev` only: serves /api/extract with the same code as the Netlify Edge Function, reading
 * ANTHROPIC_API_KEY and P360_PASSCODE from your shell. On Netlify the edge function handles it instead.
 */
function localApi(): Plugin {
  return {
    name: 'local-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/extract', async (req, res) => {
        const { handle } = (await server.ssrLoadModule('/netlify/lib/handler.ts')) as { handle: (req: Request, env: { get(k: string): string | undefined }) => Promise<Response> }
        const chunks: Buffer[] = []
        for await (const c of req) chunks.push(c as Buffer)
        const headers = new Headers()
        for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
        const request = new Request(`http://localhost${req.url ?? ''}`, { method: req.method, headers, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined })
        const response = await handle(request, { get: (k: string) => process.env[k] })
        res.statusCode = response.status
        response.headers.forEach((v: string, k: string) => res.setHeader(k, v))
        if (!response.body) return res.end()
        const reader = response.body.getReader()
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          res.write(value)
        }
        res.end()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localApi()],
})
