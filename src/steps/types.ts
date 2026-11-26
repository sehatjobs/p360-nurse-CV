import type { FormData } from '../types'

export type Update = (fn: (f: FormData) => FormData) => void

export interface StepProps {
  form: FormData
  update: Update
  errors: Record<string, string>
  /** Candidate photo as a PNG data URL (Personal details step only). */
  photo?: string
  setPhoto?: (dataUrl: string) => void
}
