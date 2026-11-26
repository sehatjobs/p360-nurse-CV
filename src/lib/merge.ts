// Adds what an extra document (WhatsApp screenshot, certificate, passport page, another CV…) shows to the CV we
// already have. Only empty fields are filled. When the document says something different from what is already
// there, nothing is overwritten: the field is flagged "Please check" with what the document says.
import type { Flag } from '../extraction/toForm'
import type { FormData, Job } from '../types'
import { SCREEN } from './screens'

export interface MergeResult {
  form: FormData
  /** Fields where the document disagrees with the CV. */
  flags: Flag[]
  /** Labels of what was added, for the recruiter's note. */
  added: string[]
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const same = (a: string, b: string) => norm(a) === norm(b)
/** "Hospital Sultanah Aminah" matches "Hosp. Sultanah Aminah, Johor Bahru" closely enough. */
const close = (a: string, b: string) => {
  const x = norm(a)
  const y = norm(b)
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x))
}

type Section = 'personal' | 'passport' | 'registration' | 'others'

/** Form field id for each key, so "Please check" lands on the right field. */
const FIELD_IDS: Record<Section, Record<string, string>> = {
  personal: { fullName: 'fullName', phone: 'phone', email: 'email', dob: 'dob', nationality: 'nationality', gender: 'gender', maritalStatus: 'marital', children: 'children', religion: 'religion', height: 'height', weight: 'weight', address: 'address' },
  passport: { number: 'pp-no', placeOfIssue: 'pp-place', dateOfIssue: 'pp-issue', dateOfExpiry: 'pp-expiry' },
  registration: { authority: 'reg-auth', regNo: 'reg-no', regDate: 'reg-date', validity: 'reg-validity', apcNo: 'apc-no', status: 'apc-status' },
  others: {
    tattoo: 'tattoo', tattooDetails: 'tattoo-details', medicalIssue: 'medical', underMedication: 'medication', lastAttack: 'last-attack', scoliosis: 'scoliosis',
    medicalOthers: 'medical-others', workedInSingapore: 'sg', finNo: 'sg-fin', sgEmployer: 'sg-employer', sgPeriod: 'sg-period', sgTerminated: 'sg-terminated', sgLegal: 'sg-legal',
  },
}

const SCREENS: Record<Section, number> = { personal: SCREEN.personal, passport: SCREEN.passport, registration: SCREEN.registration, others: SCREEN.others }

export function mergeDocument(current: FormData, found: FormData, docName: string): MergeResult {
  const form: FormData = structuredClone(current)
  const flags: Flag[] = []
  const added: string[] = []
  const conflict = (fieldId: string, screen: number, label: string, docValue: string) =>
    flags.push({ fieldId, screen, label, reason: `${docName} says “${docValue}”.` })

  /** Fills empty text fields of one section; flags differences. */
  const fill = <T extends object>(section: Section, target: T, source: T) => {
    const t = target as Record<string, unknown>
    const s = source as Record<string, unknown>
    for (const key of Object.keys(s)) {
      const v = s[key]
      if (typeof v !== 'string' || !v.trim()) continue
      const cur = typeof t[key] === 'string' ? (t[key] as string) : ''
      if (!cur.trim()) {
        t[key] = v
        added.push(key)
      } else if (!same(cur, v)) {
        conflict(FIELD_IDS[section][key] ?? key, SCREENS[section], key, v)
      }
    }
  }
  fill('personal', form.personal, { ...found.personal, languages: undefined } as unknown as FormData['personal'])
  const langs = new Set(form.personal.languages.map((l) => l.toLowerCase()))
  for (const l of found.personal.languages) {
    if (!langs.has(l.toLowerCase())) {
      form.personal.languages.push(l)
      langs.add(l.toLowerCase())
      added.push(`language ${l}`)
    }
  }
  fill('passport', form.passport, found.passport)
  fill('registration', form.registration, found.registration)
  fill('others', form.others, found.others)
  if (!form.noticePeriod.trim() && found.noticePeriod.trim()) {
    form.noticePeriod = found.noticePeriod
    added.push('notice period')
  } else if (found.noticePeriod.trim() && !same(form.noticePeriod, found.noticePeriod)) conflict('notice', SCREEN.experience, 'Notice period', found.noticePeriod)

  // COVID doses: fill empty doses in order.
  found.covid.forEach((d, i) => {
    const cur = form.covid[i]
    if (d.vaccine && !cur.vaccine) (cur.vaccine = d.vaccine), added.push(`dose ${i + 1} vaccine`)
    else if (d.vaccine && !same(cur.vaccine, d.vaccine)) conflict(`covid-vac-${i}`, SCREEN.covidRefs, `Dose ${i + 1}`, d.vaccine)
    if (d.date && !cur.date) (cur.date = d.date), added.push(`dose ${i + 1} date`)
    else if (d.date && cur.date !== d.date) conflict(`covid-date-${i}`, SCREEN.covidRefs, `Dose ${i + 1} date`, d.date)
  })

  // Lists: match an existing row and fill its gaps, or add a new row.
  for (const e of found.education) {
    const hit = form.education.find((x) => close(x.institution, e.institution) || (!x.institution && close(x.qualification, e.qualification)))
    if (!hit) {
      form.education.push(e)
      added.push(`education ${e.qualification || e.institution}`)
      continue
    }
    for (const k of ['institution', 'qualification', 'from', 'to'] as const) {
      if (!hit[k] && e[k]) (hit[k] = e[k]), added.push(`${hit.qualification || 'education'} ${k}`)
      else if (e[k] && (k === 'from' || k === 'to') && hit[k] !== e[k]) conflict(`edu-${k}-${hit.id}`, SCREEN.education, k, e[k])
    }
  }
  for (const j of found.jobs) {
    const hit = form.jobs.find((x) => close(x.employer, j.employer))
    if (!hit) {
      form.jobs.push(j)
      added.push(`job ${j.employer || j.position}`)
      continue
    }
    const keys: (keyof Job)[] = ['beds', 'type', 'area', 'position', 'from', 'to', 'country', 'reasonForLeaving']
    const short: Record<string, string> = { beds: 'beds', type: 'type', area: 'area', position: 'pos', from: 'from', to: 'to', country: 'country', reasonForLeaving: 'reason' }
    for (const k of keys) {
      const v = j[k] as string
      const cur = hit[k] as string
      if (!v) continue
      if (!cur && !(k === 'to' && hit.present)) {
        ;(hit[k] as string) = v
        added.push(`${hit.employer} ${k}`)
      } else if (cur && !same(cur, v)) conflict(`job-${short[k]}-${hit.id}`, SCREEN.experience, `${hit.employer} – ${k}`, v)
    }
    const duties = new Set(hit.duties.map(norm))
    for (const d of j.duties) if (!duties.has(norm(d))) (hit.duties.push(d), duties.add(norm(d)), added.push(`${hit.employer} duty`))
  }
  for (const r of found.references) {
    const hit = form.references.find((x) => close(x.name, r.name))
    if (!hit) (form.references.push(r), added.push(`reference ${r.name}`))
    else {
      if (!hit.designation && r.designation) hit.designation = r.designation
      if (!hit.employer && r.employer) hit.employer = r.employer
    }
  }
  return { form, flags, added }
}
