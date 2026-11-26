// Lines and sections the recruiter can leave off the CV (e.g. phone, e-mail, address, or the whole Covid section).
// Hidden ones are only left out of the CV (preview, Word, PDF); the answers stay in the form and the sheet.
import type { CvModel, CvOther, Line } from './cv'

export type HideSection = 'head' | 'personal' | 'passport' | 'education' | 'registration' | 'job' | 'others' | 'covid' | 'references'

/** Sections that can be left out as a whole (their heading too). */
export const WHOLE_SECTIONS: Partial<Record<HideSection, string>> = {
  passport: 'Passport details',
  others: 'Others',
  covid: 'Covid vaccination records',
  references: 'References',
}

export const lineKey = (section: HideSection, label: string) => `${section}|${label}`
export const sectionKey = (section: HideSection) => `section|${section}`
/** The Others item key: its label, or "Singapore" for the worked-in-Singapore question. */
export const otherKey = (it: CvOther) => lineKey('others', 'text' in it.first ? 'Singapore' : it.first[0])

/** "head|E-Mail" → "E-Mail", "section|covid" → "Covid vaccination records (whole section)". */
export function hiddenLabel(key: string): string {
  const [s, label] = key.split('|')
  if (s === 'section') return `${WHOLE_SECTIONS[label as HideSection] ?? label} (whole section)`
  if (s === 'job') return `${label} (all jobs)`
  if (label === 'Singapore') return 'Worked in Singapore questions'
  return label
}

/** The CV without the hidden lines and sections. Name is never hidden. */
export function applyHidden(cv: CvModel, hidden: string[]): CvModel {
  if (!hidden.length) return cv
  const h = new Set(hidden)
  const keep = (section: HideSection) => (lines: Line[]) => lines.filter(([l]) => !h.has(lineKey(section, l)) || l === 'Name (as per passport)')
  const whole = (section: HideSection) => h.has(sectionKey(section))
  return {
    ...cv,
    head: keep('head')(cv.head),
    personal: keep('personal')(cv.personal),
    passport: whole('passport') ? [] : keep('passport')(cv.passport),
    education: cv.education.map(keep('education')),
    registration: keep('registration')(cv.registration),
    jobs: cv.jobs.map((j) => ({ ...j, lines: keep('job')(j.lines) })),
    others: whole('others') ? [] : cv.others.filter((it) => !h.has(otherKey(it))).map((it) => ({ ...it, sub: keep('others')(it.sub) })),
    covid: whole('covid') ? [] : cv.covid.map(keep('covid')).filter((d) => d.length),
    references: whole('references') ? [] : cv.references.map(keep('references')).filter((r) => r.length),
  }
}
