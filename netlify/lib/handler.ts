// The whole backend: checks the staff passcode, sends one CV to Claude and streams the answer back.
// Nothing is stored. Written against web standards (Request/Response/fetch) so it runs on Netlify Edge and in Node tests.
import Anthropic from '@anthropic-ai/sdk'
import { EXTRACTION_SCHEMA, SYSTEM_PROMPT, USER_PROMPT } from '../../src/extraction/spec.ts'

export const MODEL = 'claude-opus-5-5'

/** Largest upload we accept, as base64 text (a 10 MB file is about 13.4 million characters). */
const MAX_DATA_CHARS = 14_000_000
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

export interface Env {
  get(name: string): string | undefined
}

export interface ExtractRequest {
  action?: 'check' | 'extract'
  /** 'extra' = a supporting document (screenshot, certificate…) for a candidate whose CV was already read. */
  purpose?: 'cv' | 'extra'
  file?: { name?: string; kind: 'pdf' | 'image' | 'text'; mediaType?: string; data: string }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

const fail = (status: number, message: string) => json(status, { error: message })

/** Compares without stopping at the first different character, so timing doesn't leak the passcode. */
function samePasscode(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(expected)
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0)
  return diff === 0
}

function contentFor(file: NonNullable<ExtractRequest['file']>): Anthropic.Beta.BetaContentBlockParam {
  if (file.kind === 'pdf') {
    return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: file.data } }
  }
  if (file.kind === 'image') {
    return {
      type: 'image',
      source: { type: 'base64', media_type: file.mediaType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp', data: file.data },
    }
  }
  return { type: 'document', source: { type: 'text', media_type: 'text/plain', data: file.data } }
}

/** Plain-English message for a failed Claude call. */
export function friendlyError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return 'The AI key on the server is missing or wrong. Please tell your admin (Netlify setting ANTHROPIC_API_KEY).'
  }
  if (err instanceof Anthropic.PaymentRequiredError) return 'The AI account has run out of credit. Please tell your admin.'
  if (err instanceof Anthropic.RateLimitError) return 'The AI is busy right now. Please wait a minute and try again.'
  if (err instanceof Anthropic.ContentTooLargeError) return 'This file is too big for the AI to read. Please upload a smaller copy.'
  if (err instanceof Anthropic.BadRequestError) {
    const msg = String(err.message || '').toLowerCase()
    if (msg.includes('password') || msg.includes('encrypt')) return 'This PDF is password-protected. Please upload an unlocked copy.'
    if (msg.includes('pdf') || msg.includes('image') || msg.includes('document')) {
      return 'We couldn’t read this file. It may be damaged. Try saving it again as a PDF, or paste the text instead.'
    }
    return 'The AI couldn’t process this file. Try saving it as a PDF, or paste the text instead.'
  }
  if (err instanceof Anthropic.APIConnectionError) return 'We couldn’t reach the AI service. Please check your internet and try again.'
  if (err instanceof Anthropic.InternalServerError) return 'The AI service had a problem. Please try again in a minute.'
  return 'Something went wrong reading this CV. Please try again.'
}

/** The JSON object in Claude's reply, even if it is wrapped in a code fence or a sentence. */
export function parseJsonObject(text: string): unknown {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('No JSON object in the reply')
  return JSON.parse(text.slice(start, end + 1))
}

export async function handle(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'Use POST.')

  const expected = env.get('P360_PASSCODE') ?? ''
  if (!expected) return fail(500, 'The passcode is not set up on the server yet (Netlify setting P360_PASSCODE).')
  if (!samePasscode(req.headers.get('x-p360-passcode') ?? '', expected)) return fail(401, 'Wrong passcode.')

  let body: ExtractRequest
  try {
    body = (await req.json()) as ExtractRequest
  } catch {
    return fail(400, 'The upload didn’t arrive properly. Please try again.')
  }
  if (body.action === 'check') return json(200, { ok: true })

  const file = body.file
  if (!file || typeof file.data !== 'string' || !file.data.trim()) return fail(400, 'No CV was received. Please try again.')
  if (!['pdf', 'image', 'text'].includes(file.kind)) return fail(400, 'This file type isn’t supported.')
  if (file.kind === 'image' && !IMAGE_TYPES.includes(file.mediaType ?? '')) return fail(400, 'Please upload a JPG or PNG photo.')
  if (file.data.length > MAX_DATA_CHARS) return fail(413, 'This file is over 10 MB. Please upload a smaller copy.')

  const apiKey = env.get('ANTHROPIC_API_KEY')
  if (!apiKey) return fail(500, 'The AI key is not set up on the server yet (Netlify setting ANTHROPIC_API_KEY).')
  // ANTHROPIC_BASE_URL is only set by the local test script; on Netlify it's the real API.
  const client = new Anthropic({ apiKey, baseURL: env.get('ANTHROPIC_BASE_URL') || 'https://api.anthropic.com', maxRetries: 2 })
  const fileName = (file.name ?? '').slice(0, 200)

  // Stream newline-delimited JSON: progress ticks while Claude writes, then one result (or error) line.
  // Streaming keeps the connection alive however long Claude takes, so no Netlify time limit is hit.
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false
      const send = (line: unknown) => {
        if (!closed) controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`))
      }
      let chars = 0
      let lastTick = 0
      const heartbeat = setInterval(() => send({ t: 'progress', chars }), 5000)
      try {
        send({ t: 'progress', chars: 0 })
        const claude = client.beta.messages.stream(
          {
            model: MODEL,
            max_tokens: 32000,
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default',
            // No strict json_schema format: the P360 form is too big for Claude's compiled-grammar limit ("The compiled
            // grammar is too large"). The schema goes in the system prompt instead, and the browser checks every value.
            output_config: { effort: 'medium' },
            system: `${SYSTEM_PROMPT}\n\nReturn one JSON object that matches this JSON Schema exactly (every key present), and nothing else:\n${JSON.stringify(EXTRACTION_SCHEMA)}`,
            messages: [{ role: 'user', content: [contentFor(file), { type: 'text', text: USER_PROMPT(fileName, body.purpose === 'extra') }] }],
          },
          { signal: req.signal },
        )
        claude.on('text', (delta) => {
          chars += delta.length
          if (chars - lastTick > 400) {
            lastTick = chars
            send({ t: 'progress', chars })
          }
        })
        const message = await claude.finalMessage()
        if (message.stop_reason === 'refusal') {
          send({ t: 'error', message: 'The AI declined to read this file. Please check it is a CV, or paste the text instead.' })
        } else if (message.stop_reason === 'max_tokens') {
          send({ t: 'error', message: 'This CV is too long for one go. Please remove pages that aren’t part of the CV and try again.' })
        } else {
          const text = message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
          let data: unknown
          try {
            data = parseJsonObject(text)
          } catch {
            data = null
          }
          if (data && typeof data === 'object') send({ t: 'result', data, model: message.model, usage: message.usage })
          else send({ t: 'error', message: 'The AI’s answer was incomplete. Please try again.' })
        }
      } catch (err) {
        if (!(err instanceof Anthropic.APIUserAbortError)) {
          console.error('extract failed', err instanceof Error ? err.message : err)
          send({ t: 'error', message: friendlyError(err) })
        }
      } finally {
        clearInterval(heartbeat)
        closed = true
        try {
          controller.close()
        } catch {
          /* already closed by the browser */
        }
      }
    },
  })

  return new Response(stream, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' },
  })
}
