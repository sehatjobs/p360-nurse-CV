import { Choice, Field, TextInput } from '../components/ui'
import { YES_NO } from '../data/options'
import type { Others as OthersT } from '../types'
import type { StepProps } from './types'

export default function Others({ form, update }: StepProps) {
  const o = form.others
  const set = (patch: Partial<OthersT>) => update((f) => ({ ...f, others: { ...f.others, ...patch } }))
  const text = (id: string, key: keyof OthersT, label: string) => (
    <Field label={label} id={id}>
      <TextInput id={id} value={o[key]} onValue={(v) => set({ [key]: v })} />
    </Field>
  )
  const yn = (id: string, key: keyof OthersT, label: string) => (
    <Field label={label} id={id}>
      <Choice id={id} options={YES_NO} value={o[key]} onChange={(v) => set({ [key]: v })} />
    </Field>
  )
  return (
    <>
      <div className="card">
        <div className="card-head"><span className="card-title">1. Tattoo</span></div>
        {yn('tattoo', 'tattoo', 'Tattoo')}
        {text('tattoo-details', 'tattooDetails', 'Location & size (if yes)')}
      </div>
      <div className="card">
        <div className="card-head"><span className="card-title">2. Medical issue</span></div>
        {yn('medical', 'medicalIssue', 'Medical issue')}
        {text('medication', 'underMedication', 'Under medication')}
        {text('last-attack', 'lastAttack', 'Last attack')}
        {text('scoliosis', 'scoliosis', 'Degree (scoliosis)')}
        {text('medical-others', 'medicalOthers', 'Others')}
      </div>
      <div className="card">
        <div className="card-head"><span className="card-title">3. Worked in Singapore before?</span></div>
        {yn('sg', 'workedInSingapore', 'Have you worked in Singapore before?')}
        {text('sg-fin', 'finNo', 'FIN no')}
        {text('sg-employer', 'sgEmployer', 'Name of the employer')}
        {text('sg-period', 'sgPeriod', 'Period of employment')}
        {yn('sg-terminated', 'sgTerminated', 'Were you terminated/ asked to resign by your employer?')}
        {yn('sg-legal', 'sgLegal', 'Do you have any legal proceedings in Singapore?')}
      </div>
    </>
  )
}
