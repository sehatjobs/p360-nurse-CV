// "Has this CV been converted before?" Each uploaded file gets a fingerprint (SHA-256 of its bytes). The fingerprint
// is saved in the sheet's "File hash" column, and Make looks it up there, returning the latest CV made from it.
import { normalizeForm } from './form'
import type { FormData } from '../types'
import { WEBHOOK_URL } from './webhook'

export interface Previous {
  /** When the latest CV from this file was saved, e.g. "2026-11-19 13:48" (Malaysia time). */
  at: string
  by: string
  name: string
  /** Link to that CV in Google Drive. */
  cv: string
  form: FormData
}

export async function fingerprint(data: Blob | string): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data.trim()) : new Uint8Array(await data.arrayBuffer())
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

function fromBase64(b64: string): string {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

/** Fills in anything an older saved form doesn't have, so old rows still open. */
export function restoreForm(json: string): FormData {
  return normalizeForm(JSON.parse(json))
}

/** Asks Make for the latest CV made from this file. Never throws: any problem just means "start fresh". */
export async function findPrevious(hash: string): Promise<Previous | null> {
  if (!WEBHOOK_URL || !hash) return null
  const body = new globalThis.FormData()
  body.append('action', 'lookup')
  body.append('file_hash', hash)
  try {
    const res = await fetch(WEBHOOK_URL, { method: 'POST', body, signal: AbortSignal.timeout(20000) })
    if (!res.ok) return null
    const text = await res.text()
    if (!text.trim().startsWith('{')) return null // "Accepted" = nothing found
    const r = JSON.parse(text) as { found?: string; at?: string; by?: string; name?: string; cv?: string; form?: string }
    if (r.found !== 'yes' || !r.form) return null
    return { at: r.at ?? '', by: r.by ? fromBase64(r.by) : '', name: r.name ? fromBase64(r.name) : '', cv: r.cv ?? '', form: restoreForm(fromBase64(r.form)) }
  } catch {
    return null
  }
}
