import { AddButton, Field, FlexDate, RowTools, TextInput } from '../components/ui'
import { QUALIFICATIONS } from '../data/options'
import { courseDuration } from '../lib/cv'
import { move, uid } from '../lib/form'
import type { Education as Edu } from '../types'
import type { StepProps } from './types'

export default function Education({ form, update }: StepProps) {
  const rows = form.education
  const setRows = (fn: (r: Edu[]) => Edu[]) => update((f) => ({ ...f, education: fn(f.education) }))
  const setRow = (id: string, patch: Partial<Edu>) => setRows((r) => r.map((e) => (e.id === id ? { ...e, ...patch } : e)))
  return (
    <Field label="Educational details" id="education" as="group" hint="Newest first. Course duration (months) is worked out from the period of studies.">
      {rows.map((e, i) => {
        const months = courseDuration(e.from, e.to)
        return (
          <div className="card" key={e.id}>
            <div className="card-head">
              <span className="card-title">{e.qualification || `Qualification ${i + 1}`}</span>
              <RowTools what="qualification" index={i} count={rows.length} onMove={(to) => setRows((r) => move(r, i, to))} onRemove={() => setRows((r) => r.filter((x) => x.id !== e.id))} />
            </div>
            <Field label="College/University attended" id={`edu-inst-${e.id}`}>
              <TextInput id={`edu-inst-${e.id}`} value={e.institution} placeholder="e.g. Kolej Kejururawatan Johor Bahru" onValue={(v) => setRow(e.id, { institution: v })} />
            </Field>
            <Field label="Qualification" id={`edu-qual-${e.id}`}>
              <TextInput id={`edu-qual-${e.id}`} list="quals" value={e.qualification} placeholder="e.g. Diploma in Nursing" onValue={(v) => setRow(e.id, { qualification: v })} />
            </Field>
            <Field label="Period of studies – from" id={`edu-from-${e.id}`}>
              <FlexDate id={`edu-from-${e.id}`} label="From" fromYear={1975} value={e.from} onChange={(v) => setRow(e.id, { from: v })} />
            </Field>
            <Field label="Period of studies – to" id={`edu-to-${e.id}`} hint={months ? <span className="computed">Course duration: <strong>{months}</strong></span> : undefined}>
              <FlexDate id={`edu-to-${e.id}`} label="To" fromYear={1975} future={6} value={e.to} onChange={(v) => setRow(e.id, { to: v })} />
            </Field>
          </div>
        )
      })}
      <datalist id="quals">{QUALIFICATIONS.map((q) => <option key={q} value={q} />)}</datalist>
      <AddButton onClick={() => setRows((r) => [...r, { id: uid(), from: '', to: '', institution: '', qualification: '' }])}>Add a college/university</AddButton>
    </Field>
  )
}
