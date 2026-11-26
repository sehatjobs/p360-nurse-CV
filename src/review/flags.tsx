// "Please check" markers from the AI and "missing" markers, shown on the matching form fields.
import { createContext, useContext } from 'react'
import type { Flag } from '../extraction/toForm'
import type { Source } from './sources'

export interface FlagsApi {
  flags: Flag[]
  /** Field ids that are still empty and are in the message to the candidate. */
  missing: Set<string>
  /** Where each filled field came from. */
  sources: Record<string, Source>
  dismiss: (fieldId: string) => void
}

export const FlagsContext = createContext<FlagsApi>({ flags: [], missing: new Set(), sources: {}, dismiss: () => {} })

export function useFlag(fieldId: string | undefined): (Flag & { dismiss: () => void }) | null {
  const api = useContext(FlagsContext)
  if (!fieldId) return null
  const f = api.flags.find((x) => x.fieldId === fieldId)
  return f ? { ...f, dismiss: () => api.dismiss(fieldId) } : null
}

export function useSource(fieldId: string | undefined): Source | undefined {
  const api = useContext(FlagsContext)
  return fieldId ? api.sources[fieldId] : undefined
}

export function useMissing(fieldId: string | undefined): boolean {
  const api = useContext(FlagsContext)
  return !!fieldId && api.missing.has(fieldId)
}

/** Flags and missing fields whose id ends with this row id (e.g. everything in one job card). */
export function useRowCounts(rowId: string): { flags: number; missing: number } {
  const api = useContext(FlagsContext)
  const mine = (id: string) => id.endsWith(`-${rowId}`)
  return { flags: api.flags.filter((x) => mine(x.fieldId)).length, missing: [...api.missing].filter(mine).length }
}
