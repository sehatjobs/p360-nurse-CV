// Where each field's value came from, so the form can show "From CV", "Added by you" or "Missing".
// Every form field has an id (see Field in components/ui.tsx); this lists the value behind each id.
import type { FormData } from '../types'

export type Source = 'cv' | 'recruiter'

const join = (list: string[]) => list.map((s) => s.trim()).filter(Boolean).join('\n')

export function fieldValues(form: FormData): Record<string, string> {
  const p = form.personal
  const r = form.registration
  const o = form.others
  const v: Record<string, string> = {
    fullName: p.fullName, phone: p.phone, email: p.email, dob: p.dob, nationality: p.nationality, gender: p.gender, marital: p.maritalStatus,
    children: p.children, religion: p.religion, height: p.height, weight: p.weight, address: p.address, langs: join(p.languages),
    'pp-no': form.passport.number, 'pp-place': form.passport.placeOfIssue, 'pp-issue': form.passport.dateOfIssue, 'pp-expiry': form.passport.dateOfExpiry,
    'reg-auth': r.authority, 'reg-no': r.regNo, 'reg-date': r.regDate, 'reg-validity': r.validity, 'apc-no': r.apcNo, 'apc-status': r.status,
    notice: form.noticePeriod,
    tattoo: o.tattoo, 'tattoo-details': o.tattooDetails, medical: o.medicalIssue, medication: o.underMedication, 'last-attack': o.lastAttack,
    scoliosis: o.scoliosis, 'medical-others': o.medicalOthers, sg: o.workedInSingapore, 'sg-fin': o.finNo, 'sg-employer': o.sgEmployer,
    'sg-period': o.sgPeriod, 'sg-terminated': o.sgTerminated, 'sg-legal': o.sgLegal,
  }
  form.covid.forEach((d, i) => {
    v[`covid-vac-${i}`] = d.vaccine
    v[`covid-date-${i}`] = d.date
  })
  for (const e of form.education) {
    v[`edu-qual-${e.id}`] = e.qualification
    v[`edu-inst-${e.id}`] = e.institution
    v[`edu-from-${e.id}`] = e.from
    v[`edu-to-${e.id}`] = e.to
  }
  for (const j of form.jobs) {
    v[`job-emp-${j.id}`] = j.employer
    v[`job-beds-${j.id}`] = j.beds
    v[`job-type-${j.id}`] = j.type
    v[`job-area-${j.id}`] = j.area
    v[`job-pos-${j.id}`] = j.position
    v[`job-from-${j.id}`] = j.from
    v[`job-to-${j.id}`] = j.present ? 'present' : j.to
    v[`job-country-${j.id}`] = j.country
    v[`job-reason-${j.id}`] = j.reasonForLeaving
    v[`job-duties-${j.id}`] = join(j.duties)
  }
  for (const ref of form.references) {
    v[`ref-name-${ref.id}`] = ref.name
    v[`ref-desig-${ref.id}`] = ref.designation
    v[`ref-emp-${ref.id}`] = ref.employer
  }
  for (const k of Object.keys(v)) v[k] = (v[k] ?? '').trim()
  return v
}

/** For every filled field: did it come from the CV unchanged, or did the recruiter add or change it? */
export function sourcesOf(form: FormData, fromCv: Record<string, string> | undefined): Record<string, Source> {
  const now = fieldValues(form)
  const out: Record<string, Source> = {}
  for (const [id, value] of Object.entries(now)) {
    if (!value) continue
    out[id] = fromCv && fromCv[id] === value ? 'cv' : 'recruiter'
  }
  return out
}
