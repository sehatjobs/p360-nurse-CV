// Turns Claude's answer into the form's FormData, plus a list of fields the recruiter should check.
// Anything in the wrong format is dropped (never guessed) and flagged instead.
import { GENDERS, MARITAL, YES_NO } from '../data/options'
import { tidyName } from '../lib/cv'
import { isFlexDate } from '../lib/dates'
import { emptyForm, uid } from '../lib/form'
import { SCREEN } from '../lib/screens'
import type { FormData } from '../types'
import type { ExtractedCv } from './spec'

export interface Flag {
  /** DOM id of the form field (see Field in components/ui.tsx). */
  fieldId: string
  /** Screen index of the step the field is on. */
  screen: number
  label: string
  reason: string
}

/** Where the candidate's photo is in the uploaded file (fractions of the page), when the AI found one. */
export interface PhotoBox {
  page: number
  left: number
  top: number
  width: number
  height: number
}

export const MNB_RE = /\bLJM\b|\bMNB\b|lembaga\s+jururawat|nursing\s+board\s+(of\s+)?malaysia|malaysian?\s+nursing\s+board/i
export const MNB_NAME = 'Malaysian Nursing Board'

const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const strs = (v: unknown): string[] => arr<unknown>(v).map(s).filter(Boolean)
const digits = (v: unknown) => /^\d+(\.\d+)?$/.test(s(v)) ? s(v) : ''

const P = SCREEN.personal
const FIELDS: Record<string, [string, number, string]> = {
  'personal.fullName': ['fullName', P, 'Name'], 'personal.phone': ['phone', P, 'Phone'], 'personal.email': ['email', P, 'E-Mail'],
  'personal.dob': ['dob', P, 'Date of birth'], 'personal.nationality': ['nationality', P, 'Nationality'], 'personal.gender': ['gender', P, 'Gender'],
  'personal.maritalStatus': ['marital', P, 'Marital status'], 'personal.children': ['children', P, 'Children'], 'personal.religion': ['religion', P, 'Religion'],
  'personal.height': ['height', P, 'Height'], 'personal.weight': ['weight', P, 'Weight'], 'personal.address': ['address', P, 'Permanent address'],
  'personal.languages': ['langs', P, 'Languages known'],
  'passport.number': ['pp-no', SCREEN.passport, 'Passport no.'], 'passport.placeOfIssue': ['pp-place', SCREEN.passport, 'Place of issue'],
  'passport.dateOfIssue': ['pp-issue', SCREEN.passport, 'Date of issue'], 'passport.dateOfExpiry': ['pp-expiry', SCREEN.passport, 'Date of expiry'],
  'registration.authority': ['reg-auth', SCREEN.registration, 'Registration authority'], 'registration.regNo': ['reg-no', SCREEN.registration, 'Registration no.'],
  'registration.regDate': ['reg-date', SCREEN.registration, 'Registration date'], 'registration.validity': ['reg-validity', SCREEN.registration, 'Validity period'],
  'registration.apcNo': ['apc-no', SCREEN.registration, 'APC registration no.'], 'registration.status': ['apc-status', SCREEN.registration, 'Status'],
  noticePeriod: ['notice', SCREEN.experience, 'Notice period'],
  'others.tattoo': ['tattoo', SCREEN.others, 'Tattoo'], 'others.tattooDetails': ['tattoo-details', SCREEN.others, 'Tattoo location & size'],
  'others.medicalIssue': ['medical', SCREEN.others, 'Medical issue'], 'others.underMedication': ['medication', SCREEN.others, 'Under medication'],
  'others.lastAttack': ['last-attack', SCREEN.others, 'Last attack'], 'others.scoliosis': ['scoliosis', SCREEN.others, 'Degree (scoliosis)'],
  'others.medicalOthers': ['medical-others', SCREEN.others, 'Medical – others'], 'others.workedInSingapore': ['sg', SCREEN.others, 'Worked in Singapore'],
  'others.finNo': ['sg-fin', SCREEN.others, 'FIN no'], 'others.sgEmployer': ['sg-employer', SCREEN.others, 'Singapore employer'],
  'others.sgPeriod': ['sg-period', SCREEN.others, 'Singapore period of employment'], 'others.sgTerminated': ['sg-terminated', SCREEN.others, 'Terminated/asked to resign'],
  'others.sgLegal': ['sg-legal', SCREEN.others, 'Legal proceedings in Singapore'],
}
const JOB: Record<string, [string, string]> = {
  employer: ['emp', 'Employer'], beds: ['beds', 'Bed capacity'], type: ['type', 'Type'], area: ['area', 'Area of exposure'], position: ['pos', 'Position'],
  from: ['from', 'From'], to: ['to', 'To'], present: ['to', 'Still working here'], country: ['country', 'Country'], reasonForLeaving: ['reason', 'Reason for leaving'],
  duties: ['duties', 'Duties'],
}

/** Where a path like "jobs[1].from" lives in the form. Returns null for paths we don't recognise. */
export function locate(path: string, form: FormData): Omit<Flag, 'reason'> | null {
  const clean = path.replace(/\s/g, '')
  const m = /^([a-zA-Z]+)(?:\[(\d+)\])?(?:\.([a-zA-Z]+))?/.exec(clean)
  if (!m) return null
  const [, top, idxS, sub = ''] = m
  const i = idxS != null ? Number(idxS) : 0
  const direct = FIELDS[sub ? `${top}.${sub}` : top]
  if (direct) return { fieldId: direct[0], screen: direct[1], label: direct[2] }
  switch (top) {
    case 'education': {
      const e = form.education[i]
      if (!e) return null
      const part = sub === 'institution' ? ['inst', 'college'] : sub === 'from' ? ['from', 'from'] : sub === 'to' ? ['to', 'to'] : ['qual', 'qualification']
      return { fieldId: `edu-${part[0]}-${e.id}`, screen: SCREEN.education, label: `Education ${i + 1} – ${part[1]}` }
    }
    case 'jobs': {
      const j = form.jobs[i]
      if (!j) return null
      const [key, label] = JOB[sub] ?? ['pos', 'details']
      return { fieldId: `job-${key}-${j.id}`, screen: SCREEN.experience, label: `Job ${i + 1} (${j.employer || j.position || 'untitled'}) – ${label}` }
    }
    case 'covid':
      return { fieldId: `covid-${sub === 'date' ? 'date' : 'vac'}-${Math.min(i, 2)}`, screen: SCREEN.covidRefs, label: `COVID dose ${i + 1}` }
    case 'references': {
      const r = form.references[i]
      return r ? { fieldId: `ref-name-${r.id}`, screen: SCREEN.covidRefs, label: `Reference ${i + 1}` } : null
    }
  }
  return null
}

export interface Converted {
  form: FormData
  flags: Flag[]
  notes: string[]
  photoBox: PhotoBox | null
}

export function toForm(raw: unknown): Converted {
  const x = (raw ?? {}) as Partial<ExtractedCv>
  const form = emptyForm()
  const pending: { path: string; reason: string }[] = []
  const note = (path: string, reason: string) => pending.push({ path, reason })

  /** Keeps a date only in one of the allowed shapes; otherwise drops it and flags the field. */
  const date = (path: string, v: unknown) => {
    const val = s(v)
    if (!val || isFlexDate(val)) return val
    note(path, `The CV says “${val}”, which isn’t a clear date. Please enter it.`)
    return ''
  }
  const oneOf = (path: string, v: unknown, options: string[]) => {
    const val = s(v)
    if (!val) return ''
    const hit = options.find((o) => o.toLowerCase() === val.toLowerCase())
    if (!hit) note(path, `The CV says “${val}”. Please pick the right option.`)
    return hit ?? ''
  }
  const number = (path: string, v: unknown) => {
    const val = s(v)
    if (!val) return ''
    const d = digits(val)
    if (!d) note(path, `The CV says “${val}”. Please enter the number.`)
    return d
  }

  const p = (x.personal ?? {}) as Partial<ExtractedCv['personal']>
  const seen = new Set<string>()
  form.personal = {
    fullName: tidyName(s(p.fullName).replace(/^(dr|ms|mrs|miss|mr|sn|rn)\.?\s+/i, '')),
    phone: s(p.phone),
    email: s(p.email),
    dob: date('personal.dob', p.dob),
    nationality: s(p.nationality),
    gender: oneOf('personal.gender', p.gender, GENDERS),
    maritalStatus: oneOf('personal.maritalStatus', p.maritalStatus, MARITAL),
    children: s(p.children),
    religion: s(p.religion),
    height: number('personal.height', p.height),
    weight: number('personal.weight', p.weight),
    address: s(p.address),
    languages: strs(p.languages).filter((l) => !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase())),
  }

  const pp = (x.passport ?? {}) as Partial<ExtractedCv['passport']>
  form.passport = { number: s(pp.number), placeOfIssue: s(pp.placeOfIssue), dateOfIssue: date('passport.dateOfIssue', pp.dateOfIssue), dateOfExpiry: date('passport.dateOfExpiry', pp.dateOfExpiry) }

  form.education = arr<Partial<ExtractedCv['education'][number]>>(x.education)
    .map((e, i) => ({ id: uid(), institution: s(e.institution), qualification: s(e.qualification), from: date(`education[${i}].from`, e.from), to: date(`education[${i}].to`, e.to) }))
    .filter((e) => e.qualification || e.institution)

  const r = (x.registration ?? {}) as Partial<ExtractedCv['registration']>
  const authority = s(r.authority)
  form.registration = {
    authority: MNB_RE.test(authority) ? MNB_NAME : authority,
    regNo: s(r.regNo),
    regDate: date('registration.regDate', r.regDate),
    validity: s(r.validity),
    apcNo: s(r.apcNo),
    status: s(r.status),
  }
  form.noticePeriod = s(x.noticePeriod)

  form.jobs = arr<Partial<ExtractedCv['jobs'][number]>>(x.jobs)
    .map((j, i) => {
      const present = j.present === true
      return {
        id: uid(),
        employer: s(j.employer),
        beds: number(`jobs[${i}].beds`, j.beds),
        type: s(j.type),
        area: s(j.area),
        position: s(j.position),
        from: date(`jobs[${i}].from`, j.from),
        to: present ? '' : date(`jobs[${i}].to`, j.to),
        present,
        country: s(j.country),
        reasonForLeaving: s(j.reasonForLeaving),
        duties: strs(j.duties),
      }
    })
    .filter((j) => j.position || j.employer)

  const o = (x.others ?? {}) as Partial<ExtractedCv['others']>
  const yn = (k: keyof ExtractedCv['others']) => oneOf(`others.${k}`, o[k], YES_NO)
  form.others = {
    tattoo: yn('tattoo'), tattooDetails: s(o.tattooDetails), medicalIssue: yn('medicalIssue'), underMedication: s(o.underMedication),
    lastAttack: s(o.lastAttack), scoliosis: s(o.scoliosis), medicalOthers: s(o.medicalOthers), workedInSingapore: yn('workedInSingapore'),
    finNo: s(o.finNo), sgEmployer: s(o.sgEmployer), sgPeriod: s(o.sgPeriod), sgTerminated: yn('sgTerminated'), sgLegal: yn('sgLegal'),
  }

  const doses = arr<Partial<ExtractedCv['covid'][number]>>(x.covid)
  form.covid = [0, 1, 2].map((i) => ({ vaccine: s(doses[i]?.vaccine), date: date(`covid[${i}].date`, doses[i]?.date) })) as FormData['covid']

  form.references = arr<Partial<ExtractedCv['references'][number]>>(x.references)
    .map((ref) => ({ id: uid(), name: s(ref.name), designation: s(ref.designation), employer: s(ref.employer) }))
    .filter((ref) => ref.name)

  const ph = (x.photo ?? {}) as Partial<PhotoBox>
  const ok = (n: unknown) => typeof n === 'number' && n >= 0 && n <= 1
  const photoBox =
    typeof ph.page === 'number' && ph.page >= 1 && ok(ph.left) && ok(ph.top) && ok(ph.width) && ok(ph.height) && ph.width! > 0.02 && ph.height! > 0.02
      ? { page: Math.round(ph.page), left: ph.left!, top: ph.top!, width: ph.width!, height: ph.height! }
      : null

  for (const lc of arr<{ field?: unknown; reason?: unknown }>(x.lowConfidence)) {
    if (s(lc.field)) pending.push({ path: s(lc.field), reason: s(lc.reason) || 'The AI wasn’t sure. Please check.' })
  }

  // One flag per field; merge reasons if the AI and our checks both raised it.
  const byId = new Map<string, Flag>()
  const notes = strs(x.notes).slice(0, 12)
  for (const pd of pending) {
    const where = locate(pd.path, form)
    if (!where) {
      notes.push(`Check “${pd.path}”: ${pd.reason}`)
      continue
    }
    const prev = byId.get(where.fieldId)
    byId.set(where.fieldId, prev ? { ...prev, reason: `${prev.reason} ${pd.reason}` } : { ...where, reason: pd.reason })
  }
  const flags = [...byId.values()].sort((a, b) => a.screen - b.screen)
  return { form, flags, notes, photoBox }
}
