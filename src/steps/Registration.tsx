import { Choice, Field, FlexDate, TextInput } from '../components/ui'

const YEAR = new Date().getFullYear()
import { MNB_NAME } from '../extraction/toForm'
import type { Registration as RegT } from '../types'
import type { StepProps } from './types'

export default function Registration({ form, update }: StepProps) {
  const r = form.registration
  const set = (patch: Partial<RegT>) => update((f) => ({ ...f, registration: { ...f.registration, ...patch } }))
  return (
    <>
      <Field label="Registration authority" id="reg-auth">
        <TextInput id="reg-auth" list="boards" value={r.authority} placeholder={`e.g. ${MNB_NAME}`} onValue={(v) => set({ authority: v })} />
      </Field>
      <div className="grid-2">
        <Field label="Registration no." id="reg-no">
          <TextInput id="reg-no" value={r.regNo} placeholder="e.g. R/12345" onValue={(v) => set({ regNo: v })} />
        </Field>
        <Field label="Validity period" id="reg-validity">
          <TextInput id="reg-validity" value={r.validity} placeholder="e.g. Lifetime" onValue={(v) => set({ validity: v })} />
        </Field>
      </div>
      <Field label="Registration date" id="reg-date" hint="Employment gaps are counted from this date.">
        <FlexDate id="reg-date" label="Registration date" fromYear={1975} value={r.regDate} onChange={(v) => set({ regDate: v })} />
      </Field>
      <div className="grid-2">
        <Field label={`APC status (${YEAR})`} id="apc-status" hint="The APC has no number: it is valid for one calendar year.">
          <Choice id="apc-status" options={[`Active for ${YEAR}`, `Not active for ${YEAR}`]} value={r.status} onChange={(v) => set({ status: v })} />
        </Field>
        {r.apcNo && (
          <Field label="APC registration no. (from the CV)" id="apc-no">
            <TextInput id="apc-no" value={r.apcNo} onValue={(v) => set({ apcNo: v })} />
          </Field>
        )}
      </div>
      <datalist id="boards"><option value={MNB_NAME} /></datalist>
    </>
  )
}
