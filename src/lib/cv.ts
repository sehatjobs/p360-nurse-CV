// Turns the form into the finished CV content for the P360 nurse template. The on-screen preview, the Word file
// and the PDF all read this, so they always say the same thing, in the template's order and wording.
import type { FormData, Job } from '../types'
import { bmi, courseMonths, currentMonth, exactDuration, formatDMY, formatPeriod, monthsBetween, totalMonths } from './dates'
import { applyHidden } from './hide'

/** One "Label : value" line. Labels are the template's own words. */
export type Line = [label: string, value: string]

export interface CvJob {
  lines: Line[]
  duties: string[]
}

/** A numbered point under OTHERS: a first line, then indented lines under it. */
export interface CvOther {
  /** A "Label : value" first line, or a full sentence (`text`) that spans the line. */
  first: Line | { text: string }
  sub: Line[]
}

export interface CvModel {
  name: string
  /** Name, Phone, E-Mail at the top (next to the photo). */
  head: Line[]
  personal: Line[]
  passport: Line[]
  /** One group of lines per college. */
  education: Line[][]
  registration: Line[]
  jobs: CvJob[]
  others: CvOther[]
  /** One pair of lines per dose. */
  covid: Line[][]
  /** One group per referee (always at least the template's two). */
  references: Line[][]
  /** Under the declaration. The date is left for the candidate to fill in when they sign. */
  signature: Line[]
}

const clean = (s: string) => s.trim().replace(/\s+/g, ' ')
const nonEmpty = (list: string[]) => list.map(clean).filter(Boolean)

const LOWER_WORDS = new Set(['bin', 'binti', 'bt', 'bte', 'a/l', 'a/p', 'al', 'ap', 'van', 'von', 'de', 'da'])

/** "siti aminah binti ahmad" or "SITI AMINAH BINTI AHMAD" → "Siti Aminah binti Ahmad". Mixed-case names are left alone. */
export function tidyName(name: string): string {
  const n = clean(name)
  if (n !== n.toLowerCase() && n !== n.toUpperCase()) return n
  return n
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i > 0 && LOWER_WORDS.has(w) ? w : w.replace(/(^|[-'])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())))
    .join(' ')
}

const jobEnd = (j: Job, now: Date) => (j.present ? currentMonth(now) : j.to)
export const isFilledJob = (j: Job) => !!(clean(j.position) || clean(j.employer))

export function sortJobsNewestFirst(jobs: Job[], now = new Date()): Job[] {
  return [...jobs].sort((a, b) => {
    const ea = jobEnd(a, now) || '0000'
    const eb = jobEnd(b, now) || '0000'
    if (ea !== eb) return eb.localeCompare(ea)
    return (b.from || '').localeCompare(a.from || '')
  })
}

/** The current job if there is one, otherwise the one that ended last. */
export function mostRecentJob(jobs: Job[], now = new Date()): Job | undefined {
  return sortJobsNewestFirst(jobs.filter(isFilledJob), now)[0]
}

/** Total nursing experience, overlapping jobs counted once: "6 years 4 months". For the recruiter and the sheet. */
export function totalExperience(jobs: Job[], now = new Date()): string {
  return exactDuration(totalMonths(jobs.filter(isFilledJob).map((j) => ({ from: j.from, to: jobEnd(j, now) }))))
}

export function jobDuration(j: Job, now = new Date()): string {
  return exactDuration(monthsBetween(j.from, jobEnd(j, now)))
}

export const jobPeriod = (j: Job) => formatPeriod(j.from, j.to, j.present)

/** "36 Months", worked out from the study dates; empty when a date is missing. */
export function courseDuration(from: string, to: string): string {
  const m = courseMonths(from, to)
  return m ? `${m} Months` : ''
}

const withUnit = (v: string, unit: string) => (clean(v) ? (/[a-z]/i.test(v) ? clean(v) : `${clean(v)} ${unit}`) : '')

/** "CV_Siti Aminah binti Ahmad.docx" (or ".pdf"). */
export function cvFileName(name: string, ext: 'docx' | 'pdf' = 'docx'): string {
  const base = tidyName(name).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Candidate'
  return `CV_${base}.${ext}`
}

/** The CV, without the lines and sections the recruiter chose to hide. */
export function buildCv(form: FormData, now = new Date()): CvModel {
  return applyHidden(fullCv(form, now), form.hidden ?? [])
}

function fullCv(form: FormData, now: Date): CvModel {
  const p = form.personal
  const name = tidyName(p.fullName)
  const r = form.registration
  const o = form.others
  const jobs = sortJobsNewestFirst(form.jobs.filter(isFilledJob), now)

  const educationRows = form.education.filter((e) => clean(e.qualification) || clean(e.institution))
  const refs = form.references.filter((x) => clean(x.name) || clean(x.designation) || clean(x.employer))
  const blankRef = { name: '', designation: '', employer: '' }
  const sgAnswer = clean(o.workedInSingapore)

  return {
    name,
    head: [['Name (as per passport)', name], ['Phone', clean(p.phone)], ['E-Mail', clean(p.email)]],
    personal: [
      ['Date of Birth', formatDMY(p.dob)],
      ['Nationality', clean(p.nationality)],
      ['Gender', p.gender],
      ['Marital Status', p.maritalStatus],
      ['No. & Age of Children (if any)', clean(p.children)],
      ['Religion', clean(p.religion)],
      ['Height', withUnit(p.height, 'cm')],
      ['Weight', withUnit(p.weight, 'kg')],
      ['BMI', bmi(p.height, p.weight)],
      ['Permanent Address', clean(p.address)],
      ['Languages Known', nonEmpty(p.languages).join(', ')],
    ],
    passport: [
      ['Passport No.', clean(form.passport.number)],
      ['Place of Issue', clean(form.passport.placeOfIssue)],
      ['Date of Issue', formatDMY(form.passport.dateOfIssue)],
      ['Date of Expiry', formatDMY(form.passport.dateOfExpiry)],
    ],
    // The template shows two colleges; with none known yet, one empty group keeps the section's shape.
    education: (educationRows.length ? educationRows : [{ institution: '', qualification: '', from: '', to: '' }]).map((e) => [
      ['College/University Attended', clean(e.institution)],
      ['Qualification', clean(e.qualification)],
      ['Period of studies', formatPeriod(e.from, e.to)],
      ['Course Duration', courseDuration(e.from, e.to)],
    ]),
    registration: [
      ['Registration Authority', clean(r.authority)],
      ['Registration No.', clean(r.regNo)],
      ['Registration Date', formatDMY(r.regDate)],
      ['Validity Period', clean(r.validity)],
      ['APC Registration No', clean(r.apcNo)],
      ['Status', clean(r.status)],
    ],
    jobs: (jobs.length ? jobs : [null]).map((j, i) => {
      const lines: Line[] = [
        ['Name of recent Employer', j ? clean(j.employer) : ''],
        ['Bed Capacity', j ? clean(j.beds) : ''],
        ['Type', j ? clean(j.type) : ''],
        ['Area of Exposure', j ? clean(j.area) : ''],
        ['Position', j ? clean(j.position) : ''],
        ['Duration', j ? jobPeriod(j) : ''],
      ]
      // As in the template: the most recent employer has the notice period, earlier ones the reason for leaving.
      if (i === 0) lines.push(['Notice Period', clean(form.noticePeriod)])
      lines.push(['Country of Employer', j ? clean(j.country) : ''])
      if (i > 0) lines.push(['Reason for Leaving', j ? clean(j.reasonForLeaving) : ''])
      return { lines, duties: j ? nonEmpty(j.duties) : [] }
    }),
    others: [
      { first: ['Tattoo', o.tattoo], sub: [['Location & Size (If yes)', clean(o.tattooDetails)]] },
      {
        first: ['Medical Issue', o.medicalIssue],
        sub: [['Under medication', clean(o.underMedication)], ['Last attack', clean(o.lastAttack)], ['Degree (Scoliosis)', clean(o.scoliosis)], ['Others', clean(o.medicalOthers)]],
      },
      {
        first: { text: `Have you worked in Singapore before? ${sgAnswer ? `${sgAnswer}. ` : ''}If Yes, answer the following questions:` },
        sub: [
          ['FIN no', clean(o.finNo)],
          ['Name of the employer', clean(o.sgEmployer)],
          ['Period of employment', clean(o.sgPeriod)],
          ['Were you terminated/ asked to resign by your employer', o.sgTerminated],
          ['Do you have any legal proceedings in Singapore', o.sgLegal],
        ],
      },
    ],
    covid: form.covid.map((d, i) => [
      [`${['1st', '2nd', '3rd'][i]} Dose/ Vaccine Name`, clean(d.vaccine)],
      ['Date', formatDMY(d.date)],
    ]),
    references: [...refs, ...[blankRef, blankRef].slice(refs.length)].map((x) => [
      ['Complete Name', clean(x.name)],
      ['Designation', clean(x.designation)],
      ['Employer', clean(x.employer)],
    ]),
    signature: [['Name', name], ['Date', '']],
  }
}

/** "1st Dose/ Vaccine Name" → ["1", "st", " Dose/ Vaccine Name"], so renderers can raise "st" as in the template. */
export function splitOrdinal(label: string): [string, string, string] | null {
  const m = /^(\d)(st|nd|rd|th)(.*)$/.exec(label)
  return m ? [m[1], m[2], m[3]] : null
}
