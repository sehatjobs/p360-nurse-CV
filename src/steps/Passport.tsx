import { Field, FlexDate, TextInput } from '../components/ui'
import type { Passport as PassportT } from '../types'
import type { StepProps } from './types'

export default function Passport({ form, update }: StepProps) {
  const p = form.passport
  const set = (patch: Partial<PassportT>) => update((f) => ({ ...f, passport: { ...f.passport, ...patch } }))
  return (
    <>
      <div className="grid-2">
        <Field label="Passport no." id="pp-no">
          <TextInput id="pp-no" value={p.number} onValue={(v) => set({ number: v.toUpperCase() })} />
        </Field>
        <Field label="Place of issue" id="pp-place">
          <TextInput id="pp-place" value={p.placeOfIssue} placeholder="e.g. Johor Bahru" onValue={(v) => set({ placeOfIssue: v })} />
        </Field>
      </div>
      <Field label="Date of issue" id="pp-issue">
        <FlexDate id="pp-issue" label="Date of issue" fromYear={2000} value={p.dateOfIssue} onChange={(v) => set({ dateOfIssue: v })} />
      </Field>
      <Field label="Date of expiry" id="pp-expiry">
        <FlexDate id="pp-expiry" label="Date of expiry" fromYear={2015} future={12} value={p.dateOfExpiry} onChange={(v) => set({ dateOfExpiry: v })} />
      </Field>
    </>
  )
}
