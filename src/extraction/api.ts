// Talks to our Netlify Edge Function (/api/extract). The Claude API key stays on the server.
import type { Prepared } from './prepare'

export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status = 0) {
    super(message)
    this.status = status
  }
}

async function post(passcode: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  let res: Response
  try {
    res = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-p360-passcode': passcode },
      body: JSON.stringify(body),
      signal,
    })
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err
    throw new ApiError('We couldn’t reach the server. Please check your internet and try again.')
  }
  if (!res.ok) {
    const msg = await res
      .json()
      .then((j: { error?: string }) => j.error)
      .catch(() => '')
    if (res.status === 401) throw new ApiError('Wrong passcode. Please sign in again.', 401)
    if (res.status === 413) throw new ApiError('This file is too big. The limit is 10 MB.', 413)
    throw new ApiError(msg || `The server had a problem (error ${res.status}). Please try again.`, res.status)
  }
  return res
}

export async function checkPasscode(passcode: string): Promise<void> {
  await post(passcode, { action: 'check' })
}

/** Sends one CV and waits for the extracted JSON, reporting progress (characters written so far) along the way. */
export async function extract(
  passcode: string,
  file: Prepared & { name: string },
  onProgress: (chars: number) => void,
  signal?: AbortSignal,
  purpose: 'cv' | 'extra' = 'cv',
): Promise<unknown> {
  const res = await post(passcode, { action: 'extract', purpose, file }, signal)
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (value) buffer += decoder.decode(value, { stream: true })
    let nl: number
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim()
      buffer = buffer.slice(nl + 1)
      if (!line) continue
      const msg = JSON.parse(line) as { t: string; chars?: number; data?: unknown; message?: string }
      if (msg.t === 'progress') onProgress(msg.chars ?? 0)
      else if (msg.t === 'result') return msg.data
      else if (msg.t === 'error') throw new ApiError(msg.message || 'Something went wrong reading this CV.')
    }
    if (done) break
  }
  throw new ApiError('The connection dropped before the AI finished. Please try again.')
}
