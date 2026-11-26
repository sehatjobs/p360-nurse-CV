// The recruiter's session and their list of CVs in progress.
// Extracted details are kept in this browser (localStorage) so a refresh doesn't lose work.
// Uploaded files are only kept in memory until they are saved to Google Drive – never written to disk here.
import { useCallback, useEffect, useState } from 'react'
import { RECRUITERS } from './data/options'
import { normalizeForm } from './lib/form'
import type { Flag } from './extraction/toForm'
import type { Previous } from './lib/lookup'
import type { FormData } from './types'

/** An extra document (screenshot, certificate…) read into a candidate's CV. */
export interface ExtraDoc {
  name: string
  at: string
  added: number
  flagged: number
  error?: string
}

export interface Session {
  passcode: string
  name: string
}

export type Status = 'queued' | 'reading' | 'found' | 'ready' | 'error' | 'saved'

export interface Links {
  sheet?: string
  cv?: string
  original?: string
}

export interface Candidate {
  id: string
  fileName: string
  fileType: string
  fileSize: number
  createdAt: string
  status: Status
  progress: number
  error: string
  form: FormData
  flags: Flag[]
  notes: string[]
  screen: number
  maxScreen: number
  checked: boolean
  savedAt: string
  savedFileName: string
  links: Links
  /** Candidate photo as a PNG data URL, or '' for none. */
  photo?: string
  /** Field values as the AI read them from the CV, to tell CV details apart from the recruiter's. */
  cvValues?: Record<string, string>
  /** Call-guide questions the recruiter ticked as confirmed with the candidate. */
  confirmed?: string[]
  /** Fingerprint of the uploaded file. */
  fileHash?: string
  /** The latest CV already made from this same file, when there is one. */
  previous?: Previous
  /** Extra documents read for this CV (screenshots, certificates…). */
  extraDocs?: ExtraDoc[]
}

const SESSION_KEY = 'p360cv:session'
const LIST_KEY = 'p360cv:candidates:v2'
const KEEP_SAVED_DAYS = 7

export function loadSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as Session | null
    // Sign in again if the name isn't one of the team (e.g. from before the name list existed).
    return s?.passcode && RECRUITERS.includes(s.name) ? s : null
  } catch {
    return null
  }
}

export function saveSession(s: Session | null): void {
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    /* private mode: they'll sign in again next time */
  }
}

function loadList(): Candidate[] {
  try {
    const list = JSON.parse(localStorage.getItem(LIST_KEY) ?? '[]') as Candidate[]
    const cutoff = Date.now() - KEEP_SAVED_DAYS * 864e5
    return (Array.isArray(list) ? list : [])
      .filter((c) => c && typeof c === 'object' && typeof c.id === 'string')
      .filter((c) => !(c.status === 'saved' && Date.parse(c.savedAt) < cutoff))
      // Saved by an older version? Make it safe to show.
      .map((c) => ({ ...c, form: normalizeForm(c.form), flags: Array.isArray(c.flags) ? c.flags : [], notes: Array.isArray(c.notes) ? c.notes : [], links: c.links ?? {}, previous: c.previous ? { ...c.previous, form: normalizeForm(c.previous.form) } : undefined }))
      // A refresh stops any reading in progress, and the file is gone from memory.
      .map((c) => (c.status === 'reading' || c.status === 'queued' ? { ...c, status: 'error', error: 'Reading was interrupted. Please upload the file again.' } : c))
  } catch {
    return []
  }
}

/** Files still in memory, by candidate id. Needed to save the original to Drive. */
export const originals = new Map<string, File>()

let list: Candidate[] = loadList()
const listeners = new Set<() => void>()

function persist() {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(list))
  } catch {
    /* storage full or blocked: work continues in memory */
  }
  listeners.forEach((l) => l())
}

export const store = {
  all: () => list,
  get: (id: string) => list.find((c) => c.id === id),
  add(c: Candidate) {
    list = [c, ...list]
    persist()
  },
  update(id: string, fn: (c: Candidate) => Candidate) {
    list = list.map((c) => (c.id === id ? fn(c) : c))
    persist()
  },
  remove(id: string) {
    list = list.filter((c) => c.id !== id)
    originals.delete(id)
    persist()
  },
}

export function useCandidates(): Candidate[] {
  const [, setTick] = useState(0)
  useEffect(() => {
    const l = () => setTick((t) => t + 1)
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [])
  return list
}

export function useCandidate(id: string): [Candidate | undefined, (fn: (c: Candidate) => Candidate) => void] {
  useCandidates()
  const update = useCallback((fn: (c: Candidate) => Candidate) => store.update(id, fn), [id])
  return [store.get(id), update]
}
