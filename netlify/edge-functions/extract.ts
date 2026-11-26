// Netlify Edge Function: POST /api/extract
// Secrets live in Netlify environment variables (never in the browser): ANTHROPIC_API_KEY and P360_PASSCODE.
import { handle } from '../lib/handler.ts'

declare const Netlify: { env: { get(name: string): string | undefined } }

export default (req: Request) => handle(req, Netlify.env)

export const config = { path: '/api/extract' }
