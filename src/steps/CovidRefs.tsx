import { AddButton, Field, FlexDate, RowTools, TextInput } from '../components/ui'
import { VACCINES } from '../data/options'
import { uid } from '../lib/form'
import type { Dose, FormData, Reference } from '../types'
import type { StepProps } from './types'

export default function CovidRefs({ form, update }: StepProps) {
  const setDose = (i: number, patch: Partial<Dose>) => update((f) => ({ ...f, covid: f.covid.map((d, k) => (k === i ? { ...d, ...patch } : d)) as FormData['covid'] }))
  const setRefs = (fn: (r: Reference[]) => Reference[]) => update((f) => ({ ...f, references: fn(f.references) }))
  const setRef = (id: string, patch: Partial<Reference>) => setRefs((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  return (
    <>
      <h3 className="guide-h">Covid vaccination records</h3>
      {form.covid.map((d, i) => (
        <div className="grid-2" key={i}>
          <Field label={`${['1st', '2nd', '3rd'][i]} dose – vaccine name`} id={`covid-vac-${i}`}>
            <TextInput id={`covid-vac-${i}`} list="vaccines" value={d.vaccine} placeholder="e.g. Pfizer" onValue={(v) => setDose(i, { vaccine: v })} />
          </Field>
          <Field label="Date" id={`covid-date-${i}`}>
            <FlexDate id={`covid-date-${i}`} label={`Dose ${i + 1} date`} fromYear={2020} value={d.date} onChange={(v) => setDose(i, { date: v })} />
          </Field>
        </div>
      ))}
      <datalist id="vaccines">{VACCINES.map((v) => <option key={v} value={v} />)}</datalist>

      <h3 className="guide-h">References</h3>
      {form.references.map((r, i) => (
        <div className="card" key={r.id}>
          <div className="card-head">
            <span className="card-title">{r.name || `Reference ${i + 1}`}</span>
            <RowTools what="reference" index={i} count={form.references.length} onRemove={() => setRefs((x) => x.filter((y) => y.id !== r.id))} />
          </div>
          <Field label="Complete name" id={`ref-name-${r.id}`}>
            <TextInput id={`ref-name-${r.id}`} value={r.name} onValue={(v) => setRef(r.id, { name: v })} />
          </Field>
          <div className="grid-2">
            <Field label="Designation" id={`ref-desig-${r.id}`}>
              <TextInput id={`ref-desig-${r.id}`} value={r.designation} onValue={(v) => setRef(r.id, { designation: v })} />
            </Field>
            <Field label="Employer" id={`ref-emp-${r.id}`}>
              <TextInput id={`ref-emp-${r.id}`} value={r.employer} onValue={(v) => setRef(r.id, { employer: v })} />
            </Field>
          </div>
        </div>
      ))}
      <AddButton onClick={() => setRefs((r) => [...r, { id: uid(), name: '', designation: '', employer: '' }])}>Add a reference</AddButton>
    </>
  )
}
