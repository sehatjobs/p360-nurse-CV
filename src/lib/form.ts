import type { Dose, FormData } from '../types'

export function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

const emptyDose = (): Dose => ({ vaccine: '', date: '' })

/** A blank form. Nothing is pre-filled: every value comes from the CV or the candidate. */
export function emptyForm(): FormData {
  return {
    personal: {
      fullName: '', phone: '', email: '', dob: '', nationality: '', gender: '', maritalStatus: '', children: '',
      religion: '', height: '', weight: '', address: '', languages: [],
    },
    passport: { number: '', placeOfIssue: '', dateOfIssue: '', dateOfExpiry: '' },
    education: [],
    registration: { authority: '', regNo: '', regDate: '', validity: '', apcNo: '', status: '' },
    noticePeriod: '',
    jobs: [],
    others: {
      tattoo: '', tattooDetails: '', medicalIssue: '', underMedication: '', lastAttack: '', scoliosis: '', medicalOthers: '',
      workedInSingapore: '', finNo: '', sgEmployer: '', sgPeriod: '', sgTerminated: '', sgLegal: '',
    },
    covid: [emptyDose(), emptyDose(), emptyDose()],
    references: [],
    gapNotes: {},
    recruiterNotes: '',
    hidden: [],
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const strs = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : [])
const objs = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [])
/** Copies the string fields of `base` from `v`, keeping base's value for anything missing. */
const fill = <T extends object>(base: T, v: unknown): T => {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const b = base as Record<string, unknown>
  return Object.fromEntries(Object.keys(b).map((k) => [k, k in o && typeof b[k] === 'string' ? str(o[k]) : b[k]])) as T
}

/**
 * Makes any saved form safe to open: fills in missing fields and fixes wrong types. Forms saved by an older
 * version of the tool would otherwise crash the page.
 */
export function normalizeForm(v: unknown): FormData {
  const x = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const base = emptyForm()
  const personal = fill(base.personal, x.personal)
  personal.languages = strs((x.personal as Record<string, unknown> | undefined)?.languages)
  const covid = objs(x.covid)
  return {
    personal,
    passport: fill(base.passport, x.passport),
    education: objs(x.education).map((e) => ({ id: str(e.id) || uid(), institution: str(e.institution), qualification: str(e.qualification), from: str(e.from), to: str(e.to) })),
    registration: fill(base.registration, x.registration),
    noticePeriod: str(x.noticePeriod),
    jobs: objs(x.jobs).map((j) => ({
      id: str(j.id) || uid(), employer: str(j.employer), beds: str(j.beds), type: str(j.type), area: str(j.area), position: str(j.position),
      from: str(j.from), to: str(j.to), present: j.present === true, country: str(j.country), reasonForLeaving: str(j.reasonForLeaving), duties: strs(j.duties),
    })),
    others: fill(base.others, x.others),
    covid: [0, 1, 2].map((i) => fill(emptyDose(), covid[i])) as FormData['covid'],
    references: objs(x.references).map((r) => ({ id: str(r.id) || uid(), name: str(r.name), designation: str(r.designation), employer: str(r.employer) })),
    gapNotes: Object.fromEntries(Object.entries(x.gapNotes && typeof x.gapNotes === 'object' ? (x.gapNotes as Record<string, unknown>) : {}).map(([k, val]) => [k, str(val)])),
    recruiterNotes: str(x.recruiterNotes),
    hidden: Array.isArray(x.hidden) ? x.hidden.filter((h): h is string => typeof h === 'string') : [],
  }
}
