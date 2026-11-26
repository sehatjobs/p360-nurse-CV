import { useState } from 'react'
import { AddOwn, Choice, Field, FlexDate, RowTools, SearchSelect, TextInput } from '../components/ui'
import { GENDERS, LANGUAGES, MARITAL, NATIONALITIES, RELIGIONS } from '../data/options'
import { tidyName } from '../lib/cv'
import { bmi, formatDMY } from '../lib/dates'
import type { Personal as PersonalT } from '../types'
import type { StepProps } from './types'

/** Shrinks a photo to 400 px and returns it as a PNG data URL (the Word template uses PNG). */
export async function photoToPng(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, 400 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c.toDataURL('image/png')
}

const digitsOnly = (v: string) => v.replace(/[^\d.]/g, '')

export default function Personal({ form, update, errors, photo, setPhoto }: StepProps) {
  const p = form.personal
  const set = (patch: Partial<PersonalT>) => update((f) => ({ ...f, personal: { ...f.personal, ...patch } }))
  const [photoError, setPhotoError] = useState('')
  const b = bmi(p.height, p.weight)

  return (
    <>
      <Field label="Name (as per passport)" id="fullName" required error={errors.fullName}>
        <TextInput id="fullName" value={p.fullName} invalid={!!errors.fullName} placeholder="e.g. Siti Aminah binti Ahmad" onValue={(v) => set({ fullName: v })} onBlur={() => p.fullName.trim() && set({ fullName: tidyName(p.fullName) })} />
      </Field>
      <div className="grid-2">
        <Field label="Phone" id="phone" hint="Two numbers? Put a comma between them.">
          <TextInput id="phone" type="tel" value={p.phone} placeholder="012-345 6789, 019-876 5432" onValue={(v) => set({ phone: v })} />
        </Field>
        <Field label="E-Mail" id="email" error={errors.email}>
          <TextInput id="email" type="email" value={p.email} autoCapitalize="none" spellCheck={false} onValue={(v) => set({ email: v.trim() })} />
        </Field>
      </div>

      <Field label="Photo" id="photo" optional hint="Goes in the photo box at the top. Empty = the template's empty photo box.">
        <div className="photo-row">
          {photo ? <img className="photo-thumb" src={photo} alt="Candidate photo" /> : <div className="photo-thumb empty" aria-hidden="true">📷</div>}
          <label className="btn btn-secondary btn-sm">
            {photo ? 'Change photo' : 'Add photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file || !setPhoto) return
                try {
                  setPhoto(await photoToPng(file))
                  setPhotoError('')
                } catch {
                  setPhotoError('We couldn’t open this picture. Please use a JPG or PNG.')
                }
              }}
            />
          </label>
          {photo && setPhoto && <button type="button" className="link-btn small" onClick={() => setPhoto('')}>Remove</button>}
        </div>
        {photoError && <div className="error">{photoError}</div>}
      </Field>

      <div className="grid-2">
        <Field label="Date of birth" id="dob" hint={p.dob ? <span className="computed">On the CV: <strong>{formatDMY(p.dob)}</strong></span> : undefined}>
          <FlexDate id="dob" label="Date of birth" fromYear={1950} value={p.dob} onChange={(v) => set({ dob: v })} />
        </Field>
        <Field label="Nationality" id="nationality">
          <SearchSelect id="nationality" value={p.nationality} options={NATIONALITIES} placeholder="e.g. Malaysian" onChange={(v) => set({ nationality: v })} />
        </Field>
      </div>
      <div className="grid-2">
        <Field label="Gender" id="gender">
          <Choice id="gender" options={GENDERS} value={p.gender} onChange={(v) => set({ gender: v })} />
        </Field>
        <Field label="Marital status" id="marital">
          <Choice id="marital" options={MARITAL} value={p.maritalStatus} onChange={(v) => set({ maritalStatus: v })} />
        </Field>
      </div>
      <div className="grid-2">
        <Field label="No. & age of children (if any)" id="children">
          <TextInput id="children" value={p.children} placeholder="e.g. 2 (5 and 3 years), or None" onValue={(v) => set({ children: v })} />
        </Field>
        <Field label="Religion" id="religion">
          <TextInput id="religion" list="religions" value={p.religion} onValue={(v) => set({ religion: v })} />
        </Field>
      </div>
      <div className="grid-2">
        <Field label="Height (cm)" id="height">
          <TextInput id="height" inputMode="decimal" value={p.height} placeholder="e.g. 158" onValue={(v) => set({ height: digitsOnly(v) })} />
        </Field>
        <Field label="Weight (kg)" id="weight" hint={b ? <span className="computed">BMI on the CV: <strong>{b}</strong></span> : 'BMI is worked out from height and weight.'}>
          <TextInput id="weight" inputMode="decimal" value={p.weight} placeholder="e.g. 55" onValue={(v) => set({ weight: digitsOnly(v) })} />
        </Field>
      </div>
      <Field label="Permanent address" id="address">
        <textarea id="address" className="input" rows={2} value={p.address} onChange={(e) => set({ address: e.target.value })} />
      </Field>
      <Field label="Languages known" id="langs" as="group">
        {p.languages.map((l, i) => (
          <div className="lang-row" key={l}>
            <span className="lang-name">{l}</span>
            <RowTools what="language" index={i} count={p.languages.length} onRemove={() => set({ languages: p.languages.filter((x) => x !== l) })} />
          </div>
        ))}
        <AddOwn label="Add a language" list="lang-list" placeholder="Add a language, e.g. English" onAdd={(v) => !p.languages.some((x) => x.toLowerCase() === v.toLowerCase()) && set({ languages: [...p.languages, v] })} />
        <datalist id="lang-list">{LANGUAGES.map((n) => <option key={n} value={n} />)}</datalist>
      </Field>
      <datalist id="religions">{RELIGIONS.map((n) => <option key={n} value={n} />)}</datalist>
    </>
  )
}
